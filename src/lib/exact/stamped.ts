// Server only. A saved invoice with its QR code, read only, as a full printable page.
import { qrModules } from '../invoice/qr';
import { buildDocument } from './sheet';
import { placeLines } from './sign-lines';
import { placeSignature } from './signature';

export function stampedDocument(sheet: string, url: string, invoiceNumber: string, isVoid: boolean): string {
  const modules = qrModules(url);
  const size = modules.length + 8;
  const path = modules.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  const number = invoiceNumber.replace(/[&<>"]/g, '');
  const stamp = `<div style="display:flex;gap:2cqw;align-items:center;padding:1cqw 3cqw;background:#fff;color:#000;font:2cqw Arial"><svg viewBox="0 0 ${size} ${size}" style="width:14cqw;height:14cqw" shape-rendering="crispEdges"><path d="${path}"/></svg><span>${number}<br>Scan to verify${isVoid ? '<br><b>VOID</b>' : ''}</span></div>`;
  // Read only, so the QR page always matches what was saved.
  return buildDocument(placeLines(placeSignature(sheet)).replace(/\scontenteditable="true"/g, '') + stamp);
}
