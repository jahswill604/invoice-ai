import { ALIGNS, COLUMN_KEYS, FONT_FAMILIES, SIZE_NAMES, defaultColumns, defaultTable, pageDims } from './defaults';
import type { TableColumn, TableElement, TemplateDoc, TemplateElement } from './types';
import { color, isRecord, newId, num, oneOf, str } from './util';

const FLOWS = ['static', 'after-table', 'last-page'] as const;
const ORIENTATIONS = ['portrait', 'landscape'] as const;
const WEIGHTS = ['normal', 'bold'] as const;
const IMAGE_PREFIXES = ['data:image/png;base64,', 'data:image/jpeg;base64,'];
const BASE64 = /^[A-Za-z0-9+/=]+$/;
export const MAX_IMAGE_CHARS = 700_000;

function safeImage(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > MAX_IMAGE_CHARS) return null;
  const prefix = IMAGE_PREFIXES.find((p) => v.startsWith(p));
  if (!prefix) return null;
  return BASE64.test(v.slice(prefix.length)) ? v : null;
}

function base(item: Record<string, unknown>, id: string, W: number, H: number, minH: number) {
  return {
    id,
    x: num(item.x, 0, W, 0),
    y: num(item.y, 0, H, 0),
    w: num(item.w, 0.2, W, 20),
    h: num(item.h, minH, H, minH < 1 ? 0.4 : 6),
    flow: oneOf(item.flow, FLOWS, 'static'),
  };
}

function normalizeColumns(raw: unknown): TableColumn[] {
  const list = Array.isArray(raw) ? raw.slice(0, 12) : [];
  const seen = new Set<string>();
  const out: TableColumn[] = [];
  for (const c of list) {
    if (!isRecord(c)) continue;
    let id = str(c.id, 40);
    if (!id || seen.has(id)) id = newId();
    seen.add(id);
    out.push({
      id,
      key: oneOf(c.key, COLUMN_KEYS, 'custom'),
      label: str(c.label, 60),
      width: num(c.width, 1, 100, 20),
      align: oneOf(c.align, ALIGNS, 'left'),
    });
  }
  return out.length > 0 ? out : defaultColumns();
}

// Turns any stored or generated template into a safe, complete one.
// Returns null only when the input is not an object at all.
export function normalizeTemplate(raw: unknown): { template: TemplateDoc; issues: string[] } | null {
  if (!isRecord(raw)) return null;
  const issues: string[] = [];
  const pageRaw = isRecord(raw.page) ? raw.page : {};
  const themeRaw = isRecord(raw.theme) ? raw.theme : {};
  const page: TemplateDoc['page'] = {
    size: oneOf(pageRaw.size, SIZE_NAMES, 'A4'),
    orientation: oneOf(pageRaw.orientation, ORIENTATIONS, 'portrait'),
    margin: num(pageRaw.margin, 0, 40, 10),
  };
  const theme = {
    primary: color(themeRaw.primary, '#2563eb'),
    background: color(themeRaw.background, '#ffffff'),
  };
  const { w: W, h: H } = pageDims(page);

  const list = Array.isArray(raw.elements) ? raw.elements.slice(0, 200) : [];
  const seen = new Set<string>();
  const elements: TemplateElement[] = [];
  let hasTable = false;

  for (const item of list) {
    if (!isRecord(item)) continue;
    let id = str(item.id, 40);
    if (!id || seen.has(id)) id = newId();
    seen.add(id);

    switch (item.type) {
      case 'text':
        elements.push({
          ...base(item, id, W, H, 2),
          type: 'text',
          text: str(item.text, 2000),
          fontSize: num(item.fontSize, 5, 72, 10),
          fontFamily: oneOf(item.fontFamily, FONT_FAMILIES, 'Helvetica'),
          fontWeight: oneOf(item.fontWeight, WEIGHTS, 'normal'),
          color: color(item.color, '#0f172a', { primary: true }),
          align: oneOf(item.align, ALIGNS, 'left'),
        });
        break;
      case 'box':
        elements.push({
          ...base(item, id, W, H, 0.1),
          type: 'box',
          fill: color(item.fill, 'none', { none: true, primary: true }),
          borderColor: color(item.borderColor, '#334155', { none: true, primary: true }),
          borderWidth: num(item.borderWidth, 0, 5, 0),
        });
        break;
      case 'image':
        elements.push({ ...base(item, id, W, H, 2), type: 'image', src: safeImage(item.src) });
        break;
      case 'qr':
        elements.push({ ...base(item, id, W, H, 8), type: 'qr' });
        break;
      case 'table': {
        if (hasTable) {
          issues.push('Extra tables were removed. An invoice has one line item table.');
          break;
        }
        hasTable = true;
        const rowHeight = num(item.rowHeight, 3, 60, 8);
        const headerHeight = num(item.headerHeight, 3, 60, 9);
        const minRows = Math.round(num(item.minRows, 0, 60, 8));
        const b = base(item, id, W, H, 3);
        const table: TableElement = {
          ...b,
          type: 'table',
          flow: 'static',
          h: headerHeight + minRows * rowHeight,
          columns: normalizeColumns(item.columns),
          minRows,
          rowHeight,
          headerHeight,
          headerFill: color(item.headerFill, 'primary', { none: true, primary: true }),
          headerColor: color(item.headerColor, '#ffffff', { primary: true }),
          fontSize: num(item.fontSize, 5, 24, 9),
          headerFontSize: num(item.headerFontSize, 5, 24, 9),
          fontFamily: oneOf(item.fontFamily, FONT_FAMILIES, 'Helvetica'),
          borderColor: color(item.borderColor, '#334155', { none: true, primary: true }),
          borderWidth: num(item.borderWidth, 0, 3, 0.3),
          padding: num(item.padding, 0, 10, 1.5),
          zebra: color(item.zebra, 'none', { none: true, primary: true }),
          showVertical: item.showVertical !== false,
        };
        elements.push(table);
        break;
      }
      default:
        break;
    }
  }

  if (!hasTable) {
    elements.push(defaultTable(Math.min(80, H * 0.3), W - 2 * page.margin, page.margin));
    issues.push('A line item table was added because the template had none.');
  }
  return { template: { version: 1, page, theme, elements }, issues };
}

// The database keeps structure, styling and table settings in separate columns.
export function splitTemplate(doc: TemplateDoc) {
  const table = doc.elements.find((e): e is TableElement => e.type === 'table');
  return {
    structure: {
      version: 1,
      page: doc.page,
      elements: doc.elements.filter((e) => e.type !== 'table'),
    },
    styling: { theme: doc.theme },
    table: table ?? {},
  };
}

export function joinTemplate(structure: unknown, styling: unknown, table: unknown): TemplateDoc | null {
  if (!isRecord(structure)) return null;
  const styleRec = isRecord(styling) ? styling : {};
  const elements = Array.isArray(structure.elements) ? [...structure.elements] : [];
  if (isRecord(table) && table.type === 'table') elements.push(table);
  const result = normalizeTemplate({
    page: structure.page,
    theme: styleRec.theme,
    elements,
  });
  return result ? result.template : null;
}
