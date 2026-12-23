import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@clerk/nextjs';
import { currentUser } from '@clerk/nextjs/server';
import { AppNav, Icon } from '@/components/app-nav';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { formatInvoiceMoney, invoiceCustomerName } from '@/lib/invoice/history';

const ZONE = 'Africa/Lagos';
const dayOf = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: ZONE });
const CARD = 'rounded-3xl border border-slate-200 bg-white shadow-[0_6px_20px_rgba(18,20,58,0.05)]';
const TILE = 'flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600';

type Recent = {
  id: string;
  invoice_number: string;
  currency: string;
  customer_details_json: unknown;
  grand_total: number | string;
  status: string;
  created_at: string;
};

export default async function DashboardPage() {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');

  const now = new Date();
  const [year, month] = dayOf(now).split('-').map(Number);
  // Lagos is one hour ahead of UTC.
  const monthStart = new Date(Date.UTC(year, month - 1, 1, -1)).toISOString();

  const [person, countRes, copyRes, recentRes, monthRes] = await Promise.all([
    currentUser(),
    supabase.from('invoices').select('id', { count: 'exact', head: true }),
    supabase.from('exact_copies').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase
      .from('invoices')
      .select('id, invoice_number, currency, customer_details_json, grand_total, status, created_at')
      .order('created_at', { ascending: false })
      .limit(4),
    supabase.from('invoices').select('grand_total, currency').eq('status', 'issued').gte('created_at', monthStart).limit(1000),
  ]);
  if (countRes.error || copyRes.error || recentRes.error || monthRes.error) throw new Error('Could not load your dashboard.');

  const recent = (recentRes.data ?? []) as Recent[];
  const thisMonth = (monthRes.data ?? []) as { grand_total: number | string; currency: string }[];
  const amount = thisMonth.reduce((sum, i) => sum + (i.currency === 'NGN' ? Number(i.grand_total) : 0), 0);
  const hasCopy = (copyRes.count ?? 0) > 0;
  const hour = Number(now.toLocaleString('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONE }));
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const stats = [
    { label: 'Total invoices', value: countRes.count ?? 0, icon: 'invoice' },
    { label: 'This month', value: thisMonth.length, icon: 'calendar' },
  ] as const;
  const actions = [
    { label: 'History', href: '/invoices', icon: 'clock' },
    { label: 'My invoice', href: '/copy', icon: 'layers' },
    { label: 'Settings', href: '/settings', icon: 'settings' },
  ] as const;

  return (
    <>
      <AppNav active='/dashboard' />
      <main className='relative overflow-hidden pb-32 md:pb-10 md:pl-56'>
        <svg aria-hidden='true' viewBox='0 0 200 160' className='pointer-events-none absolute right-0 top-10 w-64 text-blue-600 md:w-96'>
          <path d='M0 160C50 150 60 95 110 90S160 20 200 10V160Z' fill='currentColor' opacity='0.08' />
          <path d='M30 160C80 150 100 115 140 110S180 70 200 65V160Z' fill='currentColor' opacity='0.1' />
        </svg>
        <div className='relative mx-auto max-w-4xl space-y-4 p-4 md:p-8'>
          <header className='flex items-center justify-between gap-3'>
            <p className='flex items-center gap-2 text-lg font-bold md:invisible'>
              <span className='flex size-9 items-center justify-center rounded-xl bg-blue-600 text-white'><Icon name='invoice' size={20} /></span>
              Invoice AI
            </p>
            <div className='flex items-center gap-3'>
              <SignOutButton redirectUrl='/sign-in'>
                <button type='button' className='min-h-11 text-sm font-medium text-slate-500'>Sign out</button>
              </SignOutButton>
              {person?.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={person.imageUrl} alt='' className='size-11 rounded-full border-2 border-white shadow' />
              )}
            </div>
          </header>

          <div className='py-2'>
            <h1 className='text-3xl font-bold leading-tight'>
              {greeting},<br />
              <span className='text-blue-600'>{person?.firstName ?? 'welcome'}</span>
            </h1>
            <p className='mt-1 max-w-64 text-sm text-slate-500'>Create, manage and verify invoices for {business.business_name}.</p>
          </div>

          <Link href='/settings' className={`${CARD} flex items-center gap-4 p-4`}>
            <span aria-hidden='true' className='flex size-14 shrink-0 items-center justify-center rounded-2xl bg-slate-900 text-2xl font-bold text-white'>
              {business.business_name.charAt(0).toUpperCase()}
            </span>
            <span className='min-w-0 flex-1'>
              <span className='block truncate text-lg font-bold'>{business.business_name}</span>
              <span className='block truncate text-sm text-slate-500'>{business.phone}</span>
            </span>
            <span className='text-slate-500'><Icon name='chevron' size={20} /></span>
          </Link>

          {hasCopy ? (
            <Link href='/create' className='flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-700 text-lg font-semibold text-white shadow-lg'>
              <Icon name='plus' /> Create Invoice
            </Link>
          ) : (
            <section className={`${CARD} p-5`}>
              <h2 className='font-semibold'>Start with your own invoice</h2>
              <p className='mt-1 text-sm text-slate-600'>Upload one, save the copy, then create invoices from it.</p>
              <Link href='/copy' className={`${ui.primary} mt-4 block text-center`}>Upload my invoice design</Link>
            </section>
          )}

          <div className='grid grid-cols-2 gap-3'>
            {stats.map((s) => (
              <div key={s.label} className={`${CARD} p-4`}>
                <span className={TILE}><Icon name={s.icon} size={20} /></span>
                <p className='mt-2 text-sm text-slate-500'>{s.label}</p>
                <p className='text-3xl font-bold tabular-nums'>{s.value}</p>
              </div>
            ))}
          </div>
          <div className={`${CARD} flex flex-wrap items-center justify-between gap-2 p-4`}>
            <p className='text-sm text-slate-500'>Invoiced this month</p>
            <p className='text-2xl font-bold tabular-nums text-blue-600'>{formatInvoiceMoney(amount, 'NGN')}</p>
          </div>

          <div className='flex items-center justify-between pt-1'>
            <h2 className='text-xl font-bold'>Recent Invoices</h2>
            <Link href='/invoices' className='flex items-center gap-1 py-2 text-sm font-semibold text-blue-600'>View All <Icon name='chevron' size={14} /></Link>
          </div>
          <section className={`${CARD} px-3`}>
            {recent.length === 0 ? (
              <p className='py-8 text-center text-sm text-slate-500'>No invoices yet. Your saved invoices will appear here.</p>
            ) : (
              <ul className='divide-y divide-slate-100'>
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={`/invoices/${r.id}`} className='flex items-center gap-3 py-3'>
                      <span className={`${TILE} shrink-0`}><Icon name='invoice' size={20} /></span>
                      <span className='min-w-0 flex-1'>
                        <span className='block truncate font-bold'>{invoiceCustomerName(r.customer_details_json) || 'No customer name'}</span>
                        <span className='block truncate text-xs text-slate-500'>{r.invoice_number}</span>
                        <span className='block text-xs text-slate-500'>{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE })}</span>
                      </span>
                      <span className='shrink-0 text-right'>
                        <span className='block text-sm font-bold tabular-nums'>{Number(r.grand_total) === 0 ? 'No amount' : formatInvoiceMoney(r.grand_total, r.currency)}</span>
                        <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${r.status === 'void' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                          {r.status === 'void' ? 'Void' : 'Issued'}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <h2 className='pt-1 text-xl font-bold'>Quick Actions</h2>
          <div className='grid grid-cols-3 gap-3'>
            {actions.map((a) => (
              <Link key={a.href} href={a.href} className={`${CARD} flex min-h-24 flex-col items-center justify-center gap-2 text-sm font-semibold`}>
                <span className='text-blue-600'><Icon name={a.icon} size={26} /></span>
                {a.label}
              </Link>
            ))}
          </div>

          <p className='flex flex-wrap gap-x-5 text-sm text-slate-500'>
            {template && <Link href='/invoices/new' className='py-2 underline'>Upload existing invoice</Link>}
            <a href='/eden.html' className='py-2 underline'>Eden invoice (your code)</a>
          </p>
        </div>
      </main>
    </>
  );
}
