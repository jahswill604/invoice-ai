import { describe, expect, it } from 'vitest';
import { defaultTemplate } from './defaults';
import { joinTemplate, splitTemplate } from './validate';

describe('template save and load', () => {
  it('keeps every element and the table columns after splitting and joining', () => {
    const doc = defaultTemplate();
    const parts = splitTemplate(doc);
    const back = joinTemplate(parts.structure, parts.styling, parts.table)!;
    expect(back.elements.map((e) => e.id).sort()).toEqual(doc.elements.map((e) => e.id).sort());
    const a = doc.elements.find((e) => e.type === 'table');
    const b = back.elements.find((e) => e.type === 'table');
    expect(a && b && a.type === 'table' && b.type === 'table' ? b.columns : null).toEqual(
      a && a.type === 'table' ? a.columns : undefined,
    );
    expect(back.theme).toEqual(doc.theme);
    expect(back.page).toEqual(doc.page);
  });

  it('returns null for broken stored structure', () => {
    expect(joinTemplate(null, {}, {})).toBeNull();
  });
});
