import React, { useState } from 'react';
import { useStore } from '../lib/store';
import { Avatar, Spinner } from '../components/Avatar';

/** Full-screen lock shown when the optional PIN lock is on. */
export default function LockScreen() {
  const st = useStore();
  const { s } = st;
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !pin) return;
    setBusy(true);
    setErr('');
    try {
      const ok = await st.unlock(pin);
      if (!ok) {
        setErr(s.lockWrong);
        setPin('');
      }
    } catch {
      setErr(s.lockWrong);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="lock-screen">
      <form className="card lock-card" onSubmit={submit}>
        <div className="lock-head">
          <Avatar dataUrl={st.settings.avatarDataUrl} size={44} />
          <div>
            <h2>{s.appName}</h2>
            <p className="muted small">{s.lockTitle}</p>
          </div>
        </div>
        <p className="muted small">{s.lockSub}</p>
        <label className="field">
          <span>{s.lockPlaceholder}</span>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            aria-label={s.lockPlaceholder}
          />
        </label>
        {err && <div className="error-box">{err}</div>}
        <button className="btn primary" type="submit" disabled={busy || pin.length < 4}>
          {busy ? <Spinner size={14} /> : null} {s.lockUnlock}
        </button>
      </form>
    </div>
  );
}
