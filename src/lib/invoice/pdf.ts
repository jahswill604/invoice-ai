import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage } from 'pdf-lib';
import { PT_PER_MM, textBaseline, type LaidOutPage } from './layout';
import type { FontFamily, FontWeight } from './types';

const STD = {
  Helvetica: { normal: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold },
  Times: { normal: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold },
  Courier: { normal: StandardFonts.Courier, bold: StandardFonts.CourierBold },
} as const;

const HEX6 = /^#[0-9a-f]{6}$/;
function hex(c: string) {
  if (!HEX6.test(c)) return rgb(0, 0, 0);
  const n = parseInt(c.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

async function embedImage(doc: PDFDocument, src: string): Promise<PDFImage | null> {
  try {
    const png = 'data:image/png;base64,';
    const jpg = 'data:image/jpeg;base64,';
    if (src.startsWith(png)) return await doc.embedPng(Buffer.from(src.slice(png.length), 'base64'));
    if (src.startsWith(jpg)) return await doc.embedJpg(Buffer.from(src.slice(jpg.length), 'base64'));
  } catch {
    // An unreadable logo is skipped rather than failing the whole invoice.
  }
  return null;
}

// Draws the laid out pages into a PDF. Server side only.
export async function renderPdf(pages: LaidOutPage[], title: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const fonts = new Map<string, PDFFont>();
  const images = new Map<string, PDFImage | null>();

  const font = async (family: FontFamily, weight: FontWeight) => {
    const key = `${family}-${weight}`;
    let f = fonts.get(key);
    if (!f) {
      f = await doc.embedFont(STD[family][weight]);
      fonts.set(key, f);
    }
    return f;
  };

  for (const pg of pages) {
    const page = doc.addPage([pg.w * PT_PER_MM, pg.h * PT_PER_MM]);
    const X = (mm: number) => mm * PT_PER_MM;
    const Y = (mm: number) => (pg.h - mm) * PT_PER_MM;
    const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, sw: number) =>
      page.drawLine({
        start: { x: X(x1), y: Y(y1) },
        end: { x: X(x2), y: Y(y2) },
        thickness: Math.max(0.1, sw * PT_PER_MM),
        color: hex(stroke),
      });

    for (const p of pg.prims) {
      if (p.t === 'rect') {
        if (p.fill) {
          page.drawRectangle({ x: X(p.x), y: Y(p.y + p.h), width: X(p.w), height: X(p.h), color: hex(p.fill) });
        }
        if (p.stroke && p.sw > 0) {
          line(p.x, p.y, p.x + p.w, p.y, p.stroke, p.sw);
          line(p.x, p.y + p.h, p.x + p.w, p.y + p.h, p.stroke, p.sw);
          line(p.x, p.y, p.x, p.y + p.h, p.stroke, p.sw);
          line(p.x + p.w, p.y, p.x + p.w, p.y + p.h, p.stroke, p.sw);
        }
      } else if (p.t === 'line') {
        line(p.x1, p.y1, p.x2, p.y2, p.stroke, p.sw);
      } else if (p.t === 'text') {
        const f = await font(p.family, p.weight);
        const width = f.widthOfTextAtSize(p.text, p.size);
        const boxW = X(p.w);
        const x0 = X(p.x);
        const x = p.align === 'left' ? x0 : p.align === 'center' ? x0 + (boxW - width) / 2 : x0 + boxW - width;
        page.drawText(p.text, { x, y: Y(textBaseline(p)), size: p.size, font: f, color: hex(p.color) });
      } else if (p.t === 'image') {
        if (!images.has(p.src)) images.set(p.src, await embedImage(doc, p.src));
        const img = images.get(p.src);
        if (img) {
          const scale = Math.min(X(p.w) / img.width, X(p.h) / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          page.drawImage(img, { x: X(p.x) + (X(p.w) - w) / 2, y: Y(p.y + p.h) + (X(p.h) - h) / 2, width: w, height: h });
        }
      } else if (p.t === 'qr') {
        page.drawRectangle({ x: X(p.x), y: Y(p.y + p.size), width: X(p.size), height: X(p.size), color: rgb(1, 1, 1) });
        const n = p.modules.length;
        const cell = p.size / (n + 2);
        p.modules.forEach((row, r) =>
          row.forEach((dark, c) => {
            if (!dark) return;
            page.drawRectangle({
              x: X(p.x + (c + 1) * cell),
              y: Y(p.y + (r + 2) * cell),
              width: X(cell),
              height: X(cell),
              color: rgb(0, 0, 0),
            });
          }),
        );
      }
    }
  }
  return doc.save();
}
