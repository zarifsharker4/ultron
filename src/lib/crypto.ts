// Secrets (API keys) are encrypted at rest with AES-GCM 256.
// The wrapping key is created on this device, is non-extractable and lives in
// the same IndexedDB store. It never leaves the device.

import { dbGet, dbPut } from './db';

const KEY_ID = 'deviceKey';
const PREFIX = 'v1';

let keyPromise: Promise<CryptoKey> | null = null;

async function loadOrCreateKey(): Promise<CryptoKey> {
  const existing = await dbGet<CryptoKey>('kv', KEY_ID);
  if (existing) return existing;
  if (!globalThis.crypto?.subtle) throw new Error('This browser does not support Web Crypto. Keys cannot be stored safely.');
  const key = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await dbPut('kv', key, KEY_ID);
  return key;
}

export function getDeviceKey(): Promise<CryptoKey> {
  if (!keyPromise) keyPromise = loadOrCreateKey();
  return keyPromise;
}

export function resetCryptoCache(): void {
  keyPromise = null;
}

function toB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function encryptSecret(plain: string): Promise<string> {
  const key = await getDeviceKey();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
  return `${PREFIX}.${toB64(iv)}.${toB64(ct)}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 3 || parts[0] !== PREFIX) throw new Error('Stored secret has an unknown format.');
  const key = await getDeviceKey();
  const iv = fromB64(parts[1]);
  const ct = fromB64(parts[2]);
  const pt = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct);
  return new TextDecoder().decode(pt);
}

/** Show only the last 4 characters of a key in the UI. */
export function maskSecret(secret: string): string {
  if (secret.length <= 4) return '••••';
  return '••••••••' + secret.slice(-4);
}
