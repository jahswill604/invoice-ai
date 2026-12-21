import { auth } from '@clerk/nextjs/server';
import { createClient } from '@/lib/supabase/server';
import { detectFileKind, MAX_UPLOAD_BYTES } from '@/lib/files';
import { customColumnsOf, extractTransaction } from '@/lib/ai/transaction-extraction';
import { joinTemplate } from '@/lib/invoice/validate';

export const runtime = 'nodejs';
export const maxDuration = 120;

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

// Stores an uploaded invoice in the user private folder and reads only its transaction details.
// The saved template is only read, never changed.
export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return fail(401, 'Please sign in again.');
  const supabase = await createClient();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, 'The upload could not be read.');
  }
  const file = form.get('file');
  if (!(file instanceof File)) return fail(400, 'No file was received.');
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return fail(413, 'The file must be between 1 byte and 4 MB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectFileKind(bytes);
  if (!kind) return fail(415, 'Only JPG, PNG and PDF files are accepted.');

  const { data: tpl, error: tplError } = await supabase
    .from('invoice_templates')
    .select('template_structure_json, styling_json, table_configuration_json')
    .eq('user_id', userId)
    .eq('is_default', true)
    .maybeSingle();
  if (tplError) return fail(500, 'We could not load your template.');
  if (!tpl) return fail(409, 'Please save an invoice template first.');
  const doc = joinTemplate(tpl.template_structure_json, tpl.styling_json, tpl.table_configuration_json);
  if (!doc) return fail(500, 'Your saved template could not be read.');

  const path = `${userId}/transactions/${crypto.randomUUID()}.${kind.ext}`;
  const { error: uploadError } = await supabase.storage
    .from('invoice-uploads')
    .upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (uploadError) return fail(500, 'We could not store your file. Please try again.');

  const result = await extractTransaction({ mime: kind.mime, bytes }, customColumnsOf(doc));
  if (!result.ok) return Response.json({ ok: false, message: result.message, path });
  return Response.json({ ok: true, draft: result.draft, issues: result.issues, path });
}
