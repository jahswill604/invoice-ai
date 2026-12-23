'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import { isOwnerSignLabel } from '@/lib/exact/signature';

export function SaveBar() {
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [signature, setSignature] = useState<string | null | undefined>(undefined);
  const [sign, setSign] = useState(false);
  const [customerSign, setCustomerSign] = useState<string | null>(null);
  const last = useRef({ sheet: '', key: '' });

  useEffect(() => {
    // A new upload redraws the invoice, so the signature switch starts off again.
    const fill = (event: Event) => {
      setTotal((event as CustomEvent<string>).detail);
      setSign(false);
    };
    const customer = (event: Event) => setCustomerSign((event as CustomEvent<string | null>).detail);
    window.addEventListener('invoice-total', fill);
    window.addEventListener('invoice-customer-signature', customer);
    return () => {
      window.removeEventListener('invoice-total', fill);
      window.removeEventListener('invoice-customer-signature', customer);
    };
  }, []);

  useEffect(() => {
    fetch('/api/signature')
      .then((res) => res.json())
      .then((data: { signature?: string | null }) => setSignature(data.signature ?? null))
      .catch(() => setSignature(undefined));
  }, []);

  const sheetRoot = () =>
    document.querySelector<HTMLIFrameElement>('iframe[title="New invoice"]')?.contentDocument?.querySelector('.wrap');

  // Preview only. The server adds the real signature when saving.
  function toggle(on: boolean) {
    const root = sheetRoot();
    if (!root || !signature) return;
    root.querySelector('img[data-preview="shop"]')?.remove();
    setSign(on);
    if (!on) return;
    const img = root.ownerDocument.createElement('img');
    img.dataset.preview = 'shop';
    img.alt = 'Authorised signature';
    img.src = `data:image/png;base64,${signature}`;
    img.style.cssText = 'display:block;width:100%;height:6cqw;object-fit:contain';
    const line = [...root.querySelectorAll('[aria-label]')].find((el) => isOwnerSignLabel(el.getAttribute('aria-label') ?? ''));
    (line ?? root.querySelector('main'))?.prepend(img);
  }

  async function finish() {
    const root = sheetRoot();
    const fields = [...(root?.querySelectorAll('[contenteditable]:not([data-keep])') ?? [])];
    if (!root || !fields.some((el) => el.textContent?.trim())) return setMessage('Fill in the invoice first.');
    const amount = total.replace(/[^0-9.]/g, '');
    if (!amount) return setMessage('Type the total, so the QR page shows the right amount.');
    const name = fields.find((el) => !el.closest('tbody') && /name/i.test(el.getAttribute('aria-label') ?? ''));
    const sheet = root.innerHTML;
    const version = `${sign}${customerSign ?? ''}${sheet}`;
    if (last.current.sheet !== version) last.current = { sheet: version, key: crypto.randomUUID() };
    setBusy(true);
    setMessage('Saving...');
    try {
      const res = await fetch('/api/design/invoice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sheet, key: last.current.key, customer: name?.textContent ?? '', total: Number(amount), sign, customerSignature: customerSign?.split(',')[1] ?? null }),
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
        {signature && (
          <label className='mt-3 flex items-center gap-3 text-sm font-medium'>
            <input type='checkbox' className='h-5 w-5' checked={sign} onChange={(e) => toggle(e.target.checked)} />
            Add my signature
          </label>
        )}
        {signature === null && (
          <Link href='/settings' className='mt-3 block text-sm font-medium text-blue-600'>Add your signature in Business Settings</Link>
        )}
        <button type='button' className={`${ui.primary} mt-3 w-full`} disabled={busy} onClick={() => void finish()}>
          Finish and Save Invoice
        </button>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
    </div>
  );
}
