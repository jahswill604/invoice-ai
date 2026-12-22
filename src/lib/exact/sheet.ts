// Each upload brings its own <style> and <main>. This file makes them safe and adds a small shared base.
const CSP =
  "default-src 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:";

const BASE_CSS = `*{box-sizing:border-box;margin:0}body{background:#e8ecea;padding:8px;font-family:Inter,Arial,sans-serif}
.wrap{max-width:700px;margin:auto;container-type:inline-size}main{background:#fff;padding:3cqw;font-size:2.2cqw}
table{width:100%;border-collapse:collapse;table-layout:fixed}tbody td{height:4.3cqw;overflow-wrap:anywhere}
[contenteditable]{outline:none;min-height:1.2em;min-width:2em}[contenteditable]:focus{background:rgba(31,43,138,.1)}
@media print{@page{size:A4;margin:8mm}body{background:#fff;padding:0}.wrap{max-width:none}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;

export function buildDocument(sheet: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Caveat:wght@600;700&family=Inter:wght@400;500;700&family=Montserrat:wght@500;700;800&display=swap"><style>${BASE_CSS}</style></head><body><div class="wrap">${sheet}</div></body></html>`;
}

// Returns a safe "<style>..</style><main>..</main>", or null when the answer has no usable page.
export function cleanSheet(answer: string): string | null {
  const main = answer.match(/<main\b[\s\S]*<\/main>/i)?.[0];
  const css = (answer.match(/<style\b[^>]*>([\s\S]*?)<\/style>/i)?.[1] ?? '')
    .replace(/[\\<]/g, '')
    .replace(/@import[^;]*;?/gi, '')
    .replace(/url\s*\([^)]*\)/gi, 'none');
  if (!main || !css.trim()) return null;
  const safe = main
    .replace(/<(script|style|iframe|object|foreignObject)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|link|meta|base|form|a|img|use|image|animate|set)\b[^>]*>/gi, '')
    .replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' ')
    .replace(/\s(href|src|srcdoc|action)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    // The empty ruled rows are written by code, so the row count is exact and costs no tokens.
    .replace(/<tbody\b([^>]*)>\s*<\/tbody>/gi, (all, attrs: string) => {
      const rows = Math.min(40, Number(attrs.match(/data-rows="(\d+)"/)?.[1] ?? 0));
      const aligns = (attrs.match(/data-align="([a-z, ]+)"/)?.[1] ?? '').split(',').slice(0, 12);
      if (!rows) return all;
      const cells = aligns.map((a) => {
        const align = a.trim() === 'center' || a.trim() === 'right' ? a.trim() : 'left';
        return `<td contenteditable="true" aria-label="Item cell" style="text-align:${align}"></td>`;
      });
      return `<tbody>${`<tr>${cells.join('')}</tr>`.repeat(rows)}</tbody>`;
    });
  return `<style>${css}</style>${safe}`;
}
