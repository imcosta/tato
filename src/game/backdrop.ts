// Scene backgrounds in the painted look: a gradient sky, layered hills, soft
// glows and paper grain, covering the design canvas and the overscan area.
// The painting itself lives in src/art/paint.ts; here it becomes textures.
//
//   paintedBackground(this, {
//     key: 'bg-garden',
//     sky: DAY_SKY,
//     glows: [{ x: 1650, y: 170, r: 320, color: PALETTE.sunGlow, alpha: 0.9 }],
//     layers: gardenLayers(640),
//   });
//
// Depths: the background is at BACKGROUND_DEPTH and the grain at GRAIN_DEPTH,
// both below anything a scene draws, so characters and touchable things stay
// crisp and without grain.

import * as Phaser from 'phaser';
import { PAINT_MARGIN_X, PAINT_MARGIN_Y, edgeColors, paintBackground, paintGrain, type BackgroundSpec } from '../art/paint';
import { toNumber } from './colors';
import { CENTER_Y, HEIGHT, OVERSCAN, WIDTH } from './screen';

export const BACKGROUND_DEPTH = -1000;
export const GRAIN_DEPTH = -990;
/** Default opacity of the grain over a background. */
export const GRAIN_ALPHA = 0.4;
const GRAIN_KEY = 'paper-grain';

export interface PaintedOptions {
  /** Opacity of the paper grain on top; 0 for none. Default GRAIN_ALPHA. */
  grain?: number;
  /** Depth of the background (the grain goes 10 above). Default BACKGROUND_DEPTH. */
  depth?: number;
}

/** Makes the grain texture if it does not exist yet. Boot calls it once. */
export function ensureGrain(textures: Phaser.Textures.TextureManager): void {
  if (!textures.exists(GRAIN_KEY)) textures.addCanvas(GRAIN_KEY, paintGrain());
}

/**
 * Paper grain over the whole screen, as a tiling sprite. Put it right above
 * the background and below everything else. `width` is the scene's design
 * width, for scenes wider than the screen.
 */
export function addGrain(scene: Phaser.Scene, alpha = GRAIN_ALPHA, depth = GRAIN_DEPTH, width = WIDTH): Phaser.GameObjects.TileSprite {
  ensureGrain(scene.textures);
  return scene.add
    .tileSprite(width / 2, CENTER_Y, width + OVERSCAN * 2, HEIGHT + OVERSCAN * 2, GRAIN_KEY)
    .setAlpha(alpha)
    .setDepth(depth);
}

/** Widest slice of a wide background painted in one texture, in design pixels. */
const SLICE = 2400;

/** One painted texture: where it starts and how wide it is, in design pixels. */
interface Slice {
  texture: Phaser.Textures.Texture;
  from: number;
  width: number;
}

/** Makes (once) and returns the textures of a background spec: one, or several side by side if it is wide. */
function backgroundTextures(scene: Phaser.Scene, spec: BackgroundSpec): Slice[] {
  const width = spec.width ?? WIDTH;
  const start = -PAINT_MARGIN_X;
  const end = width + PAINT_MARGIN_X;
  const count = width === WIDTH ? 1 : Math.ceil((end - start) / SLICE);
  const slices: Slice[] = [];
  for (let i = 0; i < count; i++) {
    const from = start + i * SLICE;
    const to = count === 1 ? end : Math.min(end, from + SLICE);
    const key = count === 1 ? spec.key : `${spec.key}#${i}`;
    if (!scene.textures.exists(key)) {
      performance.mark(`paint:${key}`);
      const canvas = paintBackground(spec, from, to);
      const texture = scene.textures.addCanvas(key, canvas)!;
      // Two thin columns at the edges, stretched sideways on very wide screens.
      texture.add('left-edge', 0, 1, 0, 2, canvas.height);
      texture.add('right-edge', 0, canvas.width - 3, 0, 2, canvas.height);
      performance.measure(`paint:${key}`, `paint:${key}`);
    }
    slices.push({ texture: scene.textures.get(key), from, width: to - from });
  }
  return slices;
}

/**
 * Paints a background (once per key; later calls reuse the texture) and puts
 * it in the scene, covering any screen shape. Returns a container with all
 * its parts, so a scene can fade or hide it as a whole, or move it sideways
 * if it is wider than the screen (`spec.width`).
 */
export function paintedBackground(scene: Phaser.Scene, spec: BackgroundSpec, options: PaintedOptions = {}): Phaser.GameObjects.Container {
  const depth = options.depth ?? BACKGROUND_DEPTH;
  const width = spec.width ?? WIDTH;
  const slices = backgroundTextures(scene, spec);
  const first = slices[0]!;
  const last = slices.at(-1)!;
  const { top, bottom } = edgeColors(spec);
  const paintedH = HEIGHT + PAINT_MARGIN_Y * 2;
  const fullW = width + OVERSCAN * 2;
  const sideW = OVERSCAN - PAINT_MARGIN_X;
  const parts: Phaser.GameObjects.GameObject[] = [
    // Flat sky above and flat ground below the painted area.
    scene.add.rectangle(width / 2, -PAINT_MARGIN_Y - OVERSCAN / 2, fullW, OVERSCAN, toNumber(top)),
    scene.add.rectangle(width / 2, HEIGHT + PAINT_MARGIN_Y + OVERSCAN / 2, fullW, OVERSCAN, toNumber(bottom)),
    scene.add.image(-PAINT_MARGIN_X - sideW / 2, CENTER_Y, first.texture, 'left-edge').setDisplaySize(sideW + 2, paintedH),
    scene.add.image(width + PAINT_MARGIN_X + sideW / 2, CENTER_Y, last.texture, 'right-edge').setDisplaySize(sideW + 2, paintedH),
    ...slices.map((s) => scene.add.image(s.from + s.width / 2, CENTER_Y, s.texture, '__BASE').setDisplaySize(s.width, paintedH)),
  ];
  const container = scene.add.container(0, 0, parts).setDepth(depth).setName(`background:${spec.key}`);
  const grain = options.grain ?? GRAIN_ALPHA;
  if (grain > 0) container.add(addGrain(scene, grain, GRAIN_DEPTH, width));
  return container;
}
