export interface ApiKeyRecord {
  id: string;
  label: string;
  /** Last 4 characters, only for display. Stored without the rest of the key. */
  hint?: string;
  provider: string;
  model: string;
  /** Encrypted key: v1.<iv>.<ciphertext> (WebCrypto) or v2.<iv>.<ciphertext> (Android Keystore). */
  cipher: string;
  enabled: boolean;
  createdAt: number;
  lastTestedAt?: number;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  ts: number;
  via?: string;
  error?: boolean;
}

export interface ChatRecord {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMsg[];
}

export interface ModelState {
  id: string;
  downloaded: boolean;
  bytes: number;
  path?: string;
  downloadedAt?: number;
}

export interface AppSettings {
  appName: string;
  activeKeyId: string | null;
  activeLocalModelId: string | null;
  useLocal: boolean;
  avatarDataUrl?: string;
  /** Optional app-lock PIN: PBKDF2-SHA-256 hash and per-install salt (hex). */
  pinHash?: string;
  pinSalt?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  appName: 'Ultron',
  activeKeyId: null,
  activeLocalModelId: null,
  useLocal: false,
};

export function newId(): string {
  const b = new Uint8Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
