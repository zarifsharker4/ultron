// Secrets (API keys) are encrypted at rest.
//  - Android: wrapped by a non-exportable AES-256 key inside the Android Keystore
//    (hardware-backed where the device supports it). Format: v2.<iv>.<ciphertext>.
//  - Web / desktop / iOS fallback: AES-GCM 256 with a non-extractable WebCrypto key
//    kept in the same device-local IndexedDB store. Format: v1.<iv>.<ciphertext>.
// Nothing leaves the device.

import { Capacitor, registerPlugin } from '@capacitor/core';
import { dbGet, dbPut } from './db';

const KEY_ID = 'deviceKey';
const PREFIX = 'v1';
const KS_PREFIX = 'v2';

interface SecretVaultPlugin {
  vaultStatus(): Promise<{ available: boolean; backend: string }>;
  wrapSecret(options: { plain: string }): Promise<{ payload: string }>;
  unwrapSecret(options: { payload: string }): Promise<{ plain: string }>;
}

const Vault = registerPlugin<SecretVaultPlugin>('LlamaBridge');

let keyPromise: Promise<CryptoKey> | null = null;
let vaultAvailable: Promise<boolean> | null = null;

function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** True when the Android Keystore vault can be used on this build. */
export function keystoreAvailable(): Promise<boolean> {
  if (!isNative()) return Promise.resolve(false);
  if (!vaultAvailable) {
    vaultAvailable = Vault.vaultStatus()
      .then((r) => !!r.available)
      .catch(() => false);
  }
  return vaultAvailable;
}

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
  vaultAvailable = null;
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
  if (await keystoreAvailable()) {
    try {
      const r = await Vault.wrapSecret({ plain });
      if (r?.payload?.startsWith(KS_PREFIX + '.')) return r.payload;
    } catch {
      /* fall through to WebCrypto */
    }
  }
  const key = await getDeviceKey();
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
  return `${PREFIX}.${toB64(iv)}.${toB64(ct)}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const parts = payload.split('.');
  if (parts.length !== 3) throw new Error('Stored secret has an unknown format.');
  if (parts[0] === KS_PREFIX) {
    const r = await Vault.unwrapSecret({ payload });
    return r.plain;
  }
  if (parts[0] !== PREFIX) throw new Error('Stored secret has an unknown format.');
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

// ---------- Optional app PIN lock ----------

const PIN_ITER = 60000;

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, '0');
  return s;
}

export function newSalt(): string {
  return toHex(globalThis.crypto.getRandomValues(new Uint8Array(16)));
}

export async function hashPin(pin: string, saltHex: string): Promise<string> {
  const bytes = new Uint8Array(saltHex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
  const enc = new TextEncoder();
  const base = await globalThis.crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await globalThis.crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes, iterations: PIN_ITER, hash: 'SHA-256' }, base, 256);
  return toHex(bits);
}

export async function verifyPin(pin: string, saltHex: string, expectedHash: string): Promise<boolean> {
  const got = await hashPin(pin, saltHex);
  if (got.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  return diff === 0;
}
