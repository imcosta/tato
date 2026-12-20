// Painted backgrounds and paper grain, drawn with the 2D canvas (no SVG
// filters: they cost 70–170 ms per full-screen texture). Pure DOM code, so
// the preview page can use it too; src/game/backdrop.ts turns the results
// into Phaser textures. See docs/style.md.

import { PALETTE } from '../game/colors';

/** Design canvas, repeated here so this file does not depend on Phaser. */
const WIDTH = 1920;
const HEIGHT = 1200;

/** How much is painted around the design canvas; beyond that the edges are stretched. */
export const PAINT_MARGIN_X = 600;
export const PAINT_MARGIN_Y = 360;

/** A band of land: its top edge is a soft wave; it is filled down to the bottom. */
export interface Layer {
  /** Mean height of the top edge, in design pixels. */
  y: number;
  /** Flat colour, or a vertical gradient [top, bottom] from `y` to the bottom of the canvas. */
  color: string | [string, string];
  /** Height of the bumps (0: a straight line). */
  wave?: number;
  /** Rough width of one hill. */
  length?: number;
  /** Changes where the bumps fall. */
  seed?: number;
}

/** A large soft spot of light or colour that fades to nothing at its edge. */
export interface Glow {
  x: number;
  y: number;
  /** Horizontal radius. */
  r: number;
  /** Vertical radius / horizontal one (1: round). */
  squash?: number;
  color: string;
  alpha?: number;
}

/** Many glows scattered at random (seeded) in an area: the uneven wash of gouache. */
export interface Washes {
  seed: number;
  count: number;
  area: [x: number, y: number, width: number, height: number];
  color: string;
  alpha: number;
  radius?: [min: number, max: number];
}

export interface BackgroundSpec {
  /** Texture key; the painting is done once and reused. */
  key: string;
  /** Sky gradient stops, top to bottom, spread from the top of the canvas to `skyEnd`. */
  sky: string[];
  /** Where the sky gradient ends (default: the first layer's `y`, or the canvas bottom). */
  skyEnd?: number;
  /** Soft glows painted on the sky, before the layers (sun halo, light from a window). */
  glows?: Glow[];
  /** Land bands, from the back to the front. */
  layers?: Layer[];
  /** Washes painted after the layers. */
  washes?: Washes[];
  /**
   * Extra painting in design coordinates (x 0..1920, y 0..1200; the margins
   * are negative or beyond). Called after layers and washes.
   */
  paint?: (ctx: CanvasRenderingContext2D) => void;
  /** Pixels per design pixel. 0.5 is plenty for soft backgrounds; raise it if there are crisp shapes. */
  resolution?: number;
  /**
   * Design width of the scene, for scenes wider than the screen that scroll
   * (the house's hallway). Default: the canvas width, 1920.
   */
  width?: number;
}

/** Seeded pseudo-random numbers, so a background looks the same every time. */
export function seeded(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Fills a rounded rectangle (helper for `paint`). */
export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Paints one soft glow (helper for `paint`). */
export function paintGlow(ctx: CanvasRenderingContext2D, g: Glow): void {
  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(1, g.squash ?? 1);
  const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, g.r);
  grad.addColorStop(0, g.color);
  grad.addColorStop(1, `${g.color}00`);
  ctx.globalAlpha = g.alpha ?? 1;
  ctx.fillStyle = grad;
  ctx.fillRect(-g.r, -g.r, g.r * 2, g.r * 2);
  ctx.restore();
}

function paintWashes(ctx: CanvasRenderingContext2D, w: Washes): void {
  const rnd = seeded(w.seed);
  const [x0, y0, ww, hh] = w.area;
  const [rMin, rMax] = w.radius ?? [60, 180];
  for (let i = 0; i < w.count; i++) {
    const r = rMin + rnd() * (rMax - rMin);
    paintGlow(ctx, { x: x0 + rnd() * ww, y: y0 + rnd() * hh, r, squash: 0.45 + rnd() * 0.3, color: w.color, alpha: w.alpha });
  }
}

function paintLayer(ctx: CanvasRenderingContext2D, l: Layer, left: number, right: number, bottom: number): void {
  const rnd = seeded(l.seed ?? Math.round(l.y));
  const length = l.length ?? 900;
  const wave = l.wave ?? 0;
  // Two slow waves of different length: hills that do not look repeated.
  const p1 = rnd() * Math.PI * 2;
  const p2 = rnd() * Math.PI * 2;
  const edge = (x: number): number =>
    l.y - wave * (0.65 * Math.sin((x / length) * Math.PI * 2 + p1) + 0.35 * Math.sin((x / (length * 0.47)) * Math.PI * 2 + p2));
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  // Sampled on a fixed grid, so slices of a wide background meet without a step.
  for (let x = left - (((left % 24) + 24) % 24); x <= right + 24; x += 24) ctx.lineTo(x, edge(x));
  ctx.lineTo(right, bottom);
  ctx.closePath();
  if (typeof l.color === 'string') {
    ctx.fillStyle = l.color;
  } else {
    const grad = ctx.createLinearGradient(0, l.y - wave, 0, bottom);
    grad.addColorStop(0, l.color[0]);
    grad.addColorStop(1, l.color[1]);
    ctx.fillStyle = grad;
  }
  ctx.fill();
}

/** The colour at the very top and at the very bottom of a background: used to extend it past its margins. */
export function edgeColors(spec: BackgroundSpec): { top: string; bottom: string } {
  const last = spec.layers?.at(-1);
  const bottom = last ? (typeof last.color === 'string' ? last.color : last.color[1]) : spec.sky.at(-1)!;
  return { top: spec.sky[0]!, bottom };
}

/**
 * Paints a background on a new canvas that covers the design canvas plus the
 * paint margins. For a wide background, `from` and `to` (design x) paint only
 * that slice of it, so it can be split in textures of a size any device takes.
 */
export function paintBackground(spec: BackgroundSpec, from = -PAINT_MARGIN_X, to = (spec.width ?? WIDTH) + PAINT_MARGIN_X): HTMLCanvasElement {
  const res = spec.resolution ?? 0.5;
  const fullW = to - from;
  const fullH = HEIGHT + PAINT_MARGIN_Y * 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(fullW * res);
  canvas.height = Math.round(fullH * res);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(res, res);
  ctx.translate(-from, PAINT_MARGIN_Y);
  const left = from;
  const right = to;
  const top = -PAINT_MARGIN_Y;
  const bottom = HEIGHT + PAINT_MARGIN_Y;

  // Sky.
  const skyEnd = spec.skyEnd ?? spec.layers?.[0]?.y ?? HEIGHT;
  const sky = ctx.createLinearGradient(0, 0, 0, skyEnd);
  spec.sky.forEach((c, i) => sky.addColorStop(spec.sky.length === 1 ? 0 : i / (spec.sky.length - 1), c));
  ctx.fillStyle = sky;
  ctx.fillRect(left, top, fullW, fullH);

  spec.glows?.forEach((g) => paintGlow(ctx, g));
  spec.layers?.forEach((l) => paintLayer(ctx, l, left, right, bottom));
  spec.washes?.forEach((w) => paintWashes(ctx, w));
  spec.paint?.(ctx);
  return canvas;
}

/** Side of the square, tileable grain texture. */
export const GRAIN_SIZE = 256;

/**
 * Paper grain: warm brown specks with fractal (two-octave value noise plus
 * fine noise) transparency, tileable. Generated once; a few milliseconds.
 */
export function paintGrain(seed = 7): HTMLCanvasElement {
  const n = GRAIN_SIZE;
  const rnd = seeded(seed);
  const lattice = (cell: number): ((x: number, y: number) => number) => {
    const m = n / cell;
    const v = Array.from({ length: m * m }, () => rnd());
    const at = (i: number, j: number): number => v[((j + m) % m) * m + ((i + m) % m)]!;
    return (x, y) => {
      const fx = x / cell;
      const fy = y / cell;
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const tx = fx - i;
      const ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
      const b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return a + (b - a) * sy;
    };
  };
  const coarse = lattice(4);
  const mid = lattice(2);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(n, n);
  const [r, g, b] = [107, 87, 66]; // warm umber, like the study's grain
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const v = 0.3 * coarse(x, y) + 0.3 * mid(x, y) + 0.4 * rnd();
      const alpha = Math.max(0, Math.min(0.4, (v - 0.4) * 0.9));
      const k = (y * n + x) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = b;
      img.data[k + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Ready-made sky for a sunny day: top blue, pale horizon, warm haze. */
export const DAY_SKY = [PALETTE.skyTop, PALETTE.skyHorizon, PALETTE.haze];
/** Ready-made night sky. */
export const NIGHT_SKY = [PALETTE.nightTop, PALETTE.nightLow];

/** A sunny garden: far hills, near hill, grass. Spread it and override what you need. */
export function gardenLayers(horizon = 640): Layer[] {
  return [
    { y: horizon, color: PALETTE.farHill, wave: 44, length: 1300, seed: 3 },
    { y: horizon + 60, color: PALETTE.hill, wave: 30, length: 900, seed: 5 },
    { y: horizon + 120, color: [PALETTE.grass, '#8dbd7f'], wave: 10, length: 1500, seed: 9 },
  ];
}
