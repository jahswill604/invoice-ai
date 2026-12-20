'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { isUuid } from '@/lib/invoice/saved-invoice';

// Voids one of the signed-in user's own issued invoices and revokes its QR code.
// The qr_token is never touched, so the QR keeps working and now says Revoked.
// Repeating it is harmless: only an issued invoice is changed.
export async function voidInvoiceAction(formData: FormData): Promise<void> {
  const id = String(formData.get('id') ?? '');
  if (!isUuid(id)) throw new Error('This invoice could not be found.');
  const { supabase, user } = await getAppState();

  const { error } = await supabase
    .from('invoices')
    .update({ status: 'void', verification_status: 'revoked' })
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('status', 'issued');
  if (error) throw new Error('Could not void this invoice. Please try again.');

  revalidatePath('/invoices');
  revalidatePath('/dashboard');
  redirect(`/invoices/${id}`);
}
