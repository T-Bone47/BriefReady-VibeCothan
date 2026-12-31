// Small browser-only PDF writer. Each page contains a lossless rendering
// of the print sheet plus the same text positioned for search and copying.
export type TextLine = { text: string; left: number; top: number; width: number; height: number };
type Bytes = Uint8Array<ArrayBuffer>;
const encode = (s: string) => new TextEncoder().encode(s);
const number = (n: number) => Number(n.toFixed(3));
const hex = (n: number) => n.toString(16).padStart(2, '0');

async function compress(canvas: HTMLCanvasElement) {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < pixels.length; i += 4) {
    rgb[j++] = pixels[i];
    rgb[j++] = pixels[i + 1];
    rgb[j++] = pixels[i + 2];
  }
  const deflated = new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(deflated).arrayBuffer());
}

export function pdfDocument(width: number, height: number) {
  const chunks: Bytes[] = [];
  const offsets: number[] = [0, 0, 0];
  const pages: number[] = [];
  let size = 0;
  function push(value: Bytes | string) {
    const bytes = typeof value === 'string' ? encode(value) : value;
    chunks.push(bytes);
    size += bytes.length;
  }
  function object(dict: string, stream?: Bytes, id = offsets.length) {
    offsets[id] = size;
    push(id + ' 0 obj\n<< ' + dict);
    if (stream) {
      push(' /Length ' + stream.length + ' >>\nstream\n');
      push(stream);
      push('\nendstream');
    } else push(' >>');
    push('\nendobj\n');
    return id;
  }
  push('%PDF-1.7\n%âãÏÓ\n');
  // An empty Type 3 glyph is shared by all codes. ToUnicode maps each
  // one to the real character, including non-Latin text and punctuation.
  const glyph = object('', encode('500 0 d0'));
  function textLayer(lines: TextLine[], scale: number) {
    const codes = new Map<string, number>();
    const output = ['BT 3 Tr'];
    for (const line of lines) {
      const chars = Array.from(line.text);
      const fontSize = line.height * scale;
      const x = line.left * scale;
      const y = height - (line.top + line.height * 0.8) * scale;
      const stretch = (line.width * 200) / (chars.length * line.height);
      output.push(number(stretch) + ' Tz 1 0 0 1 ' + number(x) + ' ' + number(y) + ' Tm');
      let active = -1;
      let run = '';
      for (const char of chars) {
        if (!codes.has(char)) codes.set(char, codes.size);
        const code = codes.get(char)!;
        const font = Math.floor(code / 250);
        if (active !== font) {
          if (run) output.push('<' + run + '> Tj');
          run = '';
          active = font;
          output.push('/F' + font + ' ' + number(fontSize) + ' Tf');
        }
        run += hex((code % 250) + 1);
      }
      if (run) output.push('<' + run + '> Tj');
    }
    const chars = Array.from(codes.keys());
    const fonts = [];
    for (let i = 0; i < chars.length; i += 250) {
      const group = chars.slice(i, i + 250);
      const mappings = group.map((c, k) => {
        const unicode = c
          .split('')
          .map((part) => part.charCodeAt(0).toString(16).padStart(4, '0'))
          .join('');
        return '<' + hex(k + 1) + '> <' + unicode + '>';
      });
      const cmap = [
        '/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
        '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
        '/CMapName /BriefText def /CMapType 2 def',
        '1 begincodespacerange <01> <fa> endcodespacerange',
      ];
      while (mappings.length) {
        const batch = mappings.splice(0, 100);
        cmap.push(batch.length + ' beginbfchar', ...batch, 'endbfchar');
      }
      cmap.push('endcmap CMapName currentdict /CMap defineresource pop end end');
      const unicode = object('', encode(cmap.join('\n')));
      const font = object(
        '/Type /Font /Subtype /Type3 /FontBBox [0 0 500 1000] /FontMatrix [.001 0 0 .001 0 0] ' +
          '/CharProcs << /space ' +
          glyph +
          ' 0 R >> /Encoding << /Type /Encoding /Differences [1 ' +
          '/space '.repeat(group.length) +
          '] >> ' +
          '/FirstChar 1 /LastChar ' +
          group.length +
          ' /Widths [' +
          '500 '.repeat(group.length) +
          '] /ToUnicode ' +
          unicode +
          ' 0 R',
      );
      fonts.push('/F' + fonts.length + ' ' + font + ' 0 R');
    }
    return { fonts: fonts.join(' '), content: output.join('\n') + '\nET' };
  }
  return {
    async add(canvas: HTMLCanvasElement, lines: TextLine[], cssWidth: number) {
      const image = object(
        '/Type /XObject /Subtype /Image /Width ' +
          canvas.width +
          ' /Height ' +
          canvas.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode',
        await compress(canvas),
      );
      const { fonts, content } = textLayer(lines, width / cssWidth);
      const stream = object(
        '',
        encode('q ' + width + ' 0 0 ' + height + ' 0 0 cm /Sheet Do Q\n' + content),
      );
      pages.push(
        object(
          '/Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
            width +
            ' ' +
            height +
            '] /Resources << /Font << ' +
            fonts +
            ' >> /XObject << /Sheet ' +
            image +
            ' 0 R >> >> /Contents ' +
            stream +
            ' 0 R',
        ),
      );
    },
    finish() {
      object('/Type /Catalog /Pages 2 0 R', undefined, 1);
      object(
        '/Type /Pages /Count ' +
          pages.length +
          ' /Kids [' +
          pages.map((p) => p + ' 0 R').join(' ') +
          ']',
        undefined,
        2,
      );
      const xref = size;
      push('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
      for (const offset of offsets.slice(1)) push(String(offset).padStart(10, '0') + ' 00000 n \n');
      push('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
      return new Blob(chunks, { type: 'application/pdf' });
    },
  };
}
