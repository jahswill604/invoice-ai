// Server check, used while rows and columns are switched off: the saved invoice must keep the shop's columns,
// and must not have fewer item rows. Extra rows are fine because an upload with many items adds them.
function shape(sheet: string) {
  return (sheet.match(/<table\b[\s\S]*?<\/table>/gi) ?? []).map((table) => {
    const first = table.match(/<tr\b[\s\S]*?<\/tr>/i)?.[0] ?? '';
    const width = (first.match(/<t[hd]\b[^>]*>/gi) ?? []).reduce((n, cell) => n + Number(cell.match(/colspan\s*=\s*"?(\d+)/i)?.[1] ?? 1), 0);
    const body = table.match(/<tbody\b[\s\S]*?<\/tbody>/i)?.[0] ?? '';
    return { width, rows: (body.match(/<tr\b/gi) ?? []).length };
  });
}

export function sameShape(blank: string, sheet: string): boolean {
  const before = shape(blank);
  const after = shape(sheet);
  return before.length === after.length && before.every((t, i) => after[i].width === t.width && after[i].rows >= t.rows);
}
