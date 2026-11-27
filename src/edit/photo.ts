import { ApiError } from './api.ts';

const MAX_BYTES = 2 * 1024 * 1024; // the server's upload limit

/** Scales (w, h) down so the longer side is at most `max`; never enlarges. */
export function fitSize(w: number, h: number, max = 1600): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h));
  return k === 1 ? { w, h } : { w: Math.round(w * k), h: Math.round(h * k) };
}

/** `path` (content-root relative) as seen from the page file `fromFile`. */
export function relativeTo(fromFile: string, path: string): string {
  const dir = fromFile.includes('/') ? fromFile.slice(0, fromFile.lastIndexOf('/') + 1) : '';
  return path.startsWith(dir) ? path.slice(dir.length) : path;
}

type Canvas = OffscreenCanvas | HTMLCanvasElement;
const toBlob = (c: Canvas, type: string, quality?: number): Promise<Blob> =>
  'convertToBlob' in c ? c.convertToBlob({ type, quality }) : new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Could not encode the image'))), type, quality));

/** Shrinks a photo to at most 1600 px: PNG only if it is a PNG with transparency, else JPEG (0.85, once more at 0.7 if over 2 MB). */
export async function shrink(file: Blob): Promise<{ blob: Blob; ext: 'jpg' | 'png' }> {
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('Not an image the browser can read'); });
  const { w, h } = fitSize(bmp.width, bmp.height);
  const canvas: Canvas = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const tooBig = () => new ApiError(413, { error: 'too large' });
  if (file.type === 'image/png') {
    const px = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < px.length; i += 4) if (px[i]! < 255) {
      const blob = await toBlob(canvas, 'image/png');
      if (blob.size > MAX_BYTES) throw tooBig();
      return { blob, ext: 'png' };
    }
  }
  // JPEG has no alpha: paint white behind (also covers an opaque PNG's drawn pixels harmlessly)
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  let blob = await toBlob(canvas, 'image/jpeg', 0.85);
  if (blob.size > MAX_BYTES) blob = await toBlob(canvas, 'image/jpeg', 0.7);
  if (blob.size > MAX_BYTES) throw tooBig();
  return { blob, ext: 'jpg' };
}
