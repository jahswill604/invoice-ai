import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { VoidButton } from '@/app/invoices/[id]/void-button';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { cleanSheet } from '@/lib/exact/sheet';
import { stampedDocument } from '@/lib/exact/stamped';
import { isUuid, siteBase } from '@/lib/invoice/saved-invoice';
import { SavedSheet } from './saved-sheet';

export default async function SavedPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await getAppState();
  const { data } = await supabase
    .from('invoices')
    .select('exact_sheet, invoice_number, qr_token, status')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  const sheet = data?.exact_sheet ? cleanSheet(data.exact_sheet) : null;
  if (!data || !sheet) notFound();
  const isVoid = data.status === 'void';
  const url = `${siteBase(await headers())}/verify/${data.qr_token}`;
  const html = stampedDocument(sheet, url, data.invoice_number, isVoid);

  return (
    <main className='mx-auto max-w-4xl space-y-4 p-4'>
      <Link href='/invoices' className='text-sm font-medium text-blue-600'>&larr; All invoices</Link>
      <h1 className='text-xl font-semibold'>Invoice {data.invoice_number}{isVoid ? ' (Void)' : ''}</h1>
      <SavedSheet html={html} />
      <Link href='/create' className={`${ui.secondary} block text-center`}>Create another invoice</Link>
      {!isVoid && <VoidButton id={id} />}
    </main>
  );
}
