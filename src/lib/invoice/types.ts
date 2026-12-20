export type PageSizeName = 'A4' | 'A5' | 'Letter' | 'Legal';
export type Orientation = 'portrait' | 'landscape';
export type FontFamily = 'Helvetica' | 'Times' | 'Courier';
export type FontWeight = 'normal' | 'bold';
export type Align = 'left' | 'center' | 'right';
// static: first page. after-table: follows the end of the line item table. last-page: fixed on the last page.
export type Flow = 'static' | 'after-table' | 'last-page';
export type ColumnKey = 'sn' | 'description' | 'qty' | 'rate' | 'amount' | 'custom';

type ElementBase = { id: string; x: number; y: number; w: number; h: number; flow: Flow };

export type TextElement = ElementBase & {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: FontFamily;
  fontWeight: FontWeight;
  color: string;
  align: Align;
};
export type BoxElement = ElementBase & {
  type: 'box';
  fill: string;
  borderColor: string;
  borderWidth: number;
};
export type ImageElement = ElementBase & { type: 'image'; src: string | null };
export type QrElement = ElementBase & { type: 'qr' };
export type TableColumn = {
  id: string;
  key: ColumnKey;
  label: string;
  width: number;
  align: Align;
};
export type TableElement = ElementBase & {
  type: 'table';
  columns: TableColumn[];
  minRows: number;
  rowHeight: number;
  headerHeight: number;
  headerFill: string;
  headerColor: string;
  fontSize: number;
  headerFontSize: number;
  fontFamily: FontFamily;
  borderColor: string;
  borderWidth: number;
  padding: number;
  zebra: string;
  showVertical: boolean;
};
export type TemplateElement = TextElement | BoxElement | ImageElement | QrElement | TableElement;

export type TemplateDoc = {
  version: 1;
  page: { size: PageSizeName; orientation: Orientation; margin: number };
  theme: { primary: string; background: string };
  elements: TemplateElement[];
};

export type LineItem = {
  id: string;
  description: string;
  qty: string;
  rate: string;
  amount: string;
  extra: Record<string, string>;
};
export type MoneyMode = 'percent' | 'amount';
export type InvoiceCalc = {
  auto: boolean;
  taxMode: MoneyMode;
  taxValue: string;
  discountMode: MoneyMode;
  discountValue: string;
};
export type InvoiceTotals = {
  subtotal: string;
  tax: string;
  discount: string;
  grandTotal: string;
  amountInWords: string;
};
export type SourceTotals = {
  subtotal: number | null;
  tax: number | null;
  discount: number | null;
  grandTotal: number | null;
};
export type Party = { name: string; address: string; phone: string };

export type InvoiceDraft = {
  invoiceNumber: string;
  invoiceDate: string;
  currency: string;
  customer: Party;
  items: LineItem[];
  calc: InvoiceCalc;
  totals: InvoiceTotals;
  payment: string;
  notes: string;
  // Paths the extraction was unsure about, for example customer.name or items.0.qty.
  flags: string[];
  sourceTotals: SourceTotals | null;
};

export type InvoiceData = {
  business: Party;
  invoice: { number: string; date: string; currency: string };
  customer: Party;
  items: LineItem[];
  totals: InvoiceTotals;
  payment: string;
  notes: string;
};
