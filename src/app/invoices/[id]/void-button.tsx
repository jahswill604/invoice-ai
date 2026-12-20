'use client';

import { useState } from 'react';
import { useFormStatus } from 'react-dom';
import { ui } from '@/components/ui';
import { voidInvoiceAction } from './actions';

function ConfirmButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type='submit'
      disabled={pending}
      className='rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60'
    >
      {pending ? 'Voiding...' : 'Yes, void invoice'}
    </button>
  );
}

// Two steps so a stray tap on a phone cannot void an invoice.
export function VoidButton({ id }: { id: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type='button' onClick={() => setConfirming(true)} className={`${ui.secondary} w-full text-red-600`}>
        Void invoice
      </button>
    );
  }
  return (
    <form action={voidInvoiceAction} className='space-y-3'>
      <input type='hidden' name='id' value={id} />
      <p className='text-sm text-slate-700'>
        Void this invoice? Its QR code will show Revoked to anyone who scans it. This cannot be undone.
      </p>
      <div className='flex gap-3'>
        <ConfirmButton />
        <button type='button' onClick={() => setConfirming(false)} className='text-sm font-medium text-slate-600'>
          Cancel
        </button>
      </div>
    </form>
  );
}
