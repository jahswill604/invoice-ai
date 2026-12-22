import { describe, expect, it } from 'vitest';
import { buildDocument, cleanSheet } from './sheet';

describe('cleanSheet', () => {
  it('writes the ruled rows and keeps sub-column headings', () => {
    const out = cleanSheet('```html\n<main class="sheet"><th colspan="2">AMOUNT</th><tbody data-rows="3" data-cols="5"></tbody></main>\n```')!;
    expect(out.match(/<tr>/g)).toHaveLength(3);
    expect(out.match(/<td /g)).toHaveLength(15);
    expect(out).toContain('AMOUNT');
  });

  it('removes scripts, handlers and links', () => {
    const out = cleanSheet('<main><script>x()</script><p onclick="x()">a</p><img src="http://e.test/x"><a href="javascript:x()">b</a></main>')!;
    expect(out).not.toMatch(/script|onclick|href|<img/);
  });

  it('rejects an answer without a sheet and blocks scripts in the document', () => {
    expect(cleanSheet('Sorry')).toBeNull();
    expect(buildDocument('')).toContain("default-src 'none'");
  });
});
