import { describe, expect, it } from 'vitest';
import { draftFromRow, type StoredInvoice } from './stored';

const row: StoredInvoice = {
  invoice_number: 'INV-1',
  invoice_date: '2026-12-01',
  currency: 'NGN',
  customer_details_json: { name: 'Ada', address: 'Lagos', phone: '0801' },
  line_items_json: [{ id: 'a', description: 'Milk', qty: '2', rate: '500', amount: '1000', extra: {} }],
  subtotal: 1000,
  tax: 0,
  discount: 0,
  grand_total: 1000,
  payment: null,
  notes: null,
  amount_in_words: null,
  business_snapshot_json: { name: 'Shop', phone: '1', address: 'x' },
};

describe('draftFromRow', () => {
  it('rebuilds the editable details', () => {
    const d = draftFromRow(row);
    expect(d.invoiceNumber).toBe('INV-1');
    expect(d.customer.name).toBe('Ada');
    expect(d.items).toHaveLength(1);
    expect(d.items[0].description).toBe('Milk');
    expect(d.flags).toEqual([]);
  });
  it('keeps manual calculation mode from calc_json', () => {
    const d = draftFromRow({ ...row, calc_json: { auto: false, taxMode: 'amount', taxValue: '5', discountMode: 'amount', discountValue: '' } });
    expect(d.calc.auto).toBe(false);
    expect(d.calc.taxMode).toBe('amount');
  });
  it('defaults to automatic calculation without calc_json', () => {
    expect(draftFromRow(row).calc.auto).toBe(true);
  });
});
