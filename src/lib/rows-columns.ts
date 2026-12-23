import type { getAppState } from '@/lib/app-state';

type Db = Awaited<ReturnType<typeof getAppState>>['supabase'];

// One switch for all shops. Anything unexpected, including a missing table, counts as off.
export async function rowsColumnsOn(supabase: Db): Promise<boolean> {
  const { data } = await supabase.from('app_settings').select('rows_columns').eq('id', true).maybeSingle();
  return data?.rows_columns === true;
}
