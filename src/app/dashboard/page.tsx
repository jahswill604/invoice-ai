import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SignOutButton } from '@clerk/nextjs';
import { currentUser } from '@clerk/nextjs/server';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { formatInvoiceMoney, invoiceCustomerName } from '@/lib/invoice/history';

type Recent = {
  id: string;
  invoice_number: string;
  currency: string;
  customer_details_json: unknown;
  grand_total: number | string;
  status: string;
};

export default async function DashboardPage() {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');

  const [person, countRes, copyRes, recentRes] = await Promise.all([
    currentUser(),
    supabase.from('invoices').select('id', { count: 'exact', head: true }),
    supabase.from('exact_copies').select('user_id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase
      .from('invoices')
      .select('id, invoice_number, currency, customer_details_json, grand_total, status')
      .order('created_at', { ascending: false })
      .limit(4),
  ]);
  if (countRes.error || copyRes.error || recentRes.error) throw new Error('Could not load your dashboard.');
  const recent = (recentRes.data ?? []) as Recent[];
  const hasCopy = (copyRes.count ?? 0) > 0;

  const links = [
    { label: 'My invoice', href: '/copy' },
    { label: 'History', href: '/invoices' },
    { label: 'Settings', href: '/settings' },
    { label: 'Eden Invoice (your code)', href: '/eden.html' },
    // The older upload flow only works for accounts that have an old-style template.
    ...(template ? [{ label: 'Upload Existing Invoice', href: '/invoices/new' }] : []),
  ];

  return (
    <main className='mx-auto max-w-4xl space-y-5 p-4 pb-10'>
      <header className='flex items-start justify-between gap-3 pt-2'>
        <div className='min-w-0'>
          <h1 className='text-2xl font-bold'>Hello{person?.firstName ? `, ${person.firstName}` : ''}</h1>
          <p className='truncate text-slate-500'>{business.business_name}</p>
        </div>
        <SignOutButton redirectUrl='/sign-in'>
          <button type='button' className='min-h-11 text-sm font-medium text-slate-600'>Sign out</button>
        </SignOutButton>
      </header>

      {hasCopy ? (
        <Link href='/create' className={`${ui.primary} block py-4 text-center`}>Create invoice</Link>
      ) : (
        <section className={ui.card}>
          <h2 className='font-semibold'>Start with your own invoice</h2>
          <p className='mt-1 text-sm text-slate-600'>Upload one and we copy its design. Save it, then create invoices from it.</p>
          <Link href='/copy' className={`${ui.primary} mt-4 block text-center`}>Upload my invoice design</Link>
        </section>
      )}

      <div className='grid gap-5 md:grid-cols-[2fr_1fr] md:items-start'>
        <section className={ui.card}>
          <div className='flex items-baseline justify-between gap-3'>
            <h2 className='font-semibold'>Recent invoices</h2>
            <p className='text-sm text-slate-500'>{countRes.count ?? 0} in total</p>
          </div>
          {recent.length === 0 ? (
            <p className='mt-3 text-sm text-slate-500'>Your saved invoices will appear here.</p>
          ) : (
            <ul className='mt-2 divide-y divide-slate-100'>
              {recent.map((r) => (
                <li key={r.id}>
                  <Link href={`/invoices/${r.id}`} className='flex items-center justify-between gap-3 py-3'>
                    <span className='min-w-0'>
                      <span className='block truncate font-medium'>{invoiceCustomerName(r.customer_details_json) || 'No customer name'}</span>
                      <span className='block truncate text-sm text-slate-500'>{r.invoice_number}{r.status === 'void' ? ' (Void)' : ''}</span>
                    </span>
                    <span className='shrink-0 font-semibold'>
                      {Number(r.grand_total) === 0 ? 'No amount' : formatInvoiceMoney(r.grand_total, r.currency)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <nav aria-label='Shortcuts' className='grid grid-cols-2 gap-3 md:grid-cols-1'>
          {links.map((a) => (
            <Link key={a.href} href={a.href} className='flex min-h-14 items-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700'>
              {a.label}
            </Link>
          ))}
        </nav>
      </div>
    </main>
  );
}
