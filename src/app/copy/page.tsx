import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { ExactCopy } from './exact-copy';

export default async function CopyPage() {
  const { business } = await getAppState();
  if (!business) redirect('/onboarding');
  return <ExactCopy storageKey={`exact-copy:${business.business_name}`} />;
}
