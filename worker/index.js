// Cloudflare Worker for the Ultron web build (Freebuff Sites).
// 1. Serves the static Vite build with strict security headers.
// 2. /dl/<modelId> relays the exact catalog GGUF files from Hugging Face for the
//    browser build (browsers are often blocked by the HF CDN bot challenge).
//    Only the ids listed below are allowed. No other URL can be fetched.
// There is no backend logic, no database, no accounts and no logging of user data.

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' blob: data: https://api.github.com https://api.duckduckgo.com https://cloudflareinsights.com https://ultron-g9ekwu.freebuff.site https://api.openai.com https://api.anthropic.com https://generativelanguage.googleapis.com https://api.groq.com https://openrouter.ai https://api.x.ai https://api.mistral.ai https://api.deepseek.com https://api.together.xyz https://api.fireworks.ai https://api.perplexity.ai https://api.cerebras.ai https://router.huggingface.co https://models.github.ai https://huggingface.co https://*.hf.co https://cas-bridge.xethub.hf.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  "worker-src 'self' blob:",
  'upgrade-insecure-requests',
].join('; ');

const SECURITY_HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cache-Control': 'no-cache',
};

// Must match CATALOG in src/lib/models.ts (id -> [huggingface repo, file, size]).
const MODELS = {
  'qwen2.5-0.5b-q4': ['Qwen/Qwen2.5-0.5B-Instruct-GGUF', 'qwen2.5-0.5b-instruct-q4_k_m.gguf', 491400032],
  'qwen2.5-1.5b-q4': ['Qwen/Qwen2.5-1.5B-Instruct-GGUF', 'qwen2.5-1.5b-instruct-q4_k_m.gguf', 1117320736],
  'llama3.2-1b-q4': ['bartowski/Llama-3.2-1B-Instruct-GGUF', 'Llama-3.2-1B-Instruct-Q4_K_M.gguf', 807694464],
  'gemma2-2b-q4': ['bartowski/gemma-2-2b-it-GGUF', 'gemma-2-2b-it-Q4_K_M.gguf', 1708582752],
  'llama3.2-3b-q4': ['bartowski/Llama-3.2-3B-Instruct-GGUF', 'Llama-3.2-3B-Instruct-Q4_K_M.gguf', 2019377696],
  'phi3-mini-q4': ['microsoft/Phi-3-mini-4k-instruct-gguf', 'Phi-3-mini-4k-instruct-q4.gguf', 2393231072],
  'qwen2.5-7b-q4': ['bartowski/Qwen2.5-7B-Instruct-GGUF', 'Qwen2.5-7B-Instruct-Q4_K_M.gguf', 4683074240],
  'mistral-7b-q4': ['bartowski/Mistral-7B-Instruct-v0.3-GGUF', 'Mistral-7B-Instruct-v0.3-Q4_K_M.gguf', 4372812000],
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type, X-Ultron-Model-Size',
  'Access-Control-Max-Age': '86400',
};

async function handleDownload(request, modelId) {
  const entry = MODELS[modelId];
  if (!entry) return new Response('Unknown model id', { status: 404, headers: { ...CORS, 'X-Content-Type-Options': 'nosniff' } });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { ...CORS, Allow: 'GET, HEAD, OPTIONS' } });
  }
  const [repo, file, size] = entry;
  const upstream = `https://huggingface.co/${repo}/resolve/main/${file}`;
  const headers = { 'User-Agent': 'Ultron/1.0 (model download relay)' };
  const range = request.headers.get('Range');
  if (range) {
    if (!/^bytes=\d*-\d*$/.test(range)) return new Response('Bad range', { status: 416, headers: CORS });
    headers.Range = range;
  }
  let res;
  try {
    res = await fetch(upstream, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers, redirect: 'follow' });
  } catch {
    return new Response('Could not reach Hugging Face', { status: 502, headers: CORS });
  }
  if (!(res.status === 200 || res.status === 206)) {
    return new Response(`Hugging Face returned HTTP ${res.status}`, { status: 502, headers: CORS });
  }
  const out = new Headers(CORS);
  out.set('Content-Type', 'application/octet-stream');
  out.set('X-Content-Type-Options', 'nosniff');
  out.set('Cache-Control', 'public, max-age=3600');
  const len = res.headers.get('Content-Length');
  if (len) out.set('Content-Length', len);
  const cr = res.headers.get('Content-Range');
  if (cr) out.set('Content-Range', cr);
  out.set('Accept-Ranges', 'bytes');
  out.set('X-Ultron-Model-Size', String(size));
  return new Response(request.method === 'HEAD' ? null : res.body, { status: res.status, headers: out });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') {
      return new Response('HTTPS only', { status: 400 });
    }
    if (url.pathname.startsWith('/dl/')) {
      return handleDownload(request, url.pathname.slice(4));
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
    if (url.pathname === '/' || url.pathname.endsWith('.html')) out.headers.set('Cache-Control', 'no-store');
    return out;
  },
};
