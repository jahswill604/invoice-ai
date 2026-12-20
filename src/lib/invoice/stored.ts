import { formatMoney, parseNumber } from './calc';
import { buildInvoiceData, normalizeDraft } from './invoice-data';
import type { InvoiceData } from './types';
import { isRecord, str } from './util';

// The columns of a saved invoice that are needed to draw it again.
export type StoredInvoice = {
  invoice_number: string;
  invoice_date: string;
  currency: string;
  customer_details_json: unknown;
  line_items_json: unknown;
  subtotal: number | string;
  tax: number | string;
  discount: number | string;
  grand_total: number | string;
  payment: string | null;
  notes: string | null;
  amount_in_words: string | null;
  business_snapshot_json: unknown;
};

function money(v: number | string): string {
  const n = parseNumber(v);
  return n === null ? '' : formatMoney(n);
}

// Rebuilds the data used to draw an issued invoice, exactly as it was saved.
export function invoiceDataFromRow(row: StoredInvoice): InvoiceData {
  const draft = normalizeDraft(
    {
      invoiceNumber: row.invoice_number,
      invoiceDate: row.invoice_date,
      currency: row.currency,
      customer: row.customer_details_json,
      items: row.line_items_json,
      totals: {
        subtotal: money(row.subtotal),
        tax: money(row.tax),
        discount: money(row.discount),
        grandTotal: money(row.grand_total),
        amountInWords: row.amount_in_words ?? '',
      },
      payment: row.payment ?? '',
      notes: row.notes ?? '',
    },
    row.invoice_date,
  );
  if (!draft) throw new Error('This invoice could not be read.');
  const bs = isRecord(row.business_snapshot_json) ? row.business_snapshot_json : {};
  return buildInvoiceData(draft, {
    name: str(bs.name, 200),
    phone: str(bs.phone, 40),
    address: str(bs.address, 500),
  });
}
