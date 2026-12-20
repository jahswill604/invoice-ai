import type { InvoiceDraft, LineItem } from './types';
import { round2 } from './util';

export function parseNumber(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const cleaned = v.replace(/[^0-9.-]/g, '');
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

const moneyFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(n: number): string {
  return moneyFormat.format(round2(n));
}

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion'];

function below1000(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  if (hundreds > 0) parts.push(`${ONES[hundreds]} hundred`);
  if (rest > 0) {
    if (rest < 20) parts.push(ONES[rest]);
    else {
      const t = TENS[Math.floor(rest / 10)];
      const o = rest % 10;
      parts.push(o === 0 ? t : `${t}-${ONES[o]}`);
    }
  }
  return parts.join(' ');
}

function integerWords(n: number): string {
  if (n === 0) return 'zero';
  const chunks: string[] = [];
  let scale = 0;
  let rest = n;
  while (rest > 0 && scale < SCALES.length) {
    const chunk = rest % 1000;
    if (chunk > 0) chunks.unshift(`${below1000(chunk)}${SCALES[scale] ? ' ' + SCALES[scale] : ''}`);
    rest = Math.floor(rest / 1000);
    scale += 1;
  }
  return chunks.join(' ');
}

const CURRENCY_NAMES: Record<string, { major: string; minor: string }> = {
  NGN: { major: 'naira', minor: 'kobo' },
  USD: { major: 'dollars', minor: 'cents' },
  GBP: { major: 'pounds', minor: 'pence' },
  EUR: { major: 'euros', minor: 'cents' },
  GHS: { major: 'cedis', minor: 'pesewas' },
  KES: { major: 'shillings', minor: 'cents' },
  ZAR: { major: 'rand', minor: 'cents' },
};

export function amountInWords(amount: number, currency: string): string {
  if (!Number.isFinite(amount) || amount < 0 || amount >= 1e15) return '';
  const cents = Math.round((amount + Number.EPSILON) * 100);
  const major = Math.floor(cents / 100);
  const minor = cents % 100;
  const names = CURRENCY_NAMES[currency] ?? { major: currency, minor: 'minor units' };
  let words = `${integerWords(major)} ${names.major}`;
  if (minor > 0) words += ` and ${integerWords(minor)} ${names.minor}`;
  words += ' only';
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function lineAmount(item: LineItem): LineItem {
  const q = parseNumber(item.qty);
  const r = parseNumber(item.rate);
  if (q !== null && r !== null) return { ...item, amount: formatMoney(round2(q * r)) };
  return item;
}

// Recomputes line amounts and totals when automatic calculation is on.
// With automatic calculation off, the typed totals are kept exactly as entered.
export function finalizeDraft(d: InvoiceDraft): InvoiceDraft {
  if (!d.calc.auto) return d;
  const items = d.items.map(lineAmount);
  const subtotal = round2(items.reduce((sum, it) => sum + (parseNumber(it.amount) ?? 0), 0));
  const taxV = parseNumber(d.calc.taxValue) ?? 0;
  const discV = parseNumber(d.calc.discountValue) ?? 0;
  const tax = d.calc.taxMode === 'percent' ? round2((subtotal * taxV) / 100) : round2(taxV);
  const discount =
    d.calc.discountMode === 'percent' ? round2((subtotal * discV) / 100) : round2(discV);
  const grand = round2(Math.max(0, subtotal + tax - discount));
  return {
    ...d,
    items,
    totals: {
      subtotal: formatMoney(subtotal),
      tax: formatMoney(tax),
      discount: formatMoney(discount),
      grandTotal: formatMoney(grand),
      amountInWords: amountInWords(grand, d.currency),
    },
  };
}

// For manual mode: any total that is blank or not a number is filled from the automatic result.
export function ensureTotals(d: InvoiceDraft): InvoiceDraft {
  if (d.calc.auto) return finalizeDraft(d);
  const auto = finalizeDraft({ ...d, calc: { ...d.calc, auto: true } }).totals;
  const pick = (typed: string, fallback: string) => (parseNumber(typed) === null ? fallback : typed);
  const grandTotal = pick(d.totals.grandTotal, auto.grandTotal);
  const grandNumber = parseNumber(grandTotal) ?? 0;
  return {
    ...d,
    totals: {
      subtotal: pick(d.totals.subtotal, auto.subtotal),
      tax: pick(d.totals.tax, auto.tax),
      discount: pick(d.totals.discount, auto.discount),
      grandTotal,
      amountInWords: d.totals.amountInWords.trim() || amountInWords(grandNumber, d.currency),
    },
  };
}

// Differences between the totals printed on the uploaded invoice and the calculated ones.
export function findDiscrepancies(d: InvoiceDraft): string[] {
  const src = d.sourceTotals;
  if (!src) return [];
  const out: string[] = [];
  const check = (label: string, source: number | null, calculated: number | null) => {
    if (source === null || calculated === null) return;
    if (Math.abs(source - calculated) > 0.01) {
      out.push(
        `The uploaded invoice shows a ${label} of ${formatMoney(source)}, but this invoice calculates ${formatMoney(calculated)}. Please review.`,
      );
    }
  };
  check('subtotal', src.subtotal, parseNumber(d.totals.subtotal));
  check('tax amount', src.tax, parseNumber(d.totals.tax));
  check('discount', src.discount, parseNumber(d.totals.discount));
  check('total', src.grandTotal, parseNumber(d.totals.grandTotal));
  return out;
}
