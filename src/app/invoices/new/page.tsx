import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { joinTemplate } from '@/lib/invoice/validate';
import { NewInvoice } from './new-invoice';

export default async function NewInvoicePage() {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');
  if (!template) redirect('/upload');

  const { data, error } = await supabase
    .from('invoice_templates')
    .select('template_structure_json, styling_json, table_configuration_json')
    .eq('id', template.id)
    .eq('user_id', user.id)
    .single();
  if (error || !data) throw new Error('Could not load your template.');
  const doc = joinTemplate(data.template_structure_json, data.styling_json, data.table_configuration_json);
  if (!doc) throw new Error('Your saved template could not be read.');

  return (
    <NewInvoice
      template={doc}
      business={{ name: business.business_name ?? '', phone: business.phone ?? '', address: business.address ?? '' }}
    />
  );
}
