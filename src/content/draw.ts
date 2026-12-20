// The Draw door (D-56): what the child can draw with. Data and pure functions
// only, no Phaser.

import { wordOfColor, wordOfPicture } from './words';

/** How many drawings the wall holds. When it is full an adult frees room; nothing is ever deleted by itself. */
export const MAX_DRAWINGS = 30;

/** The sheet's own pixels, whatever the screen: what is saved and shared. */
export const SHEET_WIDTH = 1440;
export const SHEET_HEIGHT = 960;
/** The gallery's small copy. */
export const THUMB_WIDTH = 360;
export const THUMB_HEIGHT = 240;
/** The paper under the paint (it is part of the saved picture). */
export const PAPER = '#fffdf7';

/** How many steps the undo arrow goes back. */
export const UNDO_STEPS = 10;

export interface DrawColor {
  key: string;
  hex: string;
  /** The word the game says when it is picked (src/content/words.ts), if there is one. */
  word?: string;
}

export type BrushKind = 'marker' | 'crayon' | 'fat' | 'rainbow' | 'sparkle' | 'eraser';

export interface Brush {
  kind: BrushKind;
  /** Width of its line on the sheet, in sheet pixels. */
  width: number;
}

export const BRUSHES: readonly Brush[] = [
  { kind: 'marker', width: 14 },
  { kind: 'crayon', width: 26 },
  { kind: 'fat', width: 54 },
  { kind: 'rainbow', width: 30 },
  { kind: 'sparkle', width: 40 },
  { kind: 'eraser', width: 70 },
];

export interface Sticker {
  /** Texture key of a drawing the game already has. */
  texture: string;
  /** The word the game says when it is stuck on the sheet, if there is one. */
  word?: string;
}

/** A sticker's size on the sheet goes from MIN to MAX times its starting size, in STEP jumps for the buttons. */
export const STICKER_START = 220; // longest side, in sheet pixels
export const STICKER_MIN_SCALE = 0.5;
export const STICKER_MAX_SCALE = 3;
export const STICKER_SCALE_STEP = 1.3;

export function clampStickerScale(scale: number): number {
  return Math.min(STICKER_MAX_SCALE, Math.max(STICKER_MIN_SCALE, scale));
}

// --- Colours -------------------------------------------------------------------------

/** The paint blobs, always on screen. Red is allowed here: it is the child's own paint. */
export const DRAW_COLORS: readonly DrawColor[] = [
  { key: 'red', hex: '#e0362f', word: wordOfColor('red') },
  { key: 'orange', hex: '#f4963a', word: wordOfColor('orange') },
  { key: 'yellow', hex: '#f6cd3f', word: wordOfColor('yellow') },
  { key: 'green', hex: '#5db46c', word: wordOfColor('green') },
  { key: 'blue', hex: '#4f93d6', word: wordOfColor('blue') },
  { key: 'purple', hex: '#9a6fd0', word: wordOfColor('purple') },
  { key: 'pink', hex: '#f48fb8', word: wordOfColor('pink') },
  { key: 'brown', hex: '#9a6a44', word: wordOfColor('brown') },
  { key: 'ink', hex: '#443d52', word: wordOfColor('ink') },
];

export const DEFAULT_COLOR = 'blue';
export const DEFAULT_BRUSH: BrushKind = 'marker';

export const colorByKey = (key: string): DrawColor | undefined => DRAW_COLORS.find((c) => c.key === key);
export const brushByKind = (kind: BrushKind): Brush => BRUSHES.find((b) => b.kind === kind)!;

/** The colours the rainbow brush runs through (the ones that look like a rainbow). */
const RAINBOW = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink'].map((k) => colorByKey(k)!.hex);
/** Distance (sheet pixels) over which the rainbow goes from one colour to the next. */
export const RAINBOW_SPAN = 90;

const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/**
 * The colour of the rainbow line `distance` pixels after its start. It starts at the colour
 * of the rainbow nearest to `startHex` and goes round and round, softly.
 */
export function rainbowColor(distance: number, startHex: string): string {
  const [r0, g0, b0] = rgbOf(startHex);
  let start = 0;
  let best = Infinity;
  RAINBOW.forEach((hex, i) => {
    const [r, g, b] = rgbOf(hex);
    const d = (r - r0) ** 2 + (g - g0) ** 2 + (b - b0) ** 2;
    if (d < best) {
      best = d;
      start = i;
    }
  });
  const at = start + Math.max(0, distance) / RAINBOW_SPAN;
  const i = Math.floor(at);
  const f = at - i;
  const a = rgbOf(RAINBOW[i % RAINBOW.length]!);
  const b = rgbOf(RAINBOW[(i + 1) % RAINBOW.length]!);
  return `#${a.map((v, k) => Math.round(v + (b[k]! - v) * f).toString(16).padStart(2, '0')).join('')}`;
}

// --- Randomness ------------------------------------------------------------------------

/** A small seeded random generator (0 to 1): the same seed always gives the same marks. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Undo ------------------------------------------------------------------------------

/**
 * The last operations on the sheet (strokes, stuck stickers, mischiefs). When one more
 * than `limit` arrives the oldest no longer fits and is handed back, to be baked into the
 * sheet's base: the child can no longer undo it, but it is never lost.
 */
export class UndoLog<T> {
  readonly items: T[] = [];

  constructor(readonly limit: number = UNDO_STEPS) {}

  get steps(): number {
    return this.items.length;
  }

  push(op: T): T[] {
    this.items.push(op);
    const evicted: T[] = [];
    while (this.items.length > this.limit) evicted.push(this.items.shift()!);
    return evicted;
  }

  pop(): T | undefined {
    return this.items.pop();
  }

  clear(): void {
    this.items.length = 0;
  }
}

// --- Stickers --------------------------------------------------------------------------

const memoryPic = (key: string): Sticker => ({ texture: `memory-pic-${key}`, word: wordOfPicture(key) });

/** The tray: pictures the game already has, in the order the tray shows them (7 by 4). */
export const STICKERS: readonly Sticker[] = [
  { texture: 'cat-head-happy', word: wordOfPicture('mem-cat-slate') },
  ...['thing-duck', 'thing-fish', 'cow', 'sheep', 'bird', 'mem-frog', 'mem-bee', 'mem-turtle', 'mem-rabbit', 'mem-owl', 'mem-snail'].map(memoryPic),
  ...['thing-car', 'mem-bus', 'mem-train', 'mem-plane', 'mem-rocket', 'sailboat'].map(memoryPic),
  ...['sun', 'thing-cloud', 'tree-green', 'goal-star', 'goal-gift', 'thing-cake', 'thing-banana', 'thing-hat', 'teddy'].map(memoryPic),
  memoryPic('mem-cat-calico'),
];

export const TRAY_COLUMNS = 7;
export const TRAY_ROWS = 4;

/** The size after one press of the bigger (+1) or smaller (-1) button. */
export function stepStickerScale(scale: number, direction: 1 | -1): number {
  return clampStickerScale(direction > 0 ? scale * STICKER_SCALE_STEP : scale / STICKER_SCALE_STEP);
}

// --- Where things are on the 1920 × 1200 canvas ---------------------------------------

/** The sheet is shown at this scale, centred here. */
export const PAPER_SCALE = 0.82;
export const PAPER_CENTER = { x: 960, y: 608 };
/** The wooden board under the paper. */
export const BOARD_PAD = 17;

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export const PAPER_BOX: Box = {
  left: PAPER_CENTER.x - (SHEET_WIDTH * PAPER_SCALE) / 2,
  top: PAPER_CENTER.y - (SHEET_HEIGHT * PAPER_SCALE) / 2,
  width: SHEET_WIDTH * PAPER_SCALE,
  height: SHEET_HEIGHT * PAPER_SCALE,
};

export const toSheet = (x: number, y: number): { x: number; y: number } => ({
  x: (x - PAPER_BOX.left) / PAPER_SCALE,
  y: (y - PAPER_BOX.top) / PAPER_SCALE,
});

export const toScreen = (x: number, y: number): { x: number; y: number } => ({
  x: PAPER_BOX.left + x * PAPER_SCALE,
  y: PAPER_BOX.top + y * PAPER_SCALE,
});

/** A touchable thing: its centre and its touch box, in canvas pixels. Nothing is smaller than 140. */
export interface Control {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const COLOR_Y = 1105;
export const BRUSH_Y = 104;

/** The controls that are always there. */
export function staticControls(): Control[] {
  const list: Control[] = [];
  DRAW_COLORS.forEach((c, i) => list.push({ id: `color-${c.key}`, x: 960 + (i - 4) * 170, y: COLOR_Y, w: 150, h: 150 }));
  BRUSHES.forEach((b, i) => list.push({ id: `brush-${b.kind}`, x: 960 + (i - 2.5) * 184, y: BRUSH_Y, w: 176, h: 146 }));
  list.push({ id: 'undo', x: 170, y: 620, w: 200, h: 200 });
  list.push({ id: 'stickers', x: 1750, y: 400, w: 180, h: 180 });
  list.push({ id: 'mischief', x: 1750, y: 620, w: 180, h: 180 });
  list.push({ id: 'hang', x: 1750, y: 840, w: 180, h: 180 });
  return list;
}

/** The cells of the sticker tray, one per sticker. */
export function trayControls(count: number = STICKERS.length): Control[] {
  const cell = 168;
  const left = PAPER_CENTER.x - (TRAY_COLUMNS * cell) / 2;
  const top = PAPER_CENTER.y - (TRAY_ROWS * cell) / 2;
  const out: Control[] = [];
  for (let i = 0; i < count; i++) {
    out.push({ id: `tray-${i}`, x: left + (i % TRAY_COLUMNS) * cell + cell / 2, y: top + Math.floor(i / TRAY_COLUMNS) * cell + cell / 2, w: cell, h: cell });
  }
  return out;
}

/**
 * The three buttons next to a loose sticker (smaller, stick, bigger), under it: `x` is the
 * sticker's centre and `bottom` the lowest point it reaches. They never leave the paper.
 */
export function looseControls(x: number, bottom: number): Control[] {
  const step = 180;
  const cx = Math.min(PAPER_BOX.left + PAPER_BOX.width - 100 - step, Math.max(PAPER_BOX.left + 100 + step, x));
  const cy = Math.min(PAPER_BOX.top + PAPER_BOX.height - 90, Math.max(PAPER_BOX.top + 100, bottom + 100));
  return (['smaller', 'stick', 'bigger'] as const).map((id, i) => ({ id: `sticker-${id}`, x: cx + (i - 1) * step, y: cy, w: 150, h: 150 }));
}

// --- Mischief --------------------------------------------------------------------------

/** What Tato can get up to on the paper, one after the other. */
export type MischiefKind = 'paws' | 'splash' | 'scratch';
export const MISCHIEFS: readonly MischiefKind[] = ['paws', 'splash', 'scratch'];

/**
 * One mark Tato leaves. It appears when the mischief's clock (0 to 1) reaches `t0` and, for the
 * marks that grow (drips, scratches), is complete at `t1`.
 */
export type Mark =
  | { kind: 'paw'; x: number; y: number; angle: number; size: number; t0: number; t1: number }
  | { kind: 'blob'; x: number; y: number; radius: number; lobes: number[]; t0: number; t1: number }
  | { kind: 'drop'; x: number; y: number; radius: number; t0: number; t1: number }
  | { kind: 'drip'; x: number; y: number; length: number; width: number; t0: number; t1: number }
  | { kind: 'scratch'; x0: number; y0: number; x1: number; y1: number; bend: number; width: number; t0: number; t1: number };

/** Where Tato's feet are (sheet pixels) when the clock is at `t`. */
export interface CatKey {
  t: number;
  x: number;
  y: number;
}

export interface Mischief {
  kind: MischiefKind;
  /** How long it plays, in ms. */
  duration: number;
  marks: Mark[];
  cat: CatKey[];
  /** The can of paint, for the splash. */
  can?: { x: number; y: number; tip: number };
}

const clampTo = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Every mischief is a pure function of its seed (and whether the voice made it bigger). */
export function planMischief(kind: MischiefKind, seed: number, big = false): Mischief {
  const rng = mulberry32(seed);
  const W = SHEET_WIDTH;
  const H = SHEET_HEIGHT;
  const k = big ? 1.35 : 1;
  const keep = (x: number, y: number): { x: number; y: number } => ({ x: clampTo(x, 90, W - 90), y: clampTo(y, 330, H - 30) });

  if (kind === 'paws') {
    const dir = rng() < 0.5 ? 1 : -1;
    const margin = 130;
    const length = W - margin * 2;
    const baseY = H * 0.5 + (rng() - 0.5) * H * 0.2;
    const amp = 50 + rng() * 40;
    const waves = 1 + rng() * 0.8;
    const at = (f: number): { x: number; y: number } => ({
      x: dir > 0 ? margin + f * length : W - margin - f * length,
      y: baseY + Math.sin(f * waves * Math.PI * 2) * amp,
    });
    const count = Math.floor(length / (120 * k)) + 1;
    const marks: Mark[] = [];
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const p = at(f);
      const q = at(Math.min(1, f + 0.01));
      const r = at(Math.max(0, f - 0.01));
      const travel = Math.atan2(q.y - r.y, q.x - r.x);
      const side = i % 2 === 0 ? 1 : -1;
      const off = 26 * k * side;
      const t = 0.1 + 0.8 * f;
      marks.push({
        kind: 'paw',
        x: p.x - Math.sin(travel) * off,
        y: p.y + Math.cos(travel) * off,
        angle: travel + Math.PI / 2,
        size: k * (0.95 + rng() * 0.1),
        t0: t,
        t1: t,
      });
    }
    const cat: CatKey[] = [{ t: 0, ...keep(at(0).x, at(0).y) }];
    for (let i = 0; i <= 12; i++) cat.push({ t: 0.1 + 0.8 * (i / 12), ...keep(at(i / 12).x, at(i / 12).y) });
    cat.push({ t: 1, ...keep(at(1).x, at(1).y) });
    return { kind, duration: 3400, marks, cat };
  }

  if (kind === 'splash') {
    const dir = rng() < 0.5 ? 1 : -1;
    const can = { x: W * (0.42 + rng() * 0.2), y: H * (0.3 + rng() * 0.08), tip: 0.4 };
    const radius = (140 + rng() * 40) * k;
    const cx = can.x;
    const cy = can.y + 130;
    const raw = Array.from({ length: 20 }, () => 0.7 + rng() * 0.6);
    const lobes = raw.map((v, i) => (raw[(i + 19) % 20]! + v * 4 + raw[(i + 1) % 20]!) / 6);
    const marks: Mark[] = [{ kind: 'blob', x: cx, y: cy, radius, lobes, t0: 0.45, t1: 0.45 }];
    const drops = 9 + Math.floor(rng() * 4);
    for (let i = 0; i < drops; i++) {
      const a = rng() * Math.PI * 2;
      const d = radius * (1.25 + rng());
      const r = (7 + rng() * 17) * k;
      const when = 0.45 + rng() * 0.06;
      marks.push({
        kind: 'drop',
        x: clampTo(cx + Math.cos(a) * d, 30, W - 30),
        y: clampTo(cy + Math.sin(a) * d * 0.8, 30, H - 30),
        radius: r,
        t0: when,
        t1: when,
      });
    }
    const drips = 4 + Math.floor(rng() * 2);
    for (let i = 0; i < drips; i++) {
      const x = cx + radius * (-0.75 + (1.5 * (i + 0.2 + rng() * 0.6)) / drips);
      const y = cy + radius * 0.5;
      const t0 = 0.5 + i * 0.03;
      marks.push({
        kind: 'drip',
        x,
        y,
        length: Math.min(110 + rng() * 220, H - 30 - y),
        width: (20 + rng() * 10) * Math.sqrt(k),
        t0,
        t1: Math.min(0.98, t0 + 0.3 + rng() * 0.1),
      });
    }
    const feet = can.y + 280;
    const cat: CatKey[] = [
      { t: 0, ...keep(can.x - dir * 560, feet) },
      { t: 0.38, ...keep(can.x - dir * 230, feet) },
      { t: 0.5, ...keep(can.x - dir * 380, feet + 20) },
      { t: 1, ...keep(can.x - dir * 380, feet + 20) },
    ];
    return { kind, duration: 3600, marks, cat, can };
  }

  // Scratch: sets of parallel claw marks, one set after the other.
  const sets = big ? 4 : 3;
  const marks: Mark[] = [];
  const cat: CatKey[] = [];
  const centers: Array<{ x: number; y: number }> = [];
  for (let s = 0; s < sets; s++) {
    let c = { x: W * (0.2 + rng() * 0.6), y: H * (0.32 + rng() * 0.36) };
    for (let tries = 0; tries < 20 && centers.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 420); tries++) {
      c = { x: W * (0.2 + rng() * 0.6), y: H * (0.32 + rng() * 0.36) };
    }
    centers.push(c);
    const tilt = Math.PI / 2 + (rng() - 0.5) * 0.9;
    const half = ((230 + rng() * 100) * Math.sqrt(k)) / 2;
    const dx = Math.cos(tilt);
    const dy = Math.sin(tilt);
    const lines = 3 + (rng() < 0.4 ? 1 : 0);
    const start = 0.2 + s * (0.7 / sets);
    for (let i = 0; i < lines; i++) {
      const off = (i - (lines - 1) / 2) * 40;
      marks.push({
        kind: 'scratch',
        x0: c.x - dx * half - dy * off,
        y0: c.y - dy * half + dx * off,
        x1: c.x + dx * half - dy * off,
        y1: c.y + dy * half + dx * off,
        bend: (rng() - 0.5) * 30,
        width: 8,
        t0: start + i * 0.015,
        t1: start + 0.11,
      });
    }
    const side = c.x > W / 2 ? 1 : -1;
    const spot = keep(c.x + side * 240, c.y + 150);
    cat.push({ t: Math.max(0, start - 0.05), ...spot }, { t: start + 0.1, ...spot });
  }
  cat.unshift({ t: 0, x: cat[0]!.x, y: cat[0]!.y });
  cat.push({ t: 1, x: cat[cat.length - 1]!.x, y: cat[cat.length - 1]!.y });
  return { kind, duration: 3600, marks, cat };
}

/** Where Tato's feet are at the clock `t` (between the keys, softly). */
export function catAt(keys: readonly CatKey[], t: number): { x: number; y: number } {
  const first = keys[0]!;
  if (t <= first.t) return { x: first.x, y: first.y };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (t <= b.t) {
      const f = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
      const e = f * f * (3 - 2 * f);
      return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
    }
  }
  const last = keys[keys.length - 1]!;
  return { x: last.x, y: last.y };
}

/** How complete a mark is (0 to 1) when the mischief's clock is at `t`. */
export function markAmount(mark: Mark, t: number): number {
  if (mark.t1 <= mark.t0) return t >= mark.t0 ? 1 : 0;
  return clampTo((t - mark.t0) / (mark.t1 - mark.t0), 0, 1);
}
