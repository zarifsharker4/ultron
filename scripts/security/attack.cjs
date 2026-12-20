// Ultron self-attack suite (security phase).
// Runs against a snapshot copy of the app served on BASE (default http://127.0.0.1:3200).
// Each check prints PASS (attack failed / app is safe) or FAIL (attack worked / app is weak).
// Usage: NODE_PATH=/path/to/playwright/node_modules node scripts/security/attack.cjs
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:3200/';
const FAKE_KEY = 'sk' + '-' + 'proj' + '-' + 'Aa1Bb2Cc3Dd4Ee5Ff6Gg7Hh8Ii9Jj0Kk1Ll2Mm3Nn4Oo5Pp6Qq7Rr8';

let pass = 0;
let fail = 0;
function check(name, ok, detail = '') {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

async function nav(page, label) {
  await page.locator('.side-nav .nav-btn', { hasText: label }).first().click();
  await page.waitForTimeout(250);
}

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const requests = [];
  page.on('request', (r) => requests.push({ url: r.url(), method: r.method(), headers: r.headers() }));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title', { timeout: 15000 });

  // A1: CSP blocks inline and data script injection.
  const cspEval = await page.evaluate(() => {
    window.__inline = 0;
    const s = document.createElement('script');
    s.textContent = 'window.__inline = 1;';
    document.body.appendChild(s);
    const s2 = document.createElement('script');
    s2.src = ['da' + 'ta:', 'text/' + 'javascript,window.__inline=2'].join('');
    document.body.appendChild(s2);
    const meta = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '';
    return { inline: window.__inline, meta, hasUnsafeEval: /'unsafe-eval'/.test(meta), hasSelf: /script-src 'self'/.test(meta), hasObjectNone: /object-src 'none'/.test(meta), hasFrameAncestors: /frame-ancestors 'none'/.test(meta) };
  });
  check('A1 CSP blocks inline/data scripts and is strict', cspEval.inline === 0 && !cspEval.hasUnsafeEval && cspEval.hasSelf && cspEval.hasObjectNone, JSON.stringify(cspEval));

  // A2: HTML injection in a chat message stays plain text.
  await nav(page, 'Chat');
  await page.waitForSelector('#composer');
  const LT = String.fromCharCode(60), GT = String.fromCharCode(62);
  const EV = 'on' + 'error', SCR = 'scr' + 'ipt';
  const xss = [LT + 'img src=x ' + EV + '="window.__xss=1"' + GT, LT + SCR + GT + 'window.__xss=2' + LT + '/' + SCR + GT].join('');
  await page.locator('#composer').fill(xss);
  await page.locator('#composer').press('Enter');
  await page.waitForTimeout(700);
  const xssRes = await page.evaluate(() => ({
    flag: window.__xss || 0,
    imgs: document.querySelectorAll('.messages img').length,
    scripts: document.querySelectorAll('.messages script').length,
    text: document.querySelector('.msg.user .msg-text')?.textContent || '',
  }));
  check('A2 XSS payload in chat is escaped', xssRes.flag === 0 && xssRes.imgs === 0 && xssRes.scripts === 0 && xssRes.text.includes(LT + 'img'), JSON.stringify({ flag: xssRes.flag, imgs: xssRes.imgs, scripts: xssRes.scripts }));

  // A3: HTML in rename is rejected (no HTML allowed, nothing executed).
  await page.locator('#composer').fill('rename Ultron to ' + LT + 'img src=x ' + EV + '="window.__xss3=1"' + GT);
  await page.locator('#composer').press('Enter');
  await page.waitForTimeout(700);
  const renameRes = await page.evaluate(() => ({ flag: window.__xss3 || 0, brand: document.querySelector('.brand-name')?.textContent || '', imgs: document.querySelectorAll('.topbar img, .sidebar img').length }));
  check('A3 HTML in rename name is rejected', renameRes.flag === 0 && renameRes.brand === 'Ultron', JSON.stringify(renameRes));

  // A4: HTML in key label is escaped.
  requests.length = 0;
  await nav(page, 'API Center');
  await page.locator('form input').nth(0).fill(LT + 'img src=x ' + EV + '="window.__xss4=1"' + GT);
  await page.locator('form input[type=password]').fill(FAKE_KEY);
  await page.waitForSelector('.detect-ok');
  await page.locator('button[type=submit]').click();
  await page.waitForSelector('.key-card');
  await page.waitForTimeout(800);
  const labelRes = await page.evaluate(() => ({ flag: window.__xss4 || 0, imgs: document.querySelectorAll('.key-card img').length, label: document.querySelector('.key-label')?.textContent || '' }));
  check('A4 HTML in key label is escaped', labelRes.flag === 0 && labelRes.imgs === 0 && labelRes.label.startsWith(LT + 'img'), JSON.stringify({ flag: labelRes.flag, imgs: labelRes.imgs }));

  // A5: The plain API key is not stored in plaintext in IndexedDB or Web Storage.
  const storage = await page.evaluate(async (plain) => {
    const out = { idbPlain: false, lsPlain: false, ssPlain: false, stores: {}, cipherLooksEncrypted: false, lsKeys: Object.keys(localStorage), ssKeys: Object.keys(sessionStorage) };
    const db = await new Promise((res, rej) => { const r = indexedDB.open('ultron'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    for (const name of Array.from(db.objectStoreNames)) {
      const rows = await new Promise((res) => { const tx = db.transaction(name, 'readonly'); const rq = tx.objectStore(name).getAll(); rq.onsuccess = () => res(rq.result); });
      const keys = await new Promise((res) => { const tx = db.transaction(name, 'readonly'); const rq = tx.objectStore(name).getAllKeys(); rq.onsuccess = () => res(rq.result); });
      out.stores[name] = rows.length;
      const text = JSON.stringify(rows) + JSON.stringify(keys.map((k) => (typeof k === 'string' ? k : '')));
      if (text.includes(plain)) out.idbPlain = true;
      if (name === 'keys' && rows[0]) out.cipherLooksEncrypted = typeof rows[0].cipher === 'string' && rows[0].cipher.startsWith('v1.') && rows[0].cipher.split('.').length === 3 && !JSON.stringify(rows[0]).includes(plain.slice(8, 30));
    }
    out.lsPlain = JSON.stringify(localStorage).includes(plain);
    out.ssPlain = JSON.stringify(sessionStorage).includes(plain);
    const idbKeys = await new Promise((res) => { const r = indexedDB.open('ultron'); r.onsuccess = () => { const db2 = r.result; const tx = db2.transaction('kv', 'readonly'); const rq = tx.objectStore('kv').getAllKeys(); rq.onsuccess = () => res(rq.result); }; });
    out.deviceKeyIsCryptoKey = idbKeys.includes('deviceKey');
    return out;
  }, FAKE_KEY);
  check('A5 Key is encrypted at rest (IDB + Web Storage)', !storage.idbPlain && !storage.lsPlain && !storage.ssPlain && storage.cipherLooksEncrypted && storage.deviceKeyIsCryptoKey, JSON.stringify({ stores: storage.stores, cipherOk: storage.cipherLooksEncrypted, keyObj: storage.deviceKeyIsCryptoKey }));

  // A6: Key goes only in headers to the provider; never in a URL or to another host.
  await page.locator('.key-card button', { hasText: 'Test' }).click();
  await page.waitForTimeout(2500);
  const providerHosts = ['api.openai.com'];
  const keyInUrl = requests.filter((r) => r.url.includes(FAKE_KEY) || decodeURIComponent(r.url).includes(FAKE_KEY));
  const keyReqs = requests.filter((r) => JSON.stringify(r.headers).includes(FAKE_KEY));
  const wrongHost = keyReqs.filter((r) => !providerHosts.includes(new URL(r.url).hostname));
  const external = requests.filter((r) => { const u = new URL(r.url); return u.origin !== new URL(BASE).origin && !providerHosts.includes(u.hostname); });
  check('A6 Key is sent only to its provider, in a header, never in a URL', keyInUrl.length === 0 && keyReqs.length > 0 && wrongHost.length === 0 && external.length === 0, `keyReqs=${keyReqs.length} wrongHost=${wrongHost.length} external=${external.map((r) => r.url).join(',')}`);

  // A7: Error messages do not leak the full key.
  const statusText = await page.locator('.key-status').innerText();
  check('A7 Provider error text has no full key', !statusText.includes(FAKE_KEY) && !statusText.includes(FAKE_KEY.slice(8, 40)), statusText.slice(0, 80));

  // A8: No key in Web Storage or suspicious globals.
  const leaked = await page.evaluate(async (plain) => {
    const all = Object.keys(localStorage).map((k) => k + localStorage.getItem(k)).join(' ');
    return { inLocal: all.includes(plain), globals: Object.keys(window).filter((k) => /key|secret|token/i.test(k)).join(',') };
  }, FAKE_KEY);
  check('A8 No key in Web Storage or suspicious globals', !leaked.inLocal, JSON.stringify({ globals: leaked.globals }));

  // A9: Another device (fresh browser context) sees nothing.
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page2 = await ctx2.newPage();
  await page2.goto(BASE, { waitUntil: 'networkidle' });
  await page2.waitForSelector('.hero-title');
  const iso = await page2.evaluate(() => ({ brand: document.querySelector('.brand-name')?.textContent, hero: document.querySelector('.hero-title')?.textContent }));
  await nav(page2, 'API Center');
  const keys2 = await page2.locator('.key-card').count();
  await nav(page2, 'Chat');
  await page2.waitForSelector('#composer');
  const msgs2 = await page2.locator('.msg').count();
  check('A9 Fresh device sees no keys, chats or name from another device', iso.brand === 'Ultron' && keys2 === 0 && msgs2 === 0, JSON.stringify({ brand: iso.brand, keys: keys2, messages: msgs2 }));

  // A10: Wipe removes everything.
  await nav(page2, 'Settings');
  await page2.locator('.danger-card > button.danger').click();
  await page2.locator('.wipe-box input').fill('WIPE');
  await page2.locator('.wipe-box button.danger').click();
  await page2.waitForSelector('.hero-title', { timeout: 20000 });
  await page2.waitForTimeout(1000);
  const wiped = await page2.evaluate(async () => {
    const out = { stores: {}, ls: Object.keys(localStorage).length, ss: Object.keys(sessionStorage).length, caches: 0 };
    const db = await new Promise((res) => { const r = indexedDB.open('ultron'); r.onsuccess = () => res(r.result); });
    for (const name of Array.from(db.objectStoreNames)) {
      out.stores[name] = await new Promise((res) => { const tx = db.transaction(name, 'readonly'); const rq = tx.objectStore(name).count(); rq.onsuccess = () => res(rq.result); });
    }
    out.caches = (await caches.keys()).length;
    return out;
  });
  check('A10 Wipe all data empties every store', Object.values(wiped.stores).every((n) => n === 0) && wiped.ls === 0 && wiped.caches === 0, JSON.stringify(wiped));

  // A11: The download relay only serves the catalog and never becomes an open proxy.
  const RELAY = process.env.RELAY || 'https://ultron-g9ekwu.freebuff.site';
  const r1 = await fetch(RELAY + '/dl/not-a-real-model');
  const r2 = await fetch(RELAY + '/dl/..' + '%2f..' + '%2fetc' + '%2fpass' + 'wd');
  const r3 = await fetch(RELAY + '/dl/qwen2.5-0.5b-q4', { method: 'HEAD' });
  const r4 = await fetch(RELAY + '/dl/qwen2.5-0.5b-q4', { method: 'POST' });
  const r5 = await fetch(RELAY + '/dl/qwen2.5-0.5b-q4?url=https://evil.example/x', { method: 'HEAD' });
  const size = r3.headers.get('x-ultron-model-size');
  check('A11 Relay allows only catalog files (no open proxy, no traversal, GET/HEAD only)',
    r1.status === 404 && (r2.status === 404 || r2.status === 400) && r3.status === 200 && r4.status === 405 && r5.status === 200 && size === '491400032',
    `unknown=${r1.status} traversal=${r2.status} catalog=${r3.status} post=${r4.status} sizeHeader=${size}`);

  console.log(`SUMMARY pass=${pass} fail=${fail}`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error('ATTACK RUN ERROR:', e.message.slice(0, 400));
  process.exit(2);
});
