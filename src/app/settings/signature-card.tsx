'use client';

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from 'react';
import { ui } from '@/components/ui';
import { removeBackground } from '@/lib/exact/signature';

// Cleaned on the phone, so the original photo is never uploaded.
async function clean(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const box = removeBackground(pixels.data, canvas.width, canvas.height);
  if (!box) throw new Error('no signature');
  context.putImageData(pixels, 0, 0);
  const fit = Math.min(1, 480 / box.width, 200 / box.height);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(box.width * fit));
  out.height = Math.max(1, Math.round(box.height * fit));
  out.getContext('2d')!.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

export function SignatureCard() {
  const [saved, setSaved] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/signature')
      .then((res) => res.json())
      .then((data: { signature?: string | null }) => {
        if (data.signature) setSaved(`data:image/png;base64,${data.signature}`);
      })
      .catch(() => setMessage('We could not load your signature. Please reload.'));
  }, []);

  async function choose(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setMessage('');
    try {
      setDraft(await clean(file));
    } catch {
      setMessage('No clear signature found. Sign in dark ink on plain white paper, and take a close photo.');
    }
  }

  async function send(method: 'POST' | 'DELETE') {
    setBusy(true);
    setMessage('');
    try {
      const body = method === 'POST' && draft ? await (await fetch(draft)).blob() : undefined;
      const res = await fetch('/api/signature', { method, body });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!data.ok) throw new Error(data.message);
      setSaved(method === 'POST' ? draft : null);
      setDraft(null);
      setMessage(method === 'POST' ? 'Signature saved.' : 'Signature removed.');
    } catch (error) {
      setMessage(error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.');
    }
    setBusy(false);
  }

  const shown = draft ?? saved;
  return (
    <section className={`${ui.card} space-y-3`}>
      <h2 className='font-semibold'>Your signature</h2>
      <p className='text-xs text-slate-500'>
        Only upload a signature you are authorised to use. Anyone who scans a signed invoice can see it, and removing it here does not remove it from invoices already saved.
      </p>
      {shown && <img src={shown} alt='Your signature' className='mx-auto max-h-32 rounded-lg border border-dashed border-slate-300 p-2' />}
      <label className={`${ui.secondary} block cursor-pointer text-center`}>
        {shown ? 'Choose another photo' : 'Upload signature photo'}
        <input type='file' accept='image/*' className='hidden' disabled={busy} onChange={(e) => void choose(e)} />
      </label>
      {draft && <button type='button' className={`${ui.primary} w-full`} disabled={busy} onClick={() => void send('POST')}>Save signature</button>}
      {saved && !draft && <button type='button' className={`${ui.secondary} w-full`} disabled={busy} onClick={() => void send('DELETE')}>Remove signature</button>}
      {message && <p className={ui.notice} role='status'>{message}</p>}
    </section>
  );
}
