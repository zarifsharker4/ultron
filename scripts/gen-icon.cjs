// Generates the Ultron icon PNGs (dark tile + red orb) with no dependencies.
// Used by CI before Electron/Android builds because PNG binaries are not in the GitHub mirror.
// Usage: node scripts/gen-icon.cjs
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function crc32(buf) {
  let c;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  const S = size;
  const raw = Buffer.alloc((S * 4 + 1) * S);
  const c = (S - 1) / 2;
  const bg = [10, 5, 7, 255];
  const red = [225, 29, 58, 255];
  const dim = [143, 18, 38, 255];
  for (let y = 0; y < S; y++) {
    const row = y * (S * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < S; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.sqrt(dx * dx + dy * dy) / S;
      let px = bg;
      if (d < 0.33 && d > 0.15) px = red;
      else if (d >= 0.33 && d < 0.35) px = dim;
      else if (d >= 0.42 && d < 0.435) px = dim;
      if ((Math.abs(dx) < 0.5 && Math.abs(dy) > 0.44 * S && Math.abs(dy) < 0.47 * S) || (Math.abs(dy) < 0.5 && Math.abs(dx) > 0.44 * S && Math.abs(dx) < 0.47 * S)) px = dim;
      const o = row + 1 + x * 4;
      raw[o] = px[0];
      raw[o + 1] = px[1];
      raw[o + 2] = px[2];
      raw[o + 3] = px[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0);
  ihdr.writeUInt32BE(S, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const root = path.resolve(__dirname, '..');
function write(rel, size) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, png(size));
  console.log('icon', rel, size);
}

write('build/icon.png', 512);
write('public/icon-192.png', 192);
write('public/icon-512.png', 512);
const res = 'android/app/src/main/res';
if (fs.existsSync(path.join(root, 'android'))) {
  const dens = [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]];
  for (const [d, s] of dens) {
    write(`${res}/mipmap-${d}/ic_launcher.png`, s);
    write(`${res}/mipmap-${d}/ic_launcher_round.png`, s);
    write(`${res}/mipmap-${d}/ic_launcher_foreground.png`, Math.round(s * 1.5));
  }
  write(`${res}/drawable/splash.png`, 512);
}
