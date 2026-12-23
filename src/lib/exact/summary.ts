// What the owner is about to save, as short rows to read before confirming.
import type { Slot } from './sign-lines';

export function summaryRows(root: Element, amount: number | null, slots: Slot[], signed: Record<string, unknown>): [string, string][] {
  const text = (el: Element) => el.textContent?.trim() ?? '';
  const fields = [...root.querySelectorAll('[contenteditable]:not([data-keep])')].flatMap((el): [string, string][] => {
    const label = el.getAttribute('aria-label') ?? '';
    // The amount has its own row, and signatures are listed at the end.
    if (el.closest('tbody') || !text(el) || /word|kobo|amount|grand total|^total$|\bsign(s|ed|ature|atory)?\b/i.test(label)) return [];
    return [[label.replace(/_/g, ' ') || 'Detail', text(el)]];
  });
  const items = [...root.querySelectorAll('tbody tr')]
    .map((row) => [...row.children].map(text).filter(Boolean).join(' · '))
    .filter(Boolean)
    .map((line, i): [string, string] => [`Item ${i + 1}`, line]);
  return [
    ...fields,
    ...items,
    ['Amount', amount === null ? 'Not shown' : `₦${amount.toLocaleString('en-US')}`],
    ...slots.map((s): [string, string] => [s.name, signed[s.key] ? 'Signed' : 'Not signed']),
  ];
}
