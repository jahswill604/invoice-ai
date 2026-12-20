import { PT_PER_MM, lineHeightMm, type LaidOutPage } from './layout';

const BAR_MM = 8;
const SIZE_PT = 11;

// Adds a red "VOID" strip along the top edge of every page of a voided invoice.
// It is part of the drawing instructions, so the preview and the PDF both show it.
// The strip sits inside the top margin, so it does not cover the invoice content.
export function addVoidMark(pages: LaidOutPage[]): LaidOutPage[] {
  return pages.map((pg) => ({
    ...pg,
    prims: [
      ...pg.prims,
      { t: 'rect', x: 0, y: 0, w: pg.w, h: BAR_MM, fill: '#dc2626', stroke: null, sw: 0 },
      {
        t: 'text',
        x: 0,
        y: (BAR_MM - SIZE_PT / PT_PER_MM) / 2,
        w: pg.w,
        text: 'VOID - THIS INVOICE HAS BEEN CANCELLED',
        size: SIZE_PT,
        family: 'Helvetica',
        weight: 'bold',
        color: '#ffffff',
        align: 'center',
        lineH: lineHeightMm(SIZE_PT),
      },
    ],
  }));
}
