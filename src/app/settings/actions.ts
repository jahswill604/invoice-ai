'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { validateBusiness } from '@/lib/business';

// Saves the signed-in user's own business details. Re-checked here, never trusted from the browser.
// Invoices already issued keep the details they were issued with.
export async function saveBusinessSettingsAction(input: unknown): Promise<{ error: string } | { ok: true }> {
  const { supabase, user, business } = await getAppState();
  if (!business) redirect('/onboarding');

  const checked = validateBusiness(input);
  if (!checked.ok) return { error: checked.error };
  const v = checked.value;

  const { error } = await supabase
    .from('businesses')
    .update({
      business_name: v.businessName,
      phone: v.phone,
      address: v.address,
      show_customer_on_verify: v.showCustomerOnVerify,
    })
    .eq('user_id', user.id);
  if (error) return { error: 'We could not save your settings. Please try again.' };

  revalidatePath('/dashboard');
  revalidatePath('/settings');
  return { ok: true };
}
