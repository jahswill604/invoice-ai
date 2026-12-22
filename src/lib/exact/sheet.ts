// The "exact copy" invoice: the AI writes the page body, this file supplies the look.
// Every text on it can be tapped and typed over, like a normal web form.

const svg = (body: string, fill = '%231f2b8a') =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='${fill}'%3E${body}%3C/svg%3E")`;

const PIN = "%3Cpath fill-rule='evenodd' d='M12 22.5s8.25-6.3 8.25-12.75a8.25 8.25 0 00-16.5 0C3.75 16.2 12 22.5 12 22.5zM12 12.75a3 3 0 100-6 3 3 0 000 6z'/%3E";
const MAIL = "%3Cpath d='M1.5 8.67v8.58a3 3 0 003 3h15a3 3 0 003-3V8.67l-8.93 5.5a3 3 0 01-3.14 0z'/%3E%3Cpath d='M22.5 6.91v-.16a3 3 0 00-3-3h-15a3 3 0 00-3 3v.16l9.71 5.97a1.5 1.5 0 001.58 0z'/%3E";
const PHONE = "%3Cpath d='M1.5 4.5a3 3 0 013-3h1.37c.86 0 1.61.59 1.82 1.42l1.1 4.42a1.88 1.88 0 01-.69 1.96l-1.29.97c-.14.1-.17.25-.13.35a11.29 11.29 0 006.7 6.7c.1.04.25.01.35-.13l.97-1.29a1.88 1.88 0 011.96-.69l4.42 1.1c.83.21 1.42.96 1.42 1.82v1.37a3 3 0 01-3 3h-2.25C8.55 22.5 1.5 15.45 1.5 6.75z'/%3E";

export const SHEET_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Inter,sans-serif;background:#eef2f7;color:var(--ink,#1f2b8a);padding:12px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.sheet{max-width:896px;margin:0 auto;background:#fff;border-radius:12px;padding:22px}
.head{display:flex;flex-direction:column;gap:16px}
.brand{font-family:Caveat,cursive;font-weight:700;font-size:44px;line-height:.95}
.contacts{font-size:13px;font-weight:700;display:flex;flex-direction:column;gap:7px}
.contact{display:flex;gap:8px;align-items:center}
.ic{flex:none;width:20px;height:20px;background:center/16px no-repeat}
.ic-pin{background-image:${svg(PIN)}}
.ic-mail{background-image:${svg(MAIL)}}
.ic-phone{background-image:${svg(PHONE)}}
.titlerow{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:20px 0 16px}
.badge{background:var(--ink,#1f2b8a);color:#fff;font-weight:700;letter-spacing:.05em;padding:5px 16px}
.number{font-size:20px;font-weight:600;border-bottom:1px dotted;padding:0 8px}
.row{display:flex;align-items:flex-end;gap:6px;margin-bottom:10px;font-weight:500}
.line{flex:1;min-width:0;min-height:24px;border-bottom:1.5px solid var(--ink,#1f2b8a);color:#111827;padding:2px 5px}
table{width:100%;border-collapse:collapse;table-layout:fixed;border:1.5px solid var(--ink,#1f2b8a)}
th{background:var(--ink,#1f2b8a);color:#fff;font-size:12px;padding:6px 2px;border:1.25px solid var(--ink,#1f2b8a);overflow-wrap:break-word}
th[colspan]{border-bottom-color:#fff6}
td{border:1.25px solid var(--ink,#1f2b8a);height:34px;color:#111827;font-size:14px;padding:2px 5px;overflow-wrap:break-word}
.terms{font-size:12px;font-weight:600;margin-top:8px}
.totals{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin:8px 0;font-weight:700;font-size:13px}
.box{min-width:116px;min-height:32px;border:1.5px solid var(--ink,#1f2b8a);color:#111827;padding:6px 8px;text-align:right}
.signs{display:flex;justify-content:space-between;gap:24px;margin-top:40px;font-size:12px;flex-wrap:wrap}
.sign{width:220px}
.sign:last-child{margin-left:auto;text-align:right}
.note{font-size:12px;margin-top:8px}
[contenteditable]:focus{background:#1f2b8a10;outline:2px solid #1f2b8a59;border-radius:3px}
@media (min-width:640px){body{padding:24px}.sheet{padding:40px}.head{flex-direction:row;justify-content:space-between}.brand{font-size:52px}.contacts{max-width:340px}}
@media print{@page{size:A4;margin:8mm}body{background:#fff;padding:0}.sheet{max-width:100%;padding:0;border-radius:0}.head{flex-direction:row;justify-content:space-between}td{height:28px}}
`;

// No scripts can run and nothing can be loaded except the two fonts.
const CSP =
  "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:";

export function buildDocument(body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&family=Inter:wght@400;500;600;700&display=swap"><style>${SHEET_CSS}</style></head><body>${body}</body></html>`;
}

// Takes the model's answer and keeps only a safe <main class="sheet">. Returns null when there is none.
export function cleanSheet(answer: string): string | null {
  const found = answer.match(/<main\b[\s\S]*<\/main>/i);
  if (!found) return null;
  const safe = found[0]
    .replace(/<(script|style|iframe|object|svg)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|link|meta|base|form|a|img|svg)\b[^>]*>/gi, '')
    .replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' ')
    .replace(/\s(href|src|srcdoc|action)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Empty ruled rows are written by code, so the AI cannot lose count half way.
  return safe.replace(/<tbody\b([^>]*)>\s*<\/tbody>/gi, (all, attrs: string) => {
    const read = (name: string) => Number(attrs.match(new RegExp(`data-${name}="(\\d+)"`))?.[1] ?? 0);
    const rows = Math.min(40, read('rows'));
    const cols = Math.min(12, read('cols'));
    if (!rows || !cols) return all;
    const row = `<tr>${'<td contenteditable="true"></td>'.repeat(cols)}</tr>`;
    return `<tbody>${row.repeat(rows)}</tbody>`;
  });
}
