'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { ui } from '@/components/ui';
import { cleanSignature } from '@/lib/exact/clean-signature';

type Props = {
  title: string;
  note: string;
  current: string | null;
  onChange: (signature: string | null) => void;
  onClose: () => void;
  onUseSaved?: () => void;
};

export function SignatureSheet({ title, note, current, onChange, onClose, onUseSaved }: Props) {
  const pad = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const [message, setMessage] = useState('');

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget;
    const box = canvas.getBoundingClientRect();
    return [((event.clientX - box.left) * canvas.width) / box.width, ((event.clientY - box.top) * canvas.height) / box.height] as const;
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const context = event.currentTarget.getContext('2d')!;
    context.strokeStyle = '#14206b';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(...point(event));
    drawing.current = true;
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const context = event.currentTarget.getContext('2d')!;
    context.lineTo(...point(event));
    context.stroke();
    setDrawn(true);
  }

  function erase() {
    pad.current?.getContext('2d')?.clearRect(0, 0, pad.current.width, pad.current.height);
    setDrawn(false);
    setMessage('');
  }

  async function use(source: Blob | HTMLCanvasElement) {
    try {
      onChange(await cleanSignature(source));
      onClose();
    } catch {
      setMessage('No clear signature found. Please try again.');
    }
  }

  return (
    <div className='fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center' role='dialog' aria-label={title}>
      <div className='max-h-full w-full max-w-md space-y-3 overflow-y-auto rounded-t-2xl bg-white p-4 sm:rounded-2xl'>
        <h2 className='font-semibold'>{title}</h2>
        <p className='text-xs text-slate-500'>{note}</p>
        {current && <img src={current} alt='Current signature' className='mx-auto max-h-20' />}
        {onUseSaved && <button type='button' className={`${ui.primary} w-full`} onClick={() => { onUseSaved(); onClose(); }}>Use my saved signature</button>}
        <p className='text-sm font-medium'>Sign here with a finger</p>
        <canvas
          ref={pad}
          width={800}
          height={320}
          className='w-full touch-none rounded-lg border-2 border-dashed border-slate-300'
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
        />
        <div className='flex gap-3'>
          <button type='button' className={`${ui.secondary} flex-1`} onClick={erase}>Clear</button>
          <button type='button' className={`${ui.primary} flex-1`} disabled={!drawn} onClick={() => pad.current && void use(pad.current)}>Use this signature</button>
        </div>
        <label className={`${ui.secondary} block cursor-pointer text-center`}>
          Upload a photo instead
          <input
            type='file'
            accept='image/*'
            className='hidden'
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void use(file);
            }}
          />
        </label>
        {current && <button type='button' className={`${ui.secondary} w-full`} onClick={() => { onChange(null); onClose(); }}>Remove signature</button>}
        <button type='button' className='w-full text-sm font-medium text-slate-600' onClick={onClose}>Cancel</button>
        {message && <p className={ui.notice} role='status'>{message}</p>}
      </div>
    </div>
  );
}
