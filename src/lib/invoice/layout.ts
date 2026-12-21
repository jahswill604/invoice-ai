import { FontNames } from '@pdf-lib/standard-fonts';
import { StandardFontEmbedder } from 'pdf-lib';
import { pageDims } from './defaults';
import { fillTokens, tokenValues } from './invoice-data';
import type {
  Align,
  FontFamily,
  FontWeight,
  InvoiceData,
  LineItem,
  TableColumn,
  TableElement,
  TemplateDoc,
  TemplateElement,
} from './types';

export const PT_PER_MM = 72 / 25.4;

export type Prim =
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: string | null; stroke: string | null; sw: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: string; sw: number }
  | {
      t: 'text';
      x: number;
      y: number;
      w: number;
      text: string;
      size: number;
      family: FontFamily;
      weight: FontWeight;
      color: string;
      align: Align;
      lineH: number;
    }
  | { t: 'image'; x: number; y: number; w: number; h: number; src: string }
  | { t: 'qr'; x: number; y: number; size: number; modules: boolean[][] };

export type LaidOutPage = { w: number; h: number; prims: Prim[] };
export type LayoutOptions = { qr: boolean[][] | null; designMode: boolean };

const FONT_NAMES = {
  Helvetica: { normal: FontNames.Helvetica, bold: FontNames.HelveticaBold },
  Times: { normal: FontNames.TimesRoman, bold: FontNames.TimesRomanBold },
  Courier: { normal: FontNames.Courier, bold: FontNames.CourierBold },
} as const;

const fontCache = new Map<string, StandardFontEmbedder>();
function getFont(family: FontFamily, weight: FontWeight): StandardFontEmbedder {
  const key = `${family}-${weight}`;
  let font = fontCache.get(key);
  if (!font) {
    font = StandardFontEmbedder.for(FONT_NAMES[family][weight]);
    fontCache.set(key, font);
  }
  return font;
}

const EXTRA_CHARS = new Set([0x20ac, 0x2018, 0x2019, 0x201c, 0x201d, 0x2013, 0x2014, 0x2022, 0x2026, 0x2122]);

// The built-in PDF fonts only cover Western European characters, so anything else becomes a question mark.
export function sanitizeText(input: string): string {
  let out = '';
  for (const ch of input.split('\r').join('')) {
    const c = ch.codePointAt(0) ?? 0;
    if (ch === '\n') out += ch;
    else if (c === 9) out += ' ';
    else if ((c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA_CHARS.has(c)) out += ch;
    else out += '?';
  }
  return out;
}

function measureMm(text: string, family: FontFamily, weight: FontWeight, size: number): number {
  return getFont(family, weight).widthOfTextAtSize(text, size) / PT_PER_MM;
}

export function lineHeightMm(size: number): number {
  return (size * 1.25) / PT_PER_MM;
}

export function textBaseline(p: { y: number; size: number }): number {
  return p.y + (p.size / PT_PER_MM) * 0.93;
}

export function wrapLines(
  text: string,
  family: FontFamily,
  weight: FontWeight,
  size: number,
  maxMm: number,
): string[] {
  const out: string[] = [];
  const fits = (s: string) => measureMm(s, family, weight, size) <= maxMm;
  for (const para of sanitizeText(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const candidate = line === '' ? word : `${line} ${word}`;
      if (fits(candidate)) {
        line = candidate;
        continue;
      }
      if (line !== '') {
        out.push(line);
        line = '';
      }
      if (fits(word)) {
        line = word;
        continue;
      }
      let chunk = '';
      for (const ch of word) {
        if (chunk !== '' && !fits(chunk + ch)) {
          out.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      line = chunk;
    }
    out.push(line);
  }
  return out;
}

export function resolveColor(value: string, theme: TemplateDoc['theme']): string | null {
  if (value === 'none') return null;
  if (value === 'primary') return theme.primary;
  return value;
}

export function elementBox(el: TemplateElement): { x: number; y: number; w: number; h: number } {
  if (el.type === 'table') {
    return { x: el.x, y: el.y, w: el.w, h: el.headerHeight + el.minRows * el.rowHeight };
  }
  return { x: el.x, y: el.y, w: el.w, h: el.h };
}

function columnWidths(table: TableElement): number[] {
  const total = table.columns.reduce((sum, c) => sum + c.width, 0) || 1;
  return table.columns.map((c) => (c.width / total) * table.w);
}

function cellValue(col: TableColumn, item: LineItem, index: number): string {
  switch (col.key) {
    case 'sn':
      return String(index + 1);
    case 'description':
      return item.description;
    case 'qty':
      return item.qty;
    case 'rate':
      return item.rate;
    case 'amount':
      return item.amount;
    default:
      return item.extra[col.id] ?? '';
  }
}

// Turns a template and (optionally) invoice data into drawing instructions, one list per page.
// The preview and the PDF both draw from this output, so they always match.
export function layoutInvoice(
  t: TemplateDoc,
  data: InvoiceData | null,
  opts: LayoutOptions,
): LaidOutPage[] {
  const { w: W, h: H } = pageDims(t.page);
  const margin = t.page.margin;
  const bottom = H - margin;
  const values = data ? tokenValues(data) : null;
  const sub = (text: string) => fillTokens(text, values, opts.designMode);
  const paint = (c: string) => resolveColor(c, t.theme);

  const newPage = (): LaidOutPage => {
    const pg: LaidOutPage = { w: W, h: H, prims: [] };
    const bg = paint(t.theme.background);
    if (bg) pg.prims.push({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: bg, stroke: null, sw: 0 });
    return pg;
  };
  const pages: LaidOutPage[] = [newPage()];

  const placeholder = (pg: LaidOutPage, x: number, y: number, w: number, h: number, label: string) => {
    pg.prims.push({ t: 'rect', x, y, w, h, fill: '#f8fafc', stroke: '#94a3b8', sw: 0.3 });
    const size = 8;
    pg.prims.push({
      t: 'text', x, y: y + h / 2 - lineHeightMm(size) / 2, w, text: label, size,
      family: 'Helvetica', weight: 'normal', color: '#64748b', align: 'center', lineH: lineHeightMm(size),
    });
  };

  const drawElement = (pg: LaidOutPage, el: TemplateElement, dy: number) => {
    const y = el.y + dy;
    if (el.type === 'box') {
      const fill = paint(el.fill);
      const stroke = el.borderWidth > 0 ? paint(el.borderColor) : null;
      if (fill || stroke) pg.prims.push({ t: 'rect', x: el.x, y, w: el.w, h: el.h, fill, stroke, sw: el.borderWidth });
    } else if (el.type === 'text') {
      const lh = lineHeightMm(el.fontSize);
      const lines = wrapLines(sub(el.text), el.fontFamily, el.fontWeight, el.fontSize, el.w);
      lines.forEach((line, i) => {
        if (line === '') return;
        pg.prims.push({
          t: 'text', x: el.x, y: y + i * lh, w: el.w, text: line, size: el.fontSize,
          family: el.fontFamily, weight: el.fontWeight, color: paint(el.color) ?? '#000000',
          align: el.align, lineH: lh,
        });
      });
    } else if (el.type === 'image') {
      if (el.src) pg.prims.push({ t: 'image', x: el.x, y, w: el.w, h: el.h, src: el.src });
      else if (opts.designMode) placeholder(pg, el.x, y, el.w, el.h, 'Logo');
    } else if (el.type === 'qr') {
      const size = Math.min(el.w, el.h);
      if (opts.qr) pg.prims.push({ t: 'qr', x: el.x, y, size, modules: opts.qr });
      else placeholder(pg, el.x, y, size, size, 'QR code');
    }
  };

  const table = t.elements.find((e): e is TableElement => e.type === 'table');
  const others = t.elements.filter((e) => e.type !== 'table');
  const staticEls = others.filter((e) => e.flow === 'static');
  const afterEls = others.filter((e) => e.flow === 'after-table');
  const lastEls = others.filter((e) => e.flow === 'last-page');

  staticEls.forEach((el) => drawElement(pages[0], el, 0));

  if (!table) {
    afterEls.forEach((el) => drawElement(pages[0], el, 0));
    lastEls.forEach((el) => drawElement(pages[0], el, 0));
    return pages;
  }

  const cols = columnWidths(table);
  const pad = table.padding;
  const lh = lineHeightMm(table.fontSize);
  const hlh = lineHeightMm(table.headerFontSize);
  const items = data ? data.items : [];

  type Row = { cells: string[][]; h: number };
  const rows: Row[] = items.map((item, index) => {
    const cells = table.columns.map((col, ci) =>
      wrapLines(cellValue(col, item, index), table.fontFamily, 'normal', table.fontSize, Math.max(1, cols[ci] - 2 * pad)),
    );
    const lines = Math.max(1, ...cells.map((c) => c.length));
    return { cells, h: Math.max(table.rowHeight, lines * lh + 2 * pad) };
  });
  while (rows.length < table.minRows) {
    rows.push({ cells: table.columns.map(() => []), h: table.rowHeight });
  }

  type Seg = { pg: LaidOutPage; top: number; rowYs: number[] };
  const borderColor = paint(table.borderColor);

  const startSegment = (pg: LaidOutPage, top: number): Seg => {
    const fill = paint(table.headerFill);
    if (fill) pg.prims.push({ t: 'rect', x: table.x, y: top, w: table.w, h: table.headerHeight, fill, stroke: null, sw: 0 });
    let cx = table.x;
    table.columns.forEach((col, ci) => {
      const lines = wrapLines(col.label, table.fontFamily, 'bold', table.headerFontSize, Math.max(1, cols[ci] - 2 * pad));
      const startY = top + (table.headerHeight - lines.length * hlh) / 2;
      lines.forEach((line, li) => {
        if (line === '') return;
        pg.prims.push({
          t: 'text', x: cx + pad, y: startY + li * hlh, w: cols[ci] - 2 * pad, text: line,
          size: table.headerFontSize, family: table.fontFamily, weight: 'bold',
          color: paint(table.headerColor) ?? '#ffffff', align: col.align, lineH: hlh,
        });
      });
      cx += cols[ci];
    });
    return { pg, top, rowYs: [] };
  };

  const drawRow = (seg: Seg, row: Row, y: number, index: number) => {
    const zebra = paint(table.zebra);
    if (zebra && index % 2 === 1) {
      seg.pg.prims.push({ t: 'rect', x: table.x, y, w: table.w, h: row.h, fill: zebra, stroke: null, sw: 0 });
    }
    let cx = table.x;
    table.columns.forEach((col, ci) => {
      const lines = row.cells[ci];
      const startY = y + (row.h - lines.length * lh) / 2;
      lines.forEach((line, li) => {
        if (line === '') return;
        seg.pg.prims.push({
          t: 'text', x: cx + pad, y: startY + li * lh, w: cols[ci] - 2 * pad, text: line,
          size: table.fontSize, family: table.fontFamily, weight: 'normal', color: '#0f172a',
          align: col.align, lineH: lh,
        });
      });
      cx += cols[ci];
    });
    seg.rowYs.push(y);
  };

  const finishSegment = (seg: Seg, end: number) => {
    if (!borderColor || table.borderWidth <= 0) return;
    const sw = table.borderWidth;
    const line = (x1: number, y1: number, x2: number, y2: number) =>
      seg.pg.prims.push({ t: 'line', x1, y1, x2, y2, stroke: borderColor, sw });
    const x0 = table.x;
    const x1 = table.x + table.w;
    line(x0, seg.top, x1, seg.top);
    line(x0, end, x1, end);
    line(x0, seg.top, x0, end);
    line(x1, seg.top, x1, end);
    line(x0, seg.top + table.headerHeight, x1, seg.top + table.headerHeight);
    seg.rowYs.slice(1).forEach((ry) => line(x0, ry, x1, ry));
    if (table.showVertical) {
      let cx = x0;
      cols.slice(0, -1).forEach((cw) => {
        cx += cw;
        line(cx, seg.top, cx, end);
      });
    }
  };

  // Rows are never split: a row that does not fit moves to a new page, which repeats the header.
  let page = pages[0];
  let seg = startSegment(page, table.y);
  let cursor = table.y + table.headerHeight;
  rows.forEach((row, index) => {
    if (cursor + row.h > bottom + 0.001 && seg.rowYs.length > 0) {
      finishSegment(seg, cursor);
      page = newPage();
      pages.push(page);
      seg = startSegment(page, margin);
      cursor = margin + table.headerHeight;
    }
    drawRow(seg, row, cursor, index);
    cursor += row.h;
  });
  finishSegment(seg, cursor);
  const tableEnd = cursor;

  // Elements that follow the table keep their distance from the table end.
  const designBottom = table.y + table.headerHeight + table.minRows * table.rowHeight;
  const gaps = afterEls.map((el) => el.y - designBottom);
  if (afterEls.length > 0) {
    const blockBottom = Math.max(...afterEls.map((el, i) => tableEnd + gaps[i] + el.h));
    if (blockBottom > bottom + 0.001) {
      page = newPage();
      pages.push(page);
      const minGap = Math.min(...gaps);
      afterEls.forEach((el, i) => drawElement(page, el, margin + gaps[i] - minGap - el.y));
    } else {
      afterEls.forEach((el, i) => drawElement(page, el, tableEnd + gaps[i] - el.y));
    }
  }
  lastEls.forEach((el) => drawElement(pages[pages.length - 1], el, 0));
  return pages;
}
