// Every signature line on any invoice layout, and putting a signature on the line that was chosen.
import { markSignature } from './signature';

export type LineKind = 'own' | 'customer' | 'official';
export type Slot = { key: string; name: string; kind: LineKind };

const isSignLine = (label: string) => /\bsign(s|ed|ature|atory)?\b/i.test(label);

// Officials' lines are for them to sign by hand, so the app never puts a signature there.
export function lineKind(label: string): LineKind {
  if (/security|customs|police|immigration|quarantine|inspector|ndlea/i.test(label)) return 'official';
  return /customer|buyer|receiver|received|client|consignee|shipper/i.test(label) ? 'customer' : 'own';
}

const lineName = (label: string) => label.replace(/(\bname\s*(and|&)\s*)?\bsign(s|ed|ature|atory)?\b.*$/i, '').replace(/['’]s\s*$/i, '').trim() || 'Authorised';

const lines = (sheet: string) =>
  [...sheet.matchAll(/<[a-z0-9]+\b[^>]*\saria-label="([^"]*)"[^>]*>/gi)].filter((m) => isSignLine(m[1]));

// The places that can be signed. A number is a line on the form; 'shop' and 'customer' are used only when it has no signature line.
export function signSlots(sheet: string): Slot[] {
  const found = lines(sheet);
  if (!found.length) {
    return [{ key: 'customer', name: 'Customer signature', kind: 'customer' }, { key: 'shop', name: "Manager's signature", kind: 'own' }];
  }
  return found.flatMap((m, i): Slot[] => {
    const kind = lineKind(m[1]);
    return kind === 'official' ? [] : [{ key: String(i), name: `${lineName(m[1].replace(/&#39;|&apos;/g, "'"))} signature`, kind }];
  });
}

const MARKER = /<div data-line-signature="(\d+|shop|customer):([A-Za-z0-9+/]+)"><\/div>/g;

// Stores each signature as an empty marker inside <main>. Markers sent by the browser are dropped first.
export function markLines(sheet: string, signed: { key: string; data: string }[]): string {
  const clean = markSignature(markSignature(sheet, null), null, 'customer').replace(/<div data-line-signature="[^"]*"><\/div>/g, '');
  const added = signed.map(({ key, data }) => `<div data-line-signature="${key}:${data.replace(/=+$/, '')}"></div>`).join('');
  return clean.replace(/<\/main>(?![\s\S]*<\/main>)/i, () => `${added}</main>`);
}

export function placeLines(sheet: string): string {
  const signed = [...sheet.matchAll(MARKER)];
  let page = sheet.replace(MARKER, '');
  const found = lines(page);
  const inserts = signed.map(([, key, data]) => {
    const customer = key === 'customer' || (found[Number(key)] && lineKind(found[Number(key)][1]) === 'customer');
    const title = customer ? 'Customer signature' : 'Authorised signature';
    const img = `<img alt="${title}" src="data:image/png;base64,${data}" style="display:block;width:100%;height:6cqw;object-fit:contain">`;
    const line = found[Number(key)];
    if (line) return { at: line.index + line[0].length, html: img };
    const side = customer ? 'margin:2cqw auto 0 0' : 'margin:2cqw 0 0 auto';
    const end = page.toLowerCase().lastIndexOf('</main>');
    return { at: end, html: `<div style="width:26cqw;${side};text-align:center">${img}<div style="border-top:1px solid;padding-top:.4cqw">${title}</div></div>` };
  });
  // From the end backwards, so earlier positions stay correct.
  for (const { at, html } of inserts.sort((a, b) => b.at - a.at)) page = page.slice(0, at) + html + page.slice(at);
  return page;
}

// Where the small Upload button goes: beside the line's words, whether they are before or under the line.
export function buttonSpot(line: Element) {
  const printed = (el: Element | null) => (el && !el.hasAttribute('contenteditable') && el.textContent?.trim() ? el : null);
  const after = printed(line.nextElementSibling);
  const before = printed(line.previousElementSibling);
  const label = [after, before].find((el) => el && /sign/i.test(el.textContent ?? '')) ?? after ?? before;
  // Measure the words themselves, as their box is usually much wider than the text.
  const range = line.ownerDocument.createRange();
  range.selectNodeContents(label ?? line);
  const box = label ? range.getBoundingClientRect() : line.getBoundingClientRect();
  const look = line.ownerDocument.defaultView!.getComputedStyle(label ?? line);
  // Words in front of the line get the button after them. Words under it get it on their inner side.
  const toRight = !label || label === before || box.left + box.width / 2 < line.ownerDocument.documentElement.clientWidth / 2;
  return {
    top: box.top + box.height / 2,
    left: !label ? box.left + 3 : toRight ? box.right + 3 : box.left - 3,
    transform: toRight ? 'translateY(-50%)' : 'translate(-100%, -50%)',
    fontFamily: look.fontFamily,
    fontSize: look.fontSize,
    fontWeight: look.fontWeight,
    color: look.color,
  };
}
