import type { TableColumn } from './types';
import { newColumn } from './editor';

// Pure helpers for adding and removing table columns. Widths are percentages and always add up to 100.
const NEW_COLUMN_WIDTH = 12;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// Scales widths so they add up to exactly 100 (the last column absorbs rounding drift).
export function rescaleWidths(cols: TableColumn[]): TableColumn[] {
  const total = cols.reduce((sum, c) => sum + c.width, 0);
  if (cols.length === 0 || total <= 0) return cols;
  const scaled = cols.map((c) => ({ ...c, width: Math.max(1, round1((c.width / total) * 100)) }));
  const drift = round1(100 - scaled.reduce((sum, c) => sum + c.width, 0));
  const last = scaled[scaled.length - 1];
  scaled[scaled.length - 1] = { ...last, width: Math.max(1, round1(last.width + drift)) };
  return scaled;
}

// Inserts a new column so it ends up at position `at` (0 = first, cols.length = last).
export function insertColumnAt(cols: TableColumn[], at: number): TableColumn[] {
  const index = Math.min(Math.max(0, at), cols.length);
  const base = rescaleWidths(cols).map((c) => ({ ...c, width: (c.width * (100 - NEW_COLUMN_WIDTH)) / 100 }));
  const fresh: TableColumn = { ...newColumn(), width: NEW_COLUMN_WIDTH };
  return rescaleWidths([...base.slice(0, index), fresh, ...base.slice(index)]);
}

// Removes one column. The last remaining column can never be removed.
export function removeColumnAt(cols: TableColumn[], at: number): TableColumn[] {
  if (cols.length <= 1) return cols;
  return rescaleWidths(cols.filter((_, j) => j !== at));
}
