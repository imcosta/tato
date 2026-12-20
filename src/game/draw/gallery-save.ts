// Turning the sheet into what is stored (the Draw door, D-56): a PNG of the whole picture and a
// small PNG for the gallery. The copy of the canvas is taken at once (synchronously), so the
// child can go on drawing while the pictures are encoded and written.

import { SHEET_HEIGHT, SHEET_WIDTH, THUMB_HEIGHT, THUMB_WIDTH } from '../../content/draw';

/** A copy of the sheet's canvas as it is right now. */
export function copyOf(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  copy.getContext('2d')!.drawImage(canvas, 0, 0);
  return copy;
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be encoded'))), 'image/png');
  });
}

/** The picture and its gallery thumbnail, from a copy of the sheet. */
export async function encode(copy: HTMLCanvasElement): Promise<{ picture: Blob; thumb: Blob }> {
  const small = document.createElement('canvas');
  small.width = THUMB_WIDTH;
  small.height = THUMB_HEIGHT;
  const ctx = small.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(copy, 0, 0, THUMB_WIDTH, THUMB_HEIGHT);
  const [picture, thumb] = await Promise.all([toBlob(copy), toBlob(small)]);
  return { picture, thumb };
}

/** A picture's blob as a canvas of `width` × `height`, or null if it cannot be read. */
export async function canvasOf(blob: Blob, width: number, height: number): Promise<HTMLCanvasElement | null> {
  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return canvas;
  } catch {
    return null;
  }
}

/** The sheet, smaller, for the picture that flies to its frame. */
export function flyingCopy(canvas: HTMLCanvasElement, width = SHEET_WIDTH / 2): HTMLCanvasElement {
  const height = Math.round((width * SHEET_HEIGHT) / SHEET_WIDTH);
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const ctx = small.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  return small;
}
