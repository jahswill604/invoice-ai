// Hosting rejects request bodies above about 4.5 MB, so larger photos are shrunk in the browser first.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export type FileKind = {
  mime: 'image/jpeg' | 'image/png' | 'application/pdf';
  ext: 'jpg' | 'png' | 'pdf';
};

// Detects the real file type from its first bytes, never from the file name.
export function detectFileKind(bytes: Uint8Array): FileKind | null {
  const startsWith = (signature: number[]) =>
    bytes.length >= signature.length && signature.every((b, i) => bytes[i] === b);

  if (startsWith([0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (startsWith([0x25, 0x50, 0x44, 0x46, 0x2d])) {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  return null;
}
