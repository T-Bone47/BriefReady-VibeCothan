import { preview } from 'vite';
import fs from 'node:fs/promises';
await fs.mkdir('validation/run', { recursive: true });
const app = await preview({
  root: '.',
  preview: { host: '127.0.0.1', port: 4186, strictPort: true },
});
import { chromium } from 'playwright-core';
import { AxeBuilder } from '@axe-core/playwright';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const errors = [];
try {
  const c = await browser.newContext({
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  const resize = async (width, height = 860) => {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(200);
  };
  const snap = async (name) => {
    await p.waitForTimeout(240);
    await p.screenshot({
      path: 'validation/run/' + name + '.png',
      fullPage: true,
    });
  };
  const tap = async (name) => p.getByRole('button', { name, exact: true }).first().click();
  const axe = async (name) => {
    let issues = (
      await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    ).violations;
    console.log(
      name,
      issues.map((i) => [i.id, i.nodes[0].target, i.nodes[0].failureSummary]),
    );
    assert.equal(issues.length, 0);
  };
  p.setDefaultNavigationTimeout(90000);
  p.setDefaultTimeout(10000);
  await p.goto('http://127.0.0.1:4186/', { waitUntil: 'networkidle' });

  const paste = () => p.evaluate(() => navigator.clipboard.readText());
  const dialog = p.locator('dialog');
  await p.evaluate(() => {
    window.print = () => {
      throw new Error('Unexpected print dialog');
    };
  });
  const downloadPdf = async (name, format = 'A4', pages = 1) => {
    await dialog.getByLabel('PDF paper size').selectOption(format);
    const file = p.waitForEvent('download', { timeout: 15000 });
    await tap('Download PDF');
    const download = await file;
    assert.match(download.suggestedFilename(), /-project-brief\.pdf$/);
    const path = 'validation/run/direct-' + name + '-' + format + '.pdf';
    await download.saveAs(path);
    const content = (await fs.readFile(path)).toString('latin1');
    assert(content.startsWith('%PDF-1.7'));
    assert.equal(content.match(/\/Type \/Page\b/g)?.length, pages);
    assert(
      content.includes(format === 'A4' ? '/MediaBox [0 0 595.28 841.89]' : '/MediaBox [0 0 612 792]'),
    );
    assert(content.includes('/ToUnicode'));
    assert(content.trimEnd().endsWith('%%EOF'));
  };
  const close = () => p.keyboard.press('Escape');
  const txt = () => p.locator('.result').innerText();
  const fit = async () =>
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      String(p.viewportSize().width),
    );
  await p.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[1536, 743], [1280, 720], [1366, 768]]) {
    await resize(width, height);
    await fit();
    assert(await p.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
      `Unexpected page scroll on the initial review at ${width}x${height}`);
  }
  await resize(1280, 600);
  await p.mouse.move(250, 300);
  await p.mouse.wheel(0, 800);
  await p.waitForFunction(() => scrollY > 0 && document.querySelector('footer').getBoundingClientRect().bottom <= innerHeight + 1);
  await p.evaluate(() => window.scrollTo(0, 0));
  await resize(1366, 768);
  await snap('wide2');
  const initialReview = await txt();
  await tap('Show illustrated letter');
  await p.locator('.flight').waitFor();
  await tap('Show blueprint');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await tap('Play reply');
  await dialog.getByRole('button', { name: 'Play example' }).waitFor();
  for (const n of [2, 3, 4]) {
    await tap('Next frame');
    assert.match(await dialog.innerText(), new RegExp(n + '/5 resolved'));
  }
  assert.equal(await dialog.locator('mark').textContent(), '15 January 2027');
  await axe('example playback');
  await tap('Replay');
  await tap('Pause example');
  await tap('Show answer 2 for Form fields');
  assert.match(await dialog.innerText(), /3\/5 resolved/);
  await tap('Previous frame');
  await tap('Review example reply');
  await dialog.getByRole('heading', { name: 'Client reply' }).waitFor();
  await close();
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await txt(), initialReview);
  await resize(360, 740);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  for (const i of [1, 2, 3, 4, 5, 6, 0]) {
    await p.locator('.project').click();
    await dialog.locator('.example').nth(i).click();
    const before = await txt();
    await tap('Export project');
    await downloadPdf('example' + i);
    await tap('Preview client brief');
    await downloadPdf('example' + i, 'Letter');
    await close();
    // Chromium emits a PDF page dictionary per sheet. Exercise its default
    // headers as well as both paper sizes used for client handoffs.
    for (const format of ['A4', 'Letter']) {
      const pdf = await p.pdf({ format, displayHeaderFooter: true, printBackground: false });
      assert.equal(
        pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,
        1,
        'sample ' + i + ' on ' + format,
      );
    }
    await tap('Play reply');
    const frames = dialog.locator('.filmControls > div button');
    assert((await frames.count()) >= 3);
    await frames.last().click();
    assert((await dialog.locator('mark').textContent()).length > 0);
    if (i === 6) assert.match(await dialog.innerText(), /needs your approval/);
    await fit();
    assert(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth));
    await close();
    assert.equal(await txt(), before);
  }
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await resize(1366, 768);
  console.log('PASS all seven preview sequences without changing the review');
  console.log('PASS all seven sample PDFs fit a single sheet on A4 and Letter');
  assert.equal(
    await p.locator('#original').textContent(),
    'We need a simple cake order form ASAP. We’ll supply photos. No online payments.',
  );
  await p.keyboard.press('Control+k');
  const search = dialog.getByRole('combobox');
  await search.waitFor();
  await axe('quick actions');
  await search.fill('xxxxxx');
  await dialog.getByText(/No matching actions/).waitFor();
  await search.fill('brief');
  await p.keyboard.press('ArrowDown');
  assert.equal(await search.getAttribute('aria-activedescendant'), 'cmd-1');
  await p.keyboard.press('ArrowUp');
  await p.keyboard.press('Enter');
  assert(await p.locator('.deliver').isVisible());
  await tap('Review');
  const highlighter = p.getByRole('button', { name: 'Show highlights' });
  await highlighter.click();
  assert.equal(await highlighter.getAttribute('aria-pressed'), 'false');
  assert.equal(
    await p
      .locator('#original mark')
      .first()
      .evaluate(async (e) => {
        await Promise.all(e.getAnimations().map((a) => a.finished));
        return getComputedStyle(e).boxShadow;
      }),
    'none',
  );
  await highlighter.click();
  assert.equal(await highlighter.getAttribute('aria-pressed'), 'true');
  await p.locator('.project').click();
  assert.equal(await dialog.locator('.example').count(), 7);
  await close();
  await p.locator('.finding').first().hover();
  await p.locator('.evidence-trace').waitFor();
  assert(await p.locator('#original mark[data-active="true"]').isVisible());
  await p.locator('#original mark').first().hover();
  assert(await p.locator('.finding[data-lit="true"]').isVisible());
  const group = p.locator('.group-title').first();
  await group.click();
  assert.equal(await group.getAttribute('aria-expanded'), 'false');
  assert(await p.locator('.entries').first().isHidden());
  await group.click();
  const mark = p.locator('#original mark').first();
  await mark.focus();
  await p.keyboard.press('Enter');
  await p.locator('#inspector:focus').waitFor();
  await close();
  await p.locator('#inspector').waitFor({ state: 'hidden' });
  await p.locator('#original mark:focus').waitFor();
  await tap('Copy brief');
  assert.match(await paste(), /cake order form/);
  await tap('Review questions');
  await tap('Copy questions');
  const q = (await paste()).replace(/\r/g, '');
  console.log(q);
  assert.equal(q.split('\n\n').length, 3);
  assert.match(q, /reserve a cake/);
  await resize(390, 844);
  await snap('qa2');
  assert(await p.locator('.project small').isVisible());
  await tap('Preview');
  assert.equal((await dialog.locator('.outgoing').innerText()).replace(/\r/g, ''), q);
  await close();
  await tap('Preview impact');
  await snap('expanded2');
  assert(await p.getByText('Instant confirmation', { exact: true }).isVisible());
  await p.getByLabel('Edit question').fill('Do you need staff approval?');
  await tap('Move down');
  await tap('Copy questions');
  assert.match(await paste(), /2. Do you need staff approval/);
  await tap('Preview');
  assert.equal(
    (await dialog.locator('.outgoing').innerText()).replace(/\r/g, ''),
    (await paste()).replace(/\r/g, ''),
  );
  await close();
  await tap('Client reply');
  await tap('Try sample reply');
  await tap('Compare reply');
  await snap('reply');
  assert.equal(await dialog.getByText('Accept', { exact: true }).count(), 3);
  for (let i = 0; i < 3; i++) await tap('Accept');
  await tap('View updated brief');
  await snap('brief2');
  await p.locator('.record .read').first().click();
  await p.locator('#inspector:focus').waitFor();
  await tap('Close evidence');
  await p.locator('.record .read:focus').waitFor();
  assert(await p.locator('.original').isHidden());
  await tap('Copy brief');
  assert.match(await paste(), /15 January 2027/);
  assert.doesNotMatch(await paste(), /ASAP|Instant confirmation/);
  await tap('Undo last change');
  await tap('Copy brief');
  assert.doesNotMatch(await paste(), /15 January/);
  await tap('Edit Deliverable');
  await tap('Action wording');
  await tap('Apply to brief');
  await tap('Copy brief');
  assert.match(await paste(), /Build the .cake order form/);
  await tap('Edit Deliverable');
  await dialog.locator('textarea').fill('Add online payments via Stripe');
  assert.match(await dialog.innerText(), /Conflicts/);
  await tap('Save proposal');
  await tap('Copy brief');
  assert.doesNotMatch(await paste(), /Stripe/);
  await tap('Copy checklist');
  assert.doesNotMatch(await paste(), /Stripe/);
  await p.locator('.check input').first().check();
  await tap('Copy checklist');
  assert.match(await paste(), /\[x\]/);
  await tap('Export project');
  await tap('Copy full report');
  assert.doesNotMatch(await paste(), /Stripe/);
  await downloadPdf('checked');
  const down = p.waitForEvent('download');
  await tap('Markdown');
  await (await down).saveAs('validation/run/export.md');
  assert.doesNotMatch(await fs.readFile('validation/run/export.md', 'utf8'), /Stripe/);
  await close();
  await p.pdf({
    path: 'validation/run/checklist.pdf',
    format: 'A4',
    printBackground: true,
  });
  await tap('Review');
  await tap('Add client reply');
  await dialog.locator('textarea').fill('Add online payments.');
  await tap('Compare reply');
  await tap('Review conflict');
  await tap('Confirm replacement');
  await tap('View updated brief');
  await tap('Copy brief');
  assert.doesNotMatch(await paste(), /No online payments/);
  await tap('Undo last change');
  await tap('Copy brief');
  assert.match(await paste(), /No online payments/);
  console.log(
    'PASS replies, conflicts, undo, question reordering, proposal isolation, checklist and exports',
  );
  await tap('New request');
  await dialog.locator('textarea').fill('Build a website. The shop accepts gift vouchers. No checkout.');
  await tap('Review request');
  await tap('Replace review');
  await tap('Add evidence');
  await dialog.getByLabel('Topic').selectOption('Features');
  await dialog.getByLabel('Or pick a sentence').selectOption('17');
  await tap('Add quote');
  await tap('Brief');
  assert.match(await txt(), /gift voucher/);
  await tap('Review');
  await p.route('**/api/review', async (r) => r.fulfill({ status: 503, body: '' }));
  await tap('Check with Gemini');
  await tap('Send message to Gemini');
  await dialog.getByText(/Gemini is unavailable/).waitFor();
  await close();
  console.log('PASS manual review and failure handling');
  await p.reload({ waitUntil: 'networkidle' });
  await tap('New request');
  await dialog.locator('input').fill('Bakery & Café <studio>');
  await dialog
    .locator('textarea')
    .fill(
      'Build a website. Pages: Home, About and Contact. Add a contact form. Include filters and charts. Staff must approve each request. Collect name, phone and pickup date. Launch by 15 January 2027. We will supply the photos. No online payments. Audience: family businesses. File formats: SVG and PNG. Data source: weekly delivery CSV.',
    );
  await tap('Review request');
  await tap('Export project');
  await downloadPdf('long', 'A4', 2);
  await downloadPdf('long', 'Letter', 2);
  console.log('PASS desktop and mobile PDF downloads, including two-page layouts');
  await p.reload({ waitUntil: 'networkidle' });
  for (const w of [
    320, 360, 375, 390, 412, 430, 600, 768, 800, 801, 900, 1024, 1280, 1366, 1440, 1920,
  ]) {
    await resize(w, 810);
    for (const t of ['Review', 'Questions', 'Brief']) {
      await tap(t);
      await fit();
      if (w === 390 && t === 'Questions') {
        const box = await p.getByRole('button', { name: 'Copy questions' }).boundingBox();
        assert(box.y + box.height <= 810);
      }
    }
    console.log('fit', w);
  }
  await axe('brief');
  await tap('Review');
  await axe('review');
  await resize(390, 844);
  await tap('Questions');
  await axe('questions');
  await tap('New request');
  await dialog.locator('input').fill('A'.repeat(70));
  const long = 'Build a website. '.padEnd(4000, 'x');
  await dialog.locator('textarea').fill(long);
  await p.keyboard.press('Control+Enter');
  await tap('Jump to scope review');
  await p.locator('.result:focus').waitFor();
  const panel = await p.locator('.result').boundingBox();
  const nav = await p.locator('nav').boundingBox();
  assert(panel.y >= 0 && panel.y + panel.height <= nav.y);
  assert.equal(await p.locator('#original').textContent(), long);
  for (const w of [320, 390, 800, 801, 1024, 1440]) {
    await resize(w, 810);
    await fit();
  }
  console.log('PASS maximum-length request, shortcut and mobile jump');
  await p.reload({ waitUntil: 'networkidle' });
  await resize(390, 844);
  await tap('Scope readiness');
  assert.match(await dialog.innerText(), /20%/);
  await axe('readiness');
  await close();
  await snap('mobile-review');
  assert((await p.getByRole('button', { name: 'Take a tour' }).boundingBox()).width > 70);
  await tap('Take a tour');
  await tap('Choose questions');
  await tap('Try reply');
  await dialog.locator('.change summary').first().click();
  await dialog.getByText('After acceptance').first().waitFor();
  await axe('reply comparison');
  for (let i = 0; i < 3; i++) await tap('Accept');
  await tap('View updated brief');
  await tap('Finish');
  await tap('Review');
  await tap('Scope readiness');
  assert.match(await dialog.innerText(), /80%/);
  await close();
  await tap('New request');
  await dialog.locator('input').fill('Registration');
  await dialog
    .locator('textarea')
    .fill('Build a registration form. Collect name and email. Launch by 10 May 2027.');
  await tap('Review request');
  await tap('Replace review');
  const reply = async (text) => {
    await tap('Review');
    await tap('Add client reply');
    await dialog.locator('textarea').fill(text);
    await tap('Compare reply');
  };
  await reply('Also collect phone number.');
  await tap('Accept');
  await tap('View updated brief');
  await tap('Copy brief');
  assert.match(await paste(), /name and email[\s\S]*phone number/);
  await reply('Actually launch by 15 May 2027, not 10 May 2027.');
  assert.match(await dialog.innerText(), /10 May 2027/);
  assert.equal(await dialog.locator('.candidate').count(), 1);
  await snap('dateCorrection');
  await tap('Review conflict');
  await tap('Confirm replacement');
  await tap('View updated brief');
  await tap('Copy brief');
  assert.match(await paste(), /15 May 2027/);
  assert.doesNotMatch(await paste(), /10 May 2027/);
  await tap('Save or restore');
  await axe('recovery');
  await tap('Save on device');
  await dialog.getByText(/Saved on this device/).waitFor();
  const backup = p.waitForEvent('download');
  await tap('Download private backup');
  const path = await (await backup).path();
  await p.reload({ waitUntil: 'networkidle' });
  await tap('Save or restore');
  await tap('Open saved copy');
  await tap('Restore project');
  assert.match(await p.locator('#original').innerText(), /registration form/);
  await tap('Save or restore');
  await tap('Delete saved copy');
  await tap('Delete snapshot');
  await dialog
    .getByLabel('Import backup')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await dialog.getByText(/Invalid or unsupported/).waitFor();
  await dialog.getByLabel('Import backup').setInputFiles(path);
  await tap('Restore project');
  await tap('Brief');
  await tap('Copy brief');
  assert.match(await paste(), /15 May 2027/);
  assert.match(await paste(), /name and email[\s\S]*phone number/);
  await tap('Export project');
  await tap('Preview client brief');
  assert.match(await dialog.innerText(), /Client confirmation/);
  assert.doesNotMatch(await dialog.innerText(), /10 May 2027/);
  await axe('handoff');
  await close();
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await tap('Review');
  assert.equal(
    await p
      .locator('nav button')
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
    '0s',
  );
  console.log(
    'PASS guided demo, readiness, corrections, additional fields, private recovery, backup import, client preview and reduced motion',
  );
  console.log('errors', errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await app.httpServer.close();
}
