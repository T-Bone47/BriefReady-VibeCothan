import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';

// Use anonymous browser sessions, example text and on-device review only.
const live = process.argv.includes('--live');
const app = live
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4187, strictPort: true } });
const url = live ? 'https://briefready-vibecothan.vercel.app/' : 'http://127.0.0.1:4187/';
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN });
try {
  await mkdir('validation/run', { recursive: true });
  const errors = [];
  for (const width of [390, 1366]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 768 },
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    p.setDefaultTimeout(12000);
    p.on('pageerror', (error) => errors.push(error.message));
    const dialog = p.locator('dialog');
    const button = (name, root = p) => root.getByRole('button', { name, exact: true }).first();
    const tap = async (name, root) => button(name, root).click();
    const photo = async (name) => {
      await p.waitForTimeout(280);
      await p.screenshot({ path: 'validation/run/flow-' + name + width + '.png' });
    };
    await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await tap('Scope readiness');
    await photo('score');
    await dialog.locator('button.decision').filter({ hasText: 'Launch date' }).click();
    await p.locator('.questionText:focus').waitFor();
    assert.equal(
      await p.locator('.question:has(.impactDetails)').getAttribute('id'),
      'q-Launch date',
    );
    await p.getByLabel('Edit question').focus();
    if (width < 800) {
      assert.equal(
        await p.locator('.result > .bottom').evaluate((e) => getComputedStyle(e).position),
        'static',
      );
    }
    await tap('Move up');
    await p.waitForTimeout(270);
    assert.equal(await p.locator('.question').nth(1).getAttribute('id'), 'q-Launch date');
    await tap('Copy questions');
    await p.locator('.result .primary', { hasText: 'Copied' }).waitFor();
    assert.equal(await p.locator('.toast').count(), 0);
    await tap('Client reply');
    await tap('Try sample reply');
    await tap('Compare reply');
    const progress = dialog.locator('.review-progress');
    assert.match(await progress.innerText(), /20% ready/);
    const deadline = dialog.locator('.candidate').filter({ hasText: 'Launch date' });
    assert.match(await deadline.innerText(), /ASAP/);
    assert.match(await deadline.innerText(), /15 January 2027/);
    await tap('Accept', deadline);
    assert.match(await progress.innerText(), /40% ready/);
    assert.match(await progress.innerText(), /3 open/);
    await photo('accepted');
    const firstHeading = await dialog.locator('.candidate b').first().boundingBox();
    const bar = await progress.boundingBox();
    assert(firstHeading.y >= bar.y + bar.height, 'Progress covered next decision');
    await tap('Undo', dialog);
    assert.match(await progress.innerText(), /20% ready/);
    assert.equal(await deadline.count(), 1);
    for (let i = 0; i < 3; i++) await tap('Accept', dialog);
    assert.match(await progress.innerText(), /80% ready/);
    await tap('View updated brief');
    await tap('Copy brief');
    assert.match(await p.evaluate(() => navigator.clipboard.readText()), /15 January 2027/);
    await tap('New request');
    await dialog
      .locator('textarea')
      .fill('Create a workshop registration form. We will supply the poster. No card payments.');
    await dialog.getByPlaceholder('Workshop registration form', { exact: true }).waitFor();
    await tap('Edit suggested name');
    assert.equal(await dialog.locator('input').inputValue(), 'Workshop registration form');
    await dialog.locator('input').clear();
    await tap('Review request');
    await tap('Replace review');
    assert.match(await p.locator('.project').innerText(), /Workshop registration form/);
    await tap('Export project');
    if (!live && width === 390) {
      // A decoder failure must leave a usable retry and release the hidden renderer.
      await p.evaluate(() => {
        const decode = Image.prototype.decode;
        Image.prototype.decode = async function () {
          Image.prototype.decode = decode;
          throw Error('Simulated image decode failure');
        };
      });
      await tap('Download PDF');
      await button('Retry PDF').waitFor();
      await photo('retry');
    }
    const file = p.waitForEvent('download', { timeout: 25000 });
    await tap(!live && width === 390 ? 'Retry PDF' : 'Download PDF');
    const download = await file;
    assert.equal(await download.failure(), null);
    assert.equal(download.suggestedFilename(), 'Workshop-registration-form-project-brief.pdf');
    const again = dialog.getByRole('link', { name: 'Save again' });
    await again.waitFor();
    await photo('export');
    const repeat = p.waitForEvent('download');
    await again.click();
    assert.equal(await (await repeat).failure(), null);
    await p.getByLabel('PDF paper size').selectOption('Letter');
    assert.equal(await again.count(), 0);
    if (!live && width === 1366) {
      // A stalled renderer should be cancelled. A new attempt must still work.
      await p.evaluate(() => {
        const decode = Image.prototype.decode;
        Image.prototype.decode = function () {
          Image.prototype.decode = decode;
          return new Promise(() => {});
        };
      });
      await tap('Download PDF');
      await dialog.getByText(/PDF preparation timed out/).waitFor({ timeout: 30000 });
      assert.equal(await p.locator('body > div[aria-hidden="true"]').count(), 0);
      const retry = p.waitForEvent('download');
      await tap('Retry PDF');
      assert.equal(await (await retry).failure(), null);
    }
    await p.context().close();
    console.log(
      'PASS',
      url,
      width,
      'readiness, questions, copy, projected changes, accept, undo, naming and PDF',
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  app?.httpServer.close();
}
