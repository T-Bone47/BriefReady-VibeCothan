/// <reference types="vite/client" />
import css from './document.css?inline';
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline';
import lora from '@fontsource-variable/lora/files/lora-latin-wght-normal.woff2?inline';
import { pdfDocument, type TextLine } from './pdf';

const sizes = { A4: [595.28, 841.89], Letter: [612, 792] } as const;
export type Paper = keyof typeof sizes;

// Measure the real line boxes, including wrapped requests, rather than
// approximating a line by character count or reflowing it in the PDF.
function textLines(root: HTMLElement): TextLine[] {
  const origin = root.getBoundingClientRect();
  const lines: TextLine[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const value = node.data;
    if (!value.trim()) continue;
    const upper = getComputedStyle(node.parentElement!).textTransform === 'uppercase';
    range.selectNodeContents(node);
    const append = (start: number, end: number) => {
      range.setStart(node, start);
      range.setEnd(node, end);
      const rect = range.getBoundingClientRect();
      const text = value.slice(start, end).trim();
      if (text && rect.width && rect.height)
        lines.push({
          text: upper ? text.toUpperCase() : text,
          left: rect.left - origin.left,
          top: rect.top - origin.top,
          width: rect.width,
          height: rect.height,
        });
    };
    if (range.getClientRects().length === 1) {
      append(0, value.length);
      continue;
    }
    let start = 0,
      offset = 0,
      top = -1;
    for (const char of value) {
      range.setStart(node, offset);
      range.setEnd(node, offset + char.length);
      const r = range.getBoundingClientRect();
      if (r.width && top !== -1 && r.top > top + 2) {
        append(start, offset);
        start = offset;
      }
      if (r.width) top = r.top;
      offset += char.length;
    }
    append(start, offset);
  }
  return lines;
}

function paginate(root: HTMLElement, height: number, lines: TextLine[]) {
  const y = root.getBoundingClientRect().top;
  const rect = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
  const header = rect('thead').bottom - y;
  const end = rect('tbody').bottom - y;
  const capacity = height - header - rect('tfoot').height - 1;
  // The checklist heading's margin collapses outside .closing. Keep it on
  // the incoming sheet so it clears the repeated masthead, just as in print.
  const closingTop = rect('.open-items').bottom - y;
  const keepClosing = end - closingTop <= capacity;
  const blocks = Array.from(root.querySelectorAll('h2,.brief-row,li,.empty-row,.sign-off')).filter(
    (el) => !el.parentElement?.closest('.sign-off'),
  );
  const cuts = blocks.flatMap((el, i) => {
    const box = el.getBoundingClientRect();
    if (keepClosing && box.top - y >= closingTop) return [];
    if (el.matches('h2,.sign-off'))
      return [
        box.top -
          y -
          parseFloat(getComputedStyle(el.matches('h2') ? el : el.querySelector('h2')!).marginTop),
      ];
    if (blocks[i - 1]?.matches('h2')) return [];
    return [box.top - y];
  });
  cuts.push(closingTop);
  const pages = [];
  let start = header;
  while (start < end - 0.01) {
    let limit = end;
    if (root.classList.contains('extended') && start < closingTop) limit = closingTop;
    if (limit - start > capacity) {
      const target = start + capacity;
      const before = cuts.filter((c) => c > start + 1 && c <= target);
      // Very long user text can exceed a whole page. Split between lines.
      limit = before.length ? Math.max(...before) : target;
      const crossing = lines.find((l) => l.top < limit && l.top + l.height > limit);
      if (crossing && crossing.top > start + 1) limit = crossing.top;
    }
    if (limit <= start) throw new Error('Invalid brief size');
    pages.push({ header, start, end: limit });
    start = limit;
  }
  return pages;
}

async function render(canvas: HTMLCanvasElement, source: string, width: number, height: number) {
  const image = new Image();
  image.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        canvas.width +
        '" height="' +
        canvas.height +
        '" viewBox="0 0 ' +
        width +
        ' ' +
        height +
        '">' +
        '<foreignObject width="100%" height="100%">' +
        source +
        '</foreignObject></svg>',
    );
  await image.decode();
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0);
  // Some browsers can decode a foreignObject but paint an empty page.
  // Check the horizontal rule under the masthead before offering the file.
  const strip = ctx.getImageData(
    Math.floor(canvas.width / 2),
    0,
    1,
    Math.floor(canvas.height * 0.12),
  );
  if (!strip.data.some((value, i) => i % 4 === 0 && value < 150))
    throw new Error('Missing masthead');
}

// Only the client-safe document is cloned. The renderer never reads the
// workspace, private proposals, review history or editable question drafts.
export async function createBriefPdf(
  copy: HTMLElement,
  paper: Paper,
  signal: AbortSignal,
  progress: (message: string) => void,
  scale: 2 | 3 = 3,
) {
  signal.throwIfAborted();
  const [ptWidth, ptHeight] = sizes[paper];
  const width = Math.round((ptWidth * 96) / 72),
    height = Math.round((ptHeight * 96) / 72);
  copy.normalize();
  // Export fonts travel with the lazy PDF chunk, independent of unrelated network requests.
  const sans = 'url(' + inter + ') format("woff2")';
  const serif = 'url(' + lora + ') format("woff2")';
  const style = document.createElement('style');
  style.textContent = `
    @font-face{font-family:Inter;src:${sans};font-weight:100 900}
    @font-face{font-family:Lora;src:${serif};font-weight:400 700}
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;border:0 solid}
    svg{display:block}ul{list-style:none}
    .printing{--serif:Lora,Georgia,serif;display:block;overflow-wrap:anywhere;width:${width}px}
    ${css}`;
  const host = document.createElement('div');
  host.style.cssText =
    'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
  host.setAttribute('aria-hidden', 'true');
  const root = host.attachShadow({ mode: 'closed' });
  const frame = document.createElement('div');
  frame.className = 'printing';
  frame.append(copy);
  root.append(style, frame);
  document.body.append(host);
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const release = () => {
    host.remove();
    canvas.width = canvas.height = 0;
  };
  signal.addEventListener('abort', release, { once: true });
  try {
    // Trigger layout before waiting for the isolated font faces.
    copy.getBoundingClientRect();
    await Promise.all([document.fonts.load('14px Inter'), document.fonts.load('18px Lora')]);
    signal.throwIfAborted();
    const lines = textLines(copy);
    const pages = paginate(copy, height, lines);
    const xml = new XMLSerializer();
    const markup = xml.serializeToString(frame);
    const segment = (start: number, end: number) =>
      '<div style="height:' +
      (end - start) +
      'px;overflow:hidden"><div style="transform:translateY(-' +
      start +
      'px)">' +
      markup +
      '</div></div>';
    const pdf = pdfDocument(ptWidth, ptHeight);
    for (const [i, { header, start, end }] of pages.entries()) {
      progress('Rendering page ' + (i + 1) + ' of ' + pages.length);
      const content =
        '<div xmlns="http://www.w3.org/1999/xhtml">' +
        xml.serializeToString(style) +
        segment(0, header) +
        segment(start, end) +
        '</div>';
      await render(canvas, content, width, height);
      signal.throwIfAborted();
      const onPage = lines
        .filter((l) => l.top < header || (l.top >= start && l.top < end))
        .map((l) => ({ ...l, top: l.top < header ? l.top : l.top - start + header }));
      await pdf.add(canvas, onPage, width);
      signal.throwIfAborted();
    }
    return pdf.finish();
  } finally {
    signal.removeEventListener('abort', release);
    release();
  }
}
