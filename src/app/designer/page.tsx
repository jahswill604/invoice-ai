import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { analyseSampleForUser, isOwnSamplePath } from '@/lib/ai/sample-analysis';
import { joinTemplate } from '@/lib/invoice/validate';
import { Designer } from './designer';

// The AI analysis can take a while on a large PDF.
export const maxDuration = 120;

export default async function DesignerPage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string; edit?: string }>;
}) {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');

  const { sample, edit } = await searchParams;

  // Edit mode: open the saved default template. No AI call is made.
  if (edit === '1') {
    if (!template) redirect('/upload');
    const { data, error } = await supabase
      .from('invoice_templates')
      .select('template_name, template_structure_json, styling_json, table_configuration_json')
      .eq('id', template.id)
      .eq('user_id', user.id)
      .single();
    if (error || !data) throw new Error('Could not load your template.');
    const doc = joinTemplate(data.template_structure_json, data.styling_json, data.table_configuration_json);
    if (!doc) throw new Error('Your saved template could not be read.');
    return (
      <Designer
        mode='edit'
        initial={doc}
        initialName={data.template_name}
        issues={['Changes you save apply to new invoices. Invoices you already issued keep their original design.']}
        source='ai'
        samplePath={null}
      />
    );
  }

  if (typeof sample !== 'string' || !isOwnSamplePath(user.id, sample)) redirect('/upload');

  const analysis = await analyseSampleForUser(supabase, user.id, sample);
  if (!analysis) redirect('/upload');

  return (
    <Designer
      mode='create'
      initial={analysis.template}
      initialName='My invoice template'
      issues={analysis.issues}
      source={analysis.source}
      samplePath={sample}
    />
  );
}
