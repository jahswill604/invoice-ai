import { auth } from '@clerk/nextjs/server';
import { detectFileKind, MAX_UPLOAD_BYTES } from '@/lib/files';
import type { AiMime } from '@/lib/ai/anthropic';
import { generateExact } from '@/lib/exact/generate';
import { getAppState } from '@/lib/app-state';
import { defaultTemplate } from '@/lib/invoice/defaults';
import { splitTemplate } from '@/lib/invoice/validate';

export const runtime = 'nodejs';
export const maxDuration = 300;

function fail(status: number, message: string) {
  return Response.json({ ok: false, message }, { status });
}

// The dashboard and invoice history need a saved template, so a new account gets the standard one.
async function ensureDefaultTemplate() {
  const { supabase, user, business, template } = await getAppState();
  if (!business || template) return;
  const parts = splitTemplate(defaultTemplate());
  const { error } = await supabase.from('invoice_templates').insert({
    template_name: 'My invoice template',
    template_structure_json: parts.structure,
    styling_json: parts.styling,
    table_configuration_json: parts.table,
    user_id: user.id,
    business_id: business.id,
    is_default: true,
  });
  if (error) console.error('[exact] could not save the standard template');
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return fail(401, 'Please sign in again.');
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'The upload could not be read.');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return fail(400, 'No file was received.');
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) return fail(413, 'The file must be 4 MB or smaller.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectFileKind(bytes);
  if (!kind) return fail(415, 'Only JPG, PNG and PDF files are accepted.');
  const result = await generateExact({ mime: kind.mime as AiMime, bytes });
  if (result.ok) await ensureDefaultTemplate();
  return Response.json(result);
}
