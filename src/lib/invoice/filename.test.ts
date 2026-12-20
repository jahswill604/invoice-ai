import { describe, expect, it } from 'vitest';
import { pdfFilename } from './filename';

describe('pdfFilename', () => {
  it('keeps safe characters and replaces the rest', () => {
    expect(pdfFilename('INV-2026/12 20')).toBe('invoice-INV-2026_12_20.pdf');
  });
  it('falls back when nothing usable is left', () => {
    expect(pdfFilename('///')).toBe('invoice.pdf');
    expect(pdfFilename('')).toBe('invoice.pdf');
  });
  it('cannot inject quotes or line breaks into a header', () => {
    expect(pdfFilename('a"b\r\nc')).toBe('invoice-a_b_c.pdf');
  });
});
