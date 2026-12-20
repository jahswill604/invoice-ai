import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PagePreview } from '@/components/page-preview';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { layoutInvoice } from '@/lib/invoice/layout';
import { qrModules } from '@/lib/invoice/qr';
import { invoiceDataFromRow } from '@/lib/invoice/stored';
import { normalizeTemplate } from '@/lib/invoice/validate';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const { supabase, user } = await getAppState();

  const { data, error } = await supabase
    .from('invoices')
    .select(
      'invoice_number, invoice_date, currency, customer_details_json, line_items_json, subtotal, tax, discount, grand_total, payment, notes, amount_in_words, business_snapshot_json, template_snapshot_json, qr_token, status, verification_status',
    )
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error('Could not load this invoice.');
  if (!data) notFound();

  const template = normalizeTemplate(data.template_snapshot_json);
  if (!template) throw new Error('This invoice design could not be read.');

  // The QR holds only a secret verification link, never customer details.
  const h = await headers();
  const proto = h.get('x-forwarded-proto') ?? 'https';
  const base = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '') || `${proto}://${h.get('host') ?? ''}`;
  const link = `${base}/verify/${data.qr_token}`;

  const pages = layoutInvoice(template.template, invoiceDataFromRow(data), {
    qr: qrModules(link),
    designMode: false,
  });

  return (
    <main className='mx-auto max-w-3xl space-y-4 p-6'>
      <header>
        <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
        <h1 className='mt-2 text-2xl font-semibold'>Invoice {data.invoice_number}</h1>
        <p className='mt-1 flex flex-wrap gap-2 text-xs'>
          <span className='rounded-full bg-green-50 px-2 py-0.5 font-medium text-green-700'>Saved</span>
          <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>Status: {data.status}</span>
          <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>QR: {data.verification_status}</span>
        </p>
      </header>

      <div className='space-y-4'>
        {pages.map((pg, i) => (
          <PagePreview key={i} page={pg} />
        ))}
      </div>

      <section className={`${ui.card} space-y-2`}>
        <h2 className='font-semibold'>Verification link</h2>
        <p className='break-all text-sm text-slate-600'>{link}</p>
        <a href={`/verify/${data.qr_token}`} target='_blank' rel='noreferrer' className='text-sm font-medium text-blue-600'>
          Open verification page
        </a>
      </section>

      <div className='grid gap-3 sm:grid-cols-2'>
        <Link href='/invoices/new' className={`${ui.primary} block text-center`}>Create another invoice</Link>
        <Link href='/dashboard' className={`${ui.secondary} block text-center`}>Back to dashboard</Link>
      </div>
      <p className={ui.notice}>PDF download and print are the next update.</p>
    </main>
  );
}
