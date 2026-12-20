import React, { useEffect, useMemo, useState } from 'react';
import { storageEstimate } from '../lib/db';
import { useStore } from '../lib/store';
import { CATALOG, CatalogModel, fitFor, formatBytes, isPhonePlatform, recommendModel } from '../lib/models';
import { Spinner } from '../components/Avatar';

export default function ModelsScreen() {
  const st = useStore();
  const { s, device, engine, installed, progress, busy, modelErrors, settings } = st;
  const [testOut, setTestOut] = useState<Record<string, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  const storedBytes = useMemo(() => Object.values(installed).filter((m) => m.downloaded).reduce((a, m) => a + (m.bytes || 0), 0), [installed]);

  useEffect(() => {
    storageEstimate().then(setStorage).catch(() => undefined);
  }, [installed, busy]);

  const recommended = useMemo(() => recommendModel(device.ramMb, isPhonePlatform(device.platform)), [device]);
  const ordered = useMemo(() => {
    const rest = CATALOG.filter((m) => m.id !== recommended.id);
    return [recommended, ...rest];
  }, [recommended]);

  const engineText = engine === 'native' ? `${s.modelsEngineNative}${device.engineVersion ? ' · ' + device.engineVersion : ''}` : engine === 'wasm' ? s.modelsEngineWeb : s.modelsEngineMissing;

  const onRunTest = async (m: CatalogModel) => {
    const out = await st.runModelTest(m);
    if (out) setTestOut((p) => ({ ...p, [m.id]: out }));
  };

  return (
    <div className="screen models-screen">
      <section className="card device-card">
        <h2>{s.modelsDevice}</h2>
        <div className="stat-grid">
          <div className="stat">
            <span className="muted small">{s.modelsPlatform}</span>
            <strong>{device.platform}</strong>
          </div>
          <div className="stat">
            <span className="muted small">{s.modelsRam}</span>
            <strong>
              {formatBytes(device.ramMb * 1024 * 1024)}
              {device.ramEstimated ? ' (est.)' : ''}
            </strong>
          </div>
          <div className="stat">
            <span className="muted small">{s.modelsCores}</span>
            <strong>{device.cores}</strong>
          </div>
          <div className="stat">
            <span className="muted small">{s.modelsArch}</span>
            <strong>{device.abi}{device.sdkInt ? ` · API ${device.sdkInt}` : ''}</strong>
          </div>
          <div className="stat wide">
            <span className="muted small">{s.modelsEngine}</span>
            <strong className={engine === 'none' ? 'err-text' : ''}>{engineText}</strong>
          </div>
        </div>
        <p className="muted small">
          {s.modelsSub} {s.modelsRecommended}: <strong>{recommended.name}</strong> ({recommended.quant}, {formatBytes(recommended.sizeBytes)}).
        </p>
        <div className="model-storage small">
          <span>
            {s.modelsStorage}: <strong>{formatBytes(storedBytes)}</strong>
          </span>
          {storage.quota > 0 && (
            <span>
              {s.modelsFreeSpace}: <strong>{formatBytes(Math.max(0, storage.quota - storage.usage))}</strong>
            </span>
          )}
          <span className="muted">{s.modelsResume}</span>
        </div>
        {engine === 'none' && <div className="error-box">{s.modelsNeedWasm}</div>}
      </section>

      <div className="model-grid">
        {ordered.map((m) => {
          const fit = fitFor(m, device.ramMb);
          const state = installed[m.id];
          const downloaded = !!state?.downloaded;
          const prog = progress[m.id];
          const working = !!busy[m.id];
          const active = settings.useLocal && settings.activeLocalModelId === m.id;
          const err = modelErrors[m.id];
          const pct = prog && prog.total > 0 ? Math.min(100, Math.round((prog.loaded / prog.total) * 100)) : 0;
          return (
            <article key={m.id} className={`card model-card ${active ? 'active-model' : ''} ${m.id === recommended.id ? 'recommended' : ''}`}>
              <div className="model-head">
                <div>
                  <h3>{m.name}</h3>
                  <div className="muted small">
                    {m.family} · {m.params} · {m.quant}
                  </div>
                </div>
                <span className={`badge fit-${fit}`}>{fit === 'great' ? s.modelsFitGreat : fit === 'slow' ? s.modelsFitSlow : s.modelsFitTooBig}</span>
              </div>
              <p className="small">{m.note}</p>
              <div className="model-meta small muted">
                <span>{s.modelsSize}: {formatBytes(m.sizeBytes)}</span>
                <span>{s.modelsLicense}: {m.license}</span>
                <span>{s.modelsFree}</span>
              </div>
              {m.id === recommended.id && <div className="badge red">{s.modelsRecommended}</div>}
              {downloaded && <div className="badge green">{s.modelsInstalled}</div>}
              {active && <div className="badge red">{s.modelsActive}</div>}

              {prog && working && (
                <div className="progress-wrap">
                  <div className="progress-bar">
                    <div className="progress-fill" style={{ width: pct + '%' }} />
                  </div>
                  <div className="small muted">
                    {s.modelsProgress}: {pct}% · {formatBytes(prog.loaded)} / {formatBytes(prog.total)}
                  </div>
                </div>
              )}
              {working && !prog && <div className="small muted">{s.modelsLoading}... <Spinner size={14} /></div>}
              {err && <div className="error-box">{s.modelsError}: {err}</div>}
              {testOut[m.id] && (
                <div className="test-box small">
                  <strong>{s.appName}:</strong> {testOut[m.id]}
                </div>
              )}

              <div className="model-actions">
                {!downloaded ? (
                  working ? (
                    <button className="btn small danger" onClick={() => st.cancelDownload(m)}>
                      {s.modelsCancel}
                    </button>
                  ) : (
                    <button className="btn primary small" onClick={() => st.downloadModel(m)}>
                      {s.modelsDownload}
                    </button>
                  )
                ) : (
                  <>
                    {!active && (
                      <button className="btn primary small" onClick={() => st.useLocalModel(m)} disabled={working}>
                        {working ? <Spinner size={14} /> : null} {s.modelsRun}
                      </button>
                    )}
                    <button className="btn small" onClick={() => onRunTest(m)} disabled={working}>
                      {working && active ? <Spinner size={14} /> : null} {s.modelsRunTest}
                    </button>
                    {confirmDelete === m.id ? (
                      <>
                        <button
                          className="btn small danger"
                          onClick={async () => {
                            setConfirmDelete(null);
                            await st.removeModel(m);
                          }}
                        >
                          {s.modelsDeleteConfirm}
                        </button>
                        <button className="btn small ghost" onClick={() => setConfirmDelete(null)}>
                          {s.commonCancel}
                        </button>
                      </>
                    ) : (
                      <button className="btn small danger ghost" onClick={() => setConfirmDelete(m.id)} disabled={working}>
                        {s.modelsDelete}
                      </button>
                    )}
                  </>
                )}
                <a className="btn small ghost" href={m.hfPage} target="_blank" rel="noreferrer noopener">
                  Hugging Face
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
