import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@clerk/nextjs';
import { currentUser } from '@clerk/nextjs/server';
import { AppNav } from '@/components/app-nav';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { formatInvoiceMoney, invoiceCustomerName } from '@/lib/invoice/history';

const ZONE = 'Africa/Lagos';
const dayOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: ZONE });

type Recent = {
  id: string;
  invoice_number: string;
  currency: string;
  customer_details_json: unknown;
  grand_total: number | string;
  status: string;
  created_at: string;
};
type Point = { grand_total: number | string; currency: string; status: string; created_at: string };

export default async function DashboardPage() {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');

  const now = new Date();
  const [year, month] = dayOf(now).split('-').map(Number);
  const months = [5, 4, 3, 2, 1, 0].map((back) => {
    const d = new Date(Date.UTC(year, month - 1 - back, 1));
    return { key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) };
  });
  // Lagos is one hour ahead of UTC.
  const since = new Date(Date.UTC(year, month - 6, 1, -1)).toISOString();

  const [person, countRes, copyRes, recentRes, pointsRes] = await Promise.all([
    currentUser(),
    supabase.from('invoices').select('id', { count: 'exact', head: true }),
    supabase.from('exact_copies').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase
      .from('invoices')
      .select('id, invoice_number, currency, customer_details_json, grand_total, status, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('invoices')
      .select('grand_total, currency, status, created_at')
      .gte('created_at', since)
      .order('created_at', { ascending: false })
      .limit(1000),
  ]);
  if (countRes.error || copyRes.error || recentRes.error || pointsRes.error) throw new Error('Could not load your dashboard.');

  const recent = (recentRes.data ?? []) as Recent[];
  const points = (pointsRes.data ?? []) as Point[];
  const hasCopy = (copyRes.count ?? 0) > 0;
  // Void invoices are left out of every figure below.
  const bars = months.map((m) => {
    const inMonth = points.filter((p) => p.status === 'issued' && dayOf(new Date(p.created_at)).startsWith(m.key));
    const amount = inMonth.reduce((sum, p) => sum + (p.currency === 'NGN' ? Number(p.grand_total) : 0), 0);
    return { ...m, amount, count: inMonth.length };
  });
  const current = bars[bars.length - 1];
  const top = Math.max(...bars.map((b) => b.amount), 1);
  const hour = Number(now.toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONE }));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <AppNav active='/dashboard' />
      <main className='pb-28 md:pb-10 md:pl-56'>
        <div className='mx-auto max-w-5xl space-y-4 p-4 md:p-8'>
          <header className='flex items-center justify-between gap-3'>
            <div className='flex min-w-0 items-center gap-3'>
              <span aria-hidden='true' className='flex size-11 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-lg font-bold text-white'>
                {business.business_name.charAt(0).toUpperCase()}
              </span>
              <div className='min-w-0'>
                <p className='truncate font-semibold'>{business.business_name}</p>
                <p className='text-sm text-slate-500'>{greeting}{person?.firstName ? `, ${person.firstName}` : ''}</p>
              </div>
            </div>
            <SignOutButton redirectUrl='/sign-in'>
              <button type='button' className='min-h-11 shrink-0 text-sm font-medium text-slate-500'>Sign out</button>
            </SignOutButton>
          </header>

          {!hasCopy && (
            <section className={ui.card}>
              <h2 className='font-semibold'>Start with your own invoice</h2>
              <p className='mt-1 text-sm text-slate-600'>Upload one, save the copy, then create invoices from it.</p>
              <Link href='/copy' className={`${ui.primary} mt-4 block text-center`}>Upload my invoice design</Link>
            </section>
          )}

          <div className='grid gap-4 lg:grid-cols-[3fr_2fr]'>
            <section className='rounded-3xl bg-gradient-to-br from-blue-600 to-blue-800 p-5 text-white shadow-lg'>
              <h1 className='text-sm font-medium text-blue-100'>Invoiced this month</h1>
              <p className='mt-1 break-words text-4xl font-bold tabular-nums'>{formatInvoiceMoney(current.amount, 'NGN')}</p>
              <div className='mt-6 flex h-28 items-end gap-3'>
                {bars.map((b) => (
                  <div key={b.key} title={`${b.label}: ${formatInvoiceMoney(b.amount, 'NGN')}`} className='flex h-full flex-1 flex-col justify-end text-center'>
                    <div className={`rounded-t-md ${b.key === current.key ? 'bg-white' : 'bg-white/35'}`} style={{ height: `${Math.max((b.amount / top) * 80, 3)}%` }} />
                    <span className='mt-1 text-xs text-blue-100'>{b.label}</span>
                    <span className='sr-only'>{formatInvoiceMoney(b.amount, 'NGN')}</span>
                  </div>
                ))}
              </div>
              {points.length === 1000 && <p className='mt-2 text-xs text-blue-100'>Based on your latest 1,000 invoices.</p>}
            </section>

            <div className='grid grid-cols-2 gap-4 lg:grid-cols-1'>
              <div className={ui.card}>
                <p className='text-sm text-slate-500'>Invoices this month</p>
                <p className='mt-1 text-3xl font-bold tabular-nums'>{current.count}</p>
              </div>
              <div className={ui.card}>
                <p className='text-sm text-slate-500'>All invoices</p>
                <p className='mt-1 text-3xl font-bold tabular-nums'>{countRes.count ?? 0}</p>
              </div>
            </div>
          </div>

          <section className={ui.card}>
            <div className='flex items-center justify-between'>
              <h2 className='font-semibold'>Recent invoices</h2>
              <Link href='/invoices' className='py-2 text-sm font-medium text-blue-600'>View all</Link>
            </div>
            {recent.length === 0 ? (
              <p className='py-6 text-center text-sm text-slate-500'>No invoices yet. Your saved invoices will appear here.</p>
            ) : (
              <ul className='divide-y divide-slate-100'>
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/invoices/${r.id}`} className='flex items-center justify-between gap-3 py-3'>
                      <span className='min-w-0'>
                        <span className='block truncate font-medium'>{invoiceCustomerName(r.customer_details_json) || 'No customer name'}</span>
                        <span className='block truncate text-xs text-slate-500'>{r.invoice_number} · {new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: ZONE })}</span>
                      </span>
                      <span className='shrink-0 text-right'>
                        <span className='block font-semibold tabular-nums'>{Number(r.grand_total) === 0 ? 'No amount' : formatInvoiceMoney(r.grand_total, r.currency)}</span>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${r.status === 'void' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                          {r.status === 'void' ? 'Void' : 'Issued'}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className='flex flex-wrap gap-x-5 text-sm text-slate-500'>
            {template && <Link href='/invoices/new' className='py-2 underline'>Upload existing invoice</Link>}
            <a href='/eden.html' className='py-2 underline'>Eden invoice (your code)</a>
          </p>
        </div>
      </main>
    </>
  );
}
