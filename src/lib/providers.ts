// Provider detection from the key itself. There is no provider picker:
// detectProvider() reads the key shape and returns the matching provider.

export type AuthStyle = 'bearer' | 'x-api-key' | 'x-goog-api-key';

export interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  auth: AuthStyle;
  /** 'openai' = OpenAI-compatible /chat/completions, others have their own shape. */
  api: 'openai' | 'anthropic' | 'gemini';
  models: string[];
  chatPath: string;
  modelsPath: string;
  extraHeaders?: Record<string, string>;
  keyHint: string;
}

export interface KeyDetection {
  provider: Provider;
  confidence: 'high' | 'medium';
  reason: string;
}

export const PROVIDERS: Provider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1', 'o4-mini'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'sk-... or sk-proj-...',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    auth: 'x-api-key',
    api: 'anthropic',
    models: ['claude-sonnet-4-5', 'claude-haiku-4-5', 'claude-3-5-haiku-latest', 'claude-3-5-sonnet-latest'],
    chatPath: '/messages',
    modelsPath: '/models',
    extraHeaders: { 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    keyHint: 'sk-ant-...',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    auth: 'x-goog-api-key',
    api: 'gemini',
    models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-flash'],
    chatPath: '/models/{model}:generateContent',
    modelsPath: '/models',
    keyHint: 'AIza...',
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'gsk_...',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['openai/gpt-4o-mini', 'anthropic/claude-3.5-haiku', 'google/gemini-2.0-flash-001', 'meta-llama/llama-3.3-70b-instruct'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    extraHeaders: { 'X-Title': 'Ultron' },
    keyHint: 'sk-or-v1-...',
  },
  {
    id: 'xai',
    name: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['grok-3-mini', 'grok-3', 'grok-2-latest'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'xai-...',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['mistral-small-latest', 'mistral-large-latest', 'open-mistral-nemo'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: '32-character key',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'sk- + 32 hex characters',
  },
  {
    id: 'together',
    name: 'Together AI',
    baseUrl: 'https://api.together.xyz/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'Qwen/Qwen2.5-7B-Instruct-Turbo'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: '64 hex characters',
  },
  {
    id: 'fireworks',
    name: 'Fireworks AI',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['accounts/fireworks/models/llama-v3p1-8b-instruct', 'accounts/fireworks/models/qwen2p5-7b-instruct'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'fw_...',
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    baseUrl: 'https://api.perplexity.ai',
    auth: 'bearer',
    api: 'openai',
    models: ['sonar', 'sonar-pro'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'pplx-...',
  },
  {
    id: 'cerebras',
    name: 'Cerebras',
    baseUrl: 'https://api.cerebras.ai/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['llama-3.3-70b', 'llama3.1-8b'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'csk-...',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face Router',
    baseUrl: 'https://router.huggingface.co/v1',
    auth: 'bearer',
    api: 'openai',
    models: ['meta-llama/Llama-3.1-8B-Instruct', 'Qwen/Qwen2.5-7B-Instruct'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'hf_...',
  },
  {
    id: 'github',
    name: 'GitHub Models',
    baseUrl: 'https://models.github.ai/inference',
    auth: 'bearer',
    api: 'openai',
    models: ['openai/gpt-4o-mini', 'meta/Llama-3.3-70B-Instruct'],
    chatPath: '/chat/completions',
    modelsPath: '/models',
    keyHint: 'ghp_... or github_pat_...',
  },
];

export function getProvider(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

const RULES: Array<{ re: RegExp; id: string; reason: string; confidence: KeyDetection['confidence'] }> = [
  { re: /^sk-ant-[A-Za-z0-9_-]{20,}$/, id: 'anthropic', reason: 'Starts with sk-ant-', confidence: 'high' },
  { re: /^sk-or-v1-[A-Za-z0-9]{20,}$/, id: 'openrouter', reason: 'Starts with sk-or-v1-', confidence: 'high' },
  { re: /^sk-(proj|svcacct|admin)-[A-Za-z0-9_-]{20,}$/, id: 'openai', reason: 'OpenAI project key prefix', confidence: 'high' },
  { re: /^sk-[A-Za-z0-9]{48}$/, id: 'openai', reason: 'sk- + 48 characters (legacy OpenAI format)', confidence: 'medium' },
  { re: /^sk-[a-fA-F0-9]{32}$/, id: 'deepseek', reason: 'sk- + 32 hex characters', confidence: 'medium' },
  { re: /^AIza[0-9A-Za-z_-]{35}$/, id: 'gemini', reason: 'Starts with AIza', confidence: 'high' },
  { re: /^gsk_[A-Za-z0-9]{20,}$/, id: 'groq', reason: 'Starts with gsk_', confidence: 'high' },
  { re: /^xai-[A-Za-z0-9]{20,}$/, id: 'xai', reason: 'Starts with xai-', confidence: 'high' },
  { re: /^pplx-[A-Za-z0-9]{20,}$/, id: 'perplexity', reason: 'Starts with pplx-', confidence: 'high' },
  { re: /^fw_[A-Za-z0-9]{20,}$/, id: 'fireworks', reason: 'Starts with fw_', confidence: 'high' },
  { re: /^hf_[A-Za-z0-9]{20,}$/, id: 'huggingface', reason: 'Starts with hf_', confidence: 'high' },
  { re: /^csk-[A-Za-z0-9]{20,}$/, id: 'cerebras', reason: 'Starts with csk-', confidence: 'high' },
  { re: /^(ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,})$/, id: 'github', reason: 'GitHub token prefix', confidence: 'high' },
  { re: /^[a-fA-F0-9]{64}$/, id: 'together', reason: '64 hex characters', confidence: 'medium' },
  { re: /^[A-Za-z0-9]{32}$/, id: 'mistral', reason: '32 alphanumeric characters', confidence: 'medium' },
];

/** Trim and reject anything that is not a plain printable token. */
export function cleanKey(raw: string): string {
  const k = raw.trim();
  if (!k) throw new Error('Paste an API key first.');
  if (k.length < 16) throw new Error('This key is too short to be a real API key.');
  if (k.length > 400) throw new Error('This key is too long.');
  if (/\s/.test(k) || /[^A-Za-z0-9_.:\-]/.test(k)) throw new Error('This key has spaces or unsupported characters. Paste only the key.');
  return k;
}

export function detectProvider(rawKey: string): KeyDetection {
  const key = cleanKey(rawKey);
  for (const r of RULES) {
    if (r.re.test(key)) {
      const provider = getProvider(r.id)!;
      return { provider, confidence: r.confidence, reason: r.reason };
    }
  }
  throw new Error('Could not recognise this key format. Check that you pasted the full API key.');
}
