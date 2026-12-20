import { elementBox } from './layout';
import { newId } from './util';
import type {
  BoxElement,
  ImageElement,
  QrElement,
  TableColumn,
  TableElement,
  TemplateDoc,
  TemplateElement,
  TextElement,
} from './types';

// Pure helpers for the visual designer. Keeping them out of the component makes them easy to test.

// Positions snap to half a millimetre so layouts stay tidy.
export const snap = (v: number) => Math.round(v * 2) / 2;
export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

// Finds the top-most element under a point (millimetres). Thin lines get a small touch tolerance.
export function hitTest(doc: TemplateDoc, x: number, y: number, tol = 1.5): string | null {
  for (let i = doc.elements.length - 1; i >= 0; i--) {
    const b = elementBox(doc.elements[i]);
    if (x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol) {
      return doc.elements[i].id;
    }
  }
  return null;
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function newText(): TextElement {
  return {
    id: newId(), type: 'text', x: 20, y: 20, w: 60, h: 8, flow: 'static', text: 'New text',
    fontSize: 10, fontFamily: 'Helvetica', fontWeight: 'normal', color: '#0f172a', align: 'left',
  };
}
export function newLine(): BoxElement {
  return {
    id: newId(), type: 'box', x: 20, y: 50, w: 60, h: 0.6, flow: 'static',
    fill: 'primary', borderColor: 'none', borderWidth: 0,
  };
}
export function newImage(src: string | null): ImageElement {
  return { id: newId(), type: 'image', x: 10, y: 10, w: 30, h: 22, flow: 'static', src };
}
export function newQr(): QrElement {
  return { id: newId(), type: 'qr', x: 172, y: 232, w: 28, h: 28, flow: 'after-table' };
}
export function newColumn(): TableColumn {
  return { id: newId(), key: 'custom', label: 'NEW', width: 15, align: 'left' };
}

// An invoice has exactly one line item table, so it can never be duplicated.
export function duplicateElement(el: TemplateElement): TemplateElement | null {
  if (el.type === 'table') return null;
  return { ...el, id: newId(), x: el.x + 5, y: el.y + 5 };
}

export function addElement(doc: TemplateDoc, el: TemplateElement): TemplateDoc {
  return { ...doc, elements: [...doc.elements, el] };
}

export function removeElement(doc: TemplateDoc, id: string): TemplateDoc {
  const target = doc.elements.find((e) => e.id === id);
  if (!target || target.type === 'table') return doc;
  return { ...doc, elements: doc.elements.filter((e) => e.id !== id) };
}

export function patchElement(doc: TemplateDoc, id: string, change: Record<string, unknown>): TemplateDoc {
  return {
    ...doc,
    elements: doc.elements.map((e) => (e.id === id ? ({ ...e, ...change } as TemplateElement) : e)),
  };
}

export function patchTable(doc: TemplateDoc, change: Partial<TableElement>): TemplateDoc {
  return {
    ...doc,
    elements: doc.elements.map((e) => (e.type === 'table' ? ({ ...e, ...change } as TemplateElement) : e)),
  };
}

// Size change while dragging the corner handle. A table only changes width, its height comes from its rows.
export function resizePatch(el: TemplateElement, w: number, h: number): Record<string, number> {
  if (el.type === 'table') return { w: Math.max(40, w) };
  return { w: Math.max(2, w), h: Math.max(el.type === 'box' ? 0.1 : 2, h) };
}
