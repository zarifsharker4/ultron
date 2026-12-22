import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { dbAll, dbDel, dbGet, dbPut, wipeAll } from './db';
import { decryptSecret, encryptSecret, hashPin, newSalt, resetCryptoCache, verifyPin } from './crypto';
import { Provider, cleanKey, detectProvider, getProvider } from './providers';
import { ChatMessage, chatWithProvider, testKey } from './llm';
import { DEFAULT_APP_NAME, Strings, makeStrings, parseRenameIntent, validateName } from './strings';
import { ApiKeyRecord, AppSettings, ChatMsg, ChatRecord, DEFAULT_SETTINGS, ModelState, newId } from './types';
import { getDeviceInfo, getEngine, loadModel, unloadModel, generateLocal, deleteModel as deleteLocalModel } from './llama';
import { CATALOG, CatalogModel, DeviceInfo, getCatalogModel, isPhonePlatform } from './models';
import { calc, nowText } from './tools';
import { searchWeb } from './search';
import { speakText, stopTts } from './tts';

export type Screen = 'start' | 'chat' | 'keys' | 'models' | 'rename' | 'settings' | 'security';

export interface Toast {
  id: number;
  text: string;
  kind: 'ok' | 'err' | 'info';
}

interface StoreValue {
  ready: boolean;
  settings: AppSettings;
  s: Strings;
  keys: ApiKeyRecord[];
  chats: ChatRecord[];
  activeChatId: string | null;
  activeChat: ChatRecord | null;
  screen: Screen;
  device: DeviceInfo;
  engine: 'native' | 'wasm' | 'none';
  installed: Record<string, ModelState>;
  progress: Record<string, { loaded: number; total: number } | undefined>;
  busy: Record<string, boolean>;
  modelErrors: Record<string, string>;
  chatBusy: boolean;
  streamingChatId: string | null;
  toasts: Toast[];
  setScreen: (s: Screen) => void;
  setActiveChatId: (id: string | null) => void;
  toast: (text: string, kind?: Toast['kind']) => void;
  addKey: (raw: string, label: string) => Promise<ApiKeyRecord>;
  testKeyRecord: (id: string, silent?: boolean) => Promise<string>;
  toggleKey: (id: string) => Promise<void>;
  removeKey: (id: string) => Promise<void>;
  setKeyModel: (id: string, model: string) => Promise<void>;
  useKey: (id: string) => Promise<void>;
  addChat: () => Promise<ChatRecord>;
  deleteChat: (id: string) => Promise<void>;
  clearChat: () => Promise<void>;
  renameChat: (id: string, title: string) => Promise<void>;
  regenerate: () => Promise<void>;
  exportChats: () => string;
  importChats: (raw: string) => Promise<number>;
  rename: (name: string) => Promise<boolean>;
  sendMessage: (text: string) => Promise<void>;
  stop: () => void;
  downloadModel: (model: CatalogModel) => Promise<void>;
  cancelDownload: (model: CatalogModel) => void;
  removeModel: (model: CatalogModel) => Promise<void>;
  useLocalModel: (model: CatalogModel) => Promise<void>;
  runModelTest: (model: CatalogModel) => Promise<string>;
  setAvatar: (dataUrl: string | undefined) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  wipe: () => Promise<void>;
  locked: boolean;
  unlock: (pin: string) => Promise<boolean>;
  lockNow: () => void;
  setPin: (pin: string | null) => Promise<void>;
}

const Ctx = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('Store not ready');
  return v;
}

export function defaultDevice(): DeviceInfo {
  return { platform: 'web', ramMb: 4096, cores: 4, abi: 'web', sdkInt: 0, nativeEngine: false, engineVersion: '', ramEstimated: true };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [chats, setChats] = useState<ChatRecord[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [screen, setScreen] = useState<Screen>('start');
  const [device, setDevice] = useState<DeviceInfo>(defaultDevice);
  const [engine, setEngine] = useState<'native' | 'wasm' | 'none'>('none');
  const [installed, setInstalled] = useState<Record<string, ModelState>>({});
  const [progress, setProgress] = useState<Record<string, { loaded: number; total: number } | undefined>>({});
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [modelErrors, setModelErrors] = useState<Record<string, string>>({});
  const [chatBusy, setChatBusy] = useState(false);
  const [streamingChatId, setStreamingChatId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [locked, setLocked] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const chatsRef = useRef(chats);
  chatsRef.current = chats;

  const s = useMemo(() => makeStrings(settings.appName), [settings.appName]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const saveSettings = useCallback(async (next: AppSettings) => {
    setSettings(next);
    settingsRef.current = next;
    await dbPut('kv', next, 'settings');
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const stored = await dbGet<AppSettings>('kv', 'settings');
        const st: AppSettings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
        if (!st.appName) st.appName = DEFAULT_APP_NAME;
        setSettings(st);
        settingsRef.current = st;
        if (st.pinHash && st.pinSalt) setLocked(true);
        const [k, c, ms] = await Promise.all([dbAll<ApiKeyRecord>('keys'), dbAll<ChatRecord>('chats'), dbAll<ModelState>('models')]);
        k.sort((a, b) => a.createdAt - b.createdAt);
        c.sort((a, b) => b.updatedAt - a.updatedAt);
        setKeys(k);
        setChats(c);
       