import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { NewInvoice } from './fill';
import { SaveBar } from './save-bar';

export default async function NewInvoicePage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const manual = (await searchParams).mode === 'type';
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return (
    <>
      <NewInvoice manual={manual} />
      <SaveBar />
    </>
  );
}
