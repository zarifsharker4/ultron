import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/store';
import { storageEstimate } from '../lib/db';
import { Avatar } from '../components/Avatar';
import { formatBytes } from '../lib/models';

const VERSION = '1.0.0';

export default function SettingsScreen() {
  const st = useStore();
  const { s, settings, device, engine, keys, chats, installed } = st;
  const [usage, setUsage] = useState({ usage: 0, quota: 0 });
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeWord, setWipeWord] = useState('');
  const [avatarErr, setAvatarErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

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

  return (
    <div className="screen settings-screen">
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
