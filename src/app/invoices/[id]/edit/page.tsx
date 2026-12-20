import { notFound, redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { isUuid } from '@/lib/invoice/saved-invoice';
import { draftFromRow, type StoredInvoice } from '@/lib/invoice/stored';
import { isRecord, str } from '@/lib/invoice/util';
import { normalizeTemplate } from '@/lib/invoice/validate';
import { Review } from '../../new/review';
import { reviseInvoiceAction } from '../actions';

const COLUMNS =
  'invoice_number, invoice_date, currency, customer_details_json, line_items_json, subtotal, tax, discount, grand_total, payment, notes, amount_in_words, business_snapshot_json, template_snapshot_json, calc_json, status';

type Row = StoredInvoice & { template_snapshot_json: unknown; calc_json: unknown; status: string };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await getAppState();

  const { data, error } = await supabase
    .from('invoices')
    .select(COLUMNS)
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error('Could not load this invoice.');
  if (!data) notFound();
  const row = data as unknown as Row;
  if (row.status !== 'issued') redirect(`/invoices/${id}`);

  // The invoice is edited in the design and with the business details it was issued with.
  const parsed = normalizeTemplate(row.template_snapshot_json);
  if (!parsed) throw new Error('This invoice design could not be read.');
  const bs = isRecord(row.business_snapshot_json) ? row.business_snapshot_json : {};
  const business = { name: str(bs.name, 200), phone: str(bs.phone, 40), address: str(bs.address, 500) };

  return (
    <Review
      template={parsed.template}
      business={business}
      initial={draftFromRow(row)}
      notice='You are editing a saved invoice. Its invoice QR code and design stay the same.'
      sourcePath={null}
      revise={reviseInvoiceAction.bind(null, id)}
      cancelHref={`/invoices/${id}`}
    />
  );
}
