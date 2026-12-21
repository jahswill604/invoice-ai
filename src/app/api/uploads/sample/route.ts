import { auth } from '@clerk/nextjs/server';
import { createClient } from '@/lib/supabase/server';
import { detectFileKind, MAX_UPLOAD_BYTES } from '@/lib/files';

export const runtime = 'nodejs';

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

// Stores a first-invoice sample in the signed-in user's private folder.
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

  const path = `${userId}/samples/${crypto.randomUUID()}.${kind.ext}`;
  const { error } = await supabase.storage
    .from('invoice-uploads')
    .upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (error) return fail(500, 'We could not store your file. Please try again.');

  return Response.json({ path, mime: kind.mime });
}
