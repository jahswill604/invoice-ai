import { describe, expect, it } from 'vitest';
import type { TableColumn } from './types';
import { insertColumnAt, removeColumnAt, rescaleWidths } from './columns';

const col = (id: string, width: number) => ({ id, key: 'custom', label: id, width, align: 'left' }) as TableColumn;
const sum = (cols: TableColumn[]) => Math.round(cols.reduce((s, c) => s + c.width, 0) * 10) / 10;
const base = [col('a', 10), col('b', 50), col('c', 20), col('d', 20)];

describe('table column helpers', () => {
  it('rescales widths to exactly 100', () => {
    expect(sum(rescaleWidths([col('a', 1), col('b', 1), col('c', 1)]))).toBe(100);
  });

  it('inserts a column at the chosen position and keeps 100%', () => {
    const out = insertColumnAt(base, 1);
    expect(out).toHaveLength(5);
    expect(out[0].id).toBe('a');
    expect(out[2].id).toBe('b');
    expect(sum(out)).toBe(100);
  });

  it('adds at the very start and the very end', () => {
    expect(insertColumnAt(base, 0)[1].id).toBe('a');
    expect(insertColumnAt(base, 99)[3].id).toBe('d');
  });

  it('removes a column and keeps 100%, but never the last one', () => {
    const out = removeColumnAt(base, 1);
    expect(out.map((c) => c.id)).toEqual(['a', 'c', 'd']);
    expect(sum(out)).toBe(100);
    expect(removeColumnAt([col('only', 100)], 0)).toHaveLength(1);
  });
});
