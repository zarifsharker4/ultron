import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { MAX_NAME_LEN, makeStrings, validateName } from '../lib/strings';
import { Avatar } from '../components/Avatar';

export default function RenameScreen() {
  const st = useStore();
  const { s, settings } = st;
  const [name, setName] = useState(settings.appName);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const preview = useMemo(() => makeStrings(validateName(name).ok ? name.trim() : settings.appName), [name, settings.appName]);
  const valid = useMemo(() => validateName(name), [name]);

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid.ok) {
      setMsg({ ok: false, text: valid.error });
      return;
    }
    const ok = await st.rename(valid.name);
    setMsg(ok ? { ok: true, text: s.renameSaved } : { ok: false, text: 'Could not save the name.' });
  };

  const onReset = async () => {
    setName('Ultron');
    await st.rename('Ultron');
    setMsg({ ok: true, text: s.renameSaved });
  };

  return (
    <div className="screen rename-screen">
      <section className="card rename-card">
        <div className="rename-head">
          <Avatar dataUrl={settings.avatarDataUrl} size={64} />
          <div>
            <h2>{s.renameTitle}</h2>
            <p className="muted small">{s.renameSub}</p>
          </div>
        </div>
        <form className="form" onSubmit={onSave}>
          <label className="field">
            <span>{s.renameLabel}</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME_LEN + 4} placeholder={s.renamePlaceholder} autoComplete="off" />
          </label>
          {!valid.ok && name.trim() && <div className="error-box">{valid.error}</div>}
          {msg && <div className={msg.ok ? 'ok-box' : 'error-box'}>{msg.text}</div>}
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={!valid.ok}>
              {s.renameSave}
            </button>
            <button type="button" className="btn ghost" onClick={onReset}>
              {s.renameReset}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <h3>{s.renamePreview}</h3>
        <div className="preview-grid">
          <div className="preview-item">
            <span className="muted small">Greeting</span>
            <strong>{preview.homeGreeting}</strong>
          </div>
          <div className="preview-item">
            <span className="muted small">Tab</span>
            <strong>{preview.navChat}</strong>
          </div>
          <div className="preview-item">
            <span className="muted small">Placeholder</span>
            <strong>{preview.chatPlaceholder}</strong>
          </div>
          <div className="preview-item">
            <span className="muted small">Send</span>
            <strong>{preview.chatSend}</strong>
          </div>
          <div className="preview-item">
            <span className="muted small">Empty chat</span>
            <strong>{preview.chatEmptyTitle}</strong>
          </div>
          <div className="preview-item">
            <span className="muted small">Thinking</span>
            <strong>{preview.chatThinking}</strong>
          </div>
        </div>
        <p className="muted small">Chat command: type "rename {settings.appName} to NewName" in any chat.</p>
      </section>
    </div>
  );
}
