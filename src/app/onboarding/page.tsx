import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { OnboardingForm } from './form';

export default async function OnboardingPage() {
  const { business, template } = await getAppState();
  if (business) redirect(template ? '/dashboard' : '/upload');

  return (
    <main className='mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6'>
      <OnboardingForm />
    </main>
  );
}
