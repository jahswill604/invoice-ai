import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { NewInvoice } from './fill';

export default async function NewInvoicePage() {
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return <NewInvoice />;
}
