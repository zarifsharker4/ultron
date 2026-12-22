import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { storageEstimate } from '../lib/db';
import { Avatar } from '../components/Avatar';
import { formatBytes } from '../lib/models';
import { isNativeApp, accessibilityEnabled, canDrawOverlays, openAccessibilitySettings, openOverlaySettings } from '../lib/nativeScreen';

const VERSION = '2.1.0';
const REPO = 'zarifsharker4/ultron';

function cmpVer(a: string, b: string): number {
  const x = a.split('.').map((n) => parseInt(n, 10) || 0);
  const y = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  }
  return 0;
}

interface UpdateState {
  state: 'idle' | 'busy' | 'done' | 'err';
  latest?: string;
  url?: string;
  newer?: boolean;
  note?: string;
}

export default function SettingsScreen() {
  const st = useStore();
  const { s, settings, device, engine, keys, chats, installed } = st;
  const [usage, setUsage] = useState({ usage: 0, quota: 0 });
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeWord, setWipeWord] = useState('');
  const [avatarErr, setAvatarErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [upd, setUpd] = useState<UpdateState>({ state: 'idle' });
  const [pin1, setPin1] = useState('');
  const [pin2, setPin2] = useState('');
  const [pinErr, setPinErr] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  const pinOn = !!settings.pinHash;
  const [accessOn, setAccessOn] = useState<boolean | null>(null);
  const [overlayOn, setOverlayOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!isNativeApp()) return;
    void accessibilityEnabled().then(setAccessOn).catch(() => setAccessOn(false));
    void canDrawOverlays().then(setOverlayOn).catch(() => setOverlayOn(false));
  }, []);

  const onExportChats = () => {
    try {
      const blob = new Blob([st.exportChats()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ultron-chats-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
      st.toast(s.chatsExported, 'ok');
    } catch {
      st.toast('Export failed.', 'err');
    }
  };

  const checkUpdates = async () => {
    setUpd({ state: 'busy' });
    try {
      const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=20`, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('GitHub returned HTTP ' + res.status);
      const rels = (await res.json()) as Array<{ tag_name?: string; name?: string; body?: string; assets?: Array<{ name: string; browser_download_url: string }> }>;
      const apkRel = Array.isArray(rels) ? rels.find((r) => Array.isArray(r.assets) && r.assets.some((a) => /\.apk$/i.test(a.name))) : undefined;
      if (!apkRel) throw new Error('No APK asset in the latest releases yet.');
      const asset = (apkRel.assets || []).find((a) => /\.apk$/i.test(a.name))!;
      const text = `${apkRel.name || ''} ${apkRel.body || ''}`;
      const m = text.match(/v?(\d+\.\d+\.\d+)/);
      const latest = m ? m[1] : apkRel.tag_name || 'latest';
      const newer = m ? cmpVer(m[1], VERSION) > 0 : false;
      setUpd({ state: 'done', latest, url: asset.browser_download_url, newer });
    } catch (e) {
      setUpd({ state: 'err', note: (e as Error)?.message || 'network error' });
    }
  };

  const savePin = async () => {
    if (!/^\d{4,8}$/.test(pin1) || pin1 !== pin2) {
      setPinErr(s.lockPinBad);
      return;
    }
    setPinErr('');
    await st.setPin(pin1);
    setPin1('');
    setPin2('');
    st.toast(s.lockPinOn, 'ok');
  };

  const removePin = async () => {
    await st.setPin(null);
    setPinErr('');
    st.toast(s.lockPinOff, 'ok');
  };

  useEffect(() => {
    storageEstimate().then(setUsage);
  }, [st.screen, keys.length, chats.length, installed]);

  const onPickAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setAvatarErr('');
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setAvatarErr('Use a PNG, JPEG or WebP image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setAvatarErr('Image is larger than 4 MB. Pick a smaller one.');
      return;
    }
    try {
      const dataUrl = await fileToSquareDataUrl(file, 256);
      await st.setAvatar(dataUrl);
      st.toast('Avatar saved on this device.', 'ok');
    } catch {
      setAvatarErr('Could not read that image.');
    }
  };

  const modelCount = Object.values(installed).filter((m) => m.downloaded).length;

  const [featureQuery, setFeatureQuery] = useState('');
  const featureList = [
    { name: 'Chat', desc: 'Send, stop, retry and copy messages.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'API Center', desc: 'Add, test, enable and remove API keys.', action: () => st.setScreen('keys'), label: 'Open' },
    { name: 'Local Brain', desc: 'Download and run local GGUF models.', action: () => st.setScreen('models'), label: 'Open' },
    { name: 'Rename assistant', desc: 'Change the assistant name everywhere.', action: () => st.setScreen('rename'), label: 'Open' },
    { name: 'Streaming replies', desc: 'Token-by-token answers with stop and retry.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Safe Markdown', desc: 'Bold, lists, code blocks and links without raw HTML.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Chat search', desc: 'Search chat titles and message text.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Chat export and import', desc: 'Backup chats as JSON. Keys are never included.', action: () => window.scrollTo(0, document.body.scrollHeight), label: 'Below' },
    { name: 'Web search tool', desc: 'Use /search question in chat (no API key).', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Screen capture (web)', desc: 'Share a tab or screen where the browser allows it.', action: () => st.toast('Use your browser share prompt when asked.', 'info'), label: 'Note' },
    { name: 'Voice input', desc: 'Use the browser microphone button in chat if available.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Model download', desc: 'Download, pause, resume and delete models.', action: () => st.setScreen('models'), label: 'Open' },
    { name: 'Updates', desc: 'Check the latest GitHub release.', action: () => window.scrollTo(0, document.body.scrollHeight), label: 'Below' },
    { name: 'App lock (PIN)', desc: 'Optional PIN lock, off by default.', action: () => window.scrollTo(0, document.body.scrollHeight), label: 'Below' },
    { name: 'Wipe data', desc: 'Delete everything on this device.', action: () => window.scrollTo(0, document.body.scrollHeight), label: 'Below' },
    { name: 'Crash recovery', desc: 'Boot error screen and React error boundary.', action: () => st.toast('Built in. No setup needed.', 'info'), label: 'Built in' },
    { name: 'Privacy', desc: 'No account, no telemetry, keys encrypted at rest.', action: () => st.toast('No account is used.', 'info'), label: 'Built in' },
    { name: 'Voice output', desc: 'Speak assistant answers aloud when enabled.', action: () => window.scrollTo(0, document.body.scrollHeight), label: 'Below' },
    { name: 'Security Lab', desc: 'Diagnostic tools for your own device, network and apps.', action: () => st.setScreen('security'), label: 'Open' },
    { name: 'Screen tools', desc: 'Browser screen share now; Android adds screen reading and control.', action: () => st.setScreen('chat'), label: 'Open' },
    { name: 'Floating widget', desc: 'Android only: movable bubble shows live progress over other apps.', action: () => st.toast('Available in the Android app.', 'info'), label: 'Android' },
    { name: 'Sensitive action guard', desc: 'Stops and asks before payments, passwords, deletion and sharing.', action: () => st.setScreen('security'), label: 'Open' },
  ];
  const featureFiltered = featureQuery.trim()
    ? featureList.filter((f) => (f.name + ' ' + f.desc).toLowerCase().includes(featureQuery.trim().toLowerCase()))
    : featureList;

  return (
    <div className="screen settings-screen">
      <section className="card">
        <h2>Feature list</h2>
        <p className="muted small">Every feature in the app. Search to find one fast.</p>
        <input value={featureQuery} onChange={(e) => setFeatureQuery(e.target.value)} placeholder="Search features..." aria-label="Search features" autoComplete="off" />
        <div className="feature-list" style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {featureFiltered.map((f) => (
            <div key={f.name} className="feature-row" style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', border: '1px solid var(--line-soft)', padding: '8px 10px' }}>
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontSize: '0.82rem' }}>{f.name}</strong>
                <p className="muted small" style={{ margin: 0 }}>{f.desc}</p>
              </div>
              <button className="btn small" onClick={f.action}>{f.label}</button>
            </div>
          ))}
          {featureFiltered.length === 0 && <p className="muted small">No feature matches.</p>}
        </div>
      </section>

      <section className="card">
        <h2>{s.settingsAvatar}</h2>
        <div className="avatar-row">
          <Avatar dataUrl={settings.avatarDataUrl} size={72} />
          <div>
            <p className="muted small">{s.settingsAvatarNote}</p>
            <div className="row-actions">
              <button className="btn small" onClick={() => fileRef.current?.click()}>
                {s.settingsAvatarPick}
              </button>
              {settings.avatarDataUrl && (
                <button className="btn small ghost" onClick={() => st.setAvatar(undefined)}>
                  {s.settingsAvatarClear}
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={onPickAvatar} hidden />
            {avatarErr && <div className="error-box">{avatarErr}</div>}
          </div>
        </div>
      </section>

      <section className="card">
        <h2>{s.settingsSecurity}</h2>
        <ul className="plain-list">
          <li>{s.settingsSecurityNote}</li>
          <li>No account, no sign-in, no server sync. This app has no backend.</li>
          <li>Keys, chats and models stay in this device only. One device cannot read another device's data.</li>
          <li>Strict Content-Security-Policy. No telemetry, no analytics, no debug endpoints.</li>
        </ul>
        <div className="stat-grid">
          <div className="stat">
            <span className="muted small">Keys</span>
            <strong>{keys.length}</strong>
          </div>
          <div className="stat">
            <span className="muted small">Chats</span>
            <strong>{chats.length}</strong>
          </div>
          <div className="stat">
            <span className="muted small">Models on device</span>
            <strong>{modelCount}</strong>
          </div>
          <div className="stat">
            <span className="muted small">Engine</span>
            <strong>{engine}</strong>
          </div>
          <div className="stat">
            <span className="muted small">Platform</span>
            <strong>{device.platform}</strong>
          </div>
          <div className="stat">
            <span className="muted small">{s.settingsStorage}</span>
            <strong>{usage.usage ? formatBytes(usage.usage) : 'n/a'}</strong>
          </div>
        </div>
        <p className="muted small">{s.settingsStorageNote}</p>
      </section>

      <section className="card">
        <h2>{s.settingsLang}</h2>
        <p className="muted small">
          English. All labels come from one strings map, so a new language can be added in one file. Your keyboard, date and time follow the device language.
        </p>
        <div className="row-actions">
          <button className="btn small" onClick={() => st.setScreen('rename')}>
            {s.navRename}
          </button>
          <span className="muted small">{s.settingsVersion}: {VERSION}</span>
        </div>
        <details className="shortcuts only-desktop">
          <summary>Keyboard shortcuts</summary>
          <ul className="plain-list">
            <li><kbd>Ctrl/Alt</kbd> + <kbd>1..6</kbd> — switch screen</li>
            <li><kbd>Ctrl</kbd> + <kbd>K</kbd> — new chat</li>
            <li><kbd>Ctrl</kbd> + <kbd>/</kbd> — focus message box</li>
            <li><kbd>Enter</kbd> — send, <kbd>Shift</kbd> + <kbd>Enter</kbd> — new line</li>
            <li><kbd>Esc</kbd> — stop the answer</li>
          </ul>
        </details>
      </section>

      <section className="card chats-card">
        <h2>Chats</h2>
        <p className="muted small">{s.chatsExportNote} {s.chatsImportNote}</p>
        <div className="row-actions">
          <button className="btn small" onClick={onExportChats} disabled={chats.length === 0}>
            {s.chatsExport}
          </button>
          <button className="btn small" onClick={() => importRef.current?.click()}>
            {s.chatsImport}
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              if (f.size > 8 * 1024 * 1024) {
                st.toast('File is larger than 8 MB.', 'err');
                return;
              }
              try {
                const text = await f.text();
                const n = await st.importChats(text);
                st.toast(`${n} ${s.chatsImported}`, 'ok');
              } catch (err) {
                st.toast((err as Error)?.message || 'Import failed.', 'err');
              }
            }}
          />
        </div>
      </section>

      <section className="card">
        <h2>{s.voiceOutputTitle}</h2>
        <p className="muted small">{s.voiceOutputNote}</p>
        <label className="check-row">
          <input
            type="checkbox"
            checked={!!settings.speakAnswers}
            onChange={(e) => void st.updateSettings({ speakAnswers: e.target.checked })}
          />
          <span>Speak answers aloud</span>
        </label>
        {!('speechSynthesis' in window) && <p className="muted small">This browser does not support speech output.</p>}
      </section>

      <section className="card">
        <h2>Screen tools and permissions</h2>
        <p className="muted small">{s.screenToolsNote}</p>
        {isNativeApp() ? (
          <>
            <div className="stat-grid">
              <div className="stat"><span className="muted small">Accessibility</span><strong>{accessOn === null ? 'checking...' : accessOn ? 'On' : 'Off'}</strong></div>
              <div className="stat"><span className="muted small">Overlay</span><strong>{overlayOn === null ? 'checking...' : overlayOn ? 'On' : 'Off'}</strong></div>
            </div>
            <div className="row-actions">
              <button className="btn small" onClick={() => void openAccessibilitySettings()}>Open accessibility settings</button>
              <button className="btn small ghost" onClick={() => void openOverlaySettings()}>Overlay permission</button>
              <button className="btn small ghost" onClick={() => st.setScreen('chat')}>Open screen tools</button>
            </div>
          </>
        ) : (
          <p className="muted small">Browser mode can share a tab or screen with your consent. Full screen reading and control are Android-only.</p>
        )}
      </section>

      <section className="card">
        <h2>Floating widget</h2>
        <p className="muted small">{s.floatingWidgetNote}</p>
        {isNativeApp() ? (
          <p className="muted small">Start, update or stop the widget from Chat &gt; Screen tools. It needs the overlay permission.</p>
        ) : (
          <p className="muted small">Android only. Web, iOS, Windows and Linux show this note instead.</p>
        )}
      </section>

      <section className="card">
        <h2>Sensitive action guard</h2>
        <p className="muted small">{s.sensitiveGuardNote}</p>
        <ul className="simple-list">
          <li>Ultron asks before sending a message that mentions payments, passwords, deletion or installation.</li>
          <li>Deletion and wipe actions keep their own confirmation steps.</li>
          <li>Password fields are never read or auto-filled.</li>
        </ul>
        <button className="btn small ghost" onClick={() => st.setScreen('security')}>Open Security Lab</button>
      </section>

      <section className="card updates-card">
        <h2>{s.updatesTitle}</h2>
        <div className="stat-grid">
          <div className="stat">
            <span className="muted small">{s.updatesCurrent}</span>
            <strong>{VERSION}</strong>
          </div>
          <div className="stat wide">
            <span className="muted small">{s.updatesLatest}</span>
            <strong>
              {upd.state === 'done' ? `${upd.latest} — ${upd.newer ? s.updatesAvailable : s.updatesUpToDate}` : upd.state === 'busy' ? s.updatesChecking : upd.state === 'err' ? `${s.updatesFailed} ${upd.note || ''}` : '—'}
            </strong>
          </div>
        </div>
        <div className="row-actions">
          <button className="btn small" onClick={checkUpdates} disabled={upd.state === 'busy'}>
            {upd.state === 'busy' ? s.updatesChecking : s.updatesCheck}
          </button>
          {upd.url && (
            <a className="btn small primary" href={upd.url} target="_blank" rel="noopener noreferrer">
              {s.updatesDownload}
            </a>
          )}
        </div>
        <p className="muted small">Reads the releases of github.com/{REPO} and opens the APK asset from the apk-latest release.</p>
      </section>

      <section className="card lock-card-settings">
        <h2>{s.lockPinSection}</h2>
        <p className="muted small">{s.lockPinNote}</p>
        <div className="stat-grid">
          <div className="stat wide">
            <span className="muted small">Status</span>
            <strong>{pinOn ? 'ON' : 'OFF'}</strong>
          </div>
        </div>
        {!pinOn ? (
          <div className="pin-form">
            <label className="field">
              <span>{s.lockPinNew}</span>
              <input type="password" inputMode="numeric" maxLength={8} value={pin1} onChange={(e) => setPin1(e.target.value.replace(/\D/g, ''))} autoComplete="off" />
            </label>
            <label className="field">
              <span>{s.lockPinConfirm}</span>
              <input type="password" inputMode="numeric" maxLength={8} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} autoComplete="off" />
            </label>
            <div className="row-actions">
              <button className="btn small primary" onClick={savePin} disabled={!pin1 || !pin2}>
                {s.lockPinSet}
              </button>
            </div>
            {pinErr && <div className="error-box">{pinErr}</div>}
          </div>
        ) : (
          <div className="row-actions">
            <button className="btn small" onClick={() => st.lockNow()}>
              {s.lockNow}
            </button>
            <button className="btn small danger" onClick={removePin}>
              {s.lockPinRemove}
            </button>
          </div>
        )}
      </section>

      <section className="card danger-card">
        <h2>{s.settingsWipe}</h2>
        <p className="muted small">Same as uninstall. Keys, chats, settings and downloaded models on this device are deleted. Reinstall starts fresh.</p>
        {!wipeOpen ? (
          <button className="btn danger" onClick={() => setWipeOpen(true)}>
            {s.settingsWipe}
          </button>
        ) : (
          <div className="wipe-box">
            <p className="small">{s.settingsWipeConfirm}</p>
            <div className="row-actions">
              <input value={wipeWord} onChange={(e) => setWipeWord(e.target.value)} placeholder="WIPE" aria-label="Type WIPE to confirm" autoComplete="off" />
              <button
                className="btn danger"
                disabled={wipeWord !== 'WIPE'}
                onClick={() => {
                  st.toast(s.settingsWipeDone, 'ok');
                  void st.wipe();
                }}
              >
                {s.settingsWipe}
              </button>
              <button className="btn ghost" onClick={() => { setWipeOpen(false); setWipeWord(''); }}>
                {s.commonCancel}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

/** Reads an image file, center-crops it to a square and scales to size x size. */
async function fileToSquareDataUrl(file: File, size: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);
  bitmap.close?.();
  return canvas.toDataURL('image/png');
}
