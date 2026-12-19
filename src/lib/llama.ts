// Small incremental SHA-256 (FIPS 180-4) lives in ./sha256.ts and is used after web/desktop downloads.
// Local model runner.
//  - Android/iOS (Capacitor): native llama.cpp bridge plugin "LlamaBridge".
//  - Web / Electron: llama.cpp compiled to WebAssembly through @wllama/wllama.
// A model is downloaded by the app from Hugging Face, stored on the device and
// then loaded. Failures always come back as a readable message.

import { Capacitor, registerPlugin } from '@capacitor/core';
import type { DeviceInfo } from './models';
import { CatalogModel, guessPlatform, isPhonePlatform } from './models';

export interface NativeDeviceInfo {
  platform: string;
  ramMb: number;
  cores: number;
  abi: string;
  sdkInt: number;
  nativeEngine: boolean;
  engineVersion: string;
}

interface LlamaBridgePlugin {
  getDeviceInfo(): Promise<NativeDeviceInfo>;
  modelReady(options: { fileName: string }): Promise<{ exists: boolean; bytes: number }>;
  downloadModel(options: { url: string; fileName: string; sha256: string }): Promise<{ path: string; bytes: number }>;
  cancelDownload(): Promise<void>;
  deleteModel(options: { fileName: string }): Promise<void>;
  loadModel(options: { id: string; fileName: string; nCtx: number; nThreads: number }): Promise<{ loaded: boolean; nCtx: number }>;
  generate(options: { prompt: string; maxTokens: number; temperature: number }): Promise<{ text: string }>;
  unloadModel(): Promise<void>;
  addListener(event: 'downloadProgress', cb: (data: { loaded: number; total: number; done: boolean; error?: string }) => void): Promise<{ remove: () => void }>;
}

const LlamaBridge = registerPlugin<LlamaBridgePlugin>('LlamaBridge');

export type EngineKind = 'native' | 'wasm' | 'none';
const isNative = () => Capacitor.isNativePlatform();

// In a web browser a direct cross-origin download from huggingface.co is often stopped by
// the CDN's bot challenge. The app's own stateless relay (a Cloudflare Worker that only
// allows the exact catalog files, see worker/index.js) streams the same Hugging Face file.
// Android/iOS download directly from huggingface.co with the native bridge.
const WEB_RELAY = 'https://ultron-g9ekwu.freebuff.site';

export function downloadSource(model: CatalogModel): string {
  const host = typeof location !== 'undefined' ? location.hostname : '';
  if (/(^|\.)freebuff\.site$/.test(host)) return '/dl/' + model.id;
  return WEB_RELAY + '/dl/' + model.id;
}

let nativeInfoCache: NativeDeviceInfo | null = null;

export async function getNativeInfo(): Promise<NativeDeviceInfo | null> {
  if (!isNative()) return null;
  if (nativeInfoCache) return nativeInfoCache;
  try {
    nativeInfoCache = await LlamaBridge.getDeviceInfo();
    return nativeInfoCache;
  } catch {
    return null;
  }
}

export async function getDeviceInfo(): Promise<DeviceInfo> {
  const native = await getNativeInfo();
  if (native) {
    return {
      platform: (native.platform === 'ios' ? 'ios' : 'android') as DeviceInfo['platform'],
      ramMb: native.ramMb,
      cores: native.cores,
      abi: native.abi,
      sdkInt: native.sdkInt,
      nativeEngine: !!native.nativeEngine,
      engineVersion: native.engineVersion || '',
      ramEstimated: false,
    };
  }
  const nav = navigator as any;
  const devMem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory * 1024 : 0;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 4;
  const platform = guessPlatform();
  return {
    platform,
    ramMb: devMem || (isPhonePlatform(platform) ? 4096 : 8192),
    cores,
    abi: platform,
    sdkInt: 0,
    nativeEngine: false,
    engineVersion: 'wllama ' + '4.1.0',
    ramEstimated: true,
  };
}

export async function getEngine(): Promise<EngineKind> {
  const native = await getNativeInfo();
  if (native?.nativeEngine) return 'native';
  if (typeof WebAssembly === 'object') return 'wasm';
  return 'none';
}

// ---------- WebAssembly engine (wllama) ----------

let wllama: any = null;
let wllamaLoading: Promise<any> | null = null;
let wasmLoadedId: string | null = null;

async function getWasmEngine(): Promise<any> {
  if (wllama) return wllama;
  if (wllamaLoading) return wllamaLoading;
  wllamaLoading = (async () => {
    const [{ Wllama }, wasmMod, compatMod] = await Promise.all([
      import('@wllama/wllama'),
      import('@wllama/wllama/esm/wasm/wllama.wasm?url'),
      import('@wllama/wllama-compat/wasm/wllama.wasm?url'),
    ]);
    const wasmUrl = wasmMod.default;
    const engine = new Wllama({ default: wasmUrl }, { suppressNativeLog: true, allowOffline: true, parallelDownloads: 2 });
    // Compat build is bundled locally too (no CDN): used by browsers without JSPI / relaxed SIMD (Safari, older Chrome).
    engine.setCompat({ wasm: compatMod.default });
    wllama = engine;
    return engine;
  })();
  try {
    return await wllamaLoading;
  } catch (e) {
    wllamaLoading = null;
    throw new Error('Could not start the WebAssembly engine: ' + readable(e));
  }
}

function readable(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try {
    return JSON.stringify(e).slice(0, 300);
  } catch {
    return 'Unknown error';
  }
}

// ---------- Shared API ----------

export interface ProgressFn {
  (p: { loaded: number; total: number }): void;
}

export async function isModelInstalled(model: CatalogModel): Promise<{ exists: boolean; bytes: number }> {
  if (isNative() && (await getEngine()) === 'native') {
    try {
      return await LlamaBridge.modelReady({ fileName: model.fileName });
    } catch {
      return { exists: false, bytes: 0 };
    }
  }
  try {
    const engine = await getWasmEngine();
    const name = await engine.cacheManager.getNameFromURL(downloadSource(model));
    const meta = await engine.cacheManager.getMetadata(name);
    if (meta) return { exists: true, bytes: Number(meta.originalSize || model.sizeBytes) };
  } catch {
    /* not installed */
  }
  return { exists: false, bytes: 0 };
}

export async function downloadModel(model: CatalogModel, onProgress: ProgressFn, signal?: AbortSignal): Promise<void> {
  if (isNative() && (await getEngine()) === 'native') {
    if (!model.url.startsWith('https://huggingface.co/')) throw new Error('Only Hugging Face links are allowed.');
    let listener: { remove: () => void } | null = null;
    try {
      listener = await LlamaBridge.addListener('downloadProgress', (d) => {
        onProgress({ loaded: d.loaded, total: d.total || model.sizeBytes });
        if (d.error) {
          /* surfaced by the promise rejection */
        }
      });
      if (signal) {
        signal.addEventListener('abort', () => {
          LlamaBridge.cancelDownload().catch(() => undefined);
        });
      }
      await LlamaBridge.downloadModel({ url: model.url, fileName: model.fileName, sha256: model.sha256 });
    } catch (e) {
      throw new Error('Download failed: ' + readable(e));
    } finally {
      listener?.remove();
    }
    return;
  }
  try {
    const engine = await getWasmEngine();
    await engine.cacheManager.download(downloadSource(model), {
      progressCallback: (p: { loaded: number; total: number }) => onProgress({ loaded: p.loaded, total: p.total || model.sizeBytes }),
      signal,
      connections: 2,
    });
    // Verify the downloaded file against the catalog SHA-256 before it can be loaded.
    if (model.sha256 && model.sha256.length === 64) {
      const blob: Blob | null = await engine.cacheManager.open(downloadSource(model)).catch(() => null);
      if (!blob) throw new Error('The downloaded model could not be read back for verification.');
      const { sha256Blob } = await import('./sha256');
      const got = await sha256Blob(blob, (done) => onProgress({ loaded: done, total: blob.size }), signal);
      if (got.toLowerCase() !== model.sha256.toLowerCase()) {
        await engine.cacheManager.delete(downloadSource(model)).catch(() => undefined);
        throw new Error('Checksum mismatch (SHA-256). The downloaded file is not the expected model and was deleted.');
      }
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw new Error('Download cancelled.');
    const msg = readable(e);
    throw new Error(msg.startsWith('Checksum mismatch') || msg.startsWith('The downloaded model') ? msg : 'Download failed: ' + msg);
  }
}

export async function deleteModel(model: CatalogModel): Promise<void> {
  if (isNative() && (await getEngine()) === 'native') {
    await LlamaBridge.unloadModel().catch(() => undefined);
    await LlamaBridge.deleteModel({ fileName: model.fileName });
    return;
  }
  const engine = await getWasmEngine();
  if (wasmLoadedId === model.id) {
    await engine.exit().catch(() => undefined);
    wasmLoadedId = null;
  }
  await engine.cacheManager.delete(model.url).catch(() => undefined);
}

export async function loadModel(model: CatalogModel, device: DeviceInfo, onProgress?: ProgressFn): Promise<void> {
  // Already loaded in this session: nothing to do.
  if (wasmLoadedId === model.id) return;
  if (isNative() && (await getEngine()) === 'native') {
    const nThreads = Math.max(1, Math.min(4, device.cores - 1 || 1));
    try {
      await LlamaBridge.loadModel({ id: model.id, fileName: model.fileName, nCtx: model.nCtx, nThreads });
      wasmLoadedId = model.id;
    } catch (e) {
      throw new Error('Could not load ' + model.name + ': ' + readable(e));
    }
    return;
  }
  const engine = await getWasmEngine();
  try {
    if (wasmLoadedId && wasmLoadedId !== model.id) {
      await engine.exit().catch(() => undefined);
      wasmLoadedId = null;
    }
    const threads = Math.max(1, Math.min(4, device.cores - 1 || 1));
    await engine.loadModelFromUrl(downloadSource(model), {
      n_ctx: model.nCtx,
      n_threads: threads,
      useCache: true,
      progressCallback: (p: { loaded: number; total: number }) => onProgress?.({ loaded: p.loaded, total: p.total || model.sizeBytes }),
    });
    wasmLoadedId = model.id;
  } catch (e) {
    throw new Error('Could not load ' + model.name + ': ' + readable(e));
  }
}

/** Build a prompt for the native engine. The native side uses the GGUF chat template when present. */
export function messagesToPrompt(messages: { role: string; content: string }[]): string {
  const parts: string[] = [];
  for (const m of messages) {
    if (m.role === 'system') parts.push(`System: ${m.content}`);
    else if (m.role === 'user') parts.push(`User: ${m.content}`);
    else parts.push(`Assistant: ${m.content}`);
  }
  parts.push('Assistant:');
  return parts.join('\n');
}

export function cleanModelOutput(text: string): string {
  let t = text || '';
  const stops = ['\nUser:', '\nSystem:', '<|im_end|>', '<|eot_id|>', '</s>', '<end_of_turn>'];
  for (const s of stops) {
    const i = t.indexOf(s);
    if (i >= 0) t = t.slice(0, i);
  }
  return t.trim();
}

export async function generateLocal(
  modelId: string,
  messages: { role: string; content: string }[],
  opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const maxTokens = opts.maxTokens ?? 256;
  const temperature = opts.temperature ?? 0.7;
  if (isNative() && (await getEngine()) === 'native') {
    try {
      const r = await LlamaBridge.generate({ prompt: messagesToPrompt(messages), maxTokens, temperature });
      return cleanModelOutput(r.text);
    } catch (e) {
      throw new Error('Local model error: ' + readable(e));
    }
  }
  const engine = await getWasmEngine();
  try {
    const res = await engine.createChatCompletion({
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: false,
      abortSignal: opts.signal,
    });
    return cleanModelOutput(res?.choices?.[0]?.message?.content ?? '');
  } catch (e) {
    throw new Error('Local model error: ' + readable(e));
  }
}

export async function unloadModel(): Promise<void> {
  if (isNative() && (await getEngine()) === 'native') {
    await LlamaBridge.unloadModel().catch(() => undefined);
    wasmLoadedId = null;
    return;
  }
  if (wllama) {
    await wllama.exit().catch(() => undefined);
    wasmLoadedId = null;
  }
}

export function loadedModelId(): string | null {
  return wasmLoadedId;
}
