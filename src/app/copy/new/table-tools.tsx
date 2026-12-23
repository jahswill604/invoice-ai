'use client';

import { useEffect, useRef, useState } from 'react';
import { ui } from '@/components/ui';
import { addColumn, addRow, columnOf, removeColumn, removeRow } from '@/lib/exact/table';
import { sumItems } from '@/lib/exact/total';

// Rows and columns buttons. Shown only when the owner has switched them on.
export function TableTools() {
  const [on, setOn] = useState(false);
  const [signed, setSigned] = useState<Record<string, boolean>>({});
  const [message, setMessage] = useState('');
  const picked = useRef<HTMLTableCellElement | null>(null);

  const invoice = () => document.querySelector<HTMLIFrameElement>('iframe[title="New invoice"]');

  useEffect(() => {
    fetch('/api/settings/rows-columns')
      .then((res) => res.json())
      .then((data: { on?: boolean }) => setOn(data.on === true))
      .catch(() => setOn(false));
    const onSigned = (event: Event) => {
      const { key, value } = (event as CustomEvent<{ key: string; value: unknown }>).detail;
      setSigned((now) => ({ ...now, [key]: Boolean(value) }));
    };
    window.addEventListener('invoice-signature', onSigned);
    return () => window.removeEventListener('invoice-signature', onSigned);
  }, []);

  // Remembers the last item box or heading tapped on the invoice.
  useEffect(() => {
    if (!on) return;
    const remember = (event: Event) => {
      const cell = (event.target as Element).closest?.('td, th');
      if (cell) picked.current = cell as HTMLTableCellElement;
    };
    let doc: Document | null | undefined;
    // The invoice can appear after this component, so look until it is there.
    const timer = window.setInterval(() => {
      if (!invoice()?.contentDocument?.querySelector('table')) return;
      doc = invoice()?.contentDocument;
      doc?.addEventListener('focusin', remember);
      window.clearInterval(timer);
    }, 300);
    return () => {
      window.clearInterval(timer);
      doc?.removeEventListener('focusin', remember);
    };
  }, [on]);

  function change(action: 'add-row' | 'remove-row' | 'add-column' | 'remove-column') {
    const frame = invoice();
    const root = frame?.contentDocument?.querySelector('.wrap');
    const cell = picked.current?.isConnected ? picked.current : null;
    const table = cell?.closest('table') ?? root?.querySelector('tbody')?.closest('table');
    const body = table?.tBodies[0];
    if (!frame || !table || !body) return;
    const row = cell && cell.parentElement?.parentElement === body ? (cell.parentElement as HTMLTableRowElement) : null;
    setMessage('');
    if (action === 'add-row') addRow(body, row);
    if (action === 'remove-row') {
      if (!removeRow(body, row)) return setMessage('The last row has to stay.');
      picked.current = null;
    }
    if (action === 'add-column' || action === 'remove-column') {
      if (!cell) return setMessage('First tap a box in the column you mean.');
      const at = columnOf(cell);
      if (action === 'add-column') addColumn(table, at + cell.colSpan);
      else {
        const item = body.rows[0]?.cells[at];
        if (cell.colSpan > 1 || (item && sumItems(item) !== undefined)) return setMessage('The amount column and grouped headings cannot be removed.');
        if (!removeColumn(table, at)) return;
        picked.current = null;
      }
    }
    // Adds the amounts up again, so the total and the words stay right.
    const amount = Array.from(body.querySelectorAll('td')).find((td) => sumItems(td) !== undefined);
    if (action === 'remove-row' && amount && sumItems(amount) !== null) amount.dispatchEvent(new Event('input', { bubbles: true }));
    frame.contentWindow?.dispatchEvent(new Event('resize'));
  }

  if (!on || Object.values(signed).some(Boolean)) return null;
  return (
    <div className='mx-auto max-w-4xl px-4 pb-4'>
      <div className={ui.card}>
        <p className='text-sm text-slate-600'>Tap a box on the invoice, then choose. Uploading details again resets columns.</p>
        <div className='mt-2 grid grid-cols-2 gap-2'>
          <button type='button' className={ui.secondary} onClick={() => change('add-row')}>Add row</button>
          <button type='button' className={ui.secondary} onClick={() => change('remove-row')}>Remove row</button>
          <button type='button' className={ui.secondary} onClick={() => change('add-column')}>Add column</button>
          <button type='button' className={ui.secondary} onClick={() => change('remove-column')}>Remove column</button>
        </div>
        {message && <p className={`${ui.notice} mt-3`} role='status'>{message}</p>}
      </div>
    </div>
  );
}
