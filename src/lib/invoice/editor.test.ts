import { describe, expect, it } from 'vitest';
import { defaultTemplate } from './defaults';
import { addElement, duplicateElement, hitTest, moveItem, newText, removeElement, snap } from './editor';

describe('editor helpers', () => {
  it('snaps to half a millimetre', () => {
    expect(snap(10.26)).toBe(10.5);
    expect(snap(10.2)).toBe(10);
  });

  it('hit tests the top-most element and returns null on empty space', () => {
    const doc = defaultTemplate();
    expect(hitTest(doc, 60, 12)).toBe('biz-name');
    expect(hitTest(doc, 105, 120)).toBe('table');
    expect(hitTest(doc, 1, 295)).toBeNull();
  });

  it('moves list items and ignores bad positions', () => {
    expect(moveItem([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
  });

  it('never removes or duplicates the table', () => {
    const doc = defaultTemplate();
    expect(removeElement(doc, 'table')).toBe(doc);
    expect(duplicateElement(doc.elements.find((e) => e.id === 'table')!)).toBeNull();
  });

  it('adds and removes a normal element', () => {
    const doc = defaultTemplate();
    const text = newText();
    const added = addElement(doc, text);
    expect(added.elements).toHaveLength(doc.elements.length + 1);
    expect(removeElement(added, text.id).elements).toHaveLength(doc.elements.length);
  });
});
