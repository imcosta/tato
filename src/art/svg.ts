// Turns SVG drawings written as text into Phaser textures.
// The drawings live in the code so that variants (faces, colours) can be
// built without duplicating files.

import type * as Phaser from 'phaser';

export interface Drawing {
  width: number;
  height: number;
  /** SVG content, without the <svg> tag. */
  body: string;
  /** How much larger the texture is rendered, so it does not blur when stretched. */
  sharpness?: number;
}

export type Sheet = Record<string, Drawing>;

export function toSvg(d: Drawing): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.width} ${d.height}" width="${d.width}" height="${d.height}">${d.body}</svg>`;
}

async function oneTexture(textures: Phaser.Textures.TextureManager, key: string, d: Drawing): Promise<void> {
  if (textures.exists(key)) return;
  const sharpness = d.sharpness ?? 1;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSvg(d))}`;
  try {
    await image.decode();
  } catch {
    throw new Error(`The drawing "${key}" is not a valid SVG`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(d.width * sharpness);
  canvas.height = Math.round(d.height * sharpness);
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  textures.addCanvas(key, canvas);
}

export async function loadSheets(textures: Phaser.Textures.TextureManager, ...sheets: Sheet[]): Promise<void> {
  await Promise.all(sheets.flatMap((s) => Object.entries(s).map(([key, d]) => oneTexture(textures, key, d))));
}
