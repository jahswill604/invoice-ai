import { describe, expect, it } from 'vitest';
import { reindexFlags } from './flags';

describe('reindexFlags', () => {
  it('drops flags of the removed item and shifts later ones', () => {
    const out = reindexFlags(['customer.name', 'items.0.qty', 'items.1.rate', 'items.2.amount'], 1);
    expect(out).toEqual(['customer.name', 'items.0.qty', 'items.1.amount']);
  });

  it('keeps flags that are not about items', () => {
    expect(reindexFlags(['invoiceDate'], 0)).toEqual(['invoiceDate']);
  });
});
