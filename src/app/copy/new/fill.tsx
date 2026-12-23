'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import type { Filled } from '@/lib/exact/fill';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { shrinkImage } from '@/lib/shrink-image';

export function NewInvoice({ manual }: { manual: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
    if (doc && frame.current) frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
  }

  const fieldsOf = (root: Element) =>
    [...root.querySelectorAll('[contenteditable]:not([data-keep])')].filter((el) => !el.closest('tbody'));

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    const root = wrap();
    if (!picked || !root || !sheet) return;
    root.innerHTML = sheet; // start each upload from the blank form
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
      setMessage(`Filled. Check every detail before printing. ${warnings}`);
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  function print() {
    const html = wrap()?.innerHTML;
    const view = html ? window.open('', '_blank') : null;
    if (!html || !view) return;
    view.document.write(buildDocument(html));
    view.document.close();
    void view.document.fonts.ready.then(() => view.print());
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
          <button type='button' className={ui.primary} disabled={busy} onClick={print}>Print / Save PDF</button>
          <iframe
            ref={frame}
            title='New invoice'
            sandbox='allow-same-origin allow-modals'
            srcDoc={buildDocument(sheet)}
            onLoad={() => {
              resize();
              frame.current?.contentDocument?.addEventListener('input', resize);
            }}
            className='w-full rounded-xl border-0'
          />
        </>
      )}
    </main>
  );
}
