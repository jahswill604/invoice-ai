'use client';

import { useState } from 'react';
import { ui } from '@/components/ui';
import { saveBusinessSettingsAction } from './actions';

type Initial = { businessName: string; phone: string; address: string; showCustomerOnVerify: boolean };

export function SettingsForm({ initial }: { initial: Initial }) {
  const [values, setValues] = useState<Initial>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const change = (patch: Partial<Initial>) => {
    setValues((v) => ({ ...v, ...patch }));
    setSaved(false);
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveBusinessSettingsAction(values);
      if ('error' in result) setError(result.error);
      else setSaved(true);
    } catch {
      setError('Your settings could not be saved. Check your connection and try again.');
    }
    setSaving(false);
  }

  return (
    <form onSubmit={onSubmit} className='space-y-5' noValidate>
      <section className={`${ui.card} space-y-4`}>
        <h2 className='font-semibold'>Business details</h2>
        <div>
          <label htmlFor='businessName' className={ui.label}>Brand / business name</label>
          <input id='businessName' value={values.businessName} onChange={(e) => change({ businessName: e.target.value })} className={ui.input} autoComplete='organization' />
        </div>
        <div>
          <label htmlFor='phone' className={ui.label}>Business phone number</label>
          <input id='phone' type='tel' value={values.phone} onChange={(e) => change({ phone: e.target.value })} className={ui.input} autoComplete='tel' />
        </div>
        <div>
          <label htmlFor='address' className={ui.label}>Business address</label>
          <textarea id='address' rows={3} value={values.address} onChange={(e) => change({ address: e.target.value })} className={ui.input} />
        </div>
        <p className='text-xs text-slate-500'>
          Changes apply to new invoices. Invoices you already issued keep the details they were issued with.
        </p>
      </section>

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Verification page</h2>
        <p className={ui.notice}>
          Anyone who scans the QR code of an invoice made from your invoice copy sees the whole invoice, including the customer name.
        </p>
        <label className='flex items-start gap-3 text-sm'>
          <input type='checkbox' checked={values.showCustomerOnVerify} onChange={(e) => change({ showCustomerOnVerify: e.target.checked })} className='mt-1' />
          <span>
            Show the customer name on older invoices
            <span className='mt-1 block text-xs text-slate-500'>
              This switch only affects older invoices that show a short summary.
            </span>
          </span>
        </label>
      </section>

      {error && <p className={ui.error} role='alert'>{error}</p>}
      {saved && <p className={ui.notice} role='status'>Settings saved.</p>}

      <button type='submit' disabled={saving} className={`${ui.primary} w-full`}>
        {saving ? 'Saving...' : 'Save settings'}
      </button>
    </form>
  );
}
