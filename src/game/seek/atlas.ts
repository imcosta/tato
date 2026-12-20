// Bakes every drawing of "Buscar a Tato" (src/art/seek.ts) into a couple of
// big textures, once per page load, so the crowd of 600 figures and their
// props draws in one batch instead of switching among hundreds of textures.
//
// Each page is ONE SVG document with every part in its slot (a nested <svg>
// with its own viewBox): one image decode per page, not one per part. Each
// page is drawn twice: sharp ("hi", HI pixels per world unit, enough for the
// closest zoom) and small ("lo", for the zoomed-out views: without mipmaps a
// texture shrunk 4× shimmers and loses its thin borders).

import type * as Phaser from 'phaser';
import { atlasParts, pack, pageSvg, type AtlasPart } from '../../art/seek';
import { MAX_ZOOM } from '../../content/seek';

/** Pixels per world unit of the sharp pages: the closest zoom. */
export const HI = MAX_ZOOM;
/** The small pages, relative to the sharp ones. */
export const LO = 0.4;
/** Below this zoom the small pages are used. */
export const LO_BELOW = HI * LO * 1.35;
export const PAGE = 2048;
const PAD = 8;

export type Lod = 'hi' | 'lo';
export const pageKey = (lod: Lod, page: number): string => `seek-${lod}-${page}`;

export interface AtlasFrame {
  page: number;
  part: AtlasPart;
}

export interface Atlas {
  frames: Map<string, AtlasFrame>;
  pages: number;
  /** Texture memory of all pages, in bytes (RGBA). */
  bytes: number;
  /** How long it took to draw, in ms. */
  ms: number;
}

let atlas: Atlas | null = null;
let building: Promise<Atlas> | null = null;

export const atlasReady = (textures: Phaser.Textures.TextureManager): boolean => atlas !== null && textures.exists(pageKey('hi', 0));
export const currentAtlas = (): Atlas | null => atlas;

async function decode(svg: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

/** Builds the pages (or returns the ones already built). */
export function buildAtlas(textures: Phaser.Textures.TextureManager): Promise<Atlas> {
  if (atlas && textures.exists(pageKey('hi', 0))) return Promise.resolve(atlas);
  building ??= (async () => {
    const started = performance.now();
    const parts = atlasParts();
    const sizes = Object.entries(parts).map(([key, p]) => ({
      key,
      w: Math.ceil(p.box.w * HI * p.quality),
      h: Math.ceil(p.box.h * HI * p.quality),
    }));
    const slots = pack(sizes, PAGE, PAD);
    const pages = Math.max(...slots.map((s) => s.page)) + 1;
    const frames = new Map<string, AtlasFrame>();
    let bytes = 0;
    for (let page = 0; page < pages; page++) {
      const own = slots.filter((s) => s.page === page);
      // The last page is only as tall as its rows.
      const used = Math.ceil((Math.max(...own.map((s) => s.y + s.h)) + PAD) / 4) * 4;
      const image = await decode(pageSvg(own, parts, PAGE));
      for (const lod of ['hi', 'lo'] as Lod[]) {
        const k = lod === 'hi' ? 1 : LO;
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(PAGE * k);
        canvas.height = Math.ceil(used * k);
        canvas.getContext('2d')!.drawImage(image, 0, 0, PAGE * k, PAGE * k);
        const key = pageKey(lod, page);
        if (textures.exists(key)) textures.remove(key);
        const texture = textures.addCanvas(key, canvas)!;
        for (const s of own) {
          const x = Math.floor(s.x * k);
          const y = Math.floor(s.y * k);
          texture.add(s.key, 0, x, y, Math.max(1, Math.ceil((s.x + s.w) * k) - x), Math.max(1, Math.ceil((s.y + s.h) * k) - y));
        }
        bytes += canvas.width * canvas.height * 4;
      }
      for (const s of own) frames.set(s.key, { page, part: parts[s.key]! });
    }
    atlas = { frames, pages, bytes, ms: performance.now() - started };
    return atlas;
  })();
  return building.finally(() => {
    building = null;
  });
}
