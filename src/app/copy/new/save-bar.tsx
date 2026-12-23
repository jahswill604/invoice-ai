'use client';

import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';

export function SaveBar() {
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const last = useRef({ sheet: '', key: '' });

  useEffect(() => {
    const fill = (event: Event) => setTotal((event as CustomEvent<string>).detail);
    window.addEventListener('invoice-total', fill);
    return () => window.removeEventListener('invoice-total', fill);
  }, []);

  async function finish() {
    const root = document.querySelector<HTMLIFrameElement>('iframe[title="New invoice"]')?.contentDocument?.querySelector('.wrap');
    const fields = [...(root?.querySelectorAll('[contenteditable]:not([data-keep])') ?? [])];
    if (!root || !fields.some((el) => el.textContent?.trim())) return setMessage('Fill in the invoice first.');
    const amount = total.replace(/[^0-9.]/g, '');
    if (!amount) return setMessage('Type the total, so the QR page shows the right amount.');
    const name = fields.find((el) => !el.closest('tbody') && /name/i.test(el.getAttribute('aria-label') ?? ''));
    const sheet = root.innerHTML;
    if (last.current.sheet !== sheet) last.current = { sheet, key: crypto.randomUUID() };
    setBusy(true);
    setMessage('Saving...');
    try {
      const res = await fetch('/api/design/invoice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sheet, key: last.current.key, customer: name?.textContent ?? '', total: Number(amount) }),
      });
      const data = (await res.json()) as { ok: boolean; id?: string; message?: string };
      if (!data.ok) throw new Error(data.message);
      window.location.assign(`/copy/saved/${data.id}`);
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : 'We could not save it. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className='mx-auto max-w-4xl px-4 pb-8'>
      <div className={ui.card}>
        <label className='block text-sm font-medium'>
          Total on this invoice (₦). Check it before saving.
          <input inputMode='decimal' value={total} onChange={(e) => setTotal(e.target.value)} className='mt-1 w-full rounded-lg border border-slate-300 p-3 text-base' />
        </label>
        <button type='button' className={`${ui.primary} mt-3 w-full`} disabled={busy} onClick={() => void finish()}>
          Finish and Save Invoice
        </button>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
    </div>
  );
}
