import { TOKEN_LABELS } from './defaults';
import type { InvoiceCalc, InvoiceData, InvoiceDraft, LineItem, MoneyMode, Party } from './types';
import { isRecord, newId, num, oneOf, str } from './util';

export type BusinessInfo = Party;

const MODES = ['percent', 'amount'] as const;
const DATE_FORMAT = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !DATE_FORMAT.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function formatDisplayDate(iso: string): string {
  if (!isIsoDate(iso)) return iso;
  return `${iso.slice(8, 10)} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

export function blankItem(): LineItem {
  return { id: newId(), description: '', qty: '', rate: '', amount: '', extra: {} };
}

export function defaultCalc(): InvoiceCalc {
  return { auto: true, taxMode: 'percent', taxValue: '', discountMode: 'amount', discountValue: '' };
}

export function emptyDraft(currency: string, today: string): InvoiceDraft {
  return {
    invoiceNumber: '',
    invoiceDate: today,
    currency,
    customer: { name: '', address: '', phone: '' },
    items: [blankItem()],
    calc: defaultCalc(),
    totals: { subtotal: '', tax: '', discount: '', grandTotal: '', amountInWords: '' },
    payment: '',
    notes: '',
    flags: [],
    sourceTotals: null,
  };
}

function nullableNumber(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

// Cleans any draft coming from the browser or the database. Never throws.
export function normalizeDraft(raw: unknown, today = new Date().toISOString().slice(0, 10)): InvoiceDraft | null {
  if (!isRecord(raw)) return null;
  const customer = isRecord(raw.customer) ? raw.customer : {};
  const calcRaw = isRecord(raw.calc) ? raw.calc : {};
  const totalsRaw = isRecord(raw.totals) ? raw.totals : {};
  const itemsRaw = Array.isArray(raw.items) ? raw.items.slice(0, 200) : [];

  const items: LineItem[] = [];
  const seen = new Set<string>();
  for (const it of itemsRaw) {
    if (!isRecord(it)) continue;
    let id = str(it.id, 40);
    if (!id || seen.has(id)) id = newId();
    seen.add(id);
    const extra: Record<string, string> = {};
    if (isRecord(it.extra)) {
      for (const [k, v] of Object.entries(it.extra).slice(0, 12)) {
        if (typeof v === 'string') extra[k.slice(0, 40)] = v.slice(0, 200);
      }
    }
    items.push({
      id,
      description: str(it.description, 500),
      qty: str(it.qty, 30),
      rate: str(it.rate, 30),
      amount: str(it.amount, 30),
      extra,
    });
  }

  const currencyRaw = typeof raw.currency === 'string' ? raw.currency.trim().toUpperCase() : '';
  const src = isRecord(raw.sourceTotals) ? raw.sourceTotals : null;

  return {
    invoiceNumber: str(raw.invoiceNumber, 60).trim(),
    invoiceDate: isIsoDate(raw.invoiceDate) ? raw.invoiceDate : today,
    currency: currencyRaw.length === 3 ? currencyRaw : 'NGN',
    customer: {
      name: str(customer.name, 200),
      address: str(customer.address, 500),
      phone: str(customer.phone, 40),
    },
    items: items.length > 0 ? items : [blankItem()],
    calc: {
      auto: calcRaw.auto !== false,
      taxMode: oneOf<MoneyMode>(calcRaw.taxMode, MODES, 'percent'),
      taxValue: str(calcRaw.taxValue, 20),
      discountMode: oneOf<MoneyMode>(calcRaw.discountMode, MODES, 'amount'),
      discountValue: str(calcRaw.discountValue, 20),
    },
    totals: {
      subtotal: str(totalsRaw.subtotal, 30),
      tax: str(totalsRaw.tax, 30),
      discount: str(totalsRaw.discount, 30),
      grandTotal: str(totalsRaw.grandTotal, 30),
      amountInWords: str(totalsRaw.amountInWords, 300),
    },
    payment: str(raw.payment, 1000),
    notes: str(raw.notes, 2000),
    flags: Array.isArray(raw.flags)
      ? raw.flags.filter((f): f is string => typeof f === 'string').slice(0, 60).map((f) => f.slice(0, 60))
      : [],
    sourceTotals: src
      ? {
          subtotal: nullableNumber(src.subtotal),
          tax: nullableNumber(src.tax),
          discount: nullableNumber(src.discount),
          grandTotal: nullableNumber(src.grandTotal),
        }
      : null,
  };
}

export function buildInvoiceData(draft: InvoiceDraft, business: BusinessInfo): InvoiceData {
  return {
    business,
    invoice: { number: draft.invoiceNumber, date: draft.invoiceDate, currency: draft.currency },
    customer: draft.customer,
    items: draft.items,
    totals: draft.totals,
    payment: draft.payment,
    notes: draft.notes,
  };
}

export function tokenValues(data: InvoiceData): Record<string, string> {
  return {
    'business.name': data.business.name,
    'business.phone': data.business.phone,
    'business.address': data.business.address,
    'invoice.number': data.invoice.number,
    'invoice.date': formatDisplayDate(data.invoice.date),
    'invoice.currency': data.invoice.currency,
    'customer.name': data.customer.name,
    'customer.address': data.customer.address,
    'customer.phone': data.customer.phone,
    'totals.subtotal': data.totals.subtotal,
    'totals.tax': data.totals.tax,
    'totals.discount': data.totals.discount,
    'totals.grandTotal': data.totals.grandTotal,
    'totals.amountInWords': data.totals.amountInWords,
    payment: data.payment,
    notes: data.notes,
  };
}

// Replaces {{field}} with its value. In design mode it shows a readable [Field name] hint instead.
export function fillTokens(
  text: string,
  values: Record<string, string> | null,
  designMode: boolean,
): string {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{{', i);
    if (open === -1) {
      out += text.slice(i);
      break;
    }
    const close = text.indexOf('}}', open + 2);
    if (close === -1) {
      out += text.slice(i);
      break;
    }
    out += text.slice(i, open);
    const key = text.slice(open + 2, close).trim();
    if (key in TOKEN_LABELS) {
      out += designMode ? `[${TOKEN_LABELS[key]}]` : (values?.[key] ?? '');
    } else {
      out += text.slice(open, close + 2);
    }
    i = close + 2;
  }
  return out;
}

export { num };
