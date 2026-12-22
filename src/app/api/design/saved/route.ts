import { getAppState } from '@/lib/app-state';
import { cleanSheet } from '@/lib/exact/sheet';

export async function GET() {
  const { supabase, user } = await getAppState();
  const { data, error } = await supabase.from('exact_copies').select('sheet').eq('user_id', user.id).maybeSingle();
  if (error) return Response.json({ ok: false }, { status: 500 });
  return Response.json({ ok: true, sheet: data?.sheet ?? null });
}

export async function PUT(request: Request) {
  const { supabase, user } = await getAppState();
  const body = (await request.json().catch(() => null)) as { sheet?: unknown } | null;
  // Everything from the browser is cleaned again before it is stored.
  const sheet = typeof body?.sheet === 'string' && body.sheet.length <= 300_000 ? cleanSheet(body.sheet) : null;
  if (!sheet) return Response.json({ ok: false }, { status: 400 });
  const { error } = await supabase.from('exact_copies').upsert({ user_id: user.id, sheet });
  return Response.json({ ok: !error }, { status: error ? 500 : 200 });
}
