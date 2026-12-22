import { pageDims } from './defaults';
import type { TemplateDoc } from './types';

// Vision models sometimes return positions in the wrong scale, so the whole form lands in a small
// patch of the page while the font sizes stay normal and the text overlaps. When that happens,
// stretch the geometry back over the printable area. Font sizes are left as they are.
const MIN_WIDTH_SHARE = 0.6;

export function fitToPage(template: TemplateDoc): { template: TemplateDoc; fitted: boolean } {
  const els = template.elements;
  if (els.length === 0) return { template, fitted: false };
  const { w: W, h: H } = pageDims(template.page);
  const margin = template.page.margin;
  const left = Math.min(...els.map((e) => e.x));
  const top = Math.min(...els.map((e) => e.y));
  const width = Math.max(...els.map((e) => e.x + e.w)) - left;
  const height = Math.max(...els.map((e) => e.y + e.h)) - top;
  // A real invoice nearly always spans the page width. A short one (top half only) is fine.
  if (width <= 0 || height <= 0 || width >= (W - 2 * margin) * MIN_WIDTH_SHARE) {
    return { template, fitted: false };
  }
  const sx = (W - 2 * margin) / width;
  const sy = Math.min(sx, (H - 2 * margin) / height);
  const elements = els.map((el) => {
    const box = {
      x: margin + (el.x - left) * sx,
      y: margin + (el.y - top) * sy,
      w: el.w * sx,
      h: el.h * sy,
    };
    if (el.type !== 'table') return { ...el, ...box };
    return { ...el, ...box, rowHeight: el.rowHeight * sy, headerHeight: el.headerHeight * sy };
  });
  return { template: { ...template, elements }, fitted: true };
}
