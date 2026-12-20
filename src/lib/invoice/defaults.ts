import type {
  Align,
  ColumnKey,
  FontFamily,
  PageSizeName,
  TableColumn,
  TableElement,
  TemplateDoc,
  TextElement,
} from './types';

export const PAGE_SIZES: Record<PageSizeName, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  A5: { w: 148, h: 210 },
  Letter: { w: 215.9, h: 279.4 },
  Legal: { w: 215.9, h: 355.6 },
};
export const SIZE_NAMES = ['A4', 'A5', 'Letter', 'Legal'] as const;
export const FONT_FAMILIES: readonly FontFamily[] = ['Helvetica', 'Times', 'Courier'];
export const COLUMN_KEYS: readonly ColumnKey[] = ['sn', 'description', 'qty', 'rate', 'amount', 'custom'];
export const ALIGNS: readonly Align[] = ['left', 'center', 'right'];
export const CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR', 'GHS', 'KES', 'ZAR'] as const;

export const COLUMN_KEY_LABELS: Record<ColumnKey, string> = {
  sn: 'Row number',
  description: 'Description',
  qty: 'Quantity',
  rate: 'Rate',
  amount: 'Amount',
  custom: 'Custom (manual)',
};

export function pageDims(page: TemplateDoc['page']): { w: number; h: number } {
  const base = PAGE_SIZES[page.size];
  return page.orientation === 'landscape' ? { w: base.h, h: base.w } : { w: base.w, h: base.h };
}

// Fields that can be placed inside any text, written as {{key}}.
export const TOKENS: { key: string; label: string }[] = [
  { key: 'business.name', label: 'Business name' },
  { key: 'business.phone', label: 'Business phone' },
  { key: 'business.address', label: 'Business address' },
  { key: 'invoice.number', label: 'Invoice number' },
  { key: 'invoice.date', label: 'Invoice date' },
  { key: 'invoice.currency', label: 'Currency' },
  { key: 'customer.name', label: 'Customer name' },
  { key: 'customer.address', label: 'Customer address' },
  { key: 'customer.phone', label: 'Customer phone' },
  { key: 'totals.subtotal', label: 'Subtotal' },
  { key: 'totals.tax', label: 'Tax' },
  { key: 'totals.discount', label: 'Discount' },
  { key: 'totals.grandTotal', label: 'Grand total' },
  { key: 'totals.amountInWords', label: 'Amount in words' },
  { key: 'payment', label: 'Payment information' },
  { key: 'notes', label: 'Notes' },
];
export const TOKEN_LABELS: Record<string, string> = Object.fromEntries(
  TOKENS.map((t) => [t.key, t.label]),
);

export function defaultColumns(): TableColumn[] {
  return [
    { id: 'c-qty', key: 'qty', label: 'QTY', width: 12, align: 'center' },
    { id: 'c-desc', key: 'description', label: 'DESCRIPTION OF GOODS', width: 52, align: 'left' },
    { id: 'c-rate', key: 'rate', label: 'RATE', width: 18, align: 'right' },
    { id: 'c-amount', key: 'amount', label: 'AMOUNT', width: 18, align: 'right' },
  ];
}

export function defaultTable(y: number, w: number, x = 10): TableElement {
  return {
    id: 'table',
    type: 'table',
    x,
    y,
    w,
    h: 9 + 8 * 8,
    flow: 'static',
    columns: defaultColumns(),
    minRows: 8,
    rowHeight: 8,
    headerHeight: 9,
    headerFill: 'primary',
    headerColor: '#ffffff',
    fontSize: 9,
    headerFontSize: 9,
    fontFamily: 'Helvetica',
    borderColor: '#334155',
    borderWidth: 0.3,
    padding: 1.5,
    zebra: 'none',
    showVertical: true,
  };
}

function text(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  content: string,
  o: Partial<TextElement> = {},
): TextElement {
  return {
    id,
    type: 'text',
    x,
    y,
    w,
    h,
    flow: 'static',
    text: content,
    fontSize: 10,
    fontFamily: 'Helvetica',
    fontWeight: 'normal',
    color: '#0f172a',
    align: 'left',
    ...o,
  };
}

// The standard layout. It holds no transaction data, only labels and field placeholders.
export function defaultTemplate(): TemplateDoc {
  const table: TableElement = { ...defaultTable(77, 190), minRows: 10, h: 9 + 10 * 8 };
  return {
    version: 1,
    page: { size: 'A4', orientation: 'portrait', margin: 10 },
    theme: { primary: '#2563eb', background: '#ffffff' },
    elements: [
      { id: 'logo', type: 'image', x: 10, y: 10, w: 30, h: 22, flow: 'static', src: null },
      text('biz-name', 44, 10, 100, 9, '{{business.name}}', { fontSize: 18, fontWeight: 'bold', color: 'primary' }),
      text('biz-addr', 44, 20, 100, 12, '{{business.address}}', { fontSize: 9, color: '#334155' }),
      text('biz-phone', 44, 33, 100, 6, 'Tel: {{business.phone}}', { fontSize: 9, color: '#334155' }),
      text('title', 145, 10, 55, 10, 'INVOICE', { fontSize: 22, fontWeight: 'bold', color: 'primary', align: 'right' }),
      text('inv-no', 145, 22, 55, 6, 'No: {{invoice.number}}', { align: 'right' }),
      text('inv-date', 145, 29, 55, 6, 'Date: {{invoice.date}}', { align: 'right' }),
      { id: 'rule', type: 'box', x: 10, y: 43, w: 190, h: 0.6, flow: 'static', fill: 'primary', borderColor: 'none', borderWidth: 0 },
      text('cust-name', 10, 48, 120, 6, 'Customer: {{customer.name}}'),
      text('cust-addr', 10, 55, 120, 11, 'Address: {{customer.address}}'),
      text('cust-phone', 10, 67, 120, 6, 'Phone: {{customer.phone}}'),
      table,
      text('words', 10, 170, 105, 14, 'Amount in words: {{totals.amountInWords}}', { fontSize: 9, flow: 'after-table' }),
      text('pay', 10, 186, 105, 20, '{{payment}}', { fontSize: 9, flow: 'after-table' }),
      text('subtotal', 120, 170, 80, 6, 'Subtotal: {{invoice.currency}} {{totals.subtotal}}', { align: 'right', flow: 'after-table' }),
      text('tax', 120, 177, 80, 6, 'Tax: {{invoice.currency}} {{totals.tax}}', { align: 'right', flow: 'after-table' }),
      text('discount', 120, 184, 80, 6, 'Discount: {{invoice.currency}} {{totals.discount}}', { align: 'right', flow: 'after-table' }),
      { id: 'total-box', type: 'box', x: 120, y: 192, w: 80, h: 10, flow: 'after-table', fill: 'primary', borderColor: 'none', borderWidth: 0 },
      text('total', 122, 193.5, 76, 8, 'TOTAL: {{invoice.currency}} {{totals.grandTotal}}', { fontSize: 12, fontWeight: 'bold', color: '#ffffff', align: 'right', flow: 'after-table' }),
      text('notes', 10, 210, 190, 14, '{{notes}}', { fontSize: 9, flow: 'after-table' }),
      { id: 'sig-line', type: 'box', x: 10, y: 238, w: 60, h: 0.4, flow: 'after-table', fill: '#334155', borderColor: 'none', borderWidth: 0 },
      text('sig-label', 10, 239.5, 60, 6, 'CUSTOMER SIGNATURE', { fontSize: 8, flow: 'after-table' }),
      { id: 'qr', type: 'qr', x: 172, y: 232, w: 28, h: 28, flow: 'after-table' },
      text('footer', 10, 280, 190, 6, 'Thank you for your business.', { fontSize: 9, align: 'center', color: '#64748b', flow: 'last-page' }),
    ],
  };
}
