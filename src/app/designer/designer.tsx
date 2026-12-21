'use client';

import Link from 'next/link';
import { useMemo, useRef, useState, useTransition } from 'react';
import { ALIGNS, COLUMN_KEYS, COLUMN_KEY_LABELS, FONT_FAMILIES, SIZE_NAMES, TOKENS, pageDims } from '@/lib/invoice/defaults';
import { PT_PER_MM, elementBox, layoutInvoice, textBaseline } from '@/lib/invoice/layout';
import { MAX_IMAGE_CHARS } from '@/lib/invoice/validate';
import {
  addElement, clamp, duplicateElement, hitTest, moveItem, newImage, newLine, newQr, newText,
  patchElement, patchTable, removeElement, resizePatch, snap,
} from '@/lib/invoice/editor';
import { insertColumnAt, removeColumnAt } from '@/lib/invoice/columns';
import type { Align, TableColumn, TableElement, TemplateDoc, TemplateElement } from '@/lib/invoice/types';
import { ui } from '@/components/ui';
import { saveTemplateAction } from './actions';

type History = { past: TemplateDoc[]; present: TemplateDoc; future: TemplateDoc[] };
type Drag = {
  mode: 'move' | 'resize';
  id: string;
  sx: number;
  sy: number;
  orig: { x: number; y: number; w: number; h: number };
  started: boolean;
};

const FONT_CSS = {
  Helvetica: 'Helvetica, Arial, sans-serif',
  Times: '"Times New Roman", Times, serif',
  Courier: '"Courier New", Courier, monospace',
} as const;
const HANDLE_MM = 7;
const FLOW_LABELS = {
  static: 'Fixed on the first page',
  'after-table': 'Follows the end of the table',
  'last-page': 'Fixed on the last page',
} as const;

const field = 'w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm';
const label = 'mb-0.5 block text-xs font-medium text-slate-500';
const btn =
  'rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-40';
const mini = 'rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700';

function NumberField(p: {
  label: string; value: number; min: number; max: number; step?: number;
  onFocus: () => void; onChange: (v: number) => void;
}) {
  return (
    <label className='block'>
      <span className={label}>{p.label}</span>
      <input
        type='number' inputMode='decimal' className={field} value={p.value} min={p.min} max={p.max}
        step={p.step ?? 1} onFocus={p.onFocus}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== '' && Number.isFinite(n)) p.onChange(clamp(n, p.min, p.max));
        }}
      />
    </label>
  );
}

function ColorField(p: {
  label: string; value: string; theme: TemplateDoc['theme']; allowNone?: boolean; allowPrimary?: boolean;
  onFocus: () => void; onChange: (v: string) => void;
}) {
  const hex = /^#[0-9a-fA-F]{6}$/.test(p.value) ? p.value : p.value === 'primary' ? p.theme.primary : '#ffffff';
  return (
    <div>
      <span className={label}>{p.label}</span>
      <div className='flex flex-wrap items-center gap-1'>
        <input type='color' value={hex} onFocus={p.onFocus} onChange={(e) => p.onChange(e.target.value)}
          className='h-8 w-10 rounded border border-slate-300' aria-label={p.label} />
        {p.allowPrimary && <button type='button' className={mini} onClick={() => p.onChange('primary')}>Main colour</button>}
        {p.allowNone && <button type='button' className={mini} onClick={() => p.onChange('none')}>None</button>}
        <span className='text-xs text-slate-400'>{p.value === 'none' ? 'none' : p.value === 'primary' ? 'main' : ''}</span>
      </div>
    </div>
  );
}

// Reads a logo, shrinks it and returns a small PNG or JPEG data URL that the server will accept.
async function prepareLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('read'));
      el.src = url;
    });
    const scale = Math.min(1, 400 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    if (png.length <= MAX_IMAGE_CHARS) return png;
    const jpeg = canvas.toDataURL('image/jpeg', 0.8);
    if (jpeg.length <= MAX_IMAGE_CHARS) return jpeg;
    throw new Error('large');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Designer(props: {
  mode: 'create' | 'edit';
  initial: TemplateDoc;
  initialName: string;
  issues: string[];
  source: 'ai' | 'fallback';
  samplePath: string | null;
}) {
  const [h, setH] = useState<History>({ past: [], present: props.initial, future: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [name, setName] = useState(props.initialName);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const logoRef = useRef<HTMLInputElement>(null);

  const doc = h.present;
  const { w: W, h: H } = pageDims(doc.page);
  const page = useMemo(() => layoutInvoice(doc, null, { qr: null, designMode: true })[0], [doc]);
  const selected = doc.elements.find((e) => e.id === selectedId) ?? null;
  const table = doc.elements.find((e): e is TableElement => e.type === 'table');

  // History. A snapshot is taken once per drag or per focus on an input, so undo steps stay meaningful.
  const snapshot = () => setH((s) => ({ past: [...s.past.slice(-49), s.present], present: s.present, future: [] }));
  const commit = (next: TemplateDoc) =>
    setH((s) => ({ past: [...s.past.slice(-49), s.present], present: next, future: [] }));
  const live = (fn: (d: TemplateDoc) => TemplateDoc) => setH((s) => ({ ...s, present: fn(s.present) }));
  const undo = () =>
    setH((s) =>
      s.past.length === 0 ? s : { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] },
    );
  const redo = () =>
    setH((s) => (s.future.length === 0 ? s : { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) }));

  const patch = (id: string, change: Record<string, unknown>) => commit(patchElement(doc, id, change));
  const patchL = (id: string, change: Record<string, unknown>) => live((d) => patchElement(d, id, change));
  const tableL = (change: Partial<TableElement>) => live((d) => patchTable(d, change));
  const tableC = (change: Partial<TableElement>) => commit(patchTable(doc, change));
  const setColumns = (columns: TableColumn[], isLive: boolean) => (isLive ? tableL({ columns }) : tableC({ columns }));

  function add(el: TemplateElement) {
    commit(addElement(doc, el));
    setSelectedId(el.id);
  }
  function duplicate() {
    const copy = selected ? duplicateElement(selected) : null;
    if (copy) add(copy);
  }
  function remove() {
    if (!selected) return;
    commit(removeElement(doc, selected.id));
    setSelectedId(null);
  }
  async function chooseLogo(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const src = await prepareLogo(file);
      const target = selected?.type === 'image' ? selected : doc.elements.find((e) => e.type === 'image');
      if (target) {
        commit(patchElement(doc, target.id, { src }));
        setSelectedId(target.id);
      } else add(newImage(src));
      setError(null);
    } catch {
      setError('That logo could not be used. Choose a smaller PNG or JPG picture.');
    }
  }

  // Pointer handling: tap to select, drag to move, drag the corner dot to resize.
  // The table is the exception: it is selected by a tap but never dragged or resized on the canvas.
  // Its size changes only through the + and x buttons and the fields below the page.
  function pointMm(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }
  function onDown(e: React.PointerEvent<SVGSVGElement>) {
    if (preview) return;
    const p = pointMm(e);
    let hit: { id: string; mode: Drag['mode'] } | null = null;
    if (selected && selected.type !== 'table') {
      const b = elementBox(selected);
      if (Math.abs(p.x - (b.x + b.w)) <= HANDLE_MM && Math.abs(p.y - (b.y + b.h)) <= HANDLE_MM) {
        hit = { id: selected.id, mode: 'resize' };
      }
    }
    if (!hit) {
      const id = hitTest(doc, p.x, p.y);
      if (id) hit = { id, mode: 'move' };
    }
    if (!hit) {
      setSelectedId(null);
      return;
    }
    const el = doc.elements.find((x) => x.id === hit!.id)!;
    setSelectedId(hit.id);
    if (el.type === 'table') return;
    dragRef.current = { mode: hit.mode, id: hit.id, sx: p.x, sy: p.y, orig: elementBox(el), started: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const d = dragRef.current;
    if (!d) return;
    const p = pointMm(e);
    const dx = p.x - d.sx;
    const dy = p.y - d.sy;
    if (!d.started) {
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      d.started = true;
      snapshot();
    }
    if (d.mode === 'move') {
      patchL(d.id, {
        x: clamp(snap(d.orig.x + dx), 0, Math.max(0, W - d.orig.w)),
        y: clamp(snap(d.orig.y + dy), 0, Math.max(0, H - 1)),
      });
    } else {
      const el = doc.elements.find((x) => x.id === d.id);
      if (el) patchL(d.id, resizePatch(el, snap(d.orig.w + dx), snap(d.orig.h + dy)));
    }
  }
  function onUp() {
    dragRef.current = null;
  }

  function save() {
    setError(null);
    startSave(async () => {
      const result = await saveTemplateAction({ doc, samplePath: props.samplePath, name });
      if (result?.error) setError(result.error);
    });
  }

  const box = selected ? elementBox(selected) : null;
  const set = (id: string) => ({ onFocus: snapshot, id });
  const editing = props.mode === 'edit';

  // Excel-style table controls drawn on the canvas: + between columns, x under each column, + and - for rows.
  function tableControls() {
    if (preview || selected?.type !== 'table' || !table || !box) return null;
    const cols = table.columns;
    const total = cols.reduce((s, c) => s + c.width, 0) || 100;
    const xs = [box.x];
    let acc = 0;
    for (const c of cols) {
      acc += c.width;
      xs.push(box.x + (acc / total) * box.w);
    }
    const topY = Math.max(box.y - 5, 3.5);
    const botY = Math.min(box.y + box.h + 5, H - 3.5);
    const sideX = Math.min(box.x + box.w + 5, W - 3.5);
    const act = (fn: () => void) => (e: React.PointerEvent<SVGGElement>) => {
      e.stopPropagation();
      fn();
    };
    const round = (cx: number, cy: number, fill: string, text: string, key: string, onPress: () => void, off?: boolean) => (
      <g key={key} onPointerDown={off ? undefined : act(onPress)} opacity={off ? 0.35 : 1} style={{ cursor: 'pointer' }}>
        <circle cx={cx} cy={cy} r={6} fill='transparent' />
        <circle cx={cx} cy={cy} r={3.6} fill={fill} stroke='#ffffff' strokeWidth={0.6} />
        <text x={cx} y={cy + 1.7} fontSize={5} textAnchor='middle' fill='#ffffff' pointerEvents='none'>{text}</text>
      </g>
    );
    return (
      <g>
        {xs.map((x, i) => round(x, topY, '#2563eb', '+', `add${i}`, () => setColumns(insertColumnAt(cols, i), false), cols.length >= 12))}
        {cols.map((c, i) => {
          const cx = (xs[i] + xs[i + 1]) / 2;
          return round(cx, botY, '#dc2626', 'x', `del${c.id}`, () => setColumns(removeColumnAt(cols, i), false), cols.length <= 1);
        })}
        {round(sideX, box.y + box.h - 3, '#2563eb', '+', 'rowadd', () => tableC({ minRows: Math.min(60, table.minRows + 1) }), table.minRows >= 60)}
        {round(sideX, box.y + box.h - 10, '#dc2626', '-', 'rowdel', () => tableC({ minRows: Math.max(0, table.minRows - 1) }), table.minRows <= 0)}
      </g>
    );
  }

  return (
    <main className='mx-auto max-w-3xl space-y-3 p-3'>
      <div className={ui.card}>
        <h1 className='text-lg font-semibold'>{editing ? 'Edit your invoice template' : 'Design your invoice template'}</h1>
        <p className='mt-1 text-sm text-slate-600'>
          {editing
            ? 'Tap anything to change it, then save.'
            : props.source === 'ai'
              ? 'We made a blank copy of your invoice design. Tap anything to edit it.'
              : 'This is a standard layout to start from. Tap anything to edit it.'}
        </p>
        {props.issues.length > 0 && (
          <ul className={`${ui.notice} mt-3 list-disc space-y-1 pl-5`}>
            {props.issues.map((i) => <li key={i}>{i}</li>)}
          </ul>
        )}
        {editing && (
          <Link href='/dashboard' className='mt-3 inline-block text-sm font-medium text-blue-600'>
            Cancel and go back
          </Link>
        )}
      </div>

      <div className='flex flex-wrap gap-2'>
        <button type='button' className={btn} onClick={undo} disabled={h.past.length === 0}>Undo</button>
        <button type='button' className={btn} onClick={redo} disabled={h.future.length === 0}>Redo</button>
        <button type='button' className={btn} onClick={() => add(newText())}>Add text</button>
        <button type='button' className={btn} onClick={() => add(newLine())}>Add line</button>
        <button type='button' className={btn} onClick={() => logoRef.current?.click()}>Logo</button>
        <button type='button' className={btn} disabled={doc.elements.some((e) => e.type === 'qr')} onClick={() => add(newQr())}>Add QR</button>
        <button type='button' className={btn} onClick={() => { setPreview((v) => !v); setSelectedId(null); }}>
          {preview ? 'Back to edit' : 'Preview'}
        </button>
        <input ref={logoRef} type='file' accept='image/png,image/jpeg' className='hidden' onChange={chooseLogo} />
      </div>

      <div className='overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-2'>
        <svg
          ref={svgRef} viewBox={`0 0 ${W} ${H}`} className='h-auto w-full bg-white shadow'
          style={{ touchAction: preview ? 'auto' : 'none' }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          role='img' aria-label='Invoice template canvas'
        >
          {page.prims.map((p, i) => {
            if (p.t === 'rect') return <rect key={i} x={p.x} y={p.y} width={p.w} height={p.h} fill={p.fill ?? 'none'} stroke={p.stroke ?? 'none'} strokeWidth={p.sw} />;
            if (p.t === 'line') return <line key={i} x1={p.x1} y1={p.y1} x2={p.x2} y2={p.y2} stroke={p.stroke} strokeWidth={p.sw} />;
            if (p.t === 'image') return <image key={i} href={p.src} x={p.x} y={p.y} width={p.w} height={p.h} preserveAspectRatio='xMidYMid meet' />;
            if (p.t === 'text') {
              const x = p.align === 'center' ? p.x + p.w / 2 : p.align === 'right' ? p.x + p.w : p.x;
              const anchor = p.align === 'center' ? 'middle' : p.align === 'right' ? 'end' : 'start';
              return (
                <text key={i} x={x} y={textBaseline(p)} fontSize={p.size / PT_PER_MM} fontFamily={FONT_CSS[p.family]}
                  fontWeight={p.weight === 'bold' ? 700 : 400} fill={p.color} textAnchor={anchor}>{p.text}</text>
              );
            }
            return null;
          })}
          {!preview && box && (
            <g pointerEvents='none'>
              <rect x={box.x} y={box.y} width={box.w} height={box.h} fill='none' stroke='#2563eb' strokeWidth={0.5} strokeDasharray='2 1' />
              {selected?.type !== 'table' && <circle cx={box.x + box.w} cy={box.y + box.h} r={2.5} fill='#2563eb' stroke='#ffffff' strokeWidth={0.6} />}
            </g>
          )}
          {tableControls()}
        </svg>
        {!preview && (
          <p className='mt-1 text-center text-xs text-slate-500'>
            {selected?.type === 'table'
              ? 'Tap + to add a column there. Tap x to remove a column. Use + and - at the right edge for rows.'
              : 'Drag to move. Drag the blue dot to resize. Tap the table to add or remove columns and rows. Tap empty space to deselect.'}
          </p>
        )}
      </div>

      {!preview && selected && (
        <section className={`${ui.card} space-y-3`}>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <h2 className='text-sm font-semibold capitalize'>{selected.type === 'qr' ? 'QR code' : selected.type === 'box' ? 'Line or box' : selected.type}</h2>
            <div className='flex gap-2'>
              <button type='button' className={btn} onClick={duplicate} disabled={selected.type === 'table'}>Duplicate</button>
              <button type='button' className={btn} onClick={remove} disabled={selected.type === 'table'}>Delete</button>
            </div>
          </div>

          {selected.type !== 'table' && (
            <label className='block'>
              <span className={label}>Where it sits</span>
              <select className={field} value={selected.flow} onChange={(e) => patch(selected.id, { flow: e.target.value })}>
                {(Object.keys(FLOW_LABELS) as (keyof typeof FLOW_LABELS)[]).map((k) => <option key={k} value={k}>{FLOW_LABELS[k]}</option>)}
              </select>
            </label>
          )}

          {selected.type === 'text' && (
            <div className='space-y-3'>
              <label className='block'>
                <span className={label}>Text</span>
                <textarea className={field} rows={3} value={selected.text} {...set(selected.id)}
                  onChange={(e) => patchL(selected.id, { text: e.target.value })} />
              </label>
              <label className='block'>
                <span className={label}>Insert a field (filled in for each invoice)</span>
                <select className={field} value='' onChange={(e) => e.target.value && patch(selected.id, { text: `${selected.text}{{${e.target.value}}}` })}>
                  <option value=''>Choose a field...</option>
                  {TOKENS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                </select>
              </label>
              <div className='grid grid-cols-2 gap-2'>
                <NumberField label='Font size' value={selected.fontSize} min={5} max={72} onFocus={snapshot} onChange={(v) => patchL(selected.id, { fontSize: v })} />
                <label className='block'>
                  <span className={label}>Font</span>
                  <select className={field} value={selected.fontFamily} onChange={(e) => patch(selected.id, { fontFamily: e.target.value })}>
                    {FONT_FAMILIES.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </label>
              </div>
              <div className='flex flex-wrap items-end gap-2'>
                <button type='button' className={btn} onClick={() => patch(selected.id, { fontWeight: selected.fontWeight === 'bold' ? 'normal' : 'bold' })}>
                  {selected.fontWeight === 'bold' ? 'Bold: on' : 'Bold: off'}
                </button>
                {ALIGNS.map((a) => (
                  <button key={a} type='button' className={`${btn} ${selected.align === a ? 'border-blue-500 text-blue-600' : ''}`} onClick={() => patch(selected.id, { align: a })}>{a}</button>
                ))}
              </div>
              <ColorField label='Text colour' value={selected.color} theme={doc.theme} allowPrimary onFocus={snapshot} onChange={(v) => patchL(selected.id, { color: v })} />
            </div>
          )}

          {selected.type === 'box' && (
            <div className='space-y-3'>
              <ColorField label='Fill' value={selected.fill} theme={doc.theme} allowNone allowPrimary onFocus={snapshot} onChange={(v) => patchL(selected.id, { fill: v })} />
              <ColorField label='Border colour' value={selected.borderColor} theme={doc.theme} allowNone allowPrimary onFocus={snapshot} onChange={(v) => patchL(selected.id, { borderColor: v })} />
              <div className='grid grid-cols-2 gap-2'>
                <NumberField label='Border thickness (mm)' value={selected.borderWidth} min={0} max={5} step={0.1} onFocus={snapshot} onChange={(v) => patchL(selected.id, { borderWidth: v })} />
                <NumberField label='Height (mm)' value={selected.h} min={0.1} max={H} step={0.1} onFocus={snapshot} onChange={(v) => patchL(selected.id, { h: v })} />
              </div>
            </div>
          )}

          {selected.type === 'image' && (
            <button type='button' className={btn} onClick={() => logoRef.current?.click()}>{selected.src ? 'Replace logo' : 'Upload logo'}</button>
          )}

          {selected.type === 'table' && (
            <div className='space-y-3'>
              <p className='text-xs text-slate-500'>Columns</p>
              {selected.columns.map((c, i) => {
                const upd = (change: Partial<TableColumn>, isLive = false) =>
                  setColumns(selected.columns.map((x, j) => (j === i ? { ...x, ...change } : x)), isLive);
                return (
                  <div key={c.id} className='space-y-2 rounded-lg border border-slate-200 p-2'>
                    <div className='grid grid-cols-3 gap-2'>
                      <label className='col-span-2 block'>
                        <span className={label}>Heading</span>
                        <input className={field} value={c.label} onFocus={snapshot} onChange={(e) => upd({ label: e.target.value }, true)} />
                      </label>
                      <NumberField label='Width %' value={c.width} min={1} max={100} onFocus={snapshot} onChange={(v) => upd({ width: v }, true)} />
                    </div>
                    <div className='grid grid-cols-2 gap-2'>
                      <label className='block'>
                        <span className={label}>Fills with</span>
                        <select className={field} value={c.key} onChange={(e) => upd({ key: e.target.value as TableColumn['key'] })}>
                          {COLUMN_KEYS.map((k) => <option key={k} value={k}>{COLUMN_KEY_LABELS[k]}</option>)}
                        </select>
                      </label>
                      <label className='block'>
                        <span className={label}>Align</span>
                        <select className={field} value={c.align} onChange={(e) => upd({ align: e.target.value as Align })}>
                          {ALIGNS.map((a) => <option key={a}>{a}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className='flex gap-2'>
                      <button type='button' className={mini} disabled={i === 0} onClick={() => setColumns(moveItem(selected.columns, i, i - 1), false)}>Left</button>
                      <button type='button' className={mini} disabled={i === selected.columns.length - 1} onClick={() => setColumns(moveItem(selected.columns, i, i + 1), false)}>Right</button>
                      <button type='button' className={mini} disabled={selected.columns.length <= 1} onClick={() => setColumns(removeColumnAt(selected.columns, i), false)}>Remove</button>
                    </div>
                  </div>
                );
              })}
              <button type='button' className={btn} disabled={selected.columns.length >= 12} onClick={() => setColumns(insertColumnAt(selected.columns, selected.columns.length), false)}>Add column at the end</button>

              <div className='grid grid-cols-2 gap-2'>
                <NumberField label='Blank rows' value={selected.minRows} min={0} max={60} onFocus={snapshot} onChange={(v) => tableL({ minRows: Math.round(v) })} />
                <NumberField label='Row height (mm)' value={selected.rowHeight} min={3} max={60} step={0.5} onFocus={snapshot} onChange={(v) => tableL({ rowHeight: v })} />
                <NumberField label='Heading height (mm)' value={selected.headerHeight} min={3} max={60} step={0.5} onFocus={snapshot} onChange={(v) => tableL({ headerHeight: v })} />
                <NumberField label='Cell padding (mm)' value={selected.padding} min={0} max={10} step={0.5} onFocus={snapshot} onChange={(v) => tableL({ padding: v })} />
                <NumberField label='Text size' value={selected.fontSize} min={5} max={24} onFocus={snapshot} onChange={(v) => tableL({ fontSize: v })} />
                <NumberField label='Heading text size' value={selected.headerFontSize} min={5} max={24} onFocus={snapshot} onChange={(v) => tableL({ headerFontSize: v })} />
                <NumberField label='Border thickness (mm)' value={selected.borderWidth} min={0} max={3} step={0.1} onFocus={snapshot} onChange={(v) => tableL({ borderWidth: v })} />
                <NumberField label='Width (mm)' value={selected.w} min={40} max={W} onFocus={snapshot} onChange={(v) => tableL({ w: v })} />
              </div>
              <ColorField label='Heading background' value={selected.headerFill} theme={doc.theme} allowNone allowPrimary onFocus={snapshot} onChange={(v) => tableL({ headerFill: v })} />
              <ColorField label='Heading text' value={selected.headerColor} theme={doc.theme} allowPrimary onFocus={snapshot} onChange={(v) => tableL({ headerColor: v })} />
              <ColorField label='Border colour' value={selected.borderColor} theme={doc.theme} allowNone allowPrimary onFocus={snapshot} onChange={(v) => tableL({ borderColor: v })} />
              <ColorField label='Striped rows' value={selected.zebra} theme={doc.theme} allowNone allowPrimary onFocus={snapshot} onChange={(v) => tableL({ zebra: v })} />
              <label className='flex items-center gap-2 text-sm'>
                <input type='checkbox' checked={selected.showVertical} onChange={(e) => tableC({ showVertical: e.target.checked })} />
                Lines between columns
              </label>
            </div>
          )}
        </section>
      )}

      {!preview && (
        <section className={`${ui.card} space-y-3`}>
          <h2 className='text-sm font-semibold'>Page</h2>
          <div className='grid grid-cols-2 gap-2'>
            <label className='block'>
              <span className={label}>Paper size</span>
              <select className={field} value={doc.page.size} onChange={(e) => commit({ ...doc, page: { ...doc.page, size: e.target.value as TemplateDoc['page']['size'] } })}>
                {SIZE_NAMES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className='block'>
              <span className={label}>Direction</span>
              <select className={field} value={doc.page.orientation} onChange={(e) => commit({ ...doc, page: { ...doc.page, orientation: e.target.value as TemplateDoc['page']['orientation'] } })}>
                <option value='portrait'>Portrait</option>
                <option value='landscape'>Landscape</option>
              </select>
            </label>
            <NumberField label='Margin (mm)' value={doc.page.margin} min={0} max={40} onFocus={snapshot} onChange={(v) => live((d) => ({ ...d, page: { ...d.page, margin: v } }))} />
          </div>
          <div className='grid grid-cols-2 gap-2'>
            <ColorField label='Main colour' value={doc.theme.primary} theme={doc.theme} onFocus={snapshot} onChange={(v) => live((d) => ({ ...d, theme: { ...d.theme, primary: v } }))} />
            <ColorField label='Page background' value={doc.theme.background} theme={doc.theme} onFocus={snapshot} onChange={(v) => live((d) => ({ ...d, theme: { ...d.theme, background: v } }))} />
          </div>
        </section>
      )}

      <section className={`${ui.card} space-y-3`}>
        <label className='block'>
          <span className={label}>Template name</span>
          <input className={field} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </label>
        {error && <p className={ui.error} role='alert'>{error}</p>}
        <button type='button' className={ui.primary} onClick={save} disabled={saving || !table}>
          {saving ? 'Saving...' : editing ? 'Save Changes' : 'Finish and Save Template'}
        </button>
      </section>
    </main>
  );
}
