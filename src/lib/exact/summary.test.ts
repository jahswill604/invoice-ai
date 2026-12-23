import { describe, expect, it } from 'vitest';
import { summaryRows } from './summary';

const el = (label: string, textContent: string) => ({ getAttribute: () => label, textContent, closest: () => null });

describe('summary before saving', () => {
  it('lists what is filled, the missing amount and who has not signed', () => {
    const fields = [el('From', 'PHC'), el('Remarks', ''), el('Amount in words', 'Ten')];
    const root = { querySelectorAll: (q: string) => (q === 'tbody tr' ? [{ children: [el('', '1'), el('', ''), el('', 'OKOS')] }] : fields) } as unknown as Element;
    expect(summaryRows(root, null, [{ key: '0', name: 'Authorised signature', kind: 'own' }], {})).toEqual([
      ['From', 'PHC'], ['Item 1', '1 · OKOS'], ['Amount', 'Not shown'], ['Authorised signature', 'Not signed'],
    ]);
  });
});
