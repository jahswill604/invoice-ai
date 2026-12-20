import Link from 'next/link';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PagePreview } from '@/components/page-preview';
import { ui } from '@/components/ui';
import { getAppState } from '@/lib/app-state';
import { isUuid, loadSavedInvoice, siteBase } from '@/lib/invoice/saved-invoice';
import { VoidButton } from './void-button';

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase, user } = await getAppState();

  const saved = await loadSavedInvoice(supabase, user.id, id, siteBase(await headers()));
  if (!saved) notFound();
  const { row, pages, link } = saved;
  const isVoid = row.status === 'void';

  return (
    <main className='mx-auto max-w-3xl space-y-4 p-6'>
      <header>
        <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
        <h1 className='mt-2 text-2xl font-semibold'>Invoice {row.invoice_number}</h1>
        <p className='mt-1 flex flex-wrap gap-2 text-xs'>
          <span className={`rounded-full px-2 py-0.5 font-medium ${isVoid ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
            {isVoid ? 'Void' : 'Saved'}
          </span>
          <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>Status: {row.status}</span>
          <span className='rounded-full bg-slate-100 px-2 py-0.5 text-slate-600'>QR: {row.verification_status}</span>
        </p>
      </header>

      {isVoid && (
        <p className={ui.notice}>This invoice has been voided. Its QR code now shows Revoked.</p>
      )}

      <div className='grid gap-3 sm:grid-cols-2'>
        <a href={`/api/invoices/${id}/pdf`} className={`${ui.primary} block text-center`}>Download PDF</a>
        <a href={`/api/invoices/${id}/pdf?inline=1`} target='_blank' rel='noreferrer' className={`${ui.secondary} block text-center`}>
          Print
        </a>
      </div>

      {!isVoid && (
        <Link href={`/invoices/${id}/edit`} className={`${ui.secondary} block text-center`}>Edit invoice</Link>
      )}

      <div className='space-y-4'>
        {pages.map((pg, i) => (
          <PagePreview key={i} page={pg} />
        ))}
      </div>

      <section className={`${ui.card} space-y-2`}>
        <h2 className='font-semibold'>Verification link</h2>
        <p className='break-all text-sm text-slate-600'>{link}</p>
        <a href={`/verify/${row.qr_token}`} target='_blank' rel='noreferrer' className='text-sm font-medium text-blue-600'>
          Open verification page
        </a>
      </section>

      <div className='grid gap-3 sm:grid-cols-2'>
        <Link href='/invoices/new' className={`${ui.primary} block text-center`}>Create another invoice</Link>
        <Link href='/invoices' className={`${ui.secondary} block text-center`}>All invoices</Link>
      </div>

      {!isVoid && (
        <section className={ui.card}>
          <VoidButton id={id} />
        </section>
      )}
      <p className='text-xs text-slate-500'>To print, open Print, then use your browser or phone share menu on the PDF.</p>
    </main>
  );
}
