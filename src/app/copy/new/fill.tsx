'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import type { Filled } from '@/lib/exact/fill';
import { isCustomerSignLabel } from '@/lib/exact/signature';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { shrinkImage } from '@/lib/shrink-image';
import { CustomerSignature } from './customer-signature';

export function NewInvoice({ manual }: { manual: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [customer, setCustomer] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [spot, setSpot] = useState<React.CSSProperties | null>(null);
  const [message, setMessage] = useState('Loading your saved invoice...');

  useEffect(() => {
    fetch('/api/design/saved')
      .then((res) => res.json())
      .then((data: { sheet?: string | null }) => {
        const clean = data.sheet ? cleanSheet(data.sheet) : null;
        setSheet(clean);
        setMessage(clean ? '' : 'Save your shop\'s invoice first (Dashboard, Upload or Edit Invoice Design).');
      })
      .catch(() => setMessage('We could not load your invoice. Please reload.'));
  }, []);

  const wrap = () => frame.current?.contentDocument?.querySelector('.wrap') ?? null;

  function resize() {
    const doc = frame.current?.contentDocument;
    if (!doc || !frame.current) return;
    frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
    placeButton();
  }

  // The button sits over the invoice beside the words under the customer's line, in the same lettering. It never prints.
  function placeButton() {
    const line = customerLine();
    if (!line) return setSpot(null);
    // Measure the words themselves, as their box is usually much wider than the text.
    const words = line.ownerDocument.createRange();
    const label = line.nextElementSibling ?? line;
    words.selectNodeContents(label);
    const box = words.getBoundingClientRect();
    const look = line.ownerDocument.defaultView!.getComputedStyle(label);
    setSpot({
      top: box.top + box.height / 2,
      left: box.right + 3,
      fontFamily: look.fontFamily,
      fontSize: look.fontSize,
      fontWeight: look.fontWeight,
      color: look.color,
    });
  }

  const customerLine = () =>
    [...(wrap()?.querySelectorAll('[aria-label]') ?? [])].find((el) => isCustomerSignLabel(el.getAttribute('aria-label') ?? ''));

  // Preview only. The signature is added for real when saving.
  function sign(signature: string | null) {
    const root = wrap();
    setCustomer(signature);
    window.dispatchEvent(new CustomEvent('invoice-customer-signature', { detail: signature }));
    if (!root) return;
    root.querySelector('img[data-preview="customer"]')?.remove();
    if (signature) {
      const img = root.ownerDocument.createElement('img');
      img.dataset.preview = 'customer';
      img.alt = 'Customer signature';
      img.onload = resize;
      img.src = signature;
      img.style.cssText = 'display:block;width:100%;height:6cqw;object-fit:contain';
      (customerLine() ?? root.querySelector('main'))?.prepend(img);
    } else resize();
  }

  const fieldsOf = (root: Element) =>
    [...root.querySelectorAll('[contenteditable]:not([data-keep])')].filter((el) => !el.closest('tbody'));

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    const root = wrap();
    if (!picked || !root || !sheet) return;
    root.innerHTML = sheet; // start each upload from the blank form
    sign(null); // a new upload is a new invoice
    window.dispatchEvent(new CustomEvent('invoice-total', { detail: '' }));
    const fields = fieldsOf(root);
    const columns = root.querySelector('tbody tr')?.children.length ?? 0;
    const headings = [...root.querySelectorAll('thead tr')]
      .map((tr) => [...tr.children].map((c) => c.textContent?.trim()).join(' | '))
      .join(' / ');
    const form = `Fields:\n${fields.map((el, i) => `${i}: ${el.getAttribute('aria-label') ?? 'field'}`).join('\n')}\nItem columns: ${columns}\nHeadings: ${headings}`;
    setBusy(true);
    setMessage('Reading the details...');
    try {
      const body = new FormData();
      body.append('file', await shrinkImage(picked).catch(() => picked));
      body.append('form', form);
      const res = await fetch('/api/design/fill', { method: 'POST', body, signal: AbortSignal.timeout(180_000) });
      const data = (await res.json()) as { ok: boolean; filled?: Filled; message?: string };
      if (!data.ok || !data.filled) throw new Error(data.message);
      const { filled } = data;
      fields.forEach((el, i) => {
        el.textContent = filled.fields[String(i)] ?? '';
      });
      // Extra items get extra rows, for this invoice only.
      const tbody = root.querySelector('tbody');
      const lastRow = tbody?.lastElementChild;
      while (tbody && lastRow && tbody.children.length < filled.rows.length) tbody.appendChild(lastRow.cloneNode(true));
      filled.rows.forEach((row, r) => {
        [...(tbody?.children[r]?.children ?? [])].forEach((cell, c) => {
          cell.textContent = row[c] ?? '';
        });
      });
      resize();
      const sum = filled.amounts.reduce((a, b) => a + b, 0);
      const warnings = [
        filled.total !== null && filled.amounts.length && Math.abs(sum - filled.total) > 0.01
          ? `The items add up to ${sum.toLocaleString()} but the paper says ${filled.total.toLocaleString()}.`
          : '',
        filled.unsure.length ? `Please check: ${filled.unsure.join(', ')}.` : '',
      ].join(' ');
      // The total on the paper wins; otherwise add up the items. The owner confirms it before saving.
      const total = filled.total ?? (filled.amounts.length ? sum : null);
      window.dispatchEvent(new CustomEvent('invoice-total', { detail: total === null ? '' : String(total) }));
      setMessage(`Filled. Check every detail, then tap Finish and Save Invoice to print. ${warnings}`);
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  return (
    <main className='mx-auto max-w-4xl space-y-4 p-4'>
      <Link href='/copy' className='text-sm font-medium text-blue-600'>&larr; My invoice</Link>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Create New Invoice</h1>
        {sheet && manual && <p className='mt-2 text-sm text-slate-600'>Tap any line or box on the invoice and type.</p>}
        {sheet && !manual && (
          <label className={`${ui.primary} mt-4 block text-center ${busy ? 'opacity-60' : 'cursor-pointer'}`}>
            {busy ? 'Working...' : 'Upload details'}
            <input type='file' accept='image/jpeg,image/png,application/pdf' className='hidden' disabled={busy} onChange={(e) => void choose(e)} />
          </label>
        )}
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
      {sheet && (
        <>
          <div className='relative'>
          <iframe
            ref={frame}
            title='New invoice'
            sandbox='allow-same-origin allow-modals'
            srcDoc={buildDocument(sheet)}
            onLoad={() => {
              resize();
              frame.current?.contentDocument?.addEventListener('input', resize);
              frame.current?.contentWindow?.addEventListener('resize', resize);
            }}
            className='w-full rounded-xl border-0'
          />
          {spot && !busy && (
            <button
              type='button'
              style={spot}
              onClick={() => setSigning(true)}
              aria-label={customer ? 'Change customer signature' : 'Upload customer signature'}
              title={customer ? 'Change customer signature' : 'Upload customer signature'}
              // It looks small, so a see-through area around it makes it easy to tap.
              className='absolute flex -translate-y-1/2 items-center gap-[0.2em] whitespace-nowrap leading-none before:absolute before:-inset-3'
            >
              <svg aria-hidden='true' viewBox='0 0 24 24' width='1em' height='1em' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'>
                <path d='M12 16V4M6 10l6-6 6 6M4 20h16' />
              </svg>
              {customer ? 'Change' : 'Upload'}
            </button>
          )}
          </div>
          {!spot && (
            <button type='button' className={`${ui.secondary} w-full`} disabled={busy} onClick={() => setSigning(true)}>
              {customer ? 'Change customer signature' : 'Add customer signature'}
            </button>
          )}
          {signing && <CustomerSignature current={customer} onChange={sign} onClose={() => setSigning(false)} />}
        </>
      )}
    </main>
  );
}
