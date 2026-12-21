'use server';

import { getAppState } from '@/lib/app-state';
import { validateBusiness } from '@/lib/business';

export async function createBusinessAction(input: unknown): Promise<{ error: string } | { ok: true }> {
  const { supabase, user } = await getAppState();
  const checked = validateBusiness(input);
  if (!checked.ok) return { error: checked.error };
  const v = checked.value;

  const { error } = await supabase.from('businesses').insert({
    user_id: user.id,
    business_name: v.businessName,
    phone: v.phone,
    address: v.address,
  });
  // 23505 means the business already exists (double tap or second tab): carry on.
  if (error && error.code !== '23505') {
    return { error: 'We could not save your details. Please try again.' };
  }
  return { ok: true };
}
