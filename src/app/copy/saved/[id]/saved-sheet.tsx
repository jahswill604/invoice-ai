'use client';

import { useRef } from 'react';
import { ui } from '@/components/ui';
import { printInvoice } from '@/lib/exact/print';

export function SavedSheet({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const resize = () => {
    const doc = frame.current?.contentDocument;
    if (doc && frame.current) frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
  };
  return (
    <>
      <button type='button' className={ui.primary} onClick={() => printInvoice(html, frame.current)}>Print / Save PDF</button>
      <iframe ref={frame} title='Saved invoice' sandbox='allow-same-origin allow-modals' srcDoc={html} onLoad={resize} className='w-full rounded-xl border-0' />
    </>
  );
}
