import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { ExactCopy } from './exact-copy';

export default async function CopyPage() {
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return (
    <>
      <div className='mx-auto max-w-4xl px-4 pt-4'>
        <Link href='/copy/new' className={`${ui.primary} block text-center`}>Create New Invoice</Link>
      </div>
      <ExactCopy storageKey={`exact-copy:${business.business_name}`} />
    </>
  );
}
