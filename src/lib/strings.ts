// One central strings map. Every visible label comes from makeStrings(appName).
// Rename the assistant and every button, tab and label changes at once.

export const DEFAULT_APP_NAME = 'Ultron';
export const MAX_NAME_LEN = 24;

export function makeStrings(name: string) {
  const n = name || DEFAULT_APP_NAME;
  return {
    appName: n,
    tagline: 'Your private assistant. Keys and models stay on this device.',
    navChat: 'Chat',
    navKeys: 'API Center',
    navModels: 'Local Brain',
    navRename: 'Rename',
    navSettings: 'Settings',
    navStart: 'Start',
    homeGreeting: `Hello. I am ${n}.`,
    homeSub: 'No account. No sign-in. No tracking.',
    homeStartChat: 'Start a chat',
    homeAddKey: 'Add an API key',
    homeLocalModel: 'Download a local model',
    homeReady: 'Ready',
    homeNoKey: 'No API key yet',
    homeNoModel: 'No local model yet',
    chatTitle: 'Chat',
    chatNew: 'New chat',
    chatEmptyTitle: `Talk to ${n}`,
    chatEmptyBody: 'Type a message. Use an API key or a local model. Try "/help" for commands.',
    chatPlaceholder: `Message ${n}...`,
    chatSend: 'Send',
    chatStop: 'Stop',
    chatThinking: `${n} is thinking`,
    chatNoChatter: 'No chat selected. Start a new chat.',
    chatDelete: 'Delete chat',
    chatHistory: 'History',
    chatNoHistory: 'No chats yet.',
    chatLocalBadge: 'Local model',
    chatClear: 'Clear chat',
    keysTitle: 'API Center',
    keysSub: 'Keys are encrypted on this device. The provider is detected from the key itself.',
    keysAddTitle: 'Add a key',
    keysLabel: 'Name this key',
    keysLabelPlaceholder: 'e.g. My OpenAI key',
    keysKey: 'API key',
    keysKeyPlaceholder: 'Paste the key here',
    keysDetect: 'Detect and add',
    keysDetecting: 'Reading key format...',
    keysAdd: 'Add key',
    keysList: 'Your keys',
    keysEmpty: 'No keys yet. Paste a key above to start.',
    keysProvider: 'Provider',
    keysModel: 'Model',
    keysTest: 'Test',
    keysTesting: 'Testing...',
    keysTestOk: 'Key works',
    keysEnable: 'Enabled',
    keysDisable: 'Disabled',
    keysRemove: 'Remove',
    keysRemoveConfirm: 'Remove this key from the device?',
    keysEnabled: 'On',
    keysDisabled: 'Off',
    keysActive: 'Active key',
    keysUse: 'Use in chat',
    keysMaskedNote: 'Full key is hidden. It is stored encrypted (AES-GCM) and never shown again.',
    modelsTitle: 'Local Brain',
    modelsSub: 'Download a GGUF model inside the app and run it on this device. No outside downloads.',
    modelsDevice: 'This device',
    modelsRam: 'RAM',
    modelsCores: 'CPU cores',
    modelsPlatform: 'Platform',
    modelsArch: 'Architecture',
    modelsRecommended: 'Recommended for this device',
    modelsCatalog: 'Model catalog',
    modelsDownload: 'Download',
    modelsDownloading: 'Downloading',
    modelsLoading: 'Loading',
    modelsLoaded: 'Loaded',
    modelsRun: 'Load and use',
    modelsDelete: 'Delete',
    modelsDeleteConfirm: 'Delete this model file from the device?',
    modelsInstalled: 'On device',
    modelsFitGreat: 'Fits this device well',
    modelsFitSlow: 'May be slow on this device',
    modelsFitTooBig: 'Too big for this device',
    modelsSize: 'Size',
    modelsParams: 'Size class',
    modelsTestPrompt: 'Say hello in one short sentence.',
    modelsRunTest: 'Run test prompt',
    modelsRunning: 'Running...',
    modelsEngine: 'Engine',
    modelsEngineWeb: 'llama.cpp WebAssembly (browser)',
    modelsEngineNative: 'llama.cpp native (device)',
    modelsEngineMissing: 'Native engine not available',
    modelsProgress: 'Progress',
    modelsCancel: 'Cancel',
    modelsError: 'Model failed',
    modelsNeedWasm: 'Local models in a browser need WebAssembly. This browser does not support it.',
    modelsFree: 'Free from Hugging Face',
    modelsLicense: 'License',
    modelsActive: 'Active local model',
    modelsSetActive: 'Set active',
    modelsSelect: 'Use local model in chat',
    renameTitle: 'Rename assistant',
    renameSub: 'Give a new name. Every button, tab and label changes with it. You can also type "rename Ultron to Nova" in chat.',
    renameLabel: 'New name',
    renamePlaceholder: 'e.g. Nova',
    renameSave: 'Save name',
    renameReset: 'Reset to Ultron',
    renamePreview: 'Preview',
    renameSaved: 'Name saved.',
    renameInvalid: `Use 2 to ${MAX_NAME_LEN} letters, numbers, spaces, - or _ only.`,
    settingsTitle: 'Settings',
    settingsSub: 'Everything is local to this device.',
    settingsAvatar: 'Assistant avatar',
    settingsAvatarNote: 'Clean slot for your marble image. Until then a small orb is shown.',
    settingsAvatarPick: 'Choose image',
    settingsAvatarClear: 'Remove image',
    settingsSecurity: 'Security',
    settingsSecurityNote: 'Keys are encrypted at rest with AES-GCM 256. Keys are sent only to the provider that owns them. No analytics, no telemetry, no remote logging.',
    settingsStorage: 'Storage on this device',
    settingsStorageNote: 'Chats, keys, settings and downloaded models live in this device only. Uninstall wipes them. Reinstall starts fresh.',
    settingsWipe: 'Wipe all data',
    settingsWipeConfirm: 'This deletes every key, chat, setting and downloaded model on this device. Type "WIPE" to continue.',
    settingsWipeDone: 'All data wiped. Reloading...',
    settingsLang: 'Language',
    settingsVersion: 'Version',
    toolsTitle: 'Tools',
    toolsTime: 'Time and date',
    toolsCalc: 'Calculator',
    cmdHelp: 'Commands: /help, /rename Ultron to Nova, /clear, /time, /calc 2+2.',
    cmdUnknown: 'I do not know that command.',
    cmdCleared: 'Chat cleared.',
    commonClose: 'Close',
    commonBack: 'Back',
    commonSave: 'Save',
    commonCancel: 'Cancel',
    commonRetry: 'Retry',
    commonOk: 'OK',
    commonCopied: 'Copied.',
    commonYou: 'You',
    commonNetworkError: 'Network error.',
    commonLocalOnly: 'Local',
  };
}

export type Strings = ReturnType<typeof makeStrings>;

export function validateName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > MAX_NAME_LEN) return { ok: false, error: `Use 2 to ${MAX_NAME_LEN} characters.` };
  if (!/^[\p{L}\p{N} _-]+$/u.test(name)) return { ok: false, error: 'Use letters, numbers, spaces, - or _ only.' };
  return { ok: true, name };
}

/** Finds a rename command in free text. Returns the new name or null. */
export function parseRenameIntent(text: string, currentName: string): string | null {
  const t = text.trim().replace(/[.!?]+$/g, '');
  const cur = currentName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`^(?:please\\s+)?rename\\s+(?:${cur}|yourself|you|the\\s+assistant|assistant|ultron)\\s+to\\s+(.+)$`, 'i'),
    new RegExp(`^(?:please\\s+)?rename\\s+(?:to\\s+)?(.+)$`, 'i'),
    new RegExp(`^(?:please\\s+)?(?:change|set)\\s+your\\s+name\\s+to\\s+(.+)$`, 'i'),
    new RegExp(`^(?:please\\s+)?call\\s+yourself\\s+(.+)$`, 'i'),
    new RegExp(`^your\\s+new\\s+name\\s+is\\s+(.+)$`, 'i'),
  ];
  for (const re of patterns) {
    const m = t.match(re);
    if (m?.[1]) {
      const cand = m[1].trim().replace(/^["']|["']$/g, '');
      if (cand && cand.toLowerCase() !== currentName.toLowerCase()) return cand;
    }
  }
  return null;
}
