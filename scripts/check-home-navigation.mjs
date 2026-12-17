// Explicit deployed-homepage smoke test. Run with the actual deployment URL:
// node scripts/check-home-navigation.mjs https://<preview-host>/
// A failed navigation must fail the test, not fall back to another origin.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';

const origin = process.argv[2];
if (!origin) throw new Error('Pass the deployed homepage URL.');
const url = new URL('/', origin).href;
const content = JSON.parse(await readFile(new URL('../content/home.json', import.meta.url), 'utf8'));
const browser = await chromium.launch({ headless: true });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      const start = Date.now();
      const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
      assert.equal(response?.status(), 200, 'Homepage must return 200');
      assert.equal(await page.locator('h1').first().innerText(), content.h1);
      await page.locator('#draft-tool textarea').waitFor({ state: 'visible' });
      assert.equal(await page.locator('[data-shipsite-google-login], [data-shipsite-checkout]').count(), 0);
      const geometry = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth,
      }));
      assert.ok(geometry.content <= geometry.viewport, JSON.stringify(geometry));
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({ url, width, status: response.status(), loadMs: Date.now() - start, ...geometry }));
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
