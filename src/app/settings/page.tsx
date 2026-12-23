import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { SettingsForm } from './form';
import { SignatureCard } from './signature-card';

export default async function SettingsPage() {
  const { supabase, user, business } = await getAppState();
  if (!business) redirect('/onboarding');

  const { data, error } = await supabase
    .from('businesses')
    .select('show_customer_on_verify')
    .eq('user_id', user.id)
    .single();
  if (error || !data) throw new Error('Could not load your settings.');

  return (
    <main className='mx-auto max-w-xl space-y-4 p-6'>
      <header>
        <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
        <h1 className='mt-2 text-2xl font-semibold'>Business settings</h1>
      </header>
      <SettingsForm
        initial={{
          businessName: business.business_name,
          phone: business.phone,
          address: business.address,
          showCustomerOnVerify: data.show_customer_on_verify === true,
        }}
      />
      <SignatureCard />
    </main>
  );
}
