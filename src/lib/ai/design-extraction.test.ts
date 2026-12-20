import { describe, expect, it } from 'vitest';
import { buildTemplateFromModelText, flagLeftoverData } from './design-extraction';
import type { TemplateDoc } from '../invoice/types';

const answer = [
  'Here is the template:',
  '```json',
  JSON.stringify({
    page: { size: 'A4', orientation: 'portrait', margin: 10 },
    theme: { primary: '#1d4ed8', background: '#ffffff' },
    elements: [
      { type: 'text', id: 't1', x: 10, y: 10, w: 100, h: 9, text: '{{business.name}}', fontSize: 18 },
      { type: 'text', id: 't2', x: 10, y: 30, w: 100, h: 9, text: 'Invoice 20240915' },
      {
        type: 'table',
        id: 'tb',
        x: 10,
        y: 60,
        w: 190,
        columns: [
          { id: 'a', key: 'qty', label: 'QTY', width: 20 },
          { id: 'b', key: 'description', label: 'DESCRIPTION OF GOODS', width: 80 },
        ],
      },
    ],
  }),
  '```',
].join('\n');

describe('buildTemplateFromModelText', () => {
  it('reads fenced JSON and keeps the table columns', () => {
    const built = buildTemplateFromModelText(answer);
    expect(built).not.toBeNull();
    const table = built!.template.elements.find((e) => e.type === 'table');
    expect(table && table.type === 'table' ? table.columns.map((c) => c.label) : []).toEqual([
      'QTY',
      'DESCRIPTION OF GOODS',
    ]);
  });

  it('returns null for an answer without JSON', () => {
    expect(buildTemplateFromModelText('Sorry, I cannot read this file.')).toBeNull();
  });

  it('adds a table when the answer has none', () => {
    const built = buildTemplateFromModelText('{"elements":[]}');
    expect(built!.template.elements.some((e) => e.type === 'table')).toBe(true);
  });
});

describe('flagLeftoverData', () => {
  it('flags plain text with long numbers but not tokens', () => {
    const built = buildTemplateFromModelText(answer)!;
    const notes = flagLeftoverData(built.template as TemplateDoc);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('Invoice 20240915');
  });
});
