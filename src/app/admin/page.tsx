import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { rowsColumnsOn } from '@/lib/rows-columns';

// Owner only. The database also refuses changes from anyone not listed in app_admins.
async function admin() {
  const { supabase, user } = await getAppState();
  const { data } = await supabase.from('app_admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (!data) notFound();
  return supabase;
}

export default async function AdminPage() {
  const on = await rowsColumnsOn(await admin());

  async function toggle() {
    'use server';
    const supabase = await admin();
    const { error } = await supabase.from('app_settings').update({ rows_columns: !on }).eq('id', true);
    if (error) throw new Error('Could not save the setting.');
    revalidatePath('/admin');
  }

  return (
    <main className='mx-auto max-w-md p-4'>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Admin</h1>
        <p className='mt-2 text-sm'>Adding and removing rows and columns is <strong>{on ? 'ON' : 'OFF'}</strong> for all shops.</p>
        <form action={toggle}>
          <button type='submit' className={`${ui.primary} mt-3 w-full`}>Turn {on ? 'off' : 'on'}</button>
        </form>
      </div>
    </main>
  );
}
