import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';
import fs from 'node:fs/promises';

const live = process.argv.includes('--live');
const app = live
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4188, strictPort: true } });
const url = live ? 'https://briefready-vibecothan.vercel.app/' : 'http://127.0.0.1:4188/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
const errors = [];
try {
  await fs.mkdir('validation/run', { recursive: true });
  for (const phone of [false, true]) {
    const context = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      hasTouch: phone,
      isMobile: phone,
      reducedMotion: phone ? 'reduce' : 'no-preference',
    });
    const p = await context.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('request', (req) => {
      if (req.url().includes('/api/review') && req.method() === 'POST')
        errors.push('Unexpected AI call');
    });
    const button = (name) => p.getByRole('button', { name, exact: true }).first();
    const tap = (name) => button(name).click();
    const lamp = button('Desk lamp');
    const screen = p.locator('.screen');
    const desk = async (d) => assert.equal(await screen.getAttribute('data-desk'), d);
    const snap = async (name) => {
      await p.waitForTimeout(420);
      await p.screenshot({
        path: 'validation/run/appearance-' + name + (phone ? '-phone' : '') + '.png',
      });
    };
    const audit = async (name) => {
      if (live) return;
      await p.waitForTimeout(300);
      const problems = (
        await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
      ).violations;
      for (const i of problems)
        errors.push([name, i.id, i.nodes[0].target, i.nodes[0].failureSummary]);
    };
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await lamp.waitFor();
    await p.evaluate(() => document.fonts.ready);
    await desk('Day');
    const original = await p.locator('.printing').textContent();
    const savePdf = async () => {
      await tap('Export project');
      const file = p.waitForEvent('download', { timeout: 25000 });
      await tap('Download PDF');
      const dl = await file;
      const bytes = await fs.readFile(await dl.path());
      assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
      await tap('Close');
      return bytes;
    };
    const dayPdf = await savePdf();
    if (phone) {
      await lamp.tap();
      await desk('Night');
      await lamp.tap();
      await desk('Day');
      assert.equal(
        await p.locator('.shade').evaluate((el) => getComputedStyle(el).animationName),
        'none',
      );
    } else {
      const box = await lamp.boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + 45);
      await p.mouse.down();
      await p.mouse.move(box.x + box.width / 2, box.y + 80, { steps: 8 });
      await p.mouse.up();
      await desk('Night');
      await lamp.press('Space');
      await desk('Day');
      await p.locator('.finding').first().hover();
      await p.locator('.evidence-trace').waitFor();
    }
    await tap('Desk lamp');
    await desk('Night');
    await p.mouse.move(0, 0);
    await snap('night');
    await audit('night');
    await tap('Appearance');
    await audit('appearance');
    await tap('Illustrated letter');
    await tap('Minimal');
    await desk('Minimal');
    await tap('Night');
    await desk('Night');
    await p.getByRole('switch', { name: 'Focus mode' }).click();
    await tap('Close');
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await lamp.waitFor();
    await desk('Night');
    assert(await button('Show blueprint').isVisible());
    assert(await button('Exit focus').isVisible());
    assert(await button('Play reply').isVisible());
    assert.equal(await p.locator('.drawing').count(), 0);
    await tap('Questions');
    await audit('focus questions');
    assert(await p.locator('.original').isHidden());
    await tap('Brief');
    await audit('focus brief');
    assert.equal(await p.locator('.printing').textContent(), original);
    const nightPdf = await savePdf();
    assert(dayPdf.equals(nightPdf), 'Theme or focus altered exported PDF');
    await tap('Exit focus');
    await tap('Review');
    await p.locator('.flight').waitFor();
    await tap('Play reply');
    await audit('playback');
    await tap('Close');
    await tap('Show blueprint');
    await tap('Add client reply');
    await tap('Try sample reply');
    await tap('Compare reply');
    await audit('comparison');
    for (let i = 0; i < 3; i++) await tap('Accept');
    await tap('View updated brief');
    await tap('Review');
    assert.match(await p.locator('.serial').innerText(), /4\/5/);
    assert.match(await p.locator('.proof-date').innerText(), /15 January 2027/);
    await tap('Undo last change');
    assert.match(await p.locator('.serial').innerText(), /3\/5/);
    await tap('Appearance');
    await tap('Reset');
    await tap('Close');
    await desk('Day');
    if (!live) {
      for (const [kind, message] of [
        ['Store', 'Create an online store.'],
        ['Design', 'Create a poster.'],
        ['Dashboard', 'Build a dashboard.'],
      ]) {
        await tap('New request');
        await p.locator('dialog textarea').fill(message);
        await tap('Review request');
        await tap('Replace review');
        assert.equal(await p.locator('.drawing').getAttribute('data-kind'), kind);
        assert(await p.locator('.scenery').isVisible());
        await snap(kind);
      }
      for (const width of [
        320, 360, 369, 370, 375, 390, 412, 460, 600, 768, 800, 801, 900, 940, 941, 1024, 1100, 1101,
        1200, 1280, 1366, 1440, 1536, 1920,
      ]) {
        await p.setViewportSize({ width, height: 760 });
        assert(
          await p.evaluate(() => {
            const bar = document.querySelector('.bar');
            return (
              document.documentElement.scrollWidth <= innerWidth &&
              bar.scrollWidth <= bar.clientWidth + 1
            );
          }),
          String(width),
        );
      }
    }
    console.log(
      'PASS',
      phone ? 'touch' : 'desktop',
      url,
      'lighting, focus, preferences, live ticket, undo and identical PDF',
    );
    await p.context().close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  app?.httpServer.close();
}
