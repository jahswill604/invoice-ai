import { describe, expect, it } from 'vitest';
import { autoInvoiceNumber, isOwnTransactionPath, prepareInvoiceForSave } from './prepare-save';
import { emptyDraft } from './invoice-data';

const today = '2026-12-20';

function filled() {
  const d = emptyDraft('NGN', today);
  d.customer.name = 'Ada Obi';
  d.items = [{ id: 'a', description: 'Baby shoes', qty: '2', rate: '1500', amount: '', extra: {} }];
  return d;
}

describe('prepareInvoiceForSave', () => {
  it('accepts a complete invoice and calculates totals', () => {
    const r = prepareInvoiceForSave(filled(), today);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.subtotal).toBe(3000);
      expect(r.value.grandTotal).toBe(3000);
      expect(r.value.draft.totals.amountInWords.toLowerCase()).toContain('three thousand');
    }
  });

  it('needs a customer name', () => {
    const d = filled();
    d.customer.name = '  ';
    expect(prepareInvoiceForSave(d, today).ok).toBe(false);
  });

  it('refuses an unconfirmed date', () => {
    const d = filled();
    d.flags = ['invoiceDate'];
    expect(prepareInvoiceForSave(d, today).ok).toBe(false);
  });

  it('drops blank item rows and rejects an item without a description', () => {
    const d = filled();
    d.items.push({ id: 'b', description: '', qty: '', rate: '', amount: '', extra: {} });
    const ok = prepareInvoiceForSave(d, today);
    expect(ok.ok && ok.value.draft.items.length).toBe(1);
    d.items.push({ id: 'c', description: '', qty: '1', rate: '5', amount: '', extra: {} });
    expect(prepareInvoiceForSave(d, today).ok).toBe(false);
  });

  it('rejects negative totals in manual mode', () => {
    const d = filled();
    d.calc.auto = false;
    d.totals = { subtotal: '10', tax: '0', discount: '0', grandTotal: '-5', amountInWords: '' };
    expect(prepareInvoiceForSave(d, today).ok).toBe(false);
  });

  it('rejects something that is not an object', () => {
    expect(prepareInvoiceForSave('x', today).ok).toBe(false);
  });
});

describe('helpers', () => {
  it('builds readable invoice numbers', () => {
    expect(autoInvoiceNumber('2026-12-20')).toMatch(/^INV-20261220-[A-Z0-9]{4}$/);
  });
  it('only accepts own transaction paths', () => {
    expect(isOwnTransactionPath('u1', 'u1/transactions/x.pdf')).toBe(true);
    expect(isOwnTransactionPath('u1', 'u2/transactions/x.pdf')).toBe(false);
    expect(isOwnTransactionPath('u1', 'u1/transactions/../samples/x.pdf')).toBe(false);
  });
});
