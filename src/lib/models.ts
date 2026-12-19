// Built-in GGUF catalog. Every model is free on Hugging Face and is downloaded
// by the app itself. The phone gets small models, the PC gets big models.

export interface CatalogModel {
  id: string;
  name: string;
  family: string;
  params: string;
  quant: string;
  sizeBytes: number;
  /** Below this RAM the model is not offered as usable. */
  minRamMb: number;
  /** At or above this RAM the model fits well. */
  goodRamMb: number;
  license: string;
  fileName: string;
  /** SHA-256 of the GGUF file as listed by Hugging Face (LFS oid). */
  sha256: string;
  /** Hugging Face resolve link (direct file). */
  url: string;
  hfPage: string;
  nCtx: number;
  note: string;
}

const HF = 'https://huggingface.co';

export const CATALOG: CatalogModel[] = [
  {
    id: 'qwen2.5-0.5b-q4',
    name: 'Qwen2.5 0.5B Instruct',
    family: 'Qwen2.5',
    params: '0.5B',
    quant: 'Q4_K_M',
    sizeBytes: 491400032,
    minRamMb: 1500,
    goodRamMb: 3000,
    license: 'Apache-2.0',
    fileName: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    sha256: '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db',
    url: `${HF}/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf`,
    hfPage: `${HF}/Qwen/Qwen2.5-0.5B-Instruct-GGUF`,
    nCtx: 2048,
    note: 'Smallest and fastest. Best first pick for 4 GB phones.',
  },
  {
    id: 'qwen2.5-1.5b-q4',
    name: 'Qwen2.5 1.5B Instruct',
    family: 'Qwen2.5',
    params: '1.5B',
    quant: 'Q4_K_M',
    sizeBytes: 1117320736,
    minRamMb: 3000,
    goodRamMb: 5000,
    license: 'Apache-2.0',
    fileName: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    sha256: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e',
    url: `${HF}/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf`,
    hfPage: `${HF}/Qwen/Qwen2.5-1.5B-Instruct-GGUF`,
    nCtx: 2048,
    note: 'Good balance of speed and quality on 4-6 GB phones.',
  },
  {
    id: 'llama3.2-1b-q4',
    name: 'Llama 3.2 1B Instruct',
    family: 'Llama 3.2',
    params: '1B',
    quant: 'Q4_K_M',
    sizeBytes: 807694464,
    minRamMb: 2500,
    goodRamMb: 4000,
    license: 'Llama 3.2 Community License',
    fileName: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    sha256: '6f85a640a97cf2bf5b8e764087b1e83da0fdb51d7c9fab7d0fece9385611df83',
    url: `${HF}/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf`,
    hfPage: `${HF}/bartowski/Llama-3.2-1B-Instruct-GGUF`,
    nCtx: 2048,
    note: 'Strong small chat model from Meta.',
  },
  {
    id: 'gemma2-2b-q4',
    name: 'Gemma 2 2B Instruct',
    family: 'Gemma 2',
    params: '2B',
    quant: 'Q4_K_M',
    sizeBytes: 1708582752,
    minRamMb: 4096,
    goodRamMb: 6000,
    license: 'Gemma Terms of Use',
    fileName: 'gemma-2-2b-it-Q4_K_M.gguf',
    sha256: 'e0aee85060f168f0f2d8473d7ea41ce2f3230c1bc1374847505ea599288a7787',
    url: `${HF}/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf`,
    hfPage: `${HF}/bartowski/gemma-2-2b-it-GGUF`,
    nCtx: 2048,
    note: 'Nice writing style. Needs 6 GB or more to feel fast.',
  },
  {
    id: 'llama3.2-3b-q4',
    name: 'Llama 3.2 3B Instruct',
    family: 'Llama 3.2',
    params: '3B',
    quant: 'Q4_K_M',
    sizeBytes: 2019377696,
    minRamMb: 5000,
    goodRamMb: 7000,
    license: 'Llama 3.2 Community License',
    fileName: 'Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    sha256: '6c1a2b41161032677be168d354123594c0e6e67d2b9227c84f296ad037c728ff',
    url: `${HF}/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf`,
    hfPage: `${HF}/bartowski/Llama-3.2-3B-Instruct-GGUF`,
    nCtx: 2048,
    note: 'Better answers. Needs 8 GB+ RAM devices.',
  },
  {
    id: 'phi3-mini-q4',
    name: 'Phi-3 Mini 4K Instruct',
    family: 'Phi-3',
    params: '3.8B',
    quant: 'Q4',
    sizeBytes: 2393231072,
    minRamMb: 6000,
    goodRamMb: 8000,
    license: 'MIT',
    fileName: 'Phi-3-mini-4k-instruct-q4.gguf',
    sha256: '8a83c7fb9049a9b2e92266fa7ad04933bb53aa1e85136b7b30f1b8000ff2edef',
    url: `${HF}/microsoft/Phi-3-mini-4k-instruct-gguf/resolve/main/Phi-3-mini-4k-instruct-q4.gguf`,
    hfPage: `${HF}/microsoft/Phi-3-mini-4k-instruct-gguf`,
    nCtx: 2048,
    note: 'Small reasoning model from Microsoft.',
  },
  {
    id: 'qwen2.5-7b-q4',
    name: 'Qwen2.5 7B Instruct',
    family: 'Qwen2.5',
    params: '7B',
    quant: 'Q4_K_M',
    sizeBytes: 4683074240,
    minRamMb: 10000,
    goodRamMb: 14000,
    license: 'Apache-2.0',
    fileName: 'Qwen2.5-7B-Instruct-Q4_K_M.gguf',
    sha256: '65b8fcd92af6b4fefa935c625d1ac27ea29dcb6ee14589c55a8f115ceaaa1423',
    url: `${HF}/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf`,
    hfPage: `${HF}/bartowski/Qwen2.5-7B-Instruct-GGUF`,
    nCtx: 4096,
    note: 'Desktop class quality. For PCs with 16 GB RAM.',
  },
  {
    id: 'mistral-7b-q4',
    name: 'Mistral 7B Instruct v0.3',
    family: 'Mistral',
    params: '7B',
    quant: 'Q4_K_M',
    sizeBytes: 4372812000,
    minRamMb: 10000,
    goodRamMb: 14000,
    license: 'Apache-2.0',
    fileName: 'Mistral-7B-Instruct-v0.3-Q4_K_M.gguf',
    sha256: '1270d22c0fbb3d092fb725d4d96c457b7b687a5f5a715abe1e818da303e562b6',
    url: `${HF}/bartowski/Mistral-7B-Instruct-v0.3-GGUF/resolve/main/Mistral-7B-Instruct-v0.3-Q4_K_M.gguf`,
    hfPage: `${HF}/bartowski/Mistral-7B-Instruct-v0.3-GGUF`,
    nCtx: 4096,
    note: 'Fast, direct answers on a desktop.',
  },
];

export function getCatalogModel(id: string): CatalogModel | undefined {
  return CATALOG.find((m) => m.id === id);
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '0 MB';
  if (n >= 1024 ** 3) return (n / 1024 ** 3).toFixed(2) + ' GB';
  if (n >= 1024 ** 2) return Math.round(n / 1024 ** 2) + ' MB';
  return Math.round(n / 1024) + ' KB';
}

export type Fit = 'great' | 'slow' | 'toobig';

export function fitFor(model: CatalogModel, ramMb: number): Fit {
  if (ramMb >= model.goodRamMb) return 'great';
  if (ramMb >= model.minRamMb) return 'slow';
  return 'toobig';
}

/** Pick the best model for the RAM we detected. Phones stay small, PCs go big. */
export function recommendModel(ramMb: number, isPhone: boolean): CatalogModel {
  const usable = CATALOG.filter((m) => fitFor(m, ramMb) !== 'toobig');
  if (usable.length === 0) return CATALOG[0];
  const great = usable.filter((m) => fitFor(m, ramMb) === 'great');
  const pool = great.length ? great : usable;
  if (isPhone) {
    // On a phone prefer models up to 3B; keep a little RAM headroom for Android itself.
    const phonePool = pool.filter((m) => m.sizeBytes <= 2.1 * 1024 ** 3);
    if (phonePool.length) return phonePool.sort((a, b) => b.sizeBytes - a.sizeBytes)[0];
    return pool.sort((a, b) => a.sizeBytes - b.sizeBytes)[0];
  }
  // Desktop: pick the biggest that fits well.
  return pool.sort((a, b) => b.sizeBytes - a.sizeBytes)[0];
}

export interface DeviceInfo {
  platform: 'android' | 'ios' | 'windows' | 'linux' | 'web';
  ramMb: number;
  cores: number;
  abi: string;
  sdkInt: number;
  nativeEngine: boolean;
  engineVersion: string;
  ramEstimated: boolean;
}

export function guessPlatform(): DeviceInfo['platform'] {
  const ua = (navigator.userAgent || '').toLowerCase();
  const plat = ((navigator as any).userAgentData?.platform || navigator.platform || '').toLowerCase();
  if (ua.includes('android')) return 'android';
  if (ua.includes('iphone') || ua.includes('ipad') || plat.includes('iphone') || plat.includes('ipad') || plat.includes('mac') && 'ontouchend' in document) return 'ios';
  if (plat.includes('win')) return 'windows';
  if (plat.includes('linux') || plat.includes('x11')) return 'linux';
  return 'web';
}

export function isPhonePlatform(p: DeviceInfo['platform']): boolean {
  return p === 'android' || p === 'ios';
}
