'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ui } from '@/components/ui';
import { MAX_UPLOAD_BYTES } from '@/lib/files';
import { shrinkImage } from '@/lib/shrink-image';
import { emptyDraft, normalizeDraft } from '@/lib/invoice/invoice-data';
import type { InvoiceDraft, Party, TemplateDoc } from '@/lib/invoice/types';
import { Review } from './review';

const ALLOWED = ['jpg', 'jpeg', 'png', 'pdf'];

type Start = { draft: InvoiceDraft; notice: string | null; sourcePath: string | null };
type Payload = { ok?: boolean; draft?: unknown; message?: string; error?: string; path?: string };

function localToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Step one: choose how to fill the invoice. The saved template is never changed here.
export function NewInvoice({ template, business }: { template: TemplateDoc; business: Party }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'reading'>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [start, setStart] = useState<Start | null>(null);

  if (start) {
    return (
      <Review
        template={template}
        business={business}
        initial={start.draft}
        notice={start.notice}
        sourcePath={start.sourcePath}
        onStartOver={() => {
          setStart(null);
          setFile(null);
          setPhase('idle');
          setProgress(0);
        }}
      />
    );
  }

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    const ext = picked.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED.includes(ext)) {
      setError('Please choose a JPG, JPEG, PNG or PDF file.');
      return;
    }
    const ready = await shrinkImage(picked).catch(() => picked);
    if (ready.size === 0 || ready.size > MAX_UPLOAD_BYTES) {
      setError(ext === 'pdf' ? 'PDF files must be 4 MB or smaller.' : 'This image could not be made small enough. Try another.');
      return;
    }
    setError(null);
    setProgress(0);
    setFile(ready);
  }

  function manual(notice: string | null, sourcePath: string | null) {
    setStart({ draft: emptyDraft('NGN', localToday()), notice, sourcePath });
  }

  function extract() {
    if (!file) return;
    setPhase('uploading');
    setError(null);
    setProgress(0);
    const body = new FormData();
    body.append('file', file);
    const request = new XMLHttpRequest();
    request.open('POST', '/api/invoices/extract');
    request.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    request.upload.onload = () => setPhase('reading');
    request.onerror = () => {
      setPhase('idle');
      setError('The upload failed. Check your connection and try again.');
    };
    request.onload = () => {
      let payload: Payload = {};
      try {
        payload = JSON.parse(request.responseText) as Payload;
      } catch {
        // fall through to the generic error
      }
      const path = typeof payload.path === 'string' ? payload.path : null;
      if (request.status === 200 && payload.ok) {
        const draft = normalizeDraft(payload.draft, localToday());
        if (draft) {
          setStart({ draft, notice: null, sourcePath: path });
          return;
        }
      }
      if (request.status === 200 && payload.ok === false) {
        setPhase('idle');
        manual(payload.message ?? 'We could not read this file. You can enter the details by hand.', path);
        return;
      }
      setPhase('idle');
      setError(payload.error ?? 'Something went wrong. Please try again.');
    };
    request.send(body);
  }

  const busy = phase !== 'idle';

  return (
    <main className='mx-auto max-w-xl space-y-5 p-6'>
      <header>
        <Link href='/dashboard' className='text-sm font-medium text-blue-600'>&larr; Dashboard</Link>
        <h1 className='mt-2 text-2xl font-semibold'>Create New Invoice</h1>
        <p className='mt-1 text-sm text-slate-600'>
          Your saved design is used automatically. Only the transaction details are read from the file.
        </p>
      </header>

      <section className={`${ui.card} space-y-4`}>
        <h2 className='font-semibold'>Upload an existing invoice</h2>
        <input
          ref={inputRef}
          type='file'
          accept='.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf'
          onChange={choose}
          className='hidden'
        />
        {!file ? (
          <button
            type='button'
            onClick={() => inputRef.current?.click()}
            className='flex w-full flex-col items-center gap-1 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 px-4 py-8 text-sm text-slate-700 hover:bg-blue-50'
          >
            <span className='font-semibold'>Choose a PDF, JPG or PNG</span>
            <span className='text-xs text-slate-500'>PDFs up to 4 MB</span>
          </button>
        ) : (
          <div className='rounded-xl border border-slate-200 p-4'>
            <div className='flex items-center justify-between gap-3'>
              <div className='min-w-0'>
                <p className='truncate text-sm font-medium'>{file.name}</p>
                <p className='text-xs text-slate-500'>{formatSize(file.size)}</p>
              </div>
              <button
                type='button'
                disabled={busy}
                onClick={() => inputRef.current?.click()}
                className='shrink-0 text-sm font-medium text-blue-600 disabled:opacity-50'
              >
                Replace
              </button>
            </div>
            {busy && (
              <div className='mt-3'>
                <div className='h-2 overflow-hidden rounded-full bg-slate-100' role='progressbar' aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
                  <div className='h-full bg-blue-600 transition-all' style={{ width: `${progress}%` }} />
                </div>
                <p className='mt-1 text-xs text-slate-500'>
                  {phase === 'uploading' ? `${progress}% uploaded` : 'Reading the invoice details. This can take a minute.'}
                </p>
              </div>
            )}
          </div>
        )}
        {error && <p className={ui.error} role='alert'>{error}</p>}
        <button type='button' onClick={extract} disabled={!file || busy} className={ui.primary}>
          {busy ? 'Working...' : 'Extract details'}
        </button>
      </section>

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Or enter the details yourself</h2>
        <button type='button' disabled={busy} onClick={() => manual(null, null)} className={ui.secondary}>
          Start a blank invoice
        </button>
      </section>
    </main>
  );
}
