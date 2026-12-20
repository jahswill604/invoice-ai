// A safe download name made from the invoice number.
export function pdfFilename(invoiceNumber: string): string {
  const clean = invoiceNumber.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60);
  return clean ? `invoice-${clean}.pdf` : 'invoice.pdf';
}
