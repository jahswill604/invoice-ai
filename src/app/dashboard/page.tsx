import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { signOut } from '@/app/actions';
import { ui } from '@/components/ui';

// Items without a link are built in later stages.
const ACTIONS: { label: string; href?: string }[] = [
  { label: 'Create New Invoice', href: '/invoices/new' },
  { label: 'Upload Existing Invoice', href: '/invoices/new' },
  { label: 'Customize Invoice Template', href: '/designer?edit=1' },
  { label: 'View All Invoices' },
  { label: 'Business Settings' },
];

async function count(
  supabase: Awaited<ReturnType<typeof getAppState>>['supabase'],
  table: 'invoices' | 'invoice_templates',
): Promise<number> {
  const { count: total, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true });
  if (error) throw new Error('Could not load your dashboard.');
  return total ?? 0;
}

export default async function DashboardPage() {
  const { supabase, business, template } = await getAppState();
  if (!business) redirect('/onboarding');
  if (!template) redirect('/upload');

  const [invoiceCount, templateCount] = await Promise.all([
    count(supabase, 'invoices'),
    count(supabase, 'invoice_templates'),
  ]);

  return (
    <main className='mx-auto max-w-3xl space-y-6 p-6'>
      <header className='flex items-center justify-between'>
        <h1 className='text-2xl font-semibold'>{business.business_name}</h1>
        <form action={signOut}>
          <button type='submit' className='text-sm font-medium text-slate-600 hover:text-slate-900'>
            Sign out
          </button>
        </form>
      </header>

      <section className='grid grid-cols-2 gap-4'>
        <div className={ui.card}>
          <p className='text-sm text-slate-500'>Invoices created</p>
          <p className='mt-1 text-3xl font-semibold'>{invoiceCount}</p>
        </div>
        <div className={ui.card}>
          <p className='text-sm text-slate-500'>Saved templates</p>
          <p className='mt-1 text-3xl font-semibold'>{templateCount}</p>
        </div>
      </section>

      <section className={ui.card}>
        <h2 className='font-semibold'>Quick actions</h2>
        <ul className='mt-3 divide-y divide-slate-100'>
          {ACTIONS.map((a) => (
            <li key={a.label} className='flex items-center justify-between py-3 text-sm'>
              {a.href ? (
                <Link href={a.href} className='flex w-full items-center justify-between font-medium text-blue-600'>
                  <span>{a.label}</span>
                  <span aria-hidden='true'>&rarr;</span>
                </Link>
              ) : (
                <>
                  <span>{a.label}</span>
                  <span className='rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500'>Coming next</span>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
