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
        const inst: Record<string, ModelState> = {};
        for (const m of ms) inst[m.id] = m;
        setInstalled(inst);
        // Verify which model files really exist with the current engine.
        const dev = await getDeviceInfo().catch(() => defaultDevice());
        setDevice(dev);
        const eng = await getEngine().catch(() => 'none' as const);
        setEngine(eng);
        const { isModelInstalled } = await import('./llama');
        const checked: Record<string, ModelState> = {};
        for (const model of CATALOG) {
          const r = await isModelInstalled(model).catch(() => ({ exists: false, bytes: 0 }));
          if (r.exists && (ms.find((x) => x.id === model.id) || st.activeLocalModelId === model.id)) checked[model.id] = { id: model.id, downloaded: true, bytes: r.bytes || model.sizeBytes };
        }
        setInstalled(checked);
      } catch (e) {
        console.error('Startup error', e);
      } finally {
        setReady(true);
        (window as any).__ultronBootOk = true;
      }
    })();
  }, []);

  // ---------- API keys ----------

  const addKey = useCallback(
    async (raw: string, label: string) => {
      const key = cleanKey(raw);
      const det = detectProvider(key);
      const cipher = await encryptSecret(key);
      const rec: ApiKeyRecord = {
        id: newId(),
        label: (label || '').trim().slice(0, 40) || det.provider.name + ' key',
        hint: '••••••••' + key.slice(-4),
        provider: det.provider.id,
        model: det.provider.models[0],
        cipher,
        enabled: true,
        createdAt: Date.now(),
      };
      await dbPut('keys', rec);
      setKeys((prev) => [...prev, rec]);
      if (!settingsRef.current.activeKeyId) await saveSettings({ ...settingsRef.current, activeKeyId: rec.id, useLocal: false });
      return rec;
    },
    [saveSettings],
  );

  const testKeyRecord = useCallback(async (id: string, silent = false) => {
    const rec = keys.find((k) => k.id === id) ?? (await dbGet<ApiKeyRecord>('keys', id));
    if (!rec) return 'Key not found.';
    try {
      const plain = await decryptSecret(rec.cipher);
      const msg = await testKey(rec.provider, plain);
      const next = { ...rec, lastTestedAt: Date.now(), lastTestOk: true, lastTestMessage: msg };
      await dbPut('keys', next);
      setKeys((p) => p.map((k) => (k.id === id ? next : k)));
      if (!silent) toast(msg, 'ok');
      return msg;
    } catch (e) {
      const msg = (e as Error)?.message || 'Test failed.';
      const next = { ...rec, lastTestedAt: Date.now(), lastTestOk: false, lastTestMessage: msg };
      await dbPut('keys', next).catch(() => undefined);
      setKeys((p) => p.map((k) => (k.id === id ? next : k)));
      if (!silent) toast(msg, 'err');
      throw new Error(msg);
    }
  }, [keys, toast]);

  const toggleKey = useCallback(async (id: string) => {
    const rec = keys.find((k) => k.id === id);
    if (!rec) return;
    const next = { ...rec, enabled: !rec.enabled };
    await dbPut('keys', next);
    setKeys((p) => p.map((k) => (k.id === id ? next : k)));
  }, [keys]);

  const removeKey = useCallback(async (id: string) => {
    await dbDel('keys', id);
    setKeys((p) => p.filter((k) => k.id !== id));
    let st = settingsRef.current;
    if (st.activeKeyId === id) {
      const rest = keys.filter((k) => k.id !== id && k.enabled);
      st = { ...st, activeKeyId: rest[0]?.id ?? null };
      await saveSettings(st);
    }
  }, [keys, saveSettings]);

  const setKeyModel = useCallback(async (id: string, model: string) => {
    const rec = keys.find((k) => k.id === id);
    if (!rec) return;
    const next = { ...rec, model };
    await dbPut('keys', next);
    setKeys((p) => p.map((k) => (k.id === id ? next : k)));
  }, [keys]);

  const useKey = useCallback(async (id: string) => {
    await saveSettings({ ...settingsRef.current, activeKeyId: id, useLocal: false });
  }, [saveSettings]);

  // ---------- Chats ----------

  const activeChat = useMemo(() => chats.find((c) => c.id === activeChatId) ?? null, [chats, activeChatId]);

  const persistChat = useCallback(async (chat: ChatRecord) => {
    await dbPut('chats', chat);
  }, []);

  const putChatState = useCallback((next: ChatRecord) => {
    chatsRef.current = [next, ...chatsRef.current.filter((c) => c.id !== next.id)].sort((a, b) => b.updatedAt - a.updatedAt);
    setChats(chatsRef.current);
  }, []);

  const addChat = useCallback(async () => {
    const chat: ChatRecord = { id: newId(), title: 'New chat', createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    await persistChat(chat);
    chatsRef.current = [chat, ...chatsRef.current];
    setChats((p) => [chat, ...p]);
    setActiveChatId(chat.id);
    return chat;
  }, [persistChat]);

  const deleteChat = useCallback(async (id: string) => {
    await dbDel('chats', id);
    chatsRef.current = chatsRef.current.filter((c) => c.id !== id);
    setChats((p) => p.filter((c) => c.id !== id));
    setActiveChatId((cur) => (cur === id ? null : cur));
  }, []);

  const renameChat = useCallback(async (id: string, rawTitle: string) => {
    const chat = chatsRef.current.find((c) => c.id === id);
    if (!chat) return;
    const title = rawTitle.trim().replace(/\s+/g, ' ').slice(0, 60) || 'New chat';
    const next: ChatRecord = { ...chat, title, updatedAt: Date.now() };
    await dbPut('chats', next);
    putChatState(next);
  }, [putChatState]);

  /** All chats as a JSON string for backup / move to another device. No keys are included. */
  const exportChats = useCallback(() => {
    const clean = chatsRef.current.map((c) => ({
      id: c.id,
      title: c.title,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      messages: c.messages.filter((m) => !m.streaming && typeof m.content === 'string').map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content.slice(0, 20000), ts: Number(m.ts) || Date.now(), via: m.via, error: !!m.error })),
    }));
    return JSON.stringify({ app: 'ultron', format: 1, exportedAt: new Date().toISOString(), chats: clean }, null, 2);
  }, []);

  /** Import chats from an export file. Every field is validated and clamped; unknown data is skipped. */
  const importChats = useCallback(async (raw: string) => {
    let parsed: any;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('That file is not valid JSON.');
    }
    const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.chats) ? parsed.chats : null;
    if (!list) throw new Error('No chats found in that file.');
    if (list.length > 500) throw new Error('Too many chats in one file (limit 500).');
    const existing = new Set(chatsRef.current.map((c) => c.id));
    const added: ChatRecord[] = [];
    for (const item of list) {
      if (!item || typeof item !== 'object' || !Array.isArray(item.messages)) continue;
      const msgs: ChatMsg[] = [];
      for (const m of item.messages.slice(0, 2000)) {
        if (!m || typeof m !== 'object') continue;
        const role = m.role === 'assistant' ? 'assistant' : 'user';
        const content = typeof m.content === 'string' ? m.content.slice(0, 20000) : '';
        if (!content) continue;
        msgs.push({ role, content, ts: Number(m.ts) || Date.now(), via: typeof m.via === 'string' ? m.via.slice(0, 80) : undefined, error: m.error === true });
      }
      if (!msgs.length) continue;
      let id = typeof item.id === 'string' && /^[a-zA-Z0-9_-]{4,40}$/.test(item.id) ? item.id : newId();
      if (existing.has(id)) id = newId();
      existing.add(id);
      const now = Date.now();
      added.push({
        id,
        title: (typeof item.title === 'string' ? item.title.trim().replace(/\s+/g, ' ').slice(0, 60) : '') || msgs[0].content.replace(/\s+/g, ' ').slice(0, 42) || 'Imported chat',
        createdAt: Number(item.createdAt) || now,
        updatedAt: Number(item.updatedAt) || now,
        messages: msgs,
      });
    }
    if (!added.length) throw new Error('No usable chats found in that file.');
    for (const c of added) await dbPut('chats', c);
    chatsRef.current = [...added, ...chatsRef.current].sort((a, b) => b.updatedAt - a.updatedAt);
    setChats(chatsRef.current);
    return added.length;
  }, []);

  const updateChat = useCallback(async (chat: ChatRecord) => {
    const next = { ...chat, updatedAt: Date.now() };
    await persistChat(next);
    putChatState(next);
  }, [persistChat, putChatState]);

  const clearChat = useCallback(async () => {
    if (!activeChat) return;
    await updateChat({ ...activeChat, messages: [] });
  }, [activeChat, updateChat]);

  // ---------- Rename ----------

  const rename = useCallback(async (raw: string) => {
    const v = validateName(raw);
    if (!v.ok) {
      toast(v.error, 'err');
      return false;
    }
    await saveSettings({ ...settingsRef.current, appName: v.name });
    return true;
  }, [saveSettings, toast]);

  // ---------- Send ----------

  const pushAssistant = useCallback(async (chatId: string, msg: ChatMsg) => {
    const cur = chatsRef.current.find((c) => c.id === chatId) ?? (await dbGet<ChatRecord>('chats', chatId));
    if (!cur) return;
    const next: ChatRecord = { ...cur, messages: [...cur.messages, msg], updatedAt: Date.now() };
    putChatState(next);
    await persistChat(next);
  }, [persistChat, putChatState]);

  /** Run one model turn: stream the reply into a visible bubble, persist it, handle stop and errors. */
  const runReply = useCallback(
    async (chatId: string, baseChat: ChatRecord) => {
      setChatBusy(true);
      setStreamingChatId(chatId);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const st = settingsRef.current;
      const localModel = st.useLocal && st.activeLocalModelId ? getCatalogModel(st.activeLocalModelId) : undefined;
      const active = keys.find((k) => k.id === st.activeKeyId && k.enabled) ?? keys.find((k) => k.enabled);
      const provider: Provider | undefined = active ? getProvider(active.provider) : undefined;

      let working: ChatRecord = {
        ...baseChat,
        updatedAt: Date.now(),
        messages: [
          ...baseChat.messages,
          {
            role: 'assistant',
            content: '',
            ts: Date.now(),
            streaming: true,
            via: localModel ? 'local:' + localModel.name : active && provider ? `${provider.name} · ${active.model}` : undefined,
          },
        ],
      };
      const show = () => {
        chatsRef.current = [working, ...chatsRef.current.filter((c) => c.id !== chatId)].sort((a, b) => b.updatedAt - a.updatedAt);
        setChats(chatsRef.current);
      };
      show();

      const setAssistant = (content: string) => {
        const last = working.messages.length - 1;
        working = { ...working, updatedAt: Date.now(), messages: working.messages.map((m, i) => (i === last ? { ...m, content } : m)) };
        show();
      };

      const finish = async (content: string, error = false, viaTag?: string) => {
        const last = working.messages.length - 1;
        const prev = working.messages[last];
        const msg: ChatMsg = { role: 'assistant', content: content || '(empty)', ts: prev.ts, error, streaming: false, via: viaTag ?? prev.via };
        working = { ...working, updatedAt: Date.now(), messages: working.messages.map((m, i) => (i === last ? msg : m)) };
        show();
        await persistChat(working);
        if (!error && settingsRef.current.speakAnswers) speakText(content);
      };

      try {
        if (!localModel) {
          if (!active) {
            await finish('No API key is active. Open API Center to add a key, or download a local model in Local Brain.', true);
            return;
          }
          if (!provider) {
            await finish('This key has an unknown provider.', true);
            return;
          }
        }
        const history: ChatMsg[] = baseChat.messages.slice(-16).map((m) => ({ ...m }));
        const sys = `You are ${st.appName}, a private assistant on the user's own device. Be clear and direct. Use short Markdown when it helps.`;
        const msgs: ChatMessage[] = [{ role: 'system', content: sys }, ...history.map((m) => ({ role: m.role, content: m.content }) as ChatMessage)];
        if (localModel) {
          const answer = await generateLocal(localModel.id, msgs, { maxTokens: 512, signal: ctrl.signal });
          setAssistant(answer || '...');
          await finish(answer || '(empty)', false, 'local:' + localModel.name);
        } else {
          const plain = await decryptSecret(active!.cipher);
          const tag = `${provider!.name} · ${active!.model}`;
          let acc = '';
          const answer = await chatWithProvider(active!.provider, active!.model, plain, msgs, {
            signal: ctrl.signal,
            maxTokens: 1024,
            onDelta: (d) => {
              acc += d;
              setAssistant(acc);
            },
          });
          await finish(answer || acc, false, tag);
        }
      } catch (e) {
        const partial = working.messages[working.messages.length - 1].content;
        const msg = (e as Error)?.message || 'Something went wrong.';
        if (partial.trim() && (msg === 'Stopped.' || ctrl.signal.aborted)) {
          await finish(partial, false);
        } else if (partial.trim()) {
          await finish(partial + '\n\n[stopped: ' + msg + ']', false);
        } else {
          await finish(msg, true);
        }
      } finally {
        setChatBusy(false);
        setStreamingChatId(null);
        abortRef.current = null;
      }
    },
    [keys, persistChat],
  );

  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || chatBusy) return;
      let chat = activeChat;
      if (!chat) chat = await addChat();
      const chatId = chat.id;
      const userMsg: ChatMsg = { role: 'user', content: text, ts: Date.now() };
      const baseChat: ChatRecord = { ...chat, title: chat.messages.length === 0 ? text.replace(/\s+/g, ' ').slice(0, 42) : chat.title, messages: [...chat.messages, userMsg], updatedAt: Date.now() };
      await updateChat(baseChat);

      const reply = async (content: string, error = false, viaTag?: string) => {
        await pushAssistant(chatId, { role: 'assistant', content, ts: Date.now(), error, via: viaTag });
      };

      // Local commands and local rename intent.
      if (text.startsWith('/')) {
        const [cmd] = text.split(/\s+/);
        const arg = text.slice(cmd.length).trim();
        if (cmd === '/help') return reply(s.cmdHelp);
        if (cmd === '/clear' || cmd === '/reset') {
          await updateChat({ ...baseChat, messages: [] });
          toast(s.cmdCleared, 'ok');
          return;
        }
        if (cmd === '/time' || cmd === '/date') return reply(nowText());
        if (cmd === '/calc') {
          try {
            return reply(`${arg} = ${calc(arg)}`);
          } catch (e) {
            return reply((e as Error).message, true);
          }
        }
        if (cmd === '/search') {
          if (!arg) return reply('Use: /search your question', true);
          try {
            const outcome = await searchWeb(arg);
            const lines = outcome.results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.snippet}\n   ${r.url}`).join('\n\n');
            const step = `Searched the web for: ${arg}\n${outcome.note}\n\n${lines || 'No results.'}`;
            await pushAssistant(chatId, { role: 'assistant', content: step, ts: Date.now(), via: 'web search' });
            const baseWithResults: ChatRecord = { ...baseChat, messages: [...baseChat.messages, { role: 'assistant', content: step, ts: Date.now(), via: 'web search' }], updatedAt: Date.now() };
            return runReply(chatId, baseWithResults);
          } catch (e) {
            return reply((e as Error).message, true);
          }
        }
        if (cmd === '/export') {
          return reply(s.cmdExportInfo, false);
        }
        if (cmd === '/rename') {
          const intent = parseRenameIntent('rename ' + arg, settingsRef.current.appName);
          if (intent) {
            const v = validateName(intent);
            if (!v.ok) return reply('Rename failed: ' + v.error, true);
            await saveSettings({ ...settingsRef.current, appName: v.name });
            return reply(`My name is now ${v.name}.`);
          }
          return reply('Use: /rename ' + settingsRef.current.appName + ' to NewName', true);
        }
        return reply(s.cmdUnknown + ' ' + s.cmdHelp, true);
      }
      const wanted = parseRenameIntent(text, settingsRef.current.appName);
      if (wanted) {
        const v = validateName(wanted);
        if (v.ok) {
          await saveSettings({ ...settingsRef.current, appName: v.name });
          return reply(`Done. My name is now ${v.name}. Every button and label has changed.`);
        }
        return reply('I cannot use that name. ' + v.error, true);
      }

      await runReply(chatId, baseChat);
    },
    [activeChat, addChat, chatBusy, pushAssistant, runReply, saveSettings, s, toast, updateChat],
  );

  /** Remove the last assistant reply and answer the last user message again. */
  const regenerate = useCallback(async () => {
    if (chatBusy || !activeChat) return;
    const msgs = activeChat.messages;
    let idx = -1;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        idx = i;
        break;
      }
    }
    if (idx < 0) return;
    const baseChat: ChatRecord = { ...activeChat, messages: msgs.slice(0, idx + 1), updatedAt: Date.now() };
    await updateChat(baseChat);
    await runReply(activeChat.id, baseChat);
  }, [activeChat, chatBusy, runReply, updateChat]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    stopTts();
  }, []);

  // ---------- Local models ----------

  const setModelBusy = (id: string, v: boolean) => setBusy((p) => ({ ...p, [id]: v }));

  const downloadModel = useCallback(async (model: CatalogModel) => {
    if (busy[model.id]) return;
    setModelBusy(model.id, true);
    setModelErrors((e) => ({ ...e, [model.id]: '' }));
    setProgress((p) => ({ ...p, [model.id]: { loaded: 0, total: model.sizeBytes } }));
    let ctrl: AbortController | null = null;
    try {
      const { downloadModel: dl } = await import('./llama');
      ctrl = new AbortController();
      abortRef.current = ctrl;
      await dl(
        model,
        (p) => setProgress((prev) => ({ ...prev, [model.id]: { loaded: p.loaded, total: p.total || model.sizeBytes } })),
        ctrl.signal,
      );
      const st: ModelState = { id: model.id, downloaded: true, bytes: model.sizeBytes, downloadedAt: Date.now() };
      await dbPut('models', st);
      setInstalled((p) => ({ ...p, [model.id]: st }));
      toast(model.name + ' downloaded.', 'ok');
    } catch (e) {
      const msg = (e as Error).message || 'Download failed.';
      setModelErrors((er) => ({ ...er, [model.id]: msg }));
      toast(msg, 'err');
    } finally {
      setModelBusy(model.id, false);
      setProgress((p) => ({ ...p, [model.id]: undefined }));
    }
  }, [busy, toast]);

  const cancelDownload = useCallback((model: CatalogModel) => {
    abortRef.current?.abort();
    void model;
  }, []);

  const removeModel = useCallback(async (model: CatalogModel) => {
    try {
      await deleteLocalModel(model);
      await dbDel('models', model.id);
      setInstalled((p) => {
        const n = { ...p };
        delete n[model.id];
        return n;
      });
      if (settingsRef.current.activeLocalModelId === model.id) {
        await saveSettings({ ...settingsRef.current, activeLocalModelId: null, useLocal: false });
      }
      toast(model.name + ' removed from this device.', 'ok');
    } catch (e) {
      toast('Could not delete: ' + ((e as Error).message || 'unknown error'), 'err');
    }
  }, [saveSettings, toast]);

  const useLocalModel = useCallback(async (model: CatalogModel) => {
    if (busy[model.id]) return;
    setModelBusy(model.id, true);
    setModelErrors((e) => ({ ...e, [model.id]: '' }));
    try {
      await loadModel(model, device, (p) => setProgress((prev) => ({ ...prev, [model.id]: { loaded: p.loaded, total: p.total || model.sizeBytes } })));
      await saveSettings({ ...settingsRef.current, activeLocalModelId: model.id, useLocal: true });
      toast(model.name + ' is loaded. Chat will use it now.', 'ok');
    } catch (e) {
      const msg = (e as Error).message || 'Could not load the model.';
      setModelErrors((er) => ({ ...er, [model.id]: msg }));
      toast(msg, 'err');
    } finally {
      setModelBusy(model.id, false);
      setProgress((p) => ({ ...p, [model.id]: undefined }));
    }
  }, [busy, device, saveSettings, toast]);

  const runModelTest = useCallback(async (model: CatalogModel) => {
    if (busy[model.id]) return '';
    setModelBusy(model.id, true);
    setModelErrors((e) => ({ ...e, [model.id]: '' }));
    try {
      await loadModel(model, device, (p) => setProgress((prev) => ({ ...prev, [model.id]: { loaded: p.loaded, total: p.total || model.sizeBytes } })));
      await saveSettings({ ...settingsRef.current, activeLocalModelId: model.id, useLocal: true });
      const out = await generateLocal(model.id, [
        { role: 'system', content: 'You are a helpful assistant. Answer in one short sentence.' },
        { role: 'user', content: 'Say hello.' },
      ], { maxTokens: 48, temperature: 0.4 });
      return out || '(empty answer)';
    } catch (e) {
      const msg = (e as Error).message || 'Model test failed.';
      setModelErrors((er) => ({ ...er, [model.id]: msg }));
      toast(msg, 'err');
      return '';
    } finally {
      setModelBusy(model.id, false);
      setProgress((p) => ({ ...p, [model.id]: undefined }));
    }
  }, [busy, device, saveSettings, toast]);

  // ---------- Avatar / wipe ----------

  const setAvatar = useCallback(async (dataUrl: string | undefined) => {
    await saveSettings({ ...settingsRef.current, avatarDataUrl: dataUrl });
  }, [saveSettings]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    await saveSettings({ ...settingsRef.current, ...patch });
  }, [saveSettings]);

  const wipe = useCallback(async () => {
    abortRef.current?.abort();
    try {
      await unloadModel();
    } catch {
      /* ignore */
    }
    await wipeAll();
    resetCryptoCache();
    try {
      localStorage.clear();
      sessionStorage.clear();
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      /* ignore */
    }
    window.location.reload();
  }, []);

  // ---------- App lock (optional PIN) ----------

  const unlock = useCallback(async (pin: string) => {
    const st = settingsRef.current;
    if (!st.pinHash || !st.pinSalt) {
      setLocked(false);
      return true;
    }
    const ok = await verifyPin(pin, st.pinSalt, st.pinHash);
    if (ok) setLocked(false);
    return ok;
  }, []);

  const lockNow = useCallback(() => {
    if (settingsRef.current.pinHash) setLocked(true);
  }, []);

  const setPin = useCallback(async (pin: string | null) => {
    const st = settingsRef.current;
    if (!pin) {
      const { pinHash: _h, pinSalt: _s, ...rest } = st;
      await saveSettings(rest as AppSettings);
      return;
    }
    const salt = newSalt();
    const hash = await hashPin(pin, salt);
    await saveSettings({ ...st, pinHash: hash, pinSalt: salt });
  }, [saveSettings]);

  const value: StoreValue = {
    ready,
    settings,
    s,
    keys,
    chats,
    activeChatId,
    activeChat,
    screen,
    device,
    engine,
    installed,
    progress,
    busy,
    modelErrors,
    chatBusy,
    streamingChatId,
    toasts,
    setScreen,
    setActiveChatId,
    toast,
    addKey,
    testKeyRecord,
    toggleKey,
    removeKey,
    setKeyModel,
    useKey,
    addChat,
    deleteChat,
    clearChat,
    renameChat,
    regenerate,
    exportChats,
    importChats,
    rename,
    sendMessage,
    stop,
    downloadModel,
    cancelDownload,
    removeModel,
    useLocalModel,
    runModelTest,
    setAvatar,
    updateSettings,
    wipe,
    locked,
    unlock,
    lockNow,
    setPin,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useIsPhone(): boolean {
  const { device } = useStore();
  return isPhonePlatform(device.platform);
}
