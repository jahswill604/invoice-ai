'use server';

import { redirect } from 'next/navigation';
import { getAppState } from '@/lib/app-state';
import { isOwnSamplePath } from '@/lib/ai/sample-analysis';
import { normalizeTemplate, splitTemplate } from '@/lib/invoice/validate';

const MAX_JSON_CHARS = 1_500_000;

// Saves the finished template as the user's default. Everything from the browser is re-validated here.
export async function saveTemplateAction(input: {
  doc: unknown;
  samplePath: string | null;
  name: string;
}): Promise<{ error: string }> {
  const { supabase, user, business, template } = await getAppState();
  if (!business) redirect('/onboarding');

  let size = 0;
  try {
    size = JSON.stringify(input.doc).length;
  } catch {
    size = MAX_JSON_CHARS + 1;
  }
  if (size > MAX_JSON_CHARS) return { error: 'The template is too large. Try a smaller logo.' };

  const result = normalizeTemplate(input.doc);
  if (!result) return { error: 'The template could not be read. Please reload and try again.' };

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';
  const parts = splitTemplate(result.template);
  const row = {
    template_name: name || 'My invoice template',
    template_structure_json: parts.structure,
    styling_json: parts.styling,
    table_configuration_json: parts.table,
    source_file_path:
      typeof input.samplePath === 'string' && isOwnSamplePath(user.id, input.samplePath)
        ? input.samplePath
        : null,
  };

  // The first save creates the default template. Later saves update it in place.
  const { error } = template
    ? await supabase.from('invoice_templates').update(row).eq('id', template.id).eq('user_id', user.id)
    : await supabase
        .from('invoice_templates')
        .insert({ ...row, user_id: user.id, business_id: business.id, is_default: true });
  if (error) return { error: 'We could not save your template. Please try again.' };

  redirect('/dashboard');
}
