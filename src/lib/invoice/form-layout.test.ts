import { describe, expect, it } from 'vitest';
import { buildFormTemplate } from './form-layout';
import { layoutInvoice } from './layout';
import { normalizeTemplate } from './validate';

export const eden = {
  paper: 'A4',
  colour: '#1f2b8a',
  name: 'Eden Kiddies\nBaby Shop',
  contacts: ['Shop 167 Fst new building material market, Kubwa Abuja', 'edenkidsfashion@gmail.com', '08154116410, 08144583169'],
  title: 'INVOICE',
  numberLabel: 'No.',
  fields: [
    { label: 'Name:', token: 'customer.name' },
    { label: 'Date:', token: 'invoice.date', extraLines: 1 },
    { label: 'Address:', token: 'customer.address', extraLines: 1 },
  ],
  columns: [
    { label: 'QTY', key: 'qty', width: 11, align: 'center' },
    { label: 'DESCRIPTION OF GOODS', key: 'description', width: 55, align: 'left' },
    { label: 'RATE', key: 'rate', width: 12, align: 'right' },
    { label: 'AMOUNT N', key: 'amount', width: 14, align: 'right' },
    { label: 'K', key: 'custom', width: 8, align: 'center' },
  ],
  rows: 15,
  terms: ['Goods sold and received in good condition are not returnable after payment.'],
  totalLabel: 'TOTAL',
  wordsLabel: 'Amount in Words:',
  wordsLines: 3,
  signatureLeft: "Customer's Signature",
  signatureRight: 'For EDEN KIDDIES BABY SHOP',
};

describe('buildFormTemplate', () => {
  const { template } = normalizeTemplate(buildFormTemplate(eden))!;

  it('fits one page with nothing off the edge', () => {
    expect(layoutInvoice(template, null, { qr: null, designMode: true })).toHaveLength(1);
    for (const e of template.elements) {
      expect(e.x + e.w).toBeLessThanOrEqual(210.001);
      expect(e.y + e.h).toBeLessThanOrEqual(297);
    }
  });

  it('never overlaps two printed labels above the table', () => {
    const contacts = template.elements.filter((e) => e.type === 'text' && eden.contacts.includes(e.text));
    contacts.slice(1).forEach((c, i) => expect(c.y).toBeGreaterThanOrEqual(contacts[i].y + contacts[i].h));
  });
});
