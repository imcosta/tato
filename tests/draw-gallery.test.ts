import { describe, expect, it } from 'vitest';
import { CAT_SHEET } from '../src/art/cat';
import { DRAW_SHEET } from '../src/art/draw';
import { DRAW_GALLERY_SHEET, FRAME_TONES, frameKey } from '../src/art/draw-gallery';
import { HOUSE_SHEET } from '../src/art/house';
import { toSvg } from '../src/art/svg';
import { MAX_DRAWINGS } from '../src/content/draw';
import {
  ARROW_X,
  COLUMN_X,
  PER_PAGE,
  ROW_Y,
  dotX,
  ghostSlots,
  openingPage,
  pageOf,
  pagesFor,
  slotOf,
  stepPage,
  thumbKey,
  tiltOf,
  toneOf,
} from '../src/game/draw/gallery';

describe('the gallery sheet', () => {
  it.each(Object.entries(DRAW_GALLERY_SHEET))('%s does not repeat attributes in a tag', (_key, drawing) => {
    // A repeated attribute is an XML error and the browser does not load the image.
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('has a frame in every tone, the ghost, both easels and the plant', () => {
    for (const tone of FRAME_TONES) expect(DRAW_GALLERY_SHEET[frameKey(tone)], tone).toBeDefined();
    for (const key of ['draw-gallery-ghost', 'draw-gallery-easel', 'draw-gallery-easel-bare', 'draw-gallery-plant']) expect(DRAW_GALLERY_SHEET[key], key).toBeDefined();
  });

  it('shares no texture key with another sheet: all its keys are its own', () => {
    const taken = new Set([CAT_SHEET, HOUSE_SHEET, DRAW_SHEET].flatMap((s) => Object.keys(s)));
    for (const key of Object.keys(DRAW_GALLERY_SHEET)) {
      expect(taken.has(key), key).toBe(false);
      expect(key.startsWith('draw-gallery-'), key).toBe(true);
    }
  });

  it('has no common dark outline and no red', () => {
    for (const [key, d] of Object.entries(DRAW_GALLERY_SHEET)) {
      expect(toSvg(d), key).not.toMatch(/#3d405b|#2b2d42|#e0362f/i);
    }
  });
});

describe('the wall', () => {
  it('has one page for an empty wall and a page for every six drawings', () => {
    expect(pagesFor(0)).toBe(1);
    expect(pagesFor(1)).toBe(1);
    expect(pagesFor(PER_PAGE)).toBe(1);
    expect(pagesFor(PER_PAGE + 1)).toBe(2);
    expect(pagesFor(MAX_DRAWINGS)).toBe(MAX_DRAWINGS / PER_PAGE);
  });

  it('opens on the page with the newest drawing', () => {
    expect(openingPage(0)).toBe(0);
    expect(openingPage(3)).toBe(0);
    expect(openingPage(7)).toBe(1);
    expect(openingPage(MAX_DRAWINGS)).toBe(pagesFor(MAX_DRAWINGS) - 1);
    // The newest drawing (the last of the list) always hangs on the page the wall opens on.
    for (let n = 1; n <= MAX_DRAWINGS; n++) expect(pageOf(n - 1)).toBe(openingPage(n));
  });

  it('puts every drawing in its own place, left to right and top to bottom, and never two in one place', () => {
    const places = Array.from({ length: MAX_DRAWINGS }, (_, i) => slotOf(i)).map((s) => `${s.page}:${s.x}:${s.y}`);
    expect(new Set(places).size).toBe(MAX_DRAWINGS);
    expect(slotOf(0)).toMatchObject({ x: COLUMN_X[0], y: ROW_Y[0], page: 0 });
    expect(slotOf(2)).toMatchObject({ x: COLUMN_X[2], y: ROW_Y[0] });
    expect(slotOf(3)).toMatchObject({ x: COLUMN_X[0], y: ROW_Y[1] });
    expect(slotOf(PER_PAGE)).toMatchObject({ x: COLUMN_X[0], y: ROW_Y[0], page: 1 });
  });

  it('keeps everything inside the 1600×1200 and 2400×1080 framings, clear of the house button and the clock', () => {
    // Frames are 312×222; the framings show x 160..1760 and y 60..1140.
    for (const x of COLUMN_X) {
      expect(x - 156).toBeGreaterThanOrEqual(160);
      expect(x + 156).toBeLessThanOrEqual(1760);
    }
    for (const y of ROW_Y) {
      expect(y - 111).toBeGreaterThanOrEqual(60);
      expect(y + 111).toBeLessThanOrEqual(1140);
    }
    for (const x of Object.values(ARROW_X)) {
      expect(x - 80).toBeGreaterThanOrEqual(160);
      expect(x + 80).toBeLessThanOrEqual(1760);
    }
  });

  it('the page arrows stop at both ends', () => {
    expect(stepPage(0, -1, 20)).toBe(0);
    expect(stepPage(0, 1, 20)).toBe(1);
    expect(stepPage(pagesFor(20) - 1, 1, 20)).toBe(pagesFor(20) - 1);
  });

  it('shows pale empty places only on the last page and only while there is room', () => {
    expect(ghostSlots(0, 0, true)).toHaveLength(PER_PAGE);
    expect(ghostSlots(4, 0, true)).toEqual([4, 5]);
    expect(ghostSlots(4, 0, false)).toEqual([]);
    expect(ghostSlots(PER_PAGE, 0, true)).toEqual([]);
    expect(ghostSlots(8, 0, true)).toEqual([]);
    expect(ghostSlots(8, 1, true)).toEqual([8, 9, 10, 11]);
    expect(ghostSlots(MAX_DRAWINGS, pagesFor(MAX_DRAWINGS) - 1, false)).toEqual([]);
  });

  it('hangs the frames a little askew, in changing tones, and centres the page dots', () => {
    expect(new Set(Array.from({ length: PER_PAGE }, (_, i) => tiltOf(i))).size).toBeGreaterThan(3);
    expect(Math.max(...Array.from({ length: 12 }, (_, i) => Math.abs(tiltOf(i))))).toBeLessThan(2);
    expect(toneOf(0)).not.toBe(toneOf(1));
    expect(toneOf(0)).toBe(toneOf(FRAME_TONES.length));
    expect(dotX(0, 5) + dotX(4, 5)).toBeCloseTo(2 * dotX(2, 5));
  });

  it('a thumbnail texture changes when the drawing is saved again', () => {
    expect(thumbKey({ id: 'a', updated: 1 })).not.toBe(thumbKey({ id: 'a', updated: 2 }));
  });
});
