import { describe, expect, it } from 'vitest';
import { invoiceDataFromRow } from './stored';

describe('invoiceDataFromRow', () => {
  it('rebuilds the invoice as saved', () => {
    const data = invoiceDataFromRow({
      invoice_number: 'INV-1',
      invoice_date: '2026-12-01',
      currency: 'NGN',
      customer_details_json: { name: 'Ada Obi', address: 'Port Harcourt', phone: '0803' },
      line_items_json: [{ id: 'a', description: 'Baby shoes', qty: '2', rate: '1,500.00', amount: '3,000.00', extra: {} }],
      subtotal: '3000.00',
      tax: 0,
      discount: 0,
      grand_total: 3000,
      payment: null,
      notes: null,
      amount_in_words: 'Three thousand naira only',
      business_snapshot_json: { name: 'Eden Kiddies', phone: '0801', address: 'Asaba' },
    });
    expect(data.business.name).toBe('Eden Kiddies');
    expect(data.invoice.number).toBe('INV-1');
    expect(data.customer.name).toBe('Ada Obi');
    expect(data.items).toHaveLength(1);
    expect(data.totals.grandTotal).toBe('3,000.00');
    expect(data.totals.amountInWords).toBe('Three thousand naira only');
  });
});
