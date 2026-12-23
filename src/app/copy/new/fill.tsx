'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import type { Filled } from '@/lib/exact/fill';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { signSlots, type Slot } from '@/lib/exact/sign-lines';
import { isTotalField, readTotal, sumItems, writeTotal } from '@/lib/exact/total';
import { shrinkImage } from '@/lib/shrink-image';
import { SignatureSheet } from './customer-signature';

const NOTES = {
  customer: "Add it only with the customer's permission. Anyone who scans this invoice's QR code will see it.",
  own: "Only use a signature you are authorised to use. Anyone who scans this invoice's QR code will see it.",
  official: '',
};
type Signatures = Record<string, { src: string; saved: boolean } | null>;

export function NewInvoice({ manual }: { manual: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [sheet, setSheet] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [signatures, setSignatures] = useState<Signatures>({});
  const [signing, setSigning] = useState<Slot | null>(null);
  const [spots, setSpots] = useState<Record<string, React.CSSProperties>>({});
  const [saved, setSaved] = useState<string | null>(null);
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

  // The signature kept in Business Settings, offered when signing as manager.
  useEffect(() => {
    fetch('/api/signature')
      .then((res) => res.json())
      .then((data: { signature?: string | null }) => setSaved(data.signature ? `data:image/png;base64,${data.signature}` : null))
      .catch(() => setSaved(null));
  }, []);

  const wrap = () => frame.current?.contentDocument?.querySelector('.wrap') ?? null;

  function resize() {
    const doc = frame.current?.contentDocument;
    if (!doc || !frame.current) return;
    frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
    placeButton();
  }

  const slots = sheet ? signSlots(sheet) : [];
  // Numbered the same way as signSlots. A form with no line of that sort has none.
  const signLine = (key: string) =>
    [...(wrap()?.querySelectorAll('[aria-label]') ?? [])].filter((el) => /\bsign(s|ed|ature|atory)?\b/i.test(el.getAttribute('aria-label') ?? ''))[
      /^\d+$/.test(key) ? Number(key) : -1
    ];

  // The buttons sit over the invoice beside the words under each line, in the same lettering. They never print.
  function placeButton() {
    const next: Record<string, React.CSSProperties> = {};
    for (const { key } of slots) {
      const line = signLine(key);
      if (!line) continue;
      // Measure the words themselves, as their box is usually much wider than the text.
      const label = line.nextElementSibling ?? line;
      const words = line.ownerDocument.createRange();
      words.selectNodeContents(label);
      const box = words.getBoundingClientRect();
      const look = line.ownerDocument.defaultView!.getComputedStyle(label);
      // Each sits on the inner side of its words, where there is room.
      const onLeft = box.left + box.width / 2 < line.ownerDocument.documentElement.clientWidth / 2;
      next[key] = {
        top: box.top + box.height / 2,
        left: onLeft ? box.right + 3 : box.left - 3,
        transform: onLeft ? 'translateY(-50%)' : 'translate(-100%, -50%)',
        fontFamily: look.fontFamily,
        fontSize: look.fontSize,
        fontWeight: look.fontWeight,
        color: look.color,
      };
    }
    setSpots(next);
  }

  // Preview only. The signatures are added for real when saving.
  function sign({ key, name }: Slot, src: string | null, fromSettings = false) {
    const root = wrap();
    const value = src ? { src, saved: fromSettings } : null;
    setSignatures((now) => ({ ...now, [key]: value }));
    window.dispatchEvent(new CustomEvent('invoice-signature', { detail: { key, value } }));
    if (!root) return;
    root.querySelector(`img[data-preview="${key}"]`)?.remove();
    if (!src) return resize();
    const img = root.ownerDocument.createElement('img');
    img.dataset.preview = key;
    img.alt = name;
    img.onload = resize;
    img.src = src;
    img.style.cssText = 'display:block;width:100%;height:6cqw;object-fit:contain';
    const line = signLine(key);
    if (line) line.prepend(img);
    else root.querySelector('main')?.append(img);
  }

  const fieldsOf = (root: Element) =>
    [...root.querySelectorAll('[contenteditable]:not([data-keep])')].filter((el) => !el.closest('tbody'));

  // A total typed in the box below the invoice is put on the invoice, in numbers and words.
  useEffect(() => {
    const typed = (event: Event) => {
      const root = wrap();
      if (!root) return;
      writeTotal(fieldsOf(root), (event as CustomEvent<number | null>).detail);
      resize();
    };
    window.addEventListener('invoice-total-typed', typed);
    return () => window.removeEventListener('invoice-total-typed', typed);
  });

  // An item amount or a total typed on the invoice updates the total, the words and the box below.
  function typedOnSheet(event: Event) {
    const root = wrap();
    const target = event.target as Element;
    const added = sumItems(target);
    if (root && (added !== undefined || isTotalField(target))) {
      const fields = fieldsOf(root);
      const amount = added !== undefined ? added : readTotal(fields);
      writeTotal(fields, amount, target);
      window.dispatchEvent(new CustomEvent('invoice-total', { detail: amount === null ? '' : String(amount) }));
    }
    resize();
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    const root = wrap();
    if (!picked || !root || !sheet) return;
    root.innerHTML = sheet; // start each upload from the blank form
    // The customer signs for the details they can see, so new details need a new signature.
    // The business's own signatures stay, and are put back once the details are in.
    const customers = slots.filter((s) => s.kind === 'customer');
    const hadCustomer = customers.some((s) => signatures[s.key]);
    customers.forEach((s) => sign(s, null));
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
      // The added-up items win over the total written on the paper. The owner checks before saving.
      const sum = filled.amounts.reduce((a, b) => a + b, 0);
      const total = filled.amounts.length ? sum : filled.total;
      const differs = filled.total !== null && filled.amounts.length > 0 && Math.abs(sum - filled.total) > 0.01;
      if (total !== null) writeTotal(fields, total);
      let advice = '';
      if (differs) {
        const box = fields.some(isTotalField);
        advice = `The items add up to ${sum.toLocaleString()} but the paper says ${filled.total!.toLocaleString()}. I used ${sum.toLocaleString()}${box ? '' : '; please correct the total on the invoice'}. Check the item amounts.`;
      }
      window.dispatchEvent(new CustomEvent('invoice-total', { detail: total === null ? '' : String(total) }));
      const warnings = [
        advice,
        filled.unsure.length ? `Please check: ${filled.unsure.join(', ')}.` : '',
        hadCustomer ? "The customer's signature was removed. Ask them to sign after checking the details." : '',
      ].join(' ');
      setMessage(`Filled. Check every detail, then tap Finish and Save Invoice to print. ${warnings}`);
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.');
    }
    for (const s of slots) {
      const kept = s.kind === 'own' ? signatures[s.key] : null;
      if (kept) sign(s, kept.src, kept.saved);
    }
    resize();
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
            // allow-scripts lets iPhone Safari pass typing to the app. The page's own security rule still blocks scripts.
            sandbox='allow-same-origin allow-modals allow-scripts'
            srcDoc={buildDocument(sheet)}
            onLoad={() => {
              resize();
              frame.current?.contentDocument?.addEventListener('input', typedOnSheet);
              frame.current?.contentWindow?.addEventListener('resize', resize);
            }}
            className='w-full rounded-xl border-0'
          />
          {!busy && slots.map((slot) => spots[slot.key] && (
            <button
              key={slot.key}
              type='button'
              style={spots[slot.key]}
              onClick={() => setSigning(slot)}
              aria-label={`${signatures[slot.key] ? 'Change' : 'Upload'} ${slot.name}`}
              // It looks small, so a see-through area around it makes it easy to tap.
              className='absolute flex items-center gap-[0.2em] whitespace-nowrap leading-none before:absolute before:-inset-3'
            >
              <svg aria-hidden='true' viewBox='0 0 24 24' width='1em' height='1em' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'>
                <path d='M12 16V4M6 10l6-6 6 6M4 20h16' />
              </svg>
              {signatures[slot.key] ? 'Change' : 'Upload'}
            </button>
          ))}
          </div>
          {slots.map((slot) => !spots[slot.key] && (
            <button key={slot.key} type='button' className={`${ui.secondary} w-full`} disabled={busy} onClick={() => setSigning(slot)}>
              {signatures[slot.key] ? 'Change' : 'Add'} {slot.name}
            </button>
          ))}
          {signing && (
            <SignatureSheet
              title={signing.name}
              note={NOTES[signing.kind]}
              current={signatures[signing.key]?.src ?? null}
              onChange={(src) => sign(signing, src)}
              onUseSaved={signing.kind === 'own' && saved ? () => sign(signing, saved, true) : undefined}
              onClose={() => setSigning(null)}
            />
          )}
        </>
      )}
    </main>
  );
}
