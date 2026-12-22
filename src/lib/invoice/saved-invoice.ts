import type { SupabaseClient } from '@supabase/supabase-js';
import { redirect } from 'next/navigation';
import { layoutInvoice, type LaidOutPage } from './layout';
import { qrModules } from './qr';
import { invoiceDataFromRow, type StoredInvoice } from './stored';
import { normalizeTemplate } from './validate';
import { addVoidMark } from './void-mark';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

const COLUMNS =
  'invoice_number, invoice_date, currency, customer_details_json, line_items_json, subtotal, tax, discount, grand_total, payment, notes, amount_in_words, business_snapshot_json, template_snapshot_json, qr_token, status, verification_status, exact_sheet';

export type SavedInvoice = StoredInvoice & {
  template_snapshot_json: unknown;
  qr_token: string;
  status: string;
  verification_status: string;
};

// The public address used inside the QR code.
export function siteBase(h: { get(name: string): string | null }): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (env) return env;
  return `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host') ?? ''}`;
}

// Loads one of the signed-in user own invoices and lays it out from its own saved snapshot.
// The page and the PDF both use this, so they always match. A void invoice gets a VOID strip.
export async function loadSavedInvoice(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  base: string,
): Promise<{ row: SavedInvoice; pages: LaidOutPage[]; link: string } | null> {
  const { data, error } = await supabase
    .from('invoices')
    .select(COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error('Could not load this invoice.');
  if (!data) return null;
  // Invoices made from the shop's own copy have their own page.
  if ((data as { exact_sheet?: string | null }).exact_sheet) redirect(`/copy/saved/${id}`);
  const row = data as unknown as SavedInvoice;
  const template = normalizeTemplate(row.template_snapshot_json);
  if (!template) throw new Error('This invoice design could not be read.');
  const link = `${base}/verify/${row.qr_token}`;
  const laidOut = layoutInvoice(template.template, invoiceDataFromRow(row), {
    qr: qrModules(link),
    designMode: false,
  });
  const pages = row.status === 'void' ? addVoidMark(laidOut) : laidOut;
  return { row, pages, link };
}
