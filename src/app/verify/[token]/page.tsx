import { headers } from 'next/headers';
import { SavedSheet } from '@/app/copy/saved/[id]/saved-sheet';
import { cleanSheet } from '@/lib/exact/sheet';
import { stampedDocument } from '@/lib/exact/stamped';
import { formatMoney } from '@/lib/invoice/calc';
import { formatDisplayDate } from '@/lib/invoice/invoice-data';
import { siteBase } from '@/lib/invoice/saved-invoice';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Verify invoice', robots: { index: false, follow: false } };

type Row = {
  business_name: string;
  invoice_number: string;
  invoice_date: string;
  customer_name: string | null;
  grand_total: number | string;
  currency: string;
  verification_status: string;
};

// Public page opened by the QR code. It shows the whole invoice, or a small summary for older invoices.
export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('verify_invoice', { p_token: token });
  const row = (Array.isArray(data) ? data[0] : null) as Row | null;

  let body: React.ReactNode;
  if (error) {
    body = <p className='text-sm text-slate-600'>Verification is not available right now. Please try again later.</p>;
  } else if (!row) {
    body = (
      <>
        <p className='rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700'>Invoice not found</p>
        <p className='mt-3 text-sm text-slate-600'>We could not find an invoice for this code. The link may be wrong, or the invoice may not be genuine.</p>
      </>
    );
  } else {
    const valid = row.verification_status === 'valid';
    body = (
      <>
        <p className={`rounded-lg px-3 py-2 text-sm font-medium ${valid ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {valid ? 'Authentic invoice' : 'This invoice has been revoked'}
        </p>
        <dl className='mt-4 space-y-3 text-sm'>
          <div><dt className='text-slate-500'>Business</dt><dd className='font-medium'>{row.business_name}</dd></div>
          <div><dt className='text-slate-500'>Invoice number</dt><dd className='font-medium'>{row.invoice_number}</dd></div>
          <div><dt className='text-slate-500'>Invoice date</dt><dd className='font-medium'>{formatDisplayDate(row.invoice_date)}</dd></div>
          {row.customer_name && (
            <div><dt className='text-slate-500'>Customer</dt><dd className='font-medium'>{row.customer_name}</dd></div>
          )}
          <div><dt className='text-slate-500'>Total</dt><dd className='font-medium'>{Number(row.grand_total) === 0 ? 'Not shown' : `${row.currency} ${formatMoney(Number(row.grand_total))}`}</dd></div>
        </dl>
      </>
    );
  }

  const stored = row ? (await supabase.rpc('verify_invoice_sheet', { p_token: token })).data : null;
  const sheet = typeof stored === 'string' ? cleanSheet(stored) : null;
  if (row && sheet) {
    const valid = row.verification_status === 'valid';
    const url = `${siteBase(await headers())}/verify/${token}`;
    return (
      <main className='mx-auto max-w-4xl space-y-4 p-4'>
        <p className={`rounded-lg px-3 py-2 text-sm font-medium ${valid ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {valid ? 'Authentic invoice' : 'This invoice has been revoked'} · {row.business_name}
        </p>
        <SavedSheet html={stampedDocument(sheet, url, row.invoice_number, !valid)} />
      </main>
    );
  }

  return (
    <main className='mx-auto max-w-md p-6'>
      <div className='rounded-2xl border border-slate-200 bg-white p-6 shadow-sm'>
        <h1 className='mb-4 text-xl font-semibold'>Invoice verification</h1>
        {body}
      </div>
    </main>
  );
}
