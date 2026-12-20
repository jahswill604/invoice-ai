import { describe, expect, it } from 'vitest';
import { findDiscrepancies } from '../invoice/calc';
import { buildDraftFromModelText, buildTransactionPrompt, draftFromExtraction } from './transaction-extraction';

const cols = [{ id: 'c1', label: 'Unit' }];
const today = '2026-12-20';

const good = {
  invoiceNumber: 'INV-9',
  invoiceDate: '2026-12-01',
  currency: 'NGN',
  customer: { name: 'Ada Obi', address: 'Rumuola, Port Harcourt', phone: '0803' },
  items: [
    { description: 'Baby shoes', qty: '2', rate: '1,500', amount: '3000', extra: { c1: 'pair', zzz: 'dropped' } },
    { description: 'Diapers', qty: 1, rate: 500, amount: 500 },
  ],
  subtotal: 3500,
  tax: null,
  discount: null,
  grandTotal: 3500,
  unsure: [],
};

describe('draftFromExtraction', () => {
  it('maps fields and calculates totals', () => {
    const d = draftFromExtraction(good, cols, today);
    expect(d).not.toBeNull();
    expect(d?.customer.name).toBe('Ada Obi');
    expect(d?.items).toHaveLength(2);
    expect(d?.totals.subtotal).toBe('3,500.00');
    expect(d?.totals.grandTotal).toBe('3,500.00');
    expect(d && findDiscrepancies(d)).toEqual([]);
  });

  it('keeps only extra values for columns the template has', () => {
    const d = draftFromExtraction(good, cols, today);
    expect(d?.items[0].extra).toEqual({ c1: 'pair' });
  });

  it('reports a difference from the printed total instead of silently changing it', () => {
    const d = draftFromExtraction({ ...good, grandTotal: 4000 }, cols, today);
    expect(d?.sourceTotals?.grandTotal).toBe(4000);
    expect(d && findDiscrepancies(d)).toHaveLength(1);
  });

  it('flags an unreadable date and a missing customer name', () => {
    const d = draftFromExtraction({ ...good, invoiceDate: '12/01/2026', customer: {} }, cols, today);
    expect(d?.flags).toContain('invoiceDate');
    expect(d?.flags).toContain('customer.name');
    expect(d?.customer.name).toBe('');
  });

  it('flags a line whose amount disagrees with quantity times rate', () => {
    const d = draftFromExtraction({ ...good, items: [{ description: 'Hat', qty: '2', rate: '100', amount: '250' }] }, cols, today);
    expect(d?.flags).toContain('items.0.amount');
  });

  it('passes the model unsure list through', () => {
    const d = draftFromExtraction({ ...good, unsure: ['items.1.qty'] }, cols, today);
    expect(d?.flags).toContain('items.1.qty');
  });

  it('never invents items when none were found', () => {
    const d = draftFromExtraction({ ...good, items: [] }, cols, today);
    expect(d?.items).toHaveLength(1);
    expect(d?.items[0].description).toBe('');
    expect(d?.flags).toContain('items.0.description');
  });

  it('returns null for anything that is not an object', () => {
    expect(draftFromExtraction('nope', cols, today)).toBeNull();
    expect(draftFromExtraction(null, cols, today)).toBeNull();
  });
});

describe('buildDraftFromModelText', () => {
  it('reads JSON wrapped in code fences', () => {
    const d = buildDraftFromModelText('Here you go:\n```json\n' + JSON.stringify(good) + '\n```', cols, today);
    expect(d?.invoiceNumber).toBe('INV-9');
  });

  it('returns null when there is no JSON', () => {
    expect(buildDraftFromModelText('sorry, cannot read this', cols, today)).toBeNull();
  });
});

describe('buildTransactionPrompt', () => {
  it('lists custom columns by id', () => {
    expect(buildTransactionPrompt(cols)).toContain('c1 = Unit');
  });
  it('tells the model never to invent values', () => {
    expect(buildTransactionPrompt([])).toContain('Never invent');
  });
});
