import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icon } from '@/components/app-nav';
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

  const { data, error } = await supabase
    .from('invoices')
    .select('id, invoice_number, invoice_date, currency, customer_details_json, grand_total, status, verification_status')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw new Error('Could not load your invoices.');
  const all = (data ?? []) as Row[];

  // Search is done here, not in the database query, so typed text can never alter the query.
  const needle = q.toLowerCase();
  const rows = all.filter(
    (r) =>
      (status === 'all' || r.status === status) &&
      (!needle ||
        r.invoice_number.toLowerCase().includes(needle) ||
        invoiceCustomerName(r.customer_details_json).toLowerCase().includes(needle)),
  );

  return (
    <main className='mx-auto max-w-3xl space-y-4 p-4 md:p-8'>
      <header>
        <h1 className='text-3xl font-bold'>Invoice History</h1>
        <p className='text-sm text-slate-500'>Search, filter and open your invoices.</p>
      </header>

      <form method='get' role='search' className='flex gap-2'>
        <input type='hidden' name='status' value={status} />
        <input name='q' defaultValue={q} aria-label='Search invoices' placeholder='Number or customer' className={ui.input} />
        <button type='submit' className='shrink-0 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white'>Search</button>
      </form>

      <nav aria-label='Filter by status' className='flex gap-2'>
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={{ pathname: '/invoices', query: { status: f.value, ...(q ? { q } : {}) } }}
            aria-current={status === f.value ? 'true' : undefined}
            className={`rounded-full border px-4 py-2 text-sm font-semibold ${status === f.value ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700'}`}
          >
            {f.label} ({f.value === 'all' ? all.length : all.filter((r) => r.status === f.value).length})
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <section className={`${ui.card} text-center`}>
          <p className='font-semibold'>{q || status !== 'all' ? 'No invoices match.' : 'No invoices yet.'}</p>
          <p className='mt-1 text-sm text-slate-500'>
            {q || status !== 'all' ? 'Try a different search or filter.' : 'Your saved invoices will appear here.'}
          </p>
          {!q && status === 'all' && <Link href='/create' className={`${ui.primary} mt-4 block`}>Create Invoice</Link>}
        </section>
      ) : (
        <ul className='space-y-3'>
          {rows.map((r) => (
            <li key={r.id} className={ui.card}>
              <Link href={`/invoices/${r.id}`} className='flex items-center gap-3'>
                <span className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600'><Icon name='invoice' size={20} /></span>
                <span className='min-w-0 flex-1'>
                  <span className='block truncate font-bold'>{invoiceCustomerName(r.customer_details_json) || 'No customer name'}</span>
                  <span className='block truncate text-xs text-slate-500'>{r.invoice_number}</span>
                  <span className='block text-xs text-slate-500'>{r.invoice_date}</span>
                </span>
                <span className='shrink-0 text-right'>
                  <span className='block text-sm font-bold tabular-nums'>{Number(r.grand_total) === 0 ? 'No amount' : formatInvoiceMoney(r.grand_total, r.currency)}</span>
                  <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${r.verification_status === 'valid' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                    {r.status === 'void' ? 'Void' : r.verification_status === 'valid' ? 'Verified' : r.verification_status}
                  </span>
                </span>
              </Link>
              <div className='mt-3 flex gap-6 border-t border-slate-100 pt-3 text-sm font-semibold text-blue-600'>
                <Link href={`/invoices/${r.id}`}>Open</Link>
                <a href={`/api/invoices/${r.id}/pdf`}>Download</a>
                <a href={`/api/invoices/${r.id}/pdf?inline=1`} target='_blank' rel='noreferrer'>Print</a>
              </div>
            </li>
          ))}
        </ul>
      )}
      {all.length === 200 && <p className='text-xs text-slate-500'>Showing the 200 most recent invoices.</p>}
    </main>
  );
}
