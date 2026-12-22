import { describe, expect, it } from 'vitest';
import { fitToPage } from './fit';
import { normalizeTemplate } from './validate';

function make(scale: number) {
  return normalizeTemplate({
    page: { size: 'A4', margin: 8 },
    elements: [
      { type: 'text', text: 'Name', x: 10 * scale, y: 10 * scale, w: 190 * scale, h: 10 },
      { type: 'table', x: 10 * scale, y: 90 * scale, w: 190 * scale, minRows: 10, rowHeight: 10, headerHeight: 10 },
    ],
  })!.template;
}

describe('fitToPage', () => {
  it('leaves a full-width design alone', () => {
    const t = make(1);
    expect(fitToPage(t)).toEqual({ template: t, fitted: false });
  });

  it('stretches a squashed design across the page and keeps it on the page', () => {
    const { template, fitted } = fitToPage(make(0.4));
    expect(fitted).toBe(true);
    const [text, table] = template.elements;
    expect(text.x).toBeCloseTo(8);
    expect(text.w).toBeCloseTo(194);
    expect(table.y + table.h).toBeLessThanOrEqual(289.001);
  });
});
