import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';

export default async function CreatePage() {
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return (
    <main className='mx-auto max-w-md space-y-4 p-4'>
      <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
      <div className={`${ui.card} space-y-3`}>
        <h1 className='text-xl font-semibold'>Create New Invoice</h1>
        <p className='text-sm text-slate-600'>How do you want to fill it?</p>
        <Link href='/copy/new' className={`${ui.primary} block text-center`}>Upload details</Link>
        <Link href='/copy/new?mode=type' className={`${ui.secondary} block text-center`}>Type manually</Link>
      </div>
    </main>
  );
}
