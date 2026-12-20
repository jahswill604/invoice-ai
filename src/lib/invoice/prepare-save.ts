import { ensureTotals, parseNumber } from './calc';
import { normalizeDraft } from './invoice-data';
import type { InvoiceDraft } from './types';
import { round2 } from './util';

export type Prepared = { draft: InvoiceDraft; subtotal: number; tax: number; discount: number; grandTotal: number };
export type PrepareResult = { ok: true; value: Prepared } | { ok: false; error: string };

const MAX_AMOUNT = 999_999_999_999;

// Final server-side check before an invoice is issued. Nothing from the browser is trusted.
export function prepareInvoiceForSave(raw: unknown, today: string): PrepareResult {
  const normalized = normalizeDraft(raw, today);
  if (!normalized) return { ok: false, error: 'The invoice could not be read. Please go back and try again.' };
  // An unreadable date is replaced by today when loading, so it must be confirmed by the user.
  if (normalized.flags.includes('invoiceDate')) {
    return { ok: false, error: 'Please check the invoice date before saving.' };
  }
  if (!normalized.customer.name.trim()) return { ok: false, error: 'Please enter the customer name.' };

  const items = normalized.items.filter((it) =>
    [it.description, it.qty, it.rate, it.amount].some((v) => v.trim() !== ''),
  );
  if (items.length === 0) return { ok: false, error: 'Add at least one item.' };
  if (items.some((it) => it.description.trim() === '')) {
    return { ok: false, error: 'Every item needs a description.' };
  }

  const draft = ensureTotals({ ...normalized, items, flags: [] });
  const subtotal = parseNumber(draft.totals.subtotal);
  const tax = parseNumber(draft.totals.tax);
  const discount = parseNumber(draft.totals.discount);
  const grandTotal = parseNumber(draft.totals.grandTotal);
  if (subtotal === null || tax === null || discount === null || grandTotal === null) {
    return { ok: false, error: 'The totals must be valid amounts.' };
  }
  if ([subtotal, tax, discount, grandTotal].some((n) => n < 0 || n > MAX_AMOUNT)) {
    return { ok: false, error: 'The totals must be amounts that are not negative and not too large.' };
  }
  return {
    ok: true,
    value: { draft, subtotal: round2(subtotal), tax: round2(tax), discount: round2(discount), grandTotal: round2(grandTotal) },
  };
}

export function autoInvoiceNumber(isoDate: string): string {
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `INV-${isoDate.replace(/-/g, '')}-${suffix}`;
}

// An upload path must sit inside the signed-in user own transactions folder.
export function isOwnTransactionPath(userId: string, path: string): boolean {
  return path.startsWith(`${userId}/transactions/`) && !path.includes('..') && !path.includes('//');
}
