'use client';

import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import { signSlots } from '@/lib/exact/sign-lines';
import { summaryRows } from '@/lib/exact/summary';
import { parseTotal, writeTotal } from '@/lib/exact/total';

// The server refuses anything larger.
const TOO_BIG = 'This total is too big. The most is ₦100 billion.';

export function SaveBar() {
  const [total, setTotal] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [signatures, setSignatures] = useState<Record<string, { src: string; saved: boolean } | null>>({});
  const [check, setCheck] = useState<[string, string][] | null>(null);
  const last = useRef({ sheet: '', key: '' });
  const locked = Object.values(signatures).some(Boolean);

  useEffect(() => {
    const fill = (event: Event) => setTotal((event as CustomEvent<string>).detail);
    const signed = (event: Event) => {
      const { key, value } = (event as CustomEvent<{ key: string; value: { src: string; saved: boolean } | null }>).detail;
      setSignatures((now) => ({ ...now, [key]: value }));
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

  // No amount, or zero, is allowed: the invoice is saved without one.
  const amount = parseTotal(total) || null;
  const formFields = (root: Element) => [...root.querySelectorAll('[contenteditable]:not([data-keep])')];

  // First step: show what will be saved.
  function finish() {
    if (tooBig) return setMessage(TOO_BIG);
    const root = sheetRoot();
    if (!root || !formFields(root).some((el) => el.textContent?.trim())) return setMessage('Fill in the invoice first.');
    setMessage('');
    setCheck(summaryRows(root, amount, signSlots(root.innerHTML), signatures));
  }

  async function save() {
    setCheck(null);
    const root = sheetRoot();
    if (!root) return;
    const fields = formFields(root);
    const name = fields.find((el) => !el.closest('tbody') && /name/i.test(el.getAttribute('aria-label') ?? ''));
    // Last step before saving, so the words always match the total saved.
    if (amount !== null) writeTotal(fields.filter((el) => !el.closest('tbody')), amount);
    const sheet = root.innerHTML;
    // A saved signature is loaded by the server; a new one is sent for this invoice only.
    const signed = Object.entries(signatures).flatMap(([key, v]) => (v ? [{ key, saved: v.saved, data: v.saved ? null : v.src.split(',')[1] }] : []));
    const version = `${JSON.stringify(signed)}${sheet}`;
    if (last.current.sheet !== version) last.current = { sheet: version, key: crypto.randomUUID() };
    setBusy(true);
    setMessage('Saving...');
    try {
      const res = await fetch('/api/design/invoice', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sheet, key: last.current.key, customer: name?.textContent ?? '', total: amount, signatures: signed }),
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
          Total on this invoice (₦). Leave empty if there is no amount.
          <input inputMode='decimal' readOnly={locked} value={total} onChange={(e) => {
            setTotal(e.target.value);
            window.dispatchEvent(new CustomEvent('invoice-total-typed', { detail: parseTotal(e.target.value) }));
          }} className='mt-1 w-full rounded-lg border border-slate-300 p-3 text-base' />
        </label>
        {tooBig && <p className={`${ui.notice} mt-3`} role='alert'>{TOO_BIG}</p>}
        <button type='button' className={`${ui.primary} mt-3 w-full`} disabled={busy} onClick={finish}>
          Finish and Save Invoice
        </button>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
      {check && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4'>
          <div role='dialog' aria-modal='true' aria-label='Check before saving' className={`${ui.card} flex max-h-full w-full max-w-md flex-col`}>
            <h2 className='text-lg font-semibold'>{amount === null ? 'No amount on this document' : 'Check before saving'}</h2>
            <p className='text-sm text-slate-600'>Once saved, it cannot be edited.</p>
            <div className='mt-3 min-h-0 overflow-y-auto'>
              <table className='w-full text-left text-sm'>
                <tbody>
                  {check.map(([label, value], i) => (
                    <tr key={i} className='border-t border-slate-200 align-top'>
                      <th scope='row' className='py-1.5 pr-3 font-medium text-slate-500'>{label}</th>
                      <td className='break-words py-1.5'>{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type='button' className={`${ui.primary} mt-3 w-full`} onClick={() => void save()}>
              {amount === null ? 'Save without amount' : 'Confirm and save'}
            </button>
            <button type='button' className={`${ui.secondary} mt-2 w-full`} onClick={() => setCheck(null)}>Go back</button>
          </div>
        </div>
      )}
    </div>
  );
}
