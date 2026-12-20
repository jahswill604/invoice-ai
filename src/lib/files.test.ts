import { describe, expect, it } from 'vitest';
import { detectFileKind } from './files';

describe('detectFileKind', () => {
  it('recognises JPEG, PNG and PDF by their first bytes', () => {
    expect(detectFileKind(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(
      detectFileKind(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))?.ext,
    ).toBe('png');
    expect(detectFileKind(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]))?.ext).toBe('pdf');
  });

  it('rejects anything else, including empty input', () => {
    expect(detectFileKind(new Uint8Array([]))).toBeNull();
    expect(detectFileKind(new TextEncoder().encode('<script>alert(1)</script>'))).toBeNull();
  });
});
