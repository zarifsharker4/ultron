/** Small diagnostics that run in the browser. They are read-only where possible. */

export interface PortResult {
  port: number;
  open: boolean | 'unknown';
  ms: number;
  note: string;
}

export async function checkPort(host: string, port: number, timeoutMs = 3500): Promise<PortResult> {
  const cleanHost = host.trim().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  const start = performance.now();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    // no-cors cannot prove an open port, but a fast failure or timeout is still useful.
    await fetch(`http://${cleanHost}:${port}/`, { mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    return { port, open: true, ms: Math.round(performance.now() - start), note: 'Request completed. The browser may still hide the real response.' };
  } catch (e) {
    const ms = Math.round(performance.now() - start);
    const msg = (e as Error)?.message || 'failed';
    if (msg.toLowerCase().includes('abort')) return { port, open: false, ms, note: 'Timed out or blocked.' };
    return { port, open: 'unknown', ms, note: msg };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function scanPorts(host: string, ports: number[]): Promise<PortResult[]> {
  const out: PortResult[] = [];
  for (const port of ports) out.push(await checkPort(host, port));
  return out;
}

export async function checkTls(url: string): Promise<{ ok: boolean; status?: number; note: string }> {
  const clean = url.trim();
  const target = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(target, { method: 'HEAD', mode: 'no-cors', cache: 'no-store', signal: controller.signal });
    return { ok: true, status: res.status || undefined, note: 'Connection completed. Certificate details are not exposed by browsers.' };
  } catch (e) {
    return { ok: false, note: (e as Error)?.message || 'Connection failed.' };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function sha256File(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function passwordStrength(password: string): { score: number; label: string; entropy: number } {
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 32;
  const entropy = password.length * Math.log2(Math.max(pool, 1));
  const score = entropy < 28 ? 0 : entropy < 45 ? 1 : entropy < 65 ? 2 : 3;
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];
  return { score, label: labels[score], entropy: Math.round(entropy) };
}

export interface ZipEntry {
  name: string;
  size: number;
  suspicious: boolean;
}

export async function inspectZip(file: File): Promise<ZipEntry[]> {
  const buf = await file.arrayBuffer();
  const view = new DataView(buf);
  // Find End of Central Directory record.
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return [];
  const cdSize = view.getUint32(eocd + 12, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const entries: ZipEntry[] = [];
  let pos = cdOffset;
  const end = cdOffset + cdSize;
  const decoder = new TextDecoder();
  while (pos < end && pos + 46 <= buf.byteLength) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const size = view.getUint32(pos + 24, true);
    const nameBytes = new Uint8Array(buf, pos + 46, nameLen);
    const name = decoder.decode(nameBytes);
    entries.push({
      name,
      size,
      suspicious: /AndroidManifest\.xml|classes\.dex|\.so$|lib\//i.test(name),
    });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return entries.slice(0, 500);
}