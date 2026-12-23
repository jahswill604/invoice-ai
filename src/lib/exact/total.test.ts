import { describe, expect, it } from 'vitest';
import { parseTotal, readTotal, writeTotal } from './total';

const field = (name: string, textContent = '') =>
  ({ getAttribute: () => name, textContent, style: {}, clientWidth: 0, scrollWidth: 0 }) as unknown as Element;

describe('total and amount in words', () => {
  it('writes the same figure in numbers and words, replacing old words', () => {
    const fields = [field('Total Amount', '20,000'), field('Amount in Words', 'Twenty thousand'), field('Amount in Words Line 2', 'naira')];
    writeTotal(fields, 25500);
    expect(fields[0].textContent).toBe('25,500');
    expect(`${fields[1].textContent} ${fields[2].textContent}`.trim()).toMatch(/^twenty[- ]five thousand,? five hundred naira only$/i);
  });

  it('handles a separate kobo box', () => {
    const fields = [field('Total Amount'), field('Total Kobo'), field('Amount in Words')];
    writeTotal(fields, 1200.5);
    expect([fields[0].textContent, fields[1].textContent]).toEqual(['1,200', '50']);
    expect(fields[2].textContent).toContain('kobo only');
    expect(readTotal(fields)).toBe(1200.5);
  });

  it('fills only the blanks when the form has its own kobo line', () => {
    const fields = [field('Amount in words line 1'), field('Kobo in words', 'old')];
    writeTotal(fields, 25500.75);
    expect(fields[0].textContent).not.toMatch(/naira|kobo|only/i);
    expect(fields[1].textContent).toBe('Seventy-five');
    writeTotal(fields, 100);
    expect([fields[0].textContent, fields[1].textContent]).toEqual(['One hundred', '']);
  });

  it('reads amounts with currency marks', () => {
    expect(parseTotal('N.25,500=')).toBe(25500);
    expect(parseTotal('')).toBeNull();
  });
});
