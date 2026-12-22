import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { VoidButton } from '@/app/invoices/[id]/void-button';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { qrModules } from '@/lib/invoice/qr';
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
  const modules = qrModules(`${siteBase(await headers())}/verify/${data.qr_token}`);
  const size = modules.length + 8;
  const path = modules.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('');
  const isVoid = data.status === 'void';
  const stamp = `<div style="display:flex;gap:2cqw;align-items:center;padding:1cqw 3cqw;background:#fff;color:#000;font:2cqw Arial"><svg viewBox="0 0 ${size} ${size}" style="width:14cqw;height:14cqw" shape-rendering="crispEdges"><path d="${path}"/></svg><span>${data.invoice_number}<br>Scan to verify${isVoid ? '<br><b>VOID</b>' : ''}</span></div>`;
  // A saved invoice is read only, so its QR details always match what is shown.
  const html = buildDocument(sheet.replace(/\scontenteditable="true"/g, '') + stamp);

  return (
    <main className='mx-auto max-w-4xl space-y-4 p-4'>
      <Link href='/invoices' className='text-sm font-medium text-blue-600'>&larr; All invoices</Link>
      <h1 className='text-xl font-semibold'>Invoice {data.invoice_number}{isVoid ? ' (Void)' : ''}</h1>
      <SavedSheet html={html} />
      <Link href='/copy/new' className={`${ui.secondary} block text-center`}>Create another invoice</Link>
      {!isVoid && <VoidButton id={id} />}
    </main>
  );
}
