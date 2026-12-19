const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || './docs/screenshots/';
const BASE = process.env.BASE || 'http://127.0.0.1:3000/';
const log = (...a) => console.log(...a);

async function overflow(page, tag) {
  const r = await page.evaluate(() => {
    const vw = innerWidth;
    const out = [];
    document.querySelectorAll('.content *, .topbar *, .bottom-nav *').forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0 && b.right > vw + 1 && getComputedStyle(el).visibility !== 'hidden') out.push((el.className || el.tagName) + '@' + Math.round(b.right));
    });
    return { docW: document.documentElement.scrollWidth, vw, out: out.slice(0, 6) };
  });
  const ok = r.docW <= r.vw && r.out.length === 0;
  log(`LAYOUT[${tag}] ${ok ? 'OK' : 'OVERFLOW'} docW=${r.docW} vw=${r.vw} ${r.out.join(',')}`);
  return ok;
}


async function waitFor(page, fn, timeout = 8000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await page.evaluate(fn)) return true; } catch (e) { /* keep polling */ }
    await page.waitForTimeout(150);
  }
  throw new Error('waitFor timeout: ' + fn.toString().slice(0, 140));
}

async function nav(page, phone, label) {
  const sel = phone ? '.bottom-nav .nav-btn' : '.side-nav .nav-btn';
  await page.locator(sel, { hasText: label }).first().click();
  await page.waitForTimeout(250);
}

async function desktop(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/api\.openai\.com|401/.test(m.text())) errors.push('CONSOLE ' + m.text().slice(0, 200)); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title', { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + 'desktop-start.png' });
  await overflow(page, 'desktop/start');
  log('SIDEBAR visible:', await page.locator('.sidebar').isVisible(), '| bottom-nav hidden:', !(await page.locator('.bottom-nav').isVisible()));

  await nav(page, false, 'API Center');
  await page.waitForSelector('h2:has-text("Add a key")');
  await page.locator('form input').nth(0).fill('My OpenAI key');
  await page.locator('form input[type=password]').fill('sk-proj-abcdefghijklmnopqrstuvwxyz1234567890ABCDEFGHIJ');
  await page.waitForSelector('.detect-ok', { timeout: 5000 });
  log('DETECT:', (await page.locator('.detect-ok').innerText()).replace(/\n/g, ' '));
  await page.screenshot({ path: SHOTS + 'desktop-keys.png' });
  await overflow(page, 'desktop/keys');
  await page.locator('button[type=submit]').click();
  await page.waitForSelector('.key-card', { timeout: 8000 });
  await waitFor(page, () => /✓|✕/.test(document.querySelector('.key-status')?.innerText || ''), 20000).catch((e) => log('KEY TEST: still pending after 20s'));
  log('KEY STATUS:', (await page.locator('.key-status').innerText()).slice(0, 140));
  log('KEY MASK:', await page.locator('.key-mask').innerText());
  const toggle = page.locator('.key-card .key-actions button', { hasText: 'Enabled' });
  log('TOGGLE before:', await toggle.getAttribute('aria-pressed'));
  await toggle.click();
  log('TOGGLE after:', await toggle.getAttribute('aria-pressed'));
  await toggle.click();
  await page.locator('.key-card input[list]').fill('gpt-4.1-mini');
  await page.locator('.key-card input[list]').blur();
  await page.waitForTimeout(300);
  await page.locator('.key-card button', { hasText: /^Remove$/ }).click();
  await page.locator('.key-card button.danger', { hasText: 'Remove this key' }).click();
  await page.waitForTimeout(400);
  log('KEY CARDS after remove:', await page.locator('.key-card').count());

  await nav(page, false, 'Local Brain');
  await page.waitForSelector('.model-card');
  await page.waitForTimeout(400);
  log('MODELS count:', await page.locator('.model-card').count(), '| engine:', await page.locator('.device-card .stat').last().innerText().then((t) => t.replace(/\n/g, ' ')));
  await page.screenshot({ path: SHOTS + 'desktop-models.png' });
  await overflow(page, 'desktop/models');

  await nav(page, false, 'Chat');
  await page.waitForSelector('#composer');
  await page.locator('#composer').fill('/calc 12*8+4');
  await page.locator('#composer').press('Enter');
  await page.waitForSelector('.msg.assistant', { timeout: 8000 });
  log('CALC REPLY:', await page.locator('.msg.assistant .msg-text').last().innerText());
  await page.locator('#composer').fill('rename Ultron to Vega');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('My name is now Vega'), 8000);
  log('RENAMED brand:', await page.locator('.sidebar .brand-name').innerText(), '| placeholder:', await page.locator('#composer').getAttribute('placeholder'));
  await page.locator('#composer').fill('hello');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('No API key is active'), 8000);
  log('NO-KEY REPLY:', (await page.locator('.msg.assistant .msg-text').last().innerText()).slice(0, 90));
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'desktop-chat.png' });
  await overflow(page, 'desktop/chat');
  await page.locator('#composer').fill('/rename Vega to Ultron');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('My name is now Ultron'), 8000);
  log('RENAMED back:', await page.locator('.sidebar .brand-name').innerText());

  await nav(page, false, 'Rename');
  await page.waitForSelector('.rename-card input');
  await page.locator('.rename-card input').fill('Nova');
  await page.waitForTimeout(200);
  log('RENAME preview:', (await page.locator('.preview-item').first().innerText()).replace(/\n/g, ' '));
  await page.screenshot({ path: SHOTS + 'desktop-rename.png' });
  await overflow(page, 'desktop/rename');
  await page.locator('.rename-card input').fill('Ultron');
  await page.locator('.rename-card button[type=submit]').click();
  await page.waitForTimeout(300);

  await nav(page, false, 'Settings');
  await page.waitForSelector('.settings-screen');
  await page.waitForTimeout(500);
  await page.screenshot({ path: SHOTS + 'desktop-settings.png' });
  await overflow(page, 'desktop/settings');

  await page.keyboard.press('Alt+2');
  await page.waitForTimeout(300);
  log('SHORTCUT Alt+2 ->', await page.locator('.side-nav .nav-btn.active').innerText().then((t) => t.replace(/\n/g, ' ')));

  await nav(page, false, 'Settings');
  await page.locator('.danger-card > button.danger').click();
  await page.locator('.wipe-box input').fill('WIPE');
  await page.locator('.wipe-box button.danger').click();
  await page.waitForSelector('.hero-title', { timeout: 20000 });
  await page.waitForTimeout(1200);
  const afterWipe = await page.evaluate(async () => {
    const dbs = indexedDB.databases ? await indexedDB.databases() : [];
    const body = document.body.innerText;
    return { dbs: dbs.map((d) => d.name), hasVega: body.includes('Vega'), brand: document.querySelector('.brand-name')?.textContent };
  });
  log('AFTER WIPE:', JSON.stringify(afterWipe));
  log('DESKTOP page errors:', errors.length ? errors.join(' || ') : 'none');
  await ctx.close();
}

async function phone(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/api\.openai\.com|401/.test(m.text())) errors.push('CONSOLE ' + m.text().slice(0, 200)); });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero-title', { timeout: 15000 });
  await page.waitForTimeout(400);
  log('PHONE sidebar hidden:', !(await page.locator('.sidebar').isVisible()), '| bottom-nav visible:', await page.locator('.bottom-nav').isVisible(), '| topbar:', await page.locator('.topbar').isVisible());
  await page.screenshot({ path: SHOTS + 'phone-start.png' });
  await overflow(page, 'phone/start');

  await nav(page, true, 'Chat');
  await page.waitForSelector('#composer');
  await page.locator('#composer').fill('/help');
  await page.locator('#composer').press('Enter');
  await page.waitForSelector('.msg.assistant', { timeout: 8000 });
  await page.locator('#composer').fill('/calc (2+3)*7');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('(2+3)*7 = 35'), 8000);
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'phone-chat.png' });
  await overflow(page, 'phone/chat');
  await page.locator('.chat-toolbar button', { hasText: 'History' }).click();
  await page.waitForTimeout(300);
  log('PHONE history visible:', await page.locator('.chat-history').isVisible(), '| items:', await page.locator('.history-item').count());
  await page.screenshot({ path: SHOTS + 'phone-chat-history.png' });
  await page.locator('.chat-history .btn.primary').click();
  await page.waitForTimeout(300);
  await page.locator('#composer').fill('rename Ultron to Nova');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('My name is now Nova'), 8000);
  log('PHONE renamed topbar:', await page.locator('.topbar .brand-name').innerText());
  await page.locator('#composer').fill('/rename Nova to Ultron');
  await page.locator('#composer').press('Enter');
  await waitFor(page, () => document.body.innerText.includes('My name is now Ultron'), 8000);

  await nav(page, true, 'API Center');
  await page.waitForSelector('h2:has-text("Add a key")');
  await page.locator('form input').nth(0).fill('Phone key');
  await page.locator('form input[type=password]').fill('gsk_abcdefghijklmnopqrstuvwxyz1234567890');
  await page.waitForSelector('.detect-ok', { timeout: 5000 });
  log('PHONE detect:', (await page.locator('.detect-ok').innerText()).replace(/\n/g, ' ').slice(0, 80));
  await page.locator('button[type=submit]').click();
  await page.waitForSelector('.key-card', { timeout: 8000 });
  await waitFor(page, () => /✓|✕/.test(document.querySelector('.key-status')?.innerText || ''), 20000).catch((e) => log('PHONE key test pending'));
  await page.waitForTimeout(300);
  log('PHONE key status:', (await page.locator('.key-status').innerText()).slice(0, 110));
  await page.screenshot({ path: SHOTS + 'phone-keys.png' });
  await overflow(page, 'phone/keys');

  await nav(page, true, 'Local Brain');
  await page.waitForSelector('.model-card');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + 'phone-models.png' });
  await overflow(page, 'phone/models');
  log('PHONE models:', await page.locator('.model-card').count(), '| first fit:', await page.locator('.model-card .badge').first().innerText());

  await nav(page, true, 'Settings');
  await page.waitForSelector('.settings-screen');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + 'phone-settings.png' });
  await overflow(page, 'phone/settings');

  await page.locator('.settings-screen button', { hasText: /^Rename$/ }).first().click();
  await page.waitForSelector('.rename-card input');
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + 'phone-rename.png' });
  await overflow(page, 'phone/rename');
  log('PHONE page errors:', errors.length ? errors.join(' || ') : 'none');
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  try {
    await desktop(browser);
    await phone(browser);
  } catch (e) {
    console.error('FLOW FAILED:', e.message.slice(0, 600));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
