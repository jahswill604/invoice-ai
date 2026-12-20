'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { PagePreview } from '@/components/page-preview';
import { ui } from '@/components/ui';
import { ensureTotals, findDiscrepancies } from '@/lib/invoice/calc';
import { reindexFlags } from '@/lib/invoice/flags';
import { blankItem, buildInvoiceData } from '@/lib/invoice/invoice-data';
import { layoutInvoice } from '@/lib/invoice/layout';
import type { InvoiceDraft, LineItem, MoneyMode, Party, TableElement, TemplateDoc } from '@/lib/invoice/types';
import { uuid } from '@/lib/invoice/util';
import { saveInvoiceAction } from './actions';

function Field(props: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  flagged?: boolean;
  type?: string;
  multiline?: boolean;
  decimal?: boolean;
  readOnly?: boolean;
}) {
  const cls = `${ui.input}${props.flagged ? ' border-amber-400 bg-amber-50' : ''}${props.readOnly ? ' bg-slate-50 text-slate-500' : ''}`;
  const change = (v: string) => props.onChange?.(v);
  return (
    <label className='block'>
      <span className={ui.label}>{props.label}</span>
      {props.multiline ? (
        <textarea rows={2} value={props.value} readOnly={props.readOnly} onChange={(e) => change(e.target.value)} className={cls} />
      ) : (
        <input
          type={props.type ?? 'text'}
          inputMode={props.decimal ? 'decimal' : undefined}
          value={props.value}
          readOnly={props.readOnly}
          onChange={(e) => change(e.target.value)}
          className={cls}
        />
      )}
      {props.flagged && <span className='mt-1 block text-xs text-amber-700'>Please check this.</span>}
    </label>
  );
}

function ModeSelect({ value, onChange }: { value: MoneyMode; onChange: (m: MoneyMode) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as MoneyMode)} className={ui.input} aria-label='Mode'>
      <option value='percent'>Percent (%)</option>
      <option value='amount'>Amount</option>
    </select>
  );
}

type Props = {
  template: TemplateDoc;
  business: Party;
  initial: InvoiceDraft;
  notice: string | null;
  sourcePath: string | null;
  onStartOver?: () => void;
  // Edit mode for an already issued invoice: saves changes to that invoice instead of creating one.
  revise?: (draft: InvoiceDraft) => Promise<{ error: string }>;
  cancelHref?: string;
};

// Review and edit the details, preview them in the saved template, then issue the invoice.
export function Review({ template, business, initial, notice, sourcePath, onStartOver, revise, cancelHref }: Props) {
  const [draft, setDraft] = useState<InvoiceDraft>(initial);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  // One key per screen visit: saving twice with the same key can only ever create one invoice.
  const [clientKey] = useState(() => uuid());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const computed = useMemo(() => ensureTotals(draft), [draft]);
  const discrepancies = useMemo(() => findDiscrepancies(computed), [computed]);
  const pages = useMemo(
    () => layoutInvoice(template, buildInvoiceData(computed, business), { qr: null, designMode: false }),
    [template, computed, business],
  );
  const customCols = (template.elements.find((e): e is TableElement => e.type === 'table')?.columns ?? []).filter(
    (c) => c.key === 'custom',
  );

  const flagged = (path: string) => draft.flags.includes(path);
  const set = (fn: (d: InvoiceDraft) => InvoiceDraft, path?: string) =>
    setDraft((d) => {
      const next = fn(d);
      return path ? { ...next, flags: next.flags.filter((f) => f !== path) } : next;
    });
  const patchItem = (i: number, patch: Partial<LineItem>, path?: string) =>
    set((d) => ({ ...d, items: d.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }), path);
  const patchCustomer = (patch: Partial<Party>, path: string) =>
    set((d) => ({ ...d, customer: { ...d.customer, ...patch } }), path);
  const patchCalc = (patch: Partial<InvoiceDraft['calc']>) => set((d) => ({ ...d, calc: { ...d.calc, ...patch } }));
  const patchTotals = (patch: Partial<InvoiceDraft['totals']>) => set((d) => ({ ...d, totals: { ...d.totals, ...patch } }));
  const addItem = () => set((d) => ({ ...d, items: [...d.items, blankItem()] }));
  const removeItem = (i: number) =>
    setDraft((d) =>
      d.items.length <= 1 ? d : { ...d, items: d.items.filter((_, k) => k !== i), flags: reindexFlags(d.flags, i) },
    );
  // Turning automatic calculation off keeps the calculated numbers as a starting point for typing.
  const toggleAuto = (on: boolean) =>
    setDraft((d) => (on ? { ...d, calc: { ...d.calc, auto: true } } : { ...ensureTotals(d), calc: { ...d.calc, auto: false } }));

  async function finish() {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      const result = revise
        ? await revise(computed)
        : await saveInvoiceAction({ draft: computed, sourcePath, clientKey });
      // On success the server redirects to the saved invoice, so the button stays locked.
      if (result?.error) {
        setSaveError(result.error);
        setSaving(false);
      }
    } catch {
      setSaveError(revise ? 'The changes could not be saved. Check your connection and try again.' : 'The invoice could not be saved. Check your connection and try again.');
      setSaving(false);
    }
  }

  if (view === 'preview') {
    return (
      <main className='mx-auto max-w-3xl space-y-4 p-6'>
        <h1 className='text-2xl font-semibold'>Preview</h1>
        {discrepancies.map((m) => (
          <p key={m} className='rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800'>{m}</p>
        ))}
        <div className='space-y-4'>
          {pages.map((pg, i) => (
            <PagePreview key={i} page={pg} />
          ))}
        </div>
        {saveError && <p className={ui.error} role='alert'>{saveError}</p>}
        <div className='grid gap-3 sm:grid-cols-2'>
          <button type='button' disabled={saving} onClick={() => setView('edit')} className={ui.secondary}>Back to Edit</button>
          <button type='button' disabled={saving} onClick={finish} className={ui.primary}>
            {saving ? 'Saving...' : revise ? 'Save Changes' : 'Finish and Save Invoice'}
          </button>
        </div>
        <p className={ui.notice}>
          {revise
            ? 'Saving updates this same invoice. Its QR code stays the same and the QR is not shown in this preview.'
            : 'The unique QR code is created when you save. It appears on the saved invoice.'}
        </p>
      </main>
    );
  }

  return (
    <main className='mx-auto max-w-xl space-y-5 p-6'>
      <h1 className='text-2xl font-semibold'>{revise ? 'Edit invoice' : 'Review invoice details'}</h1>
      {notice && <p className={ui.notice}>{notice}</p>}
      {draft.flags.length > 0 && (
        <p className='rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800'>
          Highlighted fields were unclear or missing in the file. Please check them. Nothing was guessed.
        </p>
      )}
      {discrepancies.map((m) => (
        <p key={m} className='rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800'>{m}</p>
      ))}

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Invoice</h2>
        <Field label={revise ? 'Invoice number' : 'Invoice number (leave blank to create one)'} value={draft.invoiceNumber} onChange={(v) => set((d) => ({ ...d, invoiceNumber: v }), 'invoiceNumber')} flagged={flagged('invoiceNumber')} />
        <Field
          label='Invoice date'
          type='date'
          value={draft.invoiceDate}
          flagged={flagged('invoiceDate')}
          onChange={(v) => v && set((d) => ({ ...d, invoiceDate: v }), 'invoiceDate')}
        />
        <Field label='Currency code' value={draft.currency} onChange={(v) => set((d) => ({ ...d, currency: v.toUpperCase().slice(0, 3) }))} />
      </section>

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Customer</h2>
        <Field label='Name' value={draft.customer.name} flagged={flagged('customer.name')} onChange={(v) => patchCustomer({ name: v }, 'customer.name')} />
        <Field label='Address' multiline value={draft.customer.address} flagged={flagged('customer.address')} onChange={(v) => patchCustomer({ address: v }, 'customer.address')} />
        <Field label='Phone' value={draft.customer.phone} flagged={flagged('customer.phone')} onChange={(v) => patchCustomer({ phone: v }, 'customer.phone')} />
      </section>

      <section className={`${ui.card} space-y-4`}>
        <h2 className='font-semibold'>Items</h2>
        {draft.items.map((it, i) => (
          <div key={it.id} className='space-y-3 rounded-xl border border-slate-200 p-3'>
            <Field label={`Item ${i + 1} description`} value={it.description} flagged={flagged(`items.${i}.description`)} onChange={(v) => patchItem(i, { description: v }, `items.${i}.description`)} />
            <div className='grid grid-cols-3 gap-2'>
              <Field label='Qty' decimal value={it.qty} flagged={flagged(`items.${i}.qty`)} onChange={(v) => patchItem(i, { qty: v }, `items.${i}.qty`)} />
              <Field label='Rate' decimal value={it.rate} flagged={flagged(`items.${i}.rate`)} onChange={(v) => patchItem(i, { rate: v }, `items.${i}.rate`)} />
              <Field label='Amount' decimal value={computed.items[i]?.amount ?? ''} flagged={flagged(`items.${i}.amount`)} onChange={(v) => patchItem(i, { amount: v }, `items.${i}.amount`)} />
            </div>
            {customCols.map((col) => (
              <Field
                key={col.id}
                label={col.label || 'Extra'}
                value={it.extra[col.id] ?? ''}
                onChange={(v) => patchItem(i, { extra: { ...it.extra, [col.id]: v } })}
              />
            ))}
            {draft.items.length > 1 && (
              <button type='button' onClick={() => removeItem(i)} className='text-sm font-medium text-red-600'>
                Remove item
              </button>
            )}
          </div>
        ))}
        <button type='button' onClick={addItem} className={ui.secondary}>Add item</button>
        {draft.calc.auto && (
          <p className='text-xs text-slate-500'>Amounts are calculated from quantity and rate. Turn off automatic calculation to type amounts yourself.</p>
        )}
      </section>

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Amounts</h2>
        <label className='flex items-center gap-2 text-sm'>
          <input type='checkbox' checked={draft.calc.auto} onChange={(e) => toggleAuto(e.target.checked)} />
          Calculate totals automatically
        </label>
        {draft.calc.auto ? (
          <>
            <div className='grid grid-cols-2 gap-2'>
              <div>
                <span className={ui.label}>Tax type</span>
                <ModeSelect value={draft.calc.taxMode} onChange={(m) => patchCalc({ taxMode: m })} />
              </div>
              <Field label='Tax' decimal value={draft.calc.taxValue} onChange={(v) => patchCalc({ taxValue: v })} />
              <div>
                <span className={ui.label}>Discount type</span>
                <ModeSelect value={draft.calc.discountMode} onChange={(m) => patchCalc({ discountMode: m })} />
              </div>
              <Field label='Discount' decimal value={draft.calc.discountValue} onChange={(v) => patchCalc({ discountValue: v })} />
            </div>
            <Field label='Subtotal' readOnly value={computed.totals.subtotal} />
            <Field label='Tax amount' readOnly value={computed.totals.tax} />
            <Field label='Discount amount' readOnly value={computed.totals.discount} />
            <Field label='Grand total' readOnly value={computed.totals.grandTotal} />
            <Field label='Amount in words' readOnly value={computed.totals.amountInWords} />
          </>
        ) : (
          <>
            <Field label='Subtotal' decimal value={draft.totals.subtotal} onChange={(v) => patchTotals({ subtotal: v })} />
            <Field label='Tax amount' decimal value={draft.totals.tax} onChange={(v) => patchTotals({ tax: v })} />
            <Field label='Discount amount' decimal value={draft.totals.discount} onChange={(v) => patchTotals({ discount: v })} />
            <Field label='Grand total' decimal value={draft.totals.grandTotal} onChange={(v) => patchTotals({ grandTotal: v })} />
            <Field label='Amount in words' value={draft.totals.amountInWords} onChange={(v) => patchTotals({ amountInWords: v })} />
          </>
        )}
      </section>

      <section className={`${ui.card} space-y-3`}>
        <h2 className='font-semibold'>Payment and notes</h2>
        <Field label='Payment information' multiline value={draft.payment} onChange={(v) => set((d) => ({ ...d, payment: v }))} />
        <Field label='Notes' multiline value={draft.notes} onChange={(v) => set((d) => ({ ...d, notes: v }))} />
      </section>

      <div className='grid gap-3 sm:grid-cols-2'>
        {cancelHref ? (
          <Link href={cancelHref} className={`${ui.secondary} block text-center`}>Cancel</Link>
        ) : (
          <button type='button' onClick={onStartOver} className={ui.secondary}>Start over</button>
        )}
        <button type='button' onClick={() => setView('preview')} className={ui.primary}>Preview invoice</button>
      </div>
    </main>
  );
}
