import { describe, expect, it } from 'vitest';
import { cleanSheet } from './sheet';
import { markLines, placeLines, signSlots } from './sign-lines';

const line = (name: string) => `<div aria-label="${name}"></div>`;
const cargo = `<style>p{color:red}</style><main>${line('Airline Security Name and Signature')}${line('Cargo Officer Name and Signature')}</main>`;

describe('signature lines', () => {
  it('offers own and customer lines, never an official one', () => {
    expect(signSlots(cargo).map((s) => [s.key, s.name])).toEqual([['1', 'Cargo Officer signature']]);
    expect(signSlots(line("Customer's signature") + line('Manager signature')).map((s) => s.name)).toEqual(['Customer signature', 'Manager signature']);
  });

  it('adds buttons of its own only when the form has no signature line', () => {
    expect(signSlots('<main></main>').map((s) => s.key)).toEqual(['customer', 'shop']);
    expect(signSlots(line('Signature')).map((s) => s.key)).toEqual(['0']);
  });

  it('keeps each signature on the chosen line after cleaning', () => {
    const page = placeLines(cleanSheet(markLines(cargo, [{ key: '1', data: 'abcd==' }]))!);
    expect(page).toMatch(/Cargo Officer Name and Signature"><img[^>]*base64,abcd"/);
    expect(page).toContain('Airline Security Name and Signature"></div>');
    expect(page).not.toContain('data-line-signature');
  });

  it('adds its own line when the form has none, and drops markers the browser sent', () => {
    expect(placeLines(markLines('<main></main>', [{ key: 'shop', data: 'abcd' }]))).toContain('Authorised signature</div></div></main>');
    expect(markLines(markLines('<main></main>', [{ key: 'shop', data: 'abcd' }]), [])).toBe('<main></main>');
  });
});
