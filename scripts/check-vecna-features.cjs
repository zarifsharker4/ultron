const fs = require('fs');
const p = 'docs/vecna-features.md';
if (!fs.existsSync(p)) { console.error('missing docs/vecna-features.md'); process.exit(1); }
const text = fs.readFileSync(p, 'utf8');
if (/removed/i.test(text)) { console.error('forbidden word "removed" found'); process.exit(1); }
const rows = text.split(/\n/).filter((l) => /^\|\s*\d+\s*\|/.test(l));
if (rows.length < 80) { console.error('only ' + rows.length + ' feature rows (need >=80)'); process.exit(1); }
for (const r of rows) {
  const cols = r.split('|').map((x) => x.trim()).filter(Boolean);
  if (cols.length < 6) { console.error('bad row: ' + r); process.exit(1); }
  if (!cols[5]) { console.error('missing status: ' + r); process.exit(1); }
}
console.log('Vecna feature check: ' + rows.length + ' features, none removed.');
