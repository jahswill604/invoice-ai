import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { formatInvoiceMoney, invoiceCustomerName } from '@/lib/invoice/history';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'issued', label: 'Issued' },
  { value: 'void', label: 'Void' },
] as const;

type Row = {
  id: string;
  invoice_number: string;
  invoice_date: string;
  currency: string;
  customer_details_json: unknown;
  grand_total: number | string;
  status: string;
  verification_status: string;
  created_at: string;
};

export default async function InvoiceHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[] }>;
}) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q)?.trim().slice(0, 80) ?? '';
  const rawStatus = Array.isArray(sp.status) ? sp.status[0] : sp.status;
  const status = rawStatus === 'issued' || rawStatus === 'void' ? rawStatus : 'all';

  const { supabase, business } = await getAppState();
  if (!business) redirect('/onboarding');

  let query = supabase
    .from('invoices')
    .select('id, invoice_number, invoice_date, currency, customer_details_json, grand_total, status, verification_status, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (status !== 'all') query = query.eq('status', status);
  const { data, error } = await query;
  if (error) throw new Error('Could not load your invoices.');

  // Search is done here, not in the database query, so typed text can never alter the query.
  const needle = q.toLowerCase();
  const rows = ((data ?? []) as Row[]).filter(
    (r) =>
      !needle ||
      r.invoice_number.toLowerCase().includes(needle) ||
      invoiceCustomerName(r.customer_details_json).toLowerCase().includes(needle),
  );

  return (
    <main className='mx-auto max-w-3xl space-y-4 p-6'>
      <header>
        <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
        <h1 className='mt-2 text-2xl font-semibold'>Invoice history</h1>
      </header>

      <form method='get' className='space-y-3'>
        <input
          name='q'
          defaultValue={q}
          placeholder='Search by invoice number or customer'
          className='w-full rounded-xl border border-slate-300 px-3 py-2 text-sm'
        />
        <div className='flex flex-wrap items-center gap-2'>
          {FILTERS.map((f) => (
            <label key={f.value} className='cursor-pointer'>
              <input type='radio' name='status' value={f.value} defaultChecked={status === f.value} className='peer sr-only' />
              <span className='rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:text-blue-700'>
                {f.label}
              </span>
            </label>
          ))}
          <button type='submit' className='ml-auto rounded-xl bg-blue-600 px-4 py-1.5 text-sm font-medium text-white'>
            Search
          </button>
        </div>
      </form>

      {rows.length === 0 ? (
        <section className={`${ui.card} text-center`}>
          <p className='font-medium'>{q || status !== 'all' ? 'No invoices match.' : 'No invoices yet.'}</p>
          <p className='mt-1 text-sm text-slate-500'>
            {q || status !== 'all' ? 'Try a different search or filter.' : 'Your saved invoices will appear here.'}
          </p>
          {!q && status === 'all' && (
            <Link href='/invoices/new' className={`${ui.primary} mt-4 inline-block`}>Create New Invoice</Link>
          )}
        </section>
      ) : (
        <ul className='space-y-3'>
          {rows.map((r) => (
            <li key={r.id} className={`${ui.card} space-y-2`}>
              <div className='flex items-start justify-between gap-3'>
                <div className='min-w-0'>
                  <Link href={`/invoices/${r.id}`} className='font-semibold text-blue-600'>{r.invoice_number}</Link>
                  <p className='truncate text-sm text-slate-600'>{invoiceCustomerName(r.customer_details_json) || 'No customer name'}</p>
                </div>
                <p className='shrink-0 font-semibold'>{formatInvoiceMoney(r.grand_total, r.currency)}</p>
              </div>
              <p className='flex flex-wrap gap-2 text-xs'>
                <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>Date: {r.invoice_date}</span>
                <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>Created: {r.created_at.slice(0, 10)}</span>
                <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>Status: {r.status}</span>
                <span className={`rounded-full px-2 py-0.5 ${r.verification_status === 'valid' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                  QR: {r.verification_status}
                </span>
              </p>
              <div className='flex gap-4 text-sm font-medium text-blue-600'>
                <Link href={`/invoices/${r.id}`}>Open</Link>
                <a href={`/api/invoices/${r.id}/pdf`}>Download</a>
                <a href={`/api/invoices/${r.id}/pdf?inline=1`} target='_blank' rel='noreferrer'>Print</a>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && data.length === 200 && (
        <p className='text-xs text-slate-500'>Showing the 200 most recent invoices.</p>
      )}
    </main>
  );
}
