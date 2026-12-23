import { loadSignature, removeSignature, saveSignature } from '@/lib/exact/signature-store';
import { getAppState } from '@/lib/app-state';

const failed = (message: string, status: number) => Response.json({ ok: false, message }, { status });

export async function GET() {
  const { supabase, user } = await getAppState();
  return Response.json({ ok: true, signature: await loadSignature(supabase, user.id) }, { headers: { 'cache-control': 'no-store' } });
}

export async function POST(request: Request) {
  const { supabase, user } = await getAppState();
  const png = await request.arrayBuffer();
  const isPng = [0x89, 0x50, 0x4e, 0x47].every((byte, i) => new Uint8Array(png)[i] === byte);
  if (!isPng || png.byteLength > 150_000) return failed('That picture could not be used. Try another photo.', 400);
  if (!(await saveSignature(supabase, user.id, png))) return failed('We could not save it. Please try again.', 500);
  return Response.json({ ok: true });
}

export async function DELETE() {
  const { supabase, user } = await getAppState();
  if (!(await removeSignature(supabase, user.id))) return failed('We could not remove it. Please try again.', 500);
  return Response.json({ ok: true });
}
