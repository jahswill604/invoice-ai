import { getAppState } from '@/lib/app-state';
import { rowsColumnsOn } from '@/lib/rows-columns';

export async function GET() {
  const { supabase } = await getAppState();
  return Response.json({ on: await rowsColumnsOn(supabase) });
}
