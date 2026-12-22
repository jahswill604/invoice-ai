import { describe, expect, it } from 'vitest';
import { defaultTemplate } from '../invoice/defaults';
import { DESCRIBE_SYSTEM_PROMPT, DESIGN_SYSTEM_PROMPT, flagUnclearText } from './design-extraction';

describe('write-up rules', () => {
  it('flags text the AI marked as unclear', () => {
    const t = defaultTemplate();
    t.elements.push({
      id: 'u', type: 'text', text: 'Goods once sold [unclear: ...] returned', x: 5, y: 5, w: 50, h: 5, flow: 'static',
      fontSize: 9, fontFamily: 'Helvetica', fontWeight: 'normal', color: '#000000', align: 'left',
    });
    const notes = flagUnclearText(t);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('Double-check');
  });

  it('flags nothing on a clean template', () => {
    expect(flagUnclearText(defaultTemplate())).toEqual([]);
  });

  it('asks the model to keep every write-up exactly and mark unclear parts', () => {
    expect(DESCRIBE_SYSTEM_PROMPT).toContain('[unclear: ...]');
    expect(DESIGN_SYSTEM_PROMPT).toContain('WRITE-UPS');
    expect(DESIGN_SYSTEM_PROMPT).toContain('[unclear: ...]');
  });
});
