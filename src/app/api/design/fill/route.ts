import { getAppState } from '@/lib/app-state';
import { fillFromUpload } from '@/lib/exact/fill';

export const maxDuration = 300;

const TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export async function POST(request: Request) {
  await getAppState();
  const data = await request.formData().catch(() => null);
  const file = data?.get('file');
  const form = String(data?.get('form') ?? '').slice(0, 6000);
  if (!(file instanceof File) || !TYPES.includes(file.type) || file.size > 4 * 1024 * 1024) {
    return Response.json({ ok: false, message: 'Choose a JPG, PNG or PDF under 4MB.' }, { status: 400 });
  }
  const result = await fillFromUpload(
    { mime: file.type as 'image/jpeg', bytes: new Uint8Array(await file.arrayBuffer()) },
    form,
  );
  return Response.json(typeof result === 'string' ? { ok: false, message: result } : { ok: true, filled: result });
}
