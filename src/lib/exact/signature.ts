// The shop's own signature: cleaning the photo, and placing it on an invoice.
// The invoice stores it as an empty marker div, and it becomes a picture only when the page is built.

export function isOwnerSignLabel(label: string): boolean {
  return /sign/i.test(label) && !/customer|buyer|receiver|received|client/i.test(label);
}

const IMG_STYLE = 'display:block;width:100%;height:6cqw;object-fit:contain';
const MARKER = /<div data-signature="[^"]*"><\/div>/g;

// Adds the marker inside <main>. Any marker sent by the browser is dropped first.
export function markSignature(sheet: string, base64: string | null): string {
  const clean = sheet.replace(MARKER, '');
  // No "=" padding, so the sheet cleaner can never mistake it for an attribute.
  const data = base64?.replace(/=+$/, '');
  if (!data || !/^[A-Za-z0-9+/]+$/.test(data)) return clean;
  return clean.replace(/<\/main>(?![\s\S]*<\/main>)/i, () => `<div data-signature="${data}"></div></main>`);
}

export function placeSignature(sheet: string): string {
  const data = sheet.match(/<div data-signature="([A-Za-z0-9+/]+)"><\/div>/)?.[1];
  const clean = sheet.replace(MARKER, '');
  if (!data) return clean;
  const img = `<img alt="Authorised signature" src="data:image/png;base64,${data}" style="${IMG_STYLE}">`;
  const line = [...clean.matchAll(/<[a-z0-9]+\b[^>]*\saria-label="([^"]*)"[^>]*>/gi)].find((m) => isOwnerSignLabel(m[1]));
  if (line) {
    const at = line.index + line[0].length;
    return clean.slice(0, at) + img + clean.slice(at);
  }
  const block = `<div style="width:26cqw;margin:2cqw 0 0 auto;text-align:center">${img}<div style="border-top:1px solid;padding-top:.4cqw">Authorised signature</div></div>`;
  return clean.replace(/<\/main>(?![\s\S]*<\/main>)/i, () => `${block}</main>`);
}

// Turns paper into see-through and returns the box around the ink, or null if no clear signature is found.
export function removeBackground(px: Uint8ClampedArray, width: number, height: number) {
  const TILE = 48;
  const lum = (i: number) => 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  let left = width, top = height, right = -1, bottom = -1, ink = 0;
  for (let ty = 0; ty < height; ty += TILE) {
    for (let tx = 0; tx < width; tx += TILE) {
      const xEnd = Math.min(tx + TILE, width);
      const yEnd = Math.min(ty + TILE, height);
      // Paper brightness is measured tile by tile, so a shadow on one side does not stay behind.
      const values: number[] = [];
      for (let y = ty; y < yEnd; y++) for (let x = tx; x < xEnd; x++) values.push(lum((y * width + x) * 4));
      values.sort((a, b) => a - b);
      const paper = values[Math.floor(values.length * 0.9)];
      for (let y = ty; y < yEnd; y++) {
        for (let x = tx; x < xEnd; x++) {
          const i = (y * width + x) * 4;
          const alpha = Math.round(Math.min(1, Math.max(0, (paper - lum(i) - 30) / 45)) * px[i + 3]);
          px[i + 3] = alpha;
          if (alpha < 128) continue;
          ink++;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    }
  }
  const share = ink / (width * height);
  if (share < 0.001 || share > 0.35) return null;
  const pad = 8;
  const x = Math.max(0, left - pad);
  const y = Math.max(0, top - pad);
  return { x, y, width: Math.min(width, right + pad + 1) - x, height: Math.min(height, bottom + pad + 1) - y };
}
