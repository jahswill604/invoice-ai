import { COLUMN_KEYS, pageDims } from './defaults';
import { lineHeightMm, wrapLines } from './layout';
import type { Align, FontFamily, FontWeight } from './types';
import { color, isRecord, oneOf, str } from './util';

// The AI says WHAT is printed on the form; this file decides WHERE it goes, top to bottom,
// so parts can never overlap or bunch up. Same idea as a web page that flows in order.

const TOKEN = /^[a-z]+\.[a-zA-Z]+$/;
const MARGIN = 12;

const list = (v: unknown, max: number) =>
  (Array.isArray(v) ? v : []).slice(0, max).map((s) => str(s, 500)).filter(Boolean);
const count = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;

export function buildFormTemplate(spec: Record<string, unknown>): Record<string, unknown> {
  const page = { size: oneOf(spec.paper, ['A4', 'A5', 'Letter', 'Legal'] as const, 'A4'), orientation: 'portrait' as const, margin: 8 };
  const { w: W, h: H } = pageDims(page);
  const k = W / 210; // shrink type and spacing on smaller paper
  const left = MARGIN * k;
  const full = W - 2 * left;
  const primary = color(spec.colour, '#1f2b8a');

  type El = Record<string, unknown>;
  const elements: El[] = [];

  const text = (
    value: string, x: number, y: number, w: number, size: number,
    o: { bold?: boolean; align?: Align; family?: FontFamily; flow?: string; color?: string } = {},
  ) => {
    const family = o.family ?? 'Helvetica';
    const weight: FontWeight = o.bold ? 'bold' : 'normal';
    const fontSize = Math.max(6, size * k);
    const h = wrapLines(value, family, weight, fontSize, w).length * lineHeightMm(fontSize);
    elements.push({ type: 'text', text: value, x, y, w, h, fontSize, fontFamily: family, fontWeight: weight, color: o.color ?? 'primary', align: o.align ?? 'left', flow: o.flow ?? 'static' });
    return h;
  };
  const box = (x: number, y: number, w: number, h: number, o: { fill?: string; border?: number; flow?: string } = {}) =>
    elements.push({ type: 'box', x, y, w, h, fill: o.fill ?? 'none', borderColor: 'primary', borderWidth: o.border ?? 0, flow: o.flow ?? 'static' });
  const rule = (x: number, y: number, w: number, flow = 'static') => box(x, y, w, 0.35, { fill: 'primary', flow });

  let y = left;
  if (spec.hasLogo === true) {
    elements.push({ type: 'image', src: null, x: W - left - 30 * k, y, w: 30 * k, h: 24 * k, flow: 'static' });
  }
  // Two-line shop name in a serif face (the nearest built-in font to a handwritten one).
  y += text(str(spec.name, 200) || '{{business.name}}', left, y, full * 0.6, 32, { bold: true, family: 'Times' }) + 3 * k;
  for (const contact of list(spec.contacts, 6)) y += text(contact, left, y, full, 11, { bold: true }) + 1.5 * k;
  y += 3 * k;

  const badge = 42 * k;
  box(left, y, badge, 9 * k, { fill: 'primary' });
  text(str(spec.title, 40) || 'INVOICE', left, y + 2 * k, badge, 13, { bold: true, align: 'center', color: '#ffffff' });
  text(`${str(spec.numberLabel, 20) || 'No.'} {{invoice.number}}`, left + full - 70 * k, y + 1.5 * k, 70 * k, 15, { bold: true, align: 'right' });
  y += 13 * k;

  // Name, Date, Address and similar write-in lines, one under another.
  for (const field of (Array.isArray(spec.fields) ? spec.fields : []).slice(0, 8)) {
    if (!isRecord(field)) continue;
    const label = str(field.label, 60);
    const token = str(field.token, 40);
    const labelW = Math.min(full * 0.4, label.length * 2.4 * k + 2);
    text(label, left, y, labelW, 11);
    if (TOKEN.test(token)) text(`{{${token}}}`, left + labelW + 1, y, full - labelW - 1, 11, { color: '#0f172a' });
    rule(left + labelW, y + 5 * k, full - labelW);
    y += 7.5 * k;
    for (let i = 0; i < count(field.extraLines, 0, 3, 0); i++) {
      rule(left, y + 5 * k, full);
      y += 7.5 * k;
    }
  }
  y += 2 * k;

  // Everything below the table is measured first, so the rows can be sized to keep one page.
  const terms = list(spec.terms, 8);
  const wordsLines = count(spec.wordsLines, 0, 4, 0);
  const signatures = [str(spec.signatureLeft, 120), str(spec.signatureRight, 120)];
  const footerH = (10 + terms.length * 5 + wordsLines * 7.5 + (signatures.some(Boolean) ? 20 : 0)) * k;

  const rows = count(spec.rows, 1, 30, 12);
  const headerHeight = 10 * k;
  const rowHeight = Math.min(9, Math.max(5, (H - page.margin - footerH - y - headerHeight) / rows));
  const columns = (Array.isArray(spec.columns) ? spec.columns : []).filter(isRecord).map((c) => ({
    label: c.label,
    width: c.width,
    key: oneOf(c.key, COLUMN_KEYS, 'custom'),
    align: c.align,
  }));
  elements.push({ type: 'table', x: left, y, w: full, columns, minRows: rows, rowHeight, headerHeight, headerFill: 'primary', headerColor: '#ffffff', borderColor: 'primary', fontSize: Math.max(6, 10 * k), headerFontSize: Math.max(6, 9 * k) });
  y += headerHeight + rows * rowHeight + 3 * k;

  const flow = 'after-table';
  const totalW = 40 * k;
  const totalX = left + full - totalW;
  box(totalX, y, totalW, 8 * k, { border: 0.4, flow });
  text(str(spec.totalLabel, 30) || 'TOTAL', totalX - 26 * k, y + 2 * k, 24 * k, 11, { bold: true, align: 'right', flow });
  text('{{totals.grandTotal}}', totalX, y + 2 * k, totalW - 2, 11, { bold: true, align: 'right', flow, color: '#0f172a' });
  let termsY = y;
  for (const term of terms) termsY += text(term, left, termsY, totalX - left - 30 * k, 9, { bold: true, flow }) + 0.5 * k;
  y = Math.max(termsY, y + 8 * k) + 2 * k;

  if (wordsLines > 0) {
    const label = str(spec.wordsLabel, 40) || 'Amount in Words:';
    const labelW = 36 * k;
    text(label, left, y, labelW, 10, { flow });
    text('{{totals.amountInWords}}', left + labelW, y, full - labelW, 10, { flow, color: '#0f172a' });
    for (let i = 0; i < wordsLines; i++) {
      rule(i === 0 ? left + labelW : left, y + 5 * k, i === 0 ? full - labelW : full, flow);
      y += 7.5 * k;
    }
  }

  y += 12 * k;
  const signW = 66 * k;
  signatures.forEach((label, i) => {
    if (!label) return;
    const x = i === 0 ? left : left + full - signW;
    rule(x, y, signW, flow);
    text(label, x, y + 1.5 * k, signW, 9, { bold: i === 1, align: i === 0 ? 'left' : 'right', flow });
  });

  return { page, theme: { primary, background: '#ffffff' }, elements };
}
