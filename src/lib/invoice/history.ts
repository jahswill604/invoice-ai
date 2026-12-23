import { parseNumber } from './calc';
import { isRecord, str } from './util';

// Customer name stored inside customer_details_json, or an empty string.
export function invoiceCustomerName(details: unknown): string {
  return isRecord(details) ? str(details.name, 200) : '';
}

// Money for the history list, for example "NGN 12,500.00". Falls back safely on bad data.
export function formatInvoiceMoney(value: number | string, currency: string): string {
  // A naira invoice saved without an amount is stored as 0.
  if (Number(value) === 0 && currency.toUpperCase() === 'NGN') return 'No amount';
  const n = parseNumber(value);
  if (n === null) return '';
  const code = /^[A-Za-z]{3}$/.test(currency) ? currency.toUpperCase() : 'NGN';
  const body = new Intl.NumberFormat('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  return `${code} ${body}`;
}
