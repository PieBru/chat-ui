// Shared Playwright helpers for chat-ui tests. Simulates operator activity through the real UI.
const { chromium } = require('playwright');

const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123/index.html';
const ART = require('path').join(__dirname, 'artifacts');
require('fs').mkdirSync(ART, { recursive: true });

async function fieldInput(page, label) {
  // Vuetify inputs: .v-input root containing .v-label with the given text
  return page.locator(`.v-input:visible`, { has: page.locator(`.v-label:has-text("${label}")`) }).first().locator('input');
}

async function fillField(page, label, value) {
  return fillAt(page, label, value, 0);
}

async function fillLastField(page, label, value) {
  return fillAt(page, label, value, -1); // last match: for our MCP row that comes after the endpoint fields
}

async function fillAt(page, label, value, idx) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const inputs = page.locator(`.v-input:visible`, { has: page.locator(`.v-label:has-text("${label}")`) }).locator('input, textarea');
      const input = idx < 0 ? inputs.last() : inputs.nth(idx);
      await input.fill(value, { timeout: 5000 });
      // no Escape here: it bubbles to the v-dialog and closes it mid-flow
      return;
    } catch (e) { await page.waitForTimeout(600); } // fields re-render during dialog/panel transitions
  }
  throw new Error(`fillField '${label}' failed after retries`);
}

async function openSettings(page) {
  // speed-dial: cog toggles it, the "API" item (mdi-api) opens the config dialog
  const apiBtn = page.locator('.v-btn:has(.mdi-api):visible');
  if (await apiBtn.count() === 0) {
    await page.locator('.v-btn:has(.mdi-cog):visible').first().click();
  }
  // the dial animates and re-renders its items; a raw DOM click is the stable way in
  await page.waitForFunction(() => !!document.querySelector('.v-btn i.mdi-api'), null, { timeout: 5000 });
  await page.evaluate(() => document.querySelector('.v-btn i.mdi-api').closest('.v-btn').click());
  await page.locator('.v-dialog .v-card:visible').first().waitFor({ state: 'visible', timeout: 10000 });
  // expand only collapsed panels (aria-expanded=false) so hidden controls are interactable
  const titles = page.locator('.v-dialog:visible .v-expansion-panel-title[aria-expanded="false"]');
  const n = await titles.count();
  for (let i = 0; i < n; i++) {
    try { await page.locator('.v-dialog:visible .v-expansion-panel-title[aria-expanded="false"]').first().click({ timeout: 2000 }); } catch {}
  }
}

async function domClick(page, selector) {
  // atomic find-and-click: the app re-renders constantly, so wait+query must be one step
  await page.waitForFunction((sel) => {
    const el = document.querySelector(sel);
    if (el) { el.click(); return true; }
    return false;
  }, selector, { timeout: 10000 });
}

async function domClickByText(page, text, scope = '') {
  await page.waitForFunction(
    ({ t, sc }) => {
      const b = [...document.querySelectorAll(sc + ' button')].find(b =>
        b.innerText.trim().toUpperCase().includes(t.toUpperCase()) && b.getClientRects().length > 0);
      if (b) { b.click(); return true; }
      return false;
    },
    { t: text, sc: scope },
    { timeout: 10000 }
  );
}

async function clickOk(page) {
  await domClickByText(page, 'OK');
  await page.waitForTimeout(500);
}

async function send(page, text) {
  const ta = page.locator('.input-box textarea').first();
  await ta.waitFor({ state: 'visible', timeout: 10000 });
  await ta.fill(text);
  await domClick(page, '.v-btn:has(.mdi-arrow-up)');
}

async function chatBotLength(page) {
  return page.evaluate(() => (document.querySelector('.chat-bot')?.innerText || '').length);
}

async function waitReplyContains(page, fragment, timeoutMs = 150000, sinceLen = 0) {
  // waits for .chat-bot text to grow past sinceLen AND include fragment (case-insensitive)
  await page.waitForFunction(
    ({ frag, prev }) => {
      const t = (document.querySelector('.chat-bot')?.innerText || '').toLowerCase();
      return t.length > prev && t.includes(frag.toLowerCase());
    },
    { frag: fragment, prev: sinceLen },
    { timeout: timeoutMs, polling: 1000 }
  );
}

async function launch() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push('PAGEERROR: ' + err.message));
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.locator('.v-application').waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(1000);
  return { browser, context, page, errors };
}

async function dumpOnFailure(page, name) {
  await page.screenshot({ path: `${ART}/${name}.png`, fullPage: true }).catch(() => {});
  require('fs').writeFileSync(`${ART}/${name}.html`, await page.content().catch(() => ''));
}

module.exports = { chromium, BASE, ART, launch, openSettings, fillField, fillLastField, fieldInput, clickOk, send, chatBotLength, waitReplyContains, dumpOnFailure, domClick, domClickByText };
