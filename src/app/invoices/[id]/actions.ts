'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { prepareInvoiceForSave } from '@/lib/invoice/prepare-save';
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

// Saves changes to an issued invoice. It UPDATES the same row: the id and the qr_token stay,
// so no duplicate is created and the printed QR code keeps working. The design and business
// details saved with the invoice are not touched.
export async function reviseInvoiceAction(id: string, draft: unknown): Promise<{ error: string }> {
  if (typeof id !== 'string' || !isUuid(id)) return { error: 'This invoice could not be found.' };
  const { supabase, user } = await getAppState();

  const existing = await supabase
    .from('invoices')
    .select('invoice_number, status')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (existing.error) return { error: 'We could not load this invoice. Please try again.' };
  if (!existing.data) return { error: 'This invoice could not be found.' };
  if (existing.data.status !== 'issued') return { error: 'A voided invoice cannot be edited.' };

  const today = new Date().toISOString().slice(0, 10);
  const prepared = prepareInvoiceForSave(draft, today);
  if (!prepared.ok) return { error: prepared.error };
  const { draft: d, subtotal, tax, discount, grandTotal } = prepared.value;

  const { data, error } = await supabase
    .from('invoices')
    .update({
      invoice_number: d.invoiceNumber.trim() || (existing.data.invoice_number as string),
      customer_details_json: d.customer,
      line_items_json: d.items,
      subtotal,
      tax,
      discount,
      grand_total: grandTotal,
      currency: d.currency,
      invoice_date: d.invoiceDate,
      notes: d.notes.trim() || null,
      payment: d.payment.trim() || null,
      amount_in_words: d.totals.amountInWords.trim() || null,
      calc_json: d.calc,
    })
    .eq('id', id)
    .eq('user_id', user.id)
    .eq('status', 'issued')
    .select('id');
  if (error) {
    if (error.code === '23505') return { error: 'You already have an invoice with this number. Please use a different number.' };
    return { error: 'We could not save your changes. Please try again.' };
  }
  if (!data || data.length === 0) return { error: 'A voided invoice cannot be edited.' };

  revalidatePath(`/invoices/${id}`);
  revalidatePath('/invoices');
  revalidatePath('/dashboard');
  redirect(`/invoices/${id}`);
}
