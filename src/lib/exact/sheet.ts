// The invoice page: the AI fills the owner's master markup, this file supplies the look.
// Every text on it can be tapped and typed over, like a normal web form.
import { ICONS, PAGE_CSS } from './reference';

// No scripts can run and nothing can be loaded except the two fonts.
const CSP =
  "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:";

export function buildDocument(body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;600;700&display=swap"><style>${PAGE_CSS}</style></head><body class="min-h-screen py-6 px-3 sm:px-6">${body}</body></html>`;
}

// Takes the model's answer and keeps only a safe <main class="sheet">. Returns null when there is none.
export function cleanSheet(answer: string): string | null {
  const found = answer.match(/<main\b[\s\S]*<\/main>/i);
  if (!found) return null;
  const safe = found[0]
    .replace(/<(script|style|iframe|object|foreignObject)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|link|meta|base|form|a|img|use|image|animate|set)\b[^>]*>/gi, '')
    .replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' ')
    .replace(/\s(href|src|srcdoc|action)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Icons and empty ruled rows are written by code, exactly as in the master page.
  return safe
    .replace(/<i data-icon="(pin|mail|phone)"><\/i>/g, (_, name: string) => ICONS[name])
    .replace(/<tbody\b([^>]*)>\s*<\/tbody>/gi, (all, attrs: string) => {
      const rows = Math.min(40, Number(attrs.match(/data-rows="(\d+)"/)?.[1] ?? 0));
      const aligns = (attrs.match(/data-align="([a-z,]+)"/)?.[1] ?? '').split(',').filter(Boolean).slice(0, 12);
      if (!rows || aligns.length === 0) return all;
      const cells = aligns.map((a) => {
        const align = a === 'center' || a === 'right' ? a : 'left';
        return `<td><div class="editable-cell text-${align} font-medium" contenteditable="true"></div></td>`;
      });
      return `<tbody>${`<tr>${cells.join('')}</tr>`.repeat(rows)}</tbody>`;
    });
}
