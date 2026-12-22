'use client';

import Link from 'next/link';
import { useRef, useState, useSyncExternalStore } from 'react';
import { ui } from '@/components/ui';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { shrinkImage } from '@/lib/shrink-image';

const noSubscribe = () => () => {};

export function ExactCopy({ storageKey }: { storageKey: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  // The last copy made on this phone or computer. It is null while the server renders.
  const stored = useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [made, setMade] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const sheet = made ?? (stored ? cleanSheet(stored) : null);

  function save(html: string) {
    try {
      localStorage.setItem(storageKey, html);
    } catch {
      // Saving is a convenience only.
    }
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    setBusy(true);
    setMessage('Copying your invoice and checking it. This can take a few minutes.');
    try {
      const body = new FormData();
      body.append('file', await shrinkImage(picked).catch(() => picked));
      const res = await fetch('/api/design/exact', { method: 'POST', body });
      const data = (await res.json()) as { ok: boolean; sheet?: string; checked?: boolean; message?: string };
      if (data.ok && data.sheet) {
        setMade(data.sheet);
        save(data.sheet);
        setMessage(
          data.checked
            ? 'Checked against your file. Please still compare the phone numbers and address.'
            : 'The second check did not finish, so compare every line with your paper invoice.',
        );
      } else {
        setMessage(data.message ?? 'Something went wrong. Please try again.');
      }
    } catch {
      setMessage('The upload failed. Check your connection and try again.');
    }
    setBusy(false);
  }

  const current = () => frame.current?.contentDocument?.querySelector('main') ?? null;

  function onLoad() {
    const doc = frame.current?.contentDocument;
    if (!doc || !frame.current) return;
    const resize = () => {
      if (frame.current) frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
    };
    resize();
    void doc.fonts.ready.then(resize);
    doc.addEventListener('input', () => {
      resize();
      const main = current();
      if (main) save(main.outerHTML);
    });
  }

  function clear() {
    const main = current();
    if (!main) return;
    main.querySelectorAll('.editable-line, .editable-cell, [aria-label="Total Amount"]').forEach((el) => {
      el.textContent = '';
    });
    save(main.outerHTML);
  }

  function print() {
    const main = current();
    if (!main) return;
    const view = window.open('', '_blank');
    if (!view) {
      frame.current?.contentWindow?.print();
      return;
    }
    view.document.write(buildDocument(main.outerHTML));
    view.document.close();
    void view.document.fonts.ready.then(() => view.print());
  }

  return (
    <main className='mx-auto max-w-4xl space-y-4 p-4'>
      <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
      <div className={ui.card}>
        <h1 className='text-xl font-semibold'>Exact copy of your invoice</h1>
        <p className='mt-1 text-sm text-slate-600'>Upload a photo or PDF. Then tap any line or box and type.</p>
        <label className={`${ui.primary} mt-4 block text-center ${busy ? 'opacity-60' : 'cursor-pointer'}`}>
          {busy ? 'Working...' : sheet ? 'Upload a different invoice' : 'Upload invoice'}
          <input type='file' accept='image/jpeg,image/png,application/pdf' className='hidden' disabled={busy} onChange={choose} />
        </label>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
      {sheet && (
        <>
          <div className='flex gap-3'>
            <button type='button' className={ui.secondary} onClick={clear}>Clear fields</button>
            <button type='button' className={ui.primary} onClick={print}>Print / Save PDF</button>
          </div>
          <iframe
            ref={frame}
            title='Your invoice'
            sandbox='allow-same-origin allow-modals'
            srcDoc={buildDocument(sheet)}
            onLoad={onLoad}
            className='w-full rounded-xl border-0'
          />
        </>
      )}
    </main>
  );
}
