import { create } from 'qrcode';

// Returns the QR code as a grid of dark and light squares so it can be drawn as vector shapes.
export function qrModules(text: string): boolean[][] {
  const qr = create(text, { errorCorrectionLevel: 'M' });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const rows: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) row.push(Boolean(data[r * size + c]));
    rows.push(row);
  }
  return rows;
}
