// The shop's own signature: cleaning the photo, and placing it on an invoice.
// The invoice stores it as an empty marker div, and it becomes a picture only when the page is built.

export function isOwnerSignLabel(label: string): boolean {
  return /sign/i.test(label) && !isCustomerSignLabel(label);
}

export function isCustomerSignLabel(label: string): boolean {
  return /sign/i.test(label) && /customer|buyer|receiver|received|client/i.test(label);
}

const KINDS = {
  shop: { attr: 'data-signature', title: 'Authorised signature', side: 'margin:2cqw 0 0 auto', mine: isOwnerSignLabel },
  customer: { attr: 'data-customer-signature', title: 'Customer signature', side: 'margin:2cqw auto 0 0', mine: isCustomerSignLabel },
};
export type SignatureKind = keyof typeof KINDS;

const IMG_STYLE = 'display:block;width:100%;height:6cqw;object-fit:contain';
const markers = (attr: string) => new RegExp(`<div ${attr}="[^"]*"></div>`, 'g');
const beforeEndOfMain = /<\/main>(?![\s\S]*<\/main>)/i;

// Adds the marker inside <main>. Any marker sent by the browser is dropped first.
export function markSignature(sheet: string, base64: string | null, kind: SignatureKind = 'shop'): string {
  const { attr } = KINDS[kind];
  const clean = sheet.replace(markers(attr), '');
  // No "=" padding, so the sheet cleaner can never mistake it for an attribute.
  const data = base64?.replace(/=+$/, '');
  if (!data || !/^[A-Za-z0-9+/]+$/.test(data)) return clean;
  return clean.replace(beforeEndOfMain, () => `<div ${attr}="${data}"></div></main>`);
}

export function placeSignature(sheet: string): string {
  return Object.values(KINDS).reduce((page, { attr, title, side, mine }) => {
    const data = page.match(new RegExp(`<div ${attr}="([A-Za-z0-9+/]+)"></div>`))?.[1];
    const clean = page.replace(markers(attr), '');
    if (!data) return clean;
    const img = `<img alt="${title}" src="data:image/png;base64,${data}" style="${IMG_STYLE}">`;
    const line = [...clean.matchAll(/<[a-z0-9]+\b[^>]*\saria-label="([^"]*)"[^>]*>/gi)].find((m) => mine(m[1]));
    if (line) {
      const at = line.index + line[0].length;
      return clean.slice(0, at) + img + clean.slice(at);
    }
    const block = `<div style="width:26cqw;${side};text-align:center">${img}<div style="border-top:1px solid;padding-top:.4cqw">${title}</div></div>`;
    return clean.replace(beforeEndOfMain, () => `${block}</main>`);
  }, sheet);
}

// Largest (or smallest) value within r pixels along one direction, in a single pass.
function slide(src: Float32Array, dst: Float32Array, start: number, step: number, length: number, r: number, sign: 1 | -1) {
  const queue = new Int32Array(length);
  let head = 0;
  let tail = 0;
  for (let next = 0, i = 0; i < length; i++) {
    for (; next < length && next <= i + r; next++) {
      const v = sign * src[start + next * step];
      while (tail > head && sign * src[start + queue[tail - 1] * step] <= v) tail--;
      queue[tail++] = next;
    }
    while (queue[head] < i - r) head++;
    dst[start + i * step] = src[start + queue[head] * step];
  }
}

function filter(src: Float32Array, width: number, height: number, r: number, sign: 1 | -1) {
  const rows = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  for (let y = 0; y < height; y++) slide(src, rows, y * width, 1, width, r, sign);
  for (let x = 0; x < width; x++) slide(rows, out, x, width, height, r, sign);
  return out;
}

// Turns paper into see-through and returns the box around the ink, or null if no clear signature is found.
export function removeBackground(px: Uint8ClampedArray, width: number, height: number) {
  const size = width * height;
  const lum = new Float32Array(size);
  for (let i = 0; i < size; i++) lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  // The paper as it would look without thin pen strokes. Shadows and their edges stay in this picture,
  // so only strokes are darker than it.
  const r = Math.max(6, Math.round(Math.max(width, height) / 60));
  const paper = filter(filter(lum, width, height, r, 1), width, height, r, -1);
  const dark = new Float32Array(size);
  for (let i = 0; i < size; i++) dark[i] = paper[i] - lum[i];

  // Group touching dark pixels into marks. Faint marks (creases, paper edges) are ignored.
  const label = new Int32Array(size);
  const stack = new Int32Array(size);
  const marks: { id: number; weight: number; left: number; top: number; right: number; bottom: number }[] = [];
  let id = 0;
  for (let seed = 0; seed < size; seed++) {
    if (label[seed] || dark[seed] <= 25) continue;
    label[seed] = ++id;
    stack[0] = seed;
    let depth = 1, count = 0, weight = 0, peak = 0;
    let left = width, top = height, right = 0, bottom = 0;
    while (depth) {
      const at = stack[--depth];
      const x = at % width;
      const y = (at - x) / width;
      count++;
      weight += dark[at];
      peak = Math.max(peak, dark[at]);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const n = ny * width + nx;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height || label[n] || dark[n] <= 25) continue;
          label[n] = id;
          stack[depth++] = n;
        }
      }
    }
    if (peak > 55 && count >= 12) marks.push({ id, weight, left, top, right, bottom });
  }
  if (!marks.length) return null;

  // The signature is the strongest mark plus the marks close to it. Far away dots are dropped.
  marks.sort((a, b) => b.weight - a.weight);
  const box = { ...marks[0] };
  const keep = new Set([box.id]);
  const gap = Math.max(12, Math.round(Math.max(box.right - box.left, box.bottom - box.top) / 4));
  for (let grew = true; grew; ) {
    grew = false;
    for (const m of marks) {
      if (keep.has(m.id) || m.left > box.right + gap || m.right < box.left - gap || m.top > box.bottom + gap || m.bottom < box.top - gap) continue;
      keep.add(m.id);
      box.left = Math.min(box.left, m.left);
      box.right = Math.max(box.right, m.right);
      box.top = Math.min(box.top, m.top);
      box.bottom = Math.max(box.bottom, m.bottom);
      grew = true;
    }
  }
  let ink = 0;
  for (let i = 0; i < size; i++) {
    const alpha = keep.has(label[i]) ? Math.round(Math.min(1, (dark[i] - 25) / 35) * px[i * 4 + 3]) : 0;
    px[i * 4 + 3] = alpha;
    if (alpha) ink++;
  }
  // A dark patch that covers much of the picture is not a signature.
  if (ink / size > 0.35) return null;
  const pad = 8;
  const x = Math.max(0, box.left - pad);
  const y = Math.max(0, box.top - pad);
  return { x, y, width: Math.min(width, box.right + pad + 1) - x, height: Math.min(height, box.bottom + pad + 1) - y };
}
