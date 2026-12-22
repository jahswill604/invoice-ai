'use client';

import Link from 'next/link';
import { useRef, useState, useSyncExternalStore } from 'react';
import { ui } from '@/components/ui';
import { buildDocument, cleanSheet } from '@/lib/exact/sheet';
import { shrinkImage } from '@/lib/shrink-image';

const noSubscribe = () => () => {};

export function ExactCopy({ storageKey }: { storageKey: string }) {
  const key = `${storageKey}:v2`;
  const frame = useRef<HTMLIFrameElement>(null);
  const stored = useSyncExternalStore(
    noSubscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const [made, setMade] = useState<string | null>(null);
  const [last, setLast] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const sheet = made ?? (stored ? cleanSheet(stored) : null);

  const wrap = () => frame.current?.contentDocument?.querySelector('.wrap') ?? null;

  function save() {
    const html = wrap()?.innerHTML;
    if (!html) return;
    try {
      localStorage.setItem(key, html);
    } catch {
      // Saving is a convenience only.
    }
  }

  async function send(picked: File) {
    setLast(picked);
    setBusy(true);
    setMessage('Copying your invoice. This stops after 3 minutes at most.');
    try {
      const body = new FormData();
      body.append('file', await shrinkImage(picked).catch(() => picked));
      const res = await fetch('/api/design/exact', { method: 'POST', body, signal: AbortSignal.timeout(180_000) });
      const data = (await res.json()) as { ok: boolean; sheet?: string; tokens?: number; model?: string; message?: string };
      if (data.ok && data.sheet) {
        setMade(data.sheet);
        try {
          localStorage.setItem(key, data.sheet);
        } catch {
          // Saving is a convenience only.
        }
        setLast(null);
        setMessage(`Done with ${data.model} (${data.tokens ?? 0} AI tokens). Compare every word and number with your paper.`);
      } else {
        setMessage(data.message ?? 'Something went wrong. Please try again.');
      }
    } catch {
      setMessage('This took too long or the connection failed. Please try again.');
    }
    setBusy(false);
  }

  function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (picked) void send(picked);
  }

  function onLoad() {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const resize = () => {
      if (frame.current) frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
    };
    resize();
    void doc.fonts.ready.then(resize);
    doc.addEventListener('input', () => {
      resize();
      save();
    });
  }

  function clear() {
    wrap()
      ?.querySelectorAll('[contenteditable]:not([data-keep])')
      .forEach((el) => {
        el.textContent = '';
      });
    save();
    setMessage('Entered details have been cleared.');
  }

  function print() {
    const html = wrap()?.innerHTML;
    if (!html) return;
    const view = window.open('', '_blank');
    if (!view) {
      frame.current?.contentWindow?.print();
      return;
    }
    view.document.write(buildDocument(html));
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
        {last && !busy && (
          <button type='button' className={`${ui.secondary} mt-3`} onClick={() => void send(last)}>Try again</button>
        )}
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
