import React, { useMemo, useState } from 'react';
import { useStore } from '../lib/store';
import { KeyDetection, PROVIDERS, cleanKey, detectProvider, getProvider } from '../lib/providers';
import { Spinner } from '../components/Avatar';

export default function KeysScreen() {
  const st = useStore();
  const { s, keys, settings } = st;
  const [label, setLabel] = useState('');
  const [raw, setRaw] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const detection = useMemo<{ det?: KeyDetection; err?: string }>(() => {
    if (!raw.trim()) return {};
    if (raw.trim().length < 16) return { err: 'Keep typing the key...' };
    try {
      return { det: detectProvider(raw) };
    } catch (e) {
      return { err: (e as Error).message };
    }
  }, [raw]);

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setAdding(true);
    try {
      const cleaned = cleanKey(raw);
      const rec = await st.addKey(cleaned, label);
      setRaw('');
      setLabel('');
      // Live check right after adding. The key stays encrypted; only the result is shown.
      setTestingId(rec.id);
      try {
        await st.testKeyRecord(rec.id, true);
      } catch {
        /* result saved on the record */
      } finally {
        setTestingId(null);
      }
    } catch (err) {
      setError((err as Error).message || 'Could not add the key.');
    } finally {
      setAdding(false);
    }
  };

  const onTest = async (id: string) => {
    setTestingId(id);
    try {
      await st.testKeyRecord(id);
    } catch {
      /* toast already shown */
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="screen keys-screen">
      <section className="card">
        <h2>{s.keysAddTitle}</h2>
        <p className="muted small">{s.keysSub}</p>
        <form className="form grid-2" onSubmit={onAdd}>
          <label className="field">
            <span>{s.keysLabel}</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={s.keysLabelPlaceholder} maxLength={40} autoComplete="off" />
          </label>
          <label className="field">
            <span>{s.keysKey}</span>
            <input
              type="password"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder={s.keysKeyPlaceholder}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={400}
            />
          </label>
          <div className="detect-box">
            {detection.det && (
              <div className="detect-ok">
                <span className="badge">{detection.det.provider.name}</span>
                <span className="small">
                  Detected from key: {detection.det.reason}. Default model: <strong>{detection.det.provider.models[0]}</strong>
                </span>
              </div>
            )}
            {detection.err && raw.trim() && <div className="detect-wait small muted">{detection.err}</div>}
            {!raw.trim() && <div className="small muted">Provider is found by code from the key shape. There is no provider picker.</div>}
          </div>
          {error && <div className="error-box">{error}</div>}
          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={adding || !detection.det}>
              {adding ? <Spinner size={16} /> : null} {adding ? s.keysDetecting : s.keysDetect}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>{s.keysList}</h2>
          <span className="muted small">{keys.length}</span>
        </div>
        {keys.length === 0 && <p className="muted">{s.keysEmpty}</p>}
        <div className="key-list">
          {keys.map((k) => {
            const provider = getProvider(k.provider);
            const isActive = settings.activeKeyId === k.id && !settings.useLocal;
            return (
              <article key={k.id} className={`key-card ${!k.enabled ? 'disabled' : ''} ${isActive ? 'active-key' : ''}`}>
                <div className="key-head">
                  <div>
                    <span className="badge">{provider?.name ?? k.provider}</span>
                    <strong className="key-label">{k.label}</strong>
                    {isActive && <span className="badge red">{s.keysActive}</span>}
                  </div>
                  <span className="key-mask" title={s.keysMaskedNote}>
                    {k.hint ?? '••••••••'}
                  </span>
                </div>
                <div className="key-row">
                  <label className="field inline">
                    <span>{s.keysModel}</span>
                    <input list={`models-${k.id}`} defaultValue={k.model} onBlur={(e) => st.setKeyModel(k.id, e.target.value.trim())} placeholder={provider?.models[0]} spellCheck={false} autoCapitalize="off" />
                    <datalist id={`models-${k.id}`}>
                      {(provider?.models ?? []).map((m) => (
                        <option key={m} value={m} />
                      ))}
                    </datalist>
                  </label>
                </div>
                <div className="key-status small">
                  {k.lastTestedAt ? (
                    <span className={k.lastTestOk ? 'ok-text' : 'err-text'}>
                      {k.lastTestOk ? '✓ ' : '✕ '}
                      {k.lastTestMessage || (k.lastTestOk ? s.keysTestOk : 'Test failed')} · {new Date(k.lastTestedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  ) : (
                    <span className="muted">Not tested yet.</span>
                  )}
                </div>
                <div className="key-actions">
                  <button className="btn small" onClick={() => onTest(k.id)} disabled={testingId === k.id}>
                    {testingId === k.id ? <Spinner size={14} /> : null} {s.keysTest}
                  </button>
                  <button className={`btn small ${k.enabled ? 'on' : ''}`} onClick={() => st.toggleKey(k.id)} aria-pressed={k.enabled}>
                    {s.keysEnable}: {k.enabled ? s.keysEnabled : s.keysDisabled}
                  </button>
                  {k.enabled && !isActive && (
                    <button className="btn small ghost" onClick={() => st.useKey(k.id)}>
                      {s.keysUse}
                    </button>
                  )}
                  {confirmRemove === k.id ? (
                    <>
                      <button
                        className="btn small danger"
                        onClick={async () => {
                          setConfirmRemove(null);
                          await st.removeKey(k.id);
                          st.toast('Key removed.', 'ok');
                        }}
                      >
                        {s.keysRemoveConfirm}
                      </button>
                      <button className="btn small ghost" onClick={() => setConfirmRemove(null)}>
                        {s.commonCancel}
                      </button>
                    </>
                  ) : (
                    <button className="btn small danger ghost" onClick={() => setConfirmRemove(k.id)}>
                      {s.keysRemove}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className="muted small note">{s.keysMaskedNote} Supported key types: {PROVIDERS.map((p) => p.name).join(', ')}.</p>
      </section>
    </div>
  );
}
