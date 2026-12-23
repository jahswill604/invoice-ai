// Keeps the total box and the amount in words on the invoice the same figure. The app writes the words itself.
import { amountInWords } from '../invoice/calc';

const label = (el: Element) => el.getAttribute('aria-label') ?? '';
const isWords = (el: Element) => /word/i.test(label(el));
const isKobo = (el: Element) => !isWords(el) && /kobo/i.test(label(el)) && /total/i.test(label(el));
const isTotal = (el: Element) => /total/i.test(label(el)) && !/word|kobo|sub/i.test(label(el));

export const isTotalField = (el: Element) => isTotal(el) || isKobo(el);

export function parseTotal(text: string): number | null {
  const found = text.match(/\d[\d,]*(\.\d+)?/);
  return found ? Number(found[0].replace(/,/g, '')) : null;
}

// Reads the total as typed on the invoice, including a separate kobo box.
export function readTotal(fields: Element[]): number | null {
  const naira = parseTotal(fields.find(isTotal)?.textContent ?? '');
  if (naira === null) return null;
  const kobo = parseTotal(fields.find(isKobo)?.textContent ?? '');
  return kobo === null ? naira : Math.trunc(naira) + kobo / 100;
}

// Measures the words themselves, which is steadier across phone browsers than the line's scroll width.
function tooLong(line: HTMLElement): boolean {
  const range = line.ownerDocument?.createRange();
  if (!range || line.clientWidth <= 0) return false;
  range.selectNodeContents(line);
  const style = line.ownerDocument.defaultView!.getComputedStyle(line);
  return range.getBoundingClientRect().width > line.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 0.5;
}

// Fills each words line as far as it has room; the last line takes the rest.
function writeWords(lines: HTMLElement[], text: string) {
  const words = text ? text.split(' ') : [];
  lines.forEach((line, i) => {
    line.textContent = '';
    if (i === lines.length - 1) {
      line.textContent = words.splice(0).join(' ');
      return;
    }
    const before = line.style.whiteSpace;
    line.style.whiteSpace = 'nowrap';
    while (words.length) {
      const kept = line.textContent ?? '';
      line.textContent = kept ? `${kept} ${words[0]}` : words[0];
      if (kept && tooLong(line)) {
        line.textContent = kept;
        break;
      }
      words.shift();
    }
    line.style.whiteSpace = before;
  });
}

// `typing` is the box the owner is in, which is left as typed.
export function writeTotal(fields: Element[], amount: number | null, typing?: Element | null) {
  const cents = amount === null ? null : Math.round(amount * 100);
  const box = fields.find(isTotal);
  const kobo = fields.find(isKobo);
  if (box && box !== typing) {
    box.textContent =
      cents === null ? '' : kobo ? Math.floor(cents / 100).toLocaleString('en-US') : (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0 });
  }
  if (kobo && kobo !== typing) kobo.textContent = cents === null ? '' : String(cents % 100).padStart(2, '0');
  const lines = fields.filter(isWords) as HTMLElement[];
  const koboLines = lines.filter((el) => /kobo/i.test(label(el)));
  if (!koboLines.length) return writeWords(lines, amount === null ? '' : amountInWords(amount, 'NGN'));
  // A form with its own kobo line already prints "Naira" and "Kobo", so only the blanks are filled.
  const bare = (n: number) => amountInWords(n, 'NGN').replace(/ naira only$/, '');
  writeWords(lines.filter((el) => !koboLines.includes(el)), cents === null ? '' : bare(Math.floor(cents / 100)));
  writeWords(koboLines, cents === null || cents % 100 === 0 ? '' : bare(cents % 100));
}

// Finds the Amount column (and its kobo column) from the table headings, allowing for headings that span.
function amountColumns(table: HTMLTableElement): { naira: number; kobo: number } | null {
  const columns: string[][] = [];
  [...(table.tHead?.rows ?? [])].forEach((row, r) => {
    let c = 0;
    for (const cell of row.cells) {
      while (columns[c]?.[r] !== undefined) c++;
      for (let x = 0; x < cell.colSpan; x++, c++) {
        columns[c] ??= [];
        for (let y = 0; y < cell.rowSpan; y++) columns[c][r + y] = cell.textContent?.trim() ?? '';
      }
    }
  });
  const under = (pattern: RegExp) => columns.flatMap((heads, i) => (heads.some((h) => pattern.test(h)) ? [i] : []));
  const isKoboHead = (i: number) => (columns[i] ?? []).some((h) => /^k\.?$|kobo/i.test(h ?? ''));
  let group = under(/amount|total/i);
  if (!group.length) {
    const last = under(/\u20a6|naira|^n$/i).pop();
    if (last === undefined) return null;
    group = isKoboHead(last + 1) ? [last, last + 1] : [last];
  }
  const kobo = group.find(isKoboHead) ?? group[1] ?? -1;
  const naira = group.find((i) => i !== kobo);
  return naira === undefined ? null : { naira, kobo };
}

// When `cell` is in the Amount column, returns the items added up (null if all are empty). Otherwise undefined.
export function sumItems(cell: Element): number | null | undefined {
  const td = cell.closest('tbody td') as HTMLTableCellElement | null;
  const table = td?.closest('table');
  const found = table && amountColumns(table);
  if (!td || !found || (td.cellIndex !== found.naira && td.cellIndex !== found.kobo)) return undefined;
  let cents: number | null = null;
  for (const row of table.tBodies[0].rows) {
    const naira = parseTotal(row.cells[found.naira]?.textContent ?? '');
    const kobo = parseTotal(row.cells[found.kobo]?.textContent ?? '');
    if (naira === null && kobo === null) continue;
    cents = (cents ?? 0) + Math.round((naira ?? 0) * 100) + (kobo ?? 0);
  }
  return cents === null ? null : cents / 100;
}
