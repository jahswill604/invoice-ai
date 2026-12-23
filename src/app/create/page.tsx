import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Icon } from '@/components/app-nav';
import { getAppState } from '@/lib/app-state';

const OPTIONS = [
  { href: '/copy/new', title: 'Upload Invoice Details', text: 'Upload a PDF, JPG or PNG. AI reads the details onto your saved invoice design.', icon: 'invoice' },
  { href: '/copy/new?mode=type', title: 'Enter Details Manually', text: 'Type straight onto your invoice.', icon: 'plus' },
] as const;

export default async function CreatePage() {
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return (
    <main className='mx-auto max-w-2xl space-y-4 p-4 md:p-8'>
      <Link href='/dashboard' className='inline-block py-2 text-sm font-semibold text-blue-600'>&larr; Dashboard</Link>
      <h1 className='text-3xl font-bold leading-tight'>
        Choose how you want to <span className='text-blue-600'>create this invoice.</span>
      </h1>
      {OPTIONS.map((o) => (
        <Link key={o.href} href={o.href} className='block rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_6px_20px_rgba(18,20,58,0.05)] transition hover:border-blue-500'>
          <span className='flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600'><Icon name={o.icon} size={28} /></span>
          <span className='mt-4 flex items-center justify-between gap-3 text-xl font-bold'>
            {o.title}
            <span className='text-blue-600'><Icon name='chevron' size={20} /></span>
          </span>
          <span className='mt-1 block text-sm text-slate-500'>{o.text}</span>
        </Link>
      ))}
    </main>
  );
}
