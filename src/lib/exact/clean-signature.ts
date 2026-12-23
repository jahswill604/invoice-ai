// Browser only. Cleaned on the phone, so the original photo is never uploaded.
import { removeBackground } from './signature';

export async function cleanSignature(source: Blob | HTMLCanvasElement): Promise<string> {
  const image = await createImageBitmap(source);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  // A drawing has a see-through background, so lay it on white paper first.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const box = removeBackground(pixels.data, canvas.width, canvas.height);
  if (!box) throw new Error('no signature');
  context.putImageData(pixels, 0, 0);
  const fit = Math.min(1, 480 / box.width, 200 / box.height);
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(box.width * fit));
  out.height = Math.max(1, Math.round(box.height * fit));
  out.getContext('2d')!.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}
