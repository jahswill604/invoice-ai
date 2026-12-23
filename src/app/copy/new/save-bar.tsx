'use client';

import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import { parseTotal, writeTotal } from '@/lib/exact/total';

// The server refuses anything larger.
const TOO_BIG = 'This total is too big. The most is ₦100 billion.';

export function SaveBar() {
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [signatures, setSignatures] = useState<Record<string, { src: string; saved: boolean } | null>>({});
  const last = useRef({ sheet: '', key: '' });

  useEffect(() => {
    const fill = (event: Event) => setTotal((event as CustomEvent<string>).detail);
    const signed = (event: Event) => {
      const { kind, value } = (event as CustomEvent<{ kind: string; value: { src: string; saved: boolean } | null }>).detail;
      setSignatures((now) => ({ ...now, [kind]: value }));
    };
    window.addEventListener('invoice-total', fill);
    window.addEventListener('invoice-signature', signed);
    return () => {
      window.removeEventListener('invoice-total', fill);
      window.removeEventListener('invoice-signature', signed);
    };
  }, []);

  const sheetRoot = () =>
    document.querySelector<HTMLIFrameElement>('iframe[title="New invoice"]')?.contentDocument?.querySelector('.wrap');

  const tooBig = (parseTotal(total) ?? 0) > 1e11;

  async function finish() {
    if (tooBig) return setMessage(TOO_BIG);
    const root = sheetRoot();
    const fields = [...(root?.querySelectorAll('[contenteditable]:not([data-keep])') ?? [])];
    if (!root || !fields.some((el) => el.textContent?.trim())) return setMessage('Fill in the invoice first.');
    const amount = parseTotal(total);
    if (amount === null) return setMessage('Type the total, so the QR page shows the right amount.');
    const name = fields.find((el) => !el.closest('tbody') && /name/i.test(el.getAttribute('aria-label') ?? ''));
    // Last step before saving, so the words always match the total saved.
    writeTotal(fields.filter((el) => !el.closest('tbody')), amount);
    const sheet = root.innerHTML;
    const { shop, customer } = signatures;
    const version = `${shop?.src ?? ''}${customer?.src ?? ''}${sheet}`;
    if (last.current.sheet !== version) last.current = { sheet: version, key: crypto.randomUUID() };
    setBusy(true);
    setMessage('Saving...');
    try {
      const res = await fetch('/api/design/invoice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sheet, key: last.current.key, customer: name?.textContent ?? '', total: amount,
          // A saved signature is loaded by the server; a new one is sent for this invoice only.
          sign: shop?.saved === true,
          managerSignature: shop && !shop.saved ? shop.src.split(',')[1] : null,
          customerSignature: customer?.src.split(',')[1] ?? null,
        }),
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
          <input inputMode='decimal' value={total} onChange={(e) => {
            setTotal(e.target.value);
            window.dispatchEvent(new CustomEvent('invoice-total-typed', { detail: parseTotal(e.target.value) }));
          }} className='mt-1 w-full rounded-lg border border-slate-300 p-3 text-base' />
        </label>
        {tooBig && <p className={`${ui.notice} mt-3`} role='alert'>{TOO_BIG}</p>}
        <button type='button' className={`${ui.primary} mt-3 w-full`} disabled={busy} onClick={() => void finish()}>
          Finish and Save Invoice
        </button>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
    </div>
  );
}
