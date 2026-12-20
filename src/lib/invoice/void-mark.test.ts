import { describe, expect, it } from 'vitest';
import type { LaidOutPage } from './layout';
import { addVoidMark } from './void-mark';

const page: LaidOutPage = { w: 210, h: 297, prims: [{ t: 'line', x1: 0, y1: 0, x2: 1, y2: 1, stroke: '#000000', sw: 0.2 }] };

describe('addVoidMark', () => {
  it('adds a strip and a label to every page without changing the original', () => {
    const out = addVoidMark([page, page]);
    expect(out).toHaveLength(2);
    for (const pg of out) {
      expect(pg.prims).toHaveLength(3);
      expect(pg.prims[0]).toEqual(page.prims[0]);
      expect(pg.prims.some((p) => p.t === 'text' && p.text.startsWith('VOID'))).toBe(true);
    }
    expect(page.prims).toHaveLength(1);
  });
  it('keeps the strip inside the page', () => {
    const rect = addVoidMark([page])[0].prims.find((p) => p.t === 'rect');
    expect(rect && rect.t === 'rect' && rect.y === 0 && rect.w === 210).toBe(true);
  });
});
