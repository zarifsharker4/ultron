// Talks to the chosen cloud provider only. The API key goes in a request
// header to that provider. It is never logged, stored or sent anywhere else.
// Streaming uses Server-Sent Events (SSE) for OpenAI-compatible, Anthropic and Gemini APIs.

import { Provider, getProvider } from './providers';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export class LlmError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'LlmError';
    this.status = status;
  }
}

function redact(text: string, key: string): string {
  let out = text || '';
  if (key && key.length > 6) out = out.split(key).join('[key hidden]');
  return out.slice(0, 400);
}

function headersFor(p: Provider, key: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (p.auth === 'bearer') h['Authorization'] = `Bearer ${key}`;
  else if (p.auth === 'x-api-key') h['x-api-key'] = key;
  else if (p.auth === 'x-goog-api-key') h['x-goog-api-key'] = key;
  return { ...h, ...(p.extraHeaders ?? {}) };
}

async function readError(res: Response, key: string): Promise<string> {
  let detail = '';
  try {
    const j = await res.json();
    detail = j?.error?.message || j?.message || j?.error || '';
  } catch {
    try {
      detail = await res.text();
    } catch {
      /* ignore */
    }
  }
  const safe = redact(String(detail || res.statusText || ''), key);
  if (res.status === 401 || res.status === 403) return `The provider rejected this key (HTTP ${res.status}). ${safe}`.trim();
  if (res.status === 429) return `Rate limit or no credit at the provider (HTTP 429). ${safe}`.trim();
  return `Provider error (HTTP ${res.status}). ${safe}`.trim();
}

/** Cheap live check: asks the provider for its model list. */
export async function testKey(providerId: string, apiKey: string, signal?: AbortSignal): Promise<string> {
  const p = getProvider(providerId);
  if (!p) throw new LlmError('Unknown provider.');
  let res: Response;
  try {
    res = await fetch(p.baseUrl + p.modelsPath, { method: 'GET', headers: headersFor(p, apiKey), signal, credentials: 'omit', cache: 'no-store' });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new LlmError('Test cancelled.');
    throw new LlmError('Cannot reach ' + p.name + '. Check the internet connection.');
  }
  if (!res.ok) throw new LlmError(await readError(res, apiKey), res.status);
  let count = 0;
  try {
    const j = await res.json();
    count = Array.isArray(j?.data) ? j.data.length : Array.isArray(j?.models) ? j.models.length : 0;
  } catch {
    /* some providers return an empty body */
  }
  return count > 0 ? `Key works. ${count} models visible.` : 'Key works.';
}

interface RequestPlan {
  url: string;
  body: Record<string, unknown>;
  stream: boolean;
}

function planRequest(p: Provider, model: string, messages: ChatMessage[], opts: { stream: boolean; maxTokens: number; temperature: number }): RequestPlan {
  const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const convo = messages.filter((m) => m.role !== 'system');
  const { stream, maxTokens, temperature } = opts;
  if (p.api === 'openai') {
    return { url: p.baseUrl + p.chatPath, stream, body: { model, messages, temperature, max_tokens: maxTokens, stream } };
  }
  if (p.api === 'anthropic') {
    return {
      url: p.baseUrl + p.chatPath,
      stream,
      body: {
        model,
        max_tokens: maxTokens,
        temperature,
        stream,
        system: sys || undefined,
        messages: convo.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
      },
    };
  }
  // Gemini
  const path = p.chatPath.replace('{model}', encodeURIComponent(model)) + (stream ? '?alt=sse' : '');
  return {
    url: p.baseUrl + path,
    stream,
    body: {
      systemInstruction: sys ? { parts: [{ text: sys }] } : undefined,
      contents: convo.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    },
  };
}

/** Extract the text delta from one SSE JSON payload. Returns '' when the event carries no text. */
function deltaFromEvent(p: Provider, raw: string): string {
  let j: any;
  try {
    j = JSON.parse(raw);
  } catch {
    return '';
  }
  if (p.api === 'openai') {
    const c = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.text;
    if (typeof c === 'string') return c;
    if (Array.isArray(c)) return c.map((x: any) => x?.text ?? '').join('');
    return '';
  }
  if (p.api === 'anthropic') {
    if (j?.type === 'content_block_delta' && j?.delta?.type === 'text_delta' && typeof j.delta.text === 'string') return j.delta.text;
    if (j?.type === 'error' && j?.error?.message) throw new LlmError(String(j.error.message));
    return '';
  }
  const parts = j?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) return parts.map((x: any) => (typeof x?.text === 'string' ? x.text : '')).join('');
  return '';
}

function fullTextFromJson(p: Provider, j: any): string {
  if (p.api === 'openai') {
    const c = j?.choices?.[0]?.message?.content;
    if (typeof c === 'string') return c;
    if (Array.isArray(c)) return c.map((x: any) => x?.text ?? '').join('');
    return '';
  }
  if (p.api === 'anthropic') {
    if (Array.isArray(j?.content)) return j.content.filter((b: any) => b?.type === 'text').map((b: any) => b.text).join('\n');
    return '';
  }
  const parts = j?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) return parts.map((x: any) => x?.text ?? '').join('');
  return '';
}

export interface ChatOptions {
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  /** Called for every streamed text chunk. When set, the reply streams. */
  onDelta?: (text: string) => void;
}

/** Sends one chat request. Streams when opts.onDelta is given, otherwise returns the full text. */
export async function chatWithProvider(providerId: string, model: string, apiKey: string, messages: ChatMessage[], opts: ChatOptions = {}): Promise<string> {
  const p = getProvider(providerId);
  if (!p) throw new LlmError('Unknown provider for this key.');
  if (!model) throw new LlmError('No model set for this key. Open the API center and pick a model.');
  const wantStream = typeof opts.onDelta === 'function';
  const plan = planRequest(p, model, messages, { stream: wantStream, maxTokens: opts.maxTokens ?? 1024, temperature: opts.temperature ?? 0.7 });

  let res: Response;
  try {
    res = await fetch(plan.url, {
      method: 'POST',
      headers: headersFor(p, apiKey),
      body: JSON.stringify(plan.body),
      signal: opts.signal,
      credentials: 'omit',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new LlmError('Stopped.');
    throw new LlmError('Cannot reach ' + p.name + '. Check the internet connection.');
  }
  if (!res.ok) throw new LlmError(await readError(res, apiKey), res.status);

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const canStream = wantStream && res.body && contentType.includes('text/event-stream');

  // Some providers ignore stream:true and return one JSON body; handle both.
  if (!canStream) {
    let j: any;
    try {
      j = await res.json();
    } catch {
      throw new LlmError('The provider sent a reply that is not valid JSON.');
    }
    let text = fullTextFromJson(p, j);
    if (!text && p.api === 'gemini' && j?.promptFeedback?.blockReason) throw new LlmError('Gemini blocked this prompt: ' + j.promptFeedback.blockReason);
    text = text.trim();
    if (!text) throw new LlmError('The provider returned an empty answer.');
    if (wantStream) opts.onDelta!(text);
    return text;
  }

  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  const handleEvent = (chunk: string) => {
    const dataLines = chunk
      .split('\n')
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim());
    if (!dataLines.length) return;
    const data = dataLines.join('\n');
    if (!data || data === '[DONE]') return;
    const d = deltaFromEvent(p, data);
    if (d) {
      full += d;
      opts.onDelta!(d);
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const evt = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        handleEvent(evt);
      }
      if (opts.signal?.aborted) break;
    }
    if (buffer.trim()) handleEvent(buffer);
  } catch (e) {
    if ((e as Error).name === 'AbortError' || opts.signal?.aborted) {
      if (full.trim()) return full.trim();
      throw new LlmError('Stopped.');
    }
    if (e instanceof LlmError) throw e;
    throw new LlmError('The stream from ' + p.name + ' stopped: ' + redact((e as Error)?.message || String(e), apiKey));
  } finally {
    try {
      await reader.cancel();
    } catch {
      /* already closed */
    }
  }
  full = full.trim();
  if (!full) throw new LlmError('The provider returned an empty answer.');
  return full;
}
