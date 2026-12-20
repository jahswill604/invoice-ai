'use server';

import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { autoInvoiceNumber, isOwnTransactionPath, prepareInvoiceForSave } from '@/lib/invoice/prepare-save';
import { joinTemplate } from '@/lib/invoice/validate';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Issues the invoice. Everything is re-checked here, the design is copied into the invoice,
// and the database creates the unique, unpredictable QR token.
export async function saveInvoiceAction(input: {
  draft: unknown;
  sourcePath: string | null;
  clientKey: string;
}): Promise<{ error: string }> {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');
  if (!template) redirect('/upload');
  if (typeof input.clientKey !== 'string' || !UUID.test(input.clientKey)) {
    return { error: 'Please reload the page and try again.' };
  }

  // A second tap or a retry opens the invoice that was already saved.
  const existing = await supabase
    .from('invoices')
    .select('id')
    .eq('user_id', user.id)
    .eq('client_key', input.clientKey)
    .maybeSingle();
  if (existing.data) redirect(`/invoices/${existing.data.id}`);

  const today = new Date().toISOString().slice(0, 10);
  const prepared = prepareInvoiceForSave(input.draft, today);
  if (!prepared.ok) return { error: prepared.error };
  const { draft, subtotal, tax, discount, grandTotal } = prepared.value;

  const { data: tpl, error: tplError } = await supabase
    .from('invoice_templates')
    .select('template_structure_json, styling_json, table_configuration_json')
    .eq('id', template.id)
    .eq('user_id', user.id)
    .single();
  if (tplError || !tpl) return { error: 'We could not load your template. Please try again.' };
  const doc = joinTemplate(tpl.template_structure_json, tpl.styling_json, tpl.table_configuration_json);
  if (!doc) return { error: 'Your saved template could not be read.' };

  const typedNumber = draft.invoiceNumber.trim();
  const row = {
    user_id: user.id,
    template_id: template.id,
    template_snapshot_json: doc,
    business_snapshot_json: { name: business.business_name, phone: business.phone, address: business.address },
    customer_details_json: draft.customer,
    line_items_json: draft.items,
    subtotal,
    tax,
    discount,
    grand_total: grandTotal,
    currency: draft.currency,
    invoice_date: draft.invoiceDate,
    notes: draft.notes.trim() || null,
    payment: draft.payment.trim() || null,
    amount_in_words: draft.totals.amountInWords.trim() || null,
    calc_json: draft.calc,
    client_key: input.clientKey,
  };

  let invoiceId: string | null = null;
  for (let attempt = 0; attempt < 4 && !invoiceId; attempt += 1) {
    const { data, error } = await supabase
      .from('invoices')
      .insert({ ...row, invoice_number: typedNumber || autoInvoiceNumber(draft.invoiceDate) })
      .select('id')
      .single();
    if (!error && data) {
      invoiceId = data.id as string;
      break;
    }
    if (error?.code === '23505') {
      if (error.message.includes('client_key')) {
        const again = await supabase
          .from('invoices')
          .select('id')
          .eq('user_id', user.id)
          .eq('client_key', input.clientKey)
          .maybeSingle();
        if (again.data) redirect(`/invoices/${again.data.id}`);
        return { error: 'We could not save your invoice. Please try again.' };
      }
      if (typedNumber) return { error: 'You already have an invoice with this number. Please use a different number.' };
      continue; // a generated number collided, so try another
    }
    return { error: 'We could not save your invoice. Please try again.' };
  }
  if (!invoiceId) return { error: 'We could not save your invoice. Please try again.' };

  // Keeping the original upload is helpful but never blocks issuing the invoice.
  if (typeof input.sourcePath === 'string' && isOwnTransactionPath(user.id, input.sourcePath)) {
    await supabase
      .from('invoice_files')
      .insert({ invoice_id: invoiceId, user_id: user.id, original_upload_path: input.sourcePath });
  }

  redirect(`/invoices/${invoiceId}`);
}
