'use client';

import { useRef } from 'react';
import { ui } from '@/components/ui';

export function SavedSheet({ html }: { html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const resize = () => {
    const doc = frame.current?.contentDocument;
    if (doc && frame.current) frame.current.style.height = `${doc.body.scrollHeight + 8}px`;
  };
  function print() {
    const view = window.open('', '_blank');
    if (!view) return frame.current?.contentWindow?.print();
    view.document.write(html);
    view.document.close();
    void view.document.fonts.ready.then(() => view.print());
  }
  return (
    <>
      <button type='button' className={ui.primary} onClick={print}>Print / Save PDF</button>
      <iframe ref={frame} title='Saved invoice' sandbox='allow-same-origin allow-modals' srcDoc={html} onLoad={resize} className='w-full rounded-xl border-0' />
    </>
  );
}
