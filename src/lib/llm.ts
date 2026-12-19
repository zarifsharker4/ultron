// Talks to the chosen cloud provider only. The API key goes in a request
// header to that provider. It is never logged, stored or sent anywhere else.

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

/** Sends one chat request and returns the assistant text. */
export async function chatWithProvider(
  providerId: string,
  model: string,
  apiKey: string,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const p = getProvider(providerId);
  if (!p) throw new LlmError('Unknown provider for this key.');
  if (!model) throw new LlmError('No model set for this key. Open the API center and pick a model.');
  const maxTokens = opts.maxTokens ?? 1024;
  const temperature = opts.temperature ?? 0.7;
  const sys = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const convo = messages.filter((m) => m.role !== 'system');

  let url = p.baseUrl + p.chatPath;
  let body: Record<string, unknown>;
  let method = 'POST';

  if (p.api === 'openai' || p.api === 'anthropic') {
    url = p.baseUrl + p.chatPath;
    method = 'POST';
  }

  if (p.api === 'openai') {
    body = { model, messages, temperature, stream: false };
  } else if (p.api === 'anthropic') {
    body = {
      model,
      max_tokens: maxTokens,
      temperature,
      system: sys || undefined,
      messages: convo.map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content })),
    };
  } else {
    // Gemini
    url = p.baseUrl + p.chatPath.replace('{model}', encodeURIComponent(model));
    body = {
      systemInstruction: sys ? { parts: [{ text: sys }] } : undefined,
      contents: convo.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature, maxOutputTokens: maxTokens },
    };
  }

  let res: Response;
  try {
    res = await fetch(url, { method, headers: headersFor(p, apiKey), body: JSON.stringify(body), signal: opts.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new LlmError('Stopped.');
    throw new LlmError('Cannot reach ' + p.name + '. Check the internet connection.');
  }
  if (!res.ok) throw new LlmError(await readError(res, apiKey), res.status);
  let j: any;
  try {
    j = await res.json();
  } catch {
    throw new LlmError('The provider sent a reply that is not valid JSON.');
  }
  let text = '';
  if (p.api === 'openai') {
    const c = j?.choices?.[0]?.message?.content;
    if (typeof c === 'string') text = c;
    else if (Array.isArray(c)) text = c.map((x: any) => x?.text ?? '').join('');
  } else if (p.api === 'anthropic') {
    if (Array.isArray(j?.content)) text = j.content.filter((b: any) => b?.type === 'text').map((b: any) => b.text).join('\n');
  } else {
    const parts = j?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) text = parts.map((x: any) => x?.text ?? '').join('');
    if (!text && j?.promptFeedback?.blockReason) throw new LlmError('Gemini blocked this prompt: ' + j.promptFeedback.blockReason);
  }
  text = (text || '').trim();
  if (!text) throw new LlmError('The provider returned an empty answer.');
  return text;
}
