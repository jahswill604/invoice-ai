import { describe, expect, it } from 'vitest';
import { cleanSheet } from './sheet';
import { markSignature, placeSignature, removeBackground } from './signature';

const sheet = '<style>p{color:red}</style><main><div aria-label="Customer signature"></div><div aria-label="Manager signature"></div></main>';

describe('signature', () => {
  it('goes on the shop line, never the customer line, and survives cleaning', () => {
    const stored = cleanSheet(markSignature(sheet, 'ab/onAbc+d=='))!;
    const page = placeSignature(stored);
    expect(page).toContain('<div aria-label="Manager signature"><img');
    expect(page).toContain('<div aria-label="Customer signature"></div>');
    expect(page).toContain('base64,ab/onAbc+d"');
    expect(page).not.toContain('data-signature');
  });

  it('adds its own line when the form has none', () => {
    expect(placeSignature(markSignature('<main></main>', 'abcd'))).toContain('Authorised signature</div></div></main>');
  });

  it('drops a marker the browser sent when signing is off', () => {
    expect(markSignature(markSignature(sheet, 'abcd'), null)).toBe(sheet);
  });

  it('puts each signature on its own line', () => {
    const both = markSignature(markSignature(sheet, 'shopdata'), 'custdata', 'customer');
    const page = placeSignature(cleanSheet(both)!);
    expect(page).toMatch(/Customer signature"><img[^>]*custdata/);
    expect(page).toMatch(/Manager signature"><img[^>]*shopdata/);
  });

  it('keeps dark ink and clears paper', () => {
    const px = new Uint8ClampedArray(100 * 100 * 4).fill(230);
    for (let x = 30; x < 70; x++) for (let y = 48; y < 52; y++) px.set([20, 20, 60, 255], (y * 100 + x) * 4);
    expect(removeBackground(px, 100, 100)).toEqual({ x: 22, y: 40, width: 56, height: 20 });
    expect(px[3]).toBe(0);
  });

  it('ignores a shadow edge and far away dots', () => {
    const px = new Uint8ClampedArray(200 * 200 * 4).fill(200);
    const paint = (x: number, y: number, v: number) => px.set([v, v, v, 255], (y * 200 + x) * 4);
    for (let y = 0; y < 200; y++) for (let x = 0; x < 60; x++) paint(x, y, 120);
    for (let x = 100; x < 160; x++) for (let y = 98; y < 102; y++) paint(x, y, 40);
    for (let x = 180; x < 182; x++) for (let y = 10; y < 12; y++) paint(x, y, 40);
    expect(removeBackground(px, 200, 200)).toEqual({ x: 92, y: 90, width: 76, height: 20 });
  });
});
