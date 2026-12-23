// Adds and removes rows and columns on an invoice table, keeping merged cells correct.
type Placed = { cell: HTMLTableCellElement; row: number; start: number };

// Where every cell really sits, counting cells that stretch across rows or columns.
function place(table: HTMLTableElement): Placed[] {
  const taken: boolean[][] = [];
  const placed: Placed[] = [];
  Array.from(table.rows).forEach((tr, row) => {
    let c = 0;
    for (const cell of Array.from(tr.cells)) {
      while (taken[row]?.[c]) c++;
      placed.push({ cell, row, start: c });
      for (let y = 0; y < cell.rowSpan; y++) for (let x = 0; x < cell.colSpan; x++) (taken[row + y] ??= [])[c + x] = true;
      c += cell.colSpan;
    }
  });
  return placed;
}

export function columnOf(cell: HTMLTableCellElement): number {
  return place(cell.closest('table')!).find((p) => p.cell === cell)?.start ?? -1;
}

export function addRow(body: HTMLTableSectionElement, after?: HTMLTableRowElement | null) {
  const from = after ?? (body.lastElementChild as HTMLTableRowElement | null);
  if (!from) return;
  const row = from.cloneNode(true) as HTMLTableRowElement;
  for (const cell of Array.from(row.cells)) cell.textContent = '';
  from.after(row);
}

// The last row always stays.
export function removeRow(body: HTMLTableSectionElement, row?: HTMLTableRowElement | null): boolean {
  if (body.rows.length < 2) return false;
  (row ?? (body.lastElementChild as HTMLTableRowElement)).remove();
  return true;
}

export function addColumn(table: HTMLTableElement, at: number) {
  const doc = table.ownerDocument;
  const placed = place(table);
  const rows = Array.from(table.rows);
  const covered = new Set<number>();
  for (const p of placed) {
    if (p.start < at && at < p.start + p.cell.colSpan) {
      p.cell.colSpan++;
      for (let y = 0; y < p.cell.rowSpan; y++) covered.add(p.row + y);
    }
  }
  const head = table.tHead?.rows.length ?? 0;
  rows.forEach((tr, r) => {
    if (covered.has(r)) return;
    const inHead = r < head;
    const cell = doc.createElement(inHead ? 'th' : 'td');
    if (inHead) {
      // One tall heading covers all the free heading rows below it.
      let span = 1;
      while (r + span < head && !covered.has(r + span)) covered.add(r + span++);
      cell.rowSpan = span;
      cell.textContent = 'New';
      cell.setAttribute('contenteditable', 'true');
      cell.setAttribute('aria-label', 'Column heading');
      cell.style.width = '12%';
    } else if (tr.parentElement?.tagName === 'TBODY') {
      cell.setAttribute('contenteditable', 'true');
      cell.setAttribute('aria-label', 'Item cell');
    }
    const next = placed.find((p) => p.row === r && p.start >= at);
    tr.insertBefore(cell, next?.cell ?? null);
  });
  const cols = table.querySelectorAll('col');
  if (cols.length) {
    const col = doc.createElement('col');
    col.style.width = '12%';
    if (cols[at]) cols[at].before(col);
    else cols[cols.length - 1].after(col);
  }
}

export function removeColumn(table: HTMLTableElement, at: number): boolean {
  const placed = place(table);
  if (Math.max(...placed.map((p) => p.start + p.cell.colSpan)) < 2) return false;
  for (const p of placed) {
    if (p.start > at || at >= p.start + p.cell.colSpan) continue;
    if (p.cell.colSpan > 1) p.cell.colSpan--;
    else p.cell.remove();
  }
  table.querySelectorAll('col')[at]?.remove();
  return true;
}
