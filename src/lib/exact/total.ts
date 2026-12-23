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
      if (kept && line.clientWidth > 0 && line.scrollWidth > line.clientWidth) {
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
  writeWords(fields.filter(isWords) as HTMLElement[], amount === null ? '' : amountInWords(amount, 'NGN'));
}
