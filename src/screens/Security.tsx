import React, { useEffect, useState } from 'react';
import { useStore } from '../lib/store';
import { runSecuritySelfTest, SelfTestResult } from '../lib/securitySelfTest';
import { SENSITIVE_ACTION_RULES, NEVER_ALLOWED } from '../lib/safety';
import {
  checkPort,
  checkTls,
  inspectZip,
  passwordStrength,
  scanPorts,
  sha256File,
  ZipEntry,
} from '../lib/netdiag';

const CONSENT_KEY = 'ultron.security.consent';

export default function SecurityScreen() {
  const st = useStore();
  const [consent, setConsent] = useState(false);
  const [host, setHost] = useState('127.0.0.1');
  const [ports, setPorts] = useState('80,443,8080');
  const [scanResults, setScanResults] = useState<Awaited<ReturnType<typeof scanPorts>>>([]);
  const [scanning, setScanning] = useState(false);
  const [singlePort, setSinglePort] = useState('443');
  const [singleResult, setSingleResult] = useState<string>('');
  const [tlsUrl, setTlsUrl] = useState('https://example.com');
  const [tlsResult, setTlsResult] = useState<string>('');
  const [password, setPassword] = useState('');
  const [pwResult, setPwResult] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [zipEntries, setZipEntries] = useState<ZipEntry[]>([]);
  const [fileHash, setFileHash] = useState('');
  const [selfTests, setSelfTests] = useState<SelfTestResult[]>([]);

  useEffect(() => {
    setConsent(sessionStorage.getItem(CONSENT_KEY) === 'yes');
  }, []);

  const setConsentValue = (value: boolean) => {
    setConsent(value);
    if (value) sessionStorage.setItem(CONSENT_KEY, 'yes');
    else sessionStorage.removeItem(CONSENT_KEY);
  };

  const runScan = async () => {
    if (!consent) return;
    setScanning(true);
    try {
      const list = ports.split(/[,\s]+/).map((p) => parseInt(p, 10)).filter((n) => n > 0 && n < 65536).slice(0, 24);
      setScanResults(await scanPorts(host, list));
    } finally {
      setScanning(false);
    }
  };

  const runPort = async () => {
    if (!consent) return;
    const p = parseInt(singlePort, 10);
    if (!p) return;
    const r = await checkPort(host, p);
    setSingleResult(`${host}:${p} - ${r.open === true ? 'open' : r.open === false ? 'closed or blocked' : 'unknown'} (${r.ms} ms). ${r.note}`);
  };

  const runTls = async () => {
    if (!consent) return;
    const r = await checkTls(tlsUrl);
    setTlsResult(`${r.ok ? 'OK' : 'FAILED'}: ${r.note}${r.status ? ` HTTP ${r.status}` : ''}`);
  };

  const runFile = async (f: File) => {
    setFile(f);
    setFileHash(await sha256File(f));
    setZipEntries(await inspectZip(f));
  };

  const runSelfTests = () => setSelfTests(runSecuritySelfTest());

  const pw = passwordStrength(password);

  return (
    <div className="screen security-screen">
      <section className="card">
        <h2>{st.s.securityLabTitle}</h2>
        <p className="muted small">{st.s.securityLabNote}</p>
        <div className="notice-box">
          For education and testing your own device, network and apps only. Never use these tools on other people devices, accounts or networks.
        </div>
        <label className="check-row">
          <input type="checkbox" checked={consent} onChange={(e) => setConsentValue(e.target.checked)} />
          <span>I confirm this device, network or app is mine, or I have permission to test it.</span>
        </label>
      </section>

      <section className="card">
        <h3>Protected actions</h3>
        <p className="muted small">Ultron stops and asks before these. Nothing happens until you say yes.</p>
        <ul className="simple-list">
          {SENSITIVE_ACTION_RULES.map((r) => <li key={r}>{r}</li>)}
        </ul>
        <h3>Never allowed</h3>
        <ul className="simple-list">
          {NEVER_ALLOWED.map((r) => <li key={r}>{r}</li>)}
        </ul>
      </section>

      <section className="card">
        <h3>Network scan (your own network)</h3>
        <div className="field-row">
          <label className="field"><span>Host or IP</span><input value={host} onChange={(e) => setHost(e.target.value)} autoComplete="off" /></label>
          <label className="field"><span>Ports</span><input value={ports} onChange={(e) => setPorts(e.target.value)} autoComplete="off" /></label>
        </div>
        <div className="row-actions">
          <button className="btn small primary" onClick={() => void runScan()} disabled={!consent || scanning}>
            {scanning ? 'Scanning...' : 'Scan ports'}
          </button>
        </div>
        {scanResults.length > 0 && (
          <table className="scan-table">
            <thead><tr><th>Port</th><th>Result</th><th>Time</th><th>Note</th></tr></thead>
            <tbody>
              {scanResults.map((r) => (
                <tr key={r.port}>
                  <td>{r.port}</td>
                  <td>{r.open === true ? 'Open' : r.open === false ? 'Closed/blocked' : 'Unknown'}</td>
                  <td>{r.ms} ms</td>
                  <td>{r.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card">
        <h3>Single port check</h3>
        <div className="field-row">
          <label className="field"><span>Host or IP</span><input value={host} onChange={(e) => setHost(e.target.value)} autoComplete="off" /></label>
          <label className="field"><span>Port</span><input value={singlePort} onChange={(e) => setSinglePort(e.target.value)} autoComplete="off" /></label>
        </div>
        <div className="row-actions">
          <button className="btn small" onClick={() => void runPort()} disabled={!consent}>Check port</button>
        </div>
        {singleResult && <p className="muted small">{singleResult}</p>}
      </section>

      <section className="card">
        <h3>TLS / certificate check</h3>
        <label className="field"><span>URL</span><input value={tlsUrl} onChange={(e) => setTlsUrl(e.target.value)} autoComplete="off" /></label>
        <div className="row-actions">
          <button className="btn small" onClick={() => void runTls()} disabled={!consent}>Check TLS</button>
        </div>
        {tlsResult && <p className="muted small">{tlsResult}</p>}
        <p className="muted small">Browsers do not expose certificate details. A failed connection is still reported.</p>
      </section>

      <section className="card">
        <h3>Password strength and hash (offline)</h3>
        <label className="field"><span>Password</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" /></label>
        {password && (
          <div className="stat-grid">
            <div className="stat"><span className="muted small">Strength</span><strong>{pw.label}</strong></div>
            <div className="stat"><span className="muted small">Entropy</span><strong>{pw.entropy} bits</strong></div>
          </div>
        )}
        <p className="muted small">The password is not stored or sent. Use this only to test your own passwords.</p>
      </section>

      <section className="card">
        <h3>APK / archive static check</h3>
        <p className="muted small">Web version: upload an APK or zip. It lists archive entries and hashes the file. Full installed-app inspection (permissions, exported components, cleartext flags) runs in the Android app.</p>
        <input type="file" accept=".apk,.zip,.aab" onChange={(e) => { const f = e.target.files?.[0]; if (f) void runFile(f); }} />
        {file && (
          <div>
            <p className="muted small">{file.name} - {file.size} bytes</p>
            <p className="muted small">SHA-256: {fileHash}</p>
            {zipEntries.length > 0 && (
              <div className="scan-list">
                {zipEntries.slice(0, 80).map((e) => (
                  <div key={e.name} className={`scan-row ${e.suspicious ? 'warn' : ''}`}>
                    <span>{e.name}</span>
                    <span className="muted small">{e.size} bytes</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <h3>Ultron self-test</h3>
        <p className="muted small">Runs checks against Ultron's own input handling and storage rules.</p>
        <div className="row-actions">
          <button className="btn small" onClick={runSelfTests}>Run self-test</button>
        </div>
        {selfTests.length > 0 && (
          <div className="scan-list">
            {selfTests.map((t) => (
              <div key={t.name} className={`scan-row ${t.ok ? 'ok' : 'bad'}`}>
                <span>{t.ok ? 'PASS' : 'FAIL'} - {t.name}</span>
                <span className="muted small">{t.detail}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h3>Android-only tools</h3>
        <p className="muted small">Installed-app inspection, Accessibility-based screen reading, gestures, floating widget and MediaProjection screenshots are Android features. They require the permissions listed in Settings and cannot run in a browser.</p>
        <button className="btn small ghost" onClick={() => st.setScreen('settings')}>Open settings</button>
      </section>
    </div>
  );
}
