'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ui } from '@/components/ui';
import { MAX_UPLOAD_BYTES } from '@/lib/files';
import { shrinkImage } from '@/lib/shrink-image';

const ALLOWED = ['jpg', 'jpeg', 'png', 'pdf'];

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// There is deliberately no skip option: a first invoice is required to build the template.
export function Uploader() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Stays true while the next page (which reads the invoice with AI) is loading.
  const [navigating, startNavigation] = useTransition();
  const busy = uploading || navigating;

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

  function upload() {
    if (!file) return;
    setUploading(true);
    setError(null);
    setProgress(0);

    const body = new FormData();
    body.append('file', file);
    const request = new XMLHttpRequest();
    request.open('POST', '/api/uploads/sample');
    request.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    request.onerror = () => {
      setUploading(false);
      setError('The upload failed. Check your connection and try again.');
    };
    request.onload = () => {
      setUploading(false);
      let payload: { path?: string; error?: string } = {};
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        // fall through to the generic error
      }
      if (request.status === 200 && payload.path) {
        setProgress(100);
        const next = `/designer?sample=${encodeURIComponent(payload.path)}`;
        startNavigation(() => router.push(next));
        return;
      }
      setError(payload.error ?? 'The upload failed. Please try again.');
    };
    request.send(body);
  }

  return (
    <div className='mt-5 space-y-4'>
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
          <span className='font-semibold'>Upload Previous Invoice <span className='text-red-600'>*</span></span>
          <span className='text-xs text-slate-500'>PDF, JPG or PNG, PDFs up to 4 MB</span>
          <span className='mt-3 rounded-lg border border-blue-200 bg-white px-4 py-1.5 font-medium text-blue-600'>
            Choose File
          </span>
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
          {(busy || progress > 0) && (
            <div className='mt-3'>
              <div
                className='h-2 overflow-hidden rounded-full bg-slate-100'
                role='progressbar'
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <div className='h-full bg-blue-600 transition-all' style={{ width: `${progress}%` }} />
              </div>
              <p className='mt-1 text-xs text-slate-500'>
                {navigating ? 'Reading your invoice design. This can take up to a minute, please wait.' : `${progress}% uploaded`}
              </p>
            </div>
          )}
        </div>
      )}

      <p className={ui.notice}>Required to create your invoice template.</p>
      {error && <p className={ui.error} role='alert'>{error}</p>}

      <button type='button' onClick={upload} disabled={!file || busy} className={ui.primary}>
        {uploading ? 'Uploading...' : navigating ? 'Reading your invoice...' : 'Continue'}
      </button>
    </div>
  );
}
