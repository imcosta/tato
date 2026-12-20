// "Buscar a Tato": where-is-he scenes built by code, so there are endless
// different ones. A scene is a pure function of (theme, level, seed): the same
// three numbers give the same scene. It returns the ground to paint, the
// props and the crowd as a flat list of placed items (atlas keys, position,
// scale, flip, depth) and which of them are Tato and the three extras.
//
// Difficulty comes from DECOYS, not from tiny figures: other dark grey cats
// without the cape, cats of other colours with capes, and (from the second
// level) red things that are not Tato. From the third level Tato stands partly
// behind something, but his head always shows. The world grows from 1.5×1.5
// screens to 3×3 screens and the crowd from 90 to 600 figures.
//
// What covers what is worked out from boxes: every item has "solid" boxes
// (body and head of a figure, crown of a tree, counter of a stall) and an
// item hides the parts of the items with a smaller depth (further back).

import {
  ACCESSORY_RULES,
  EXTRA_KEYS,
  LOOKS,
  PROPS,
  accessoriesClash,
  accessoryAllowed,
  accessoryKey,
  bodyBox,
  bodyKey,
  headBox,
  partBox,
  type Accessory,
  type AccessoryColor,
  type Box,
  type LookName,
  type Pose,
  type Theme,
} from '../art/seek';

export type { Box, Theme };

// --- Levels -------------------------------------------------------------------------------

export interface Level {
  /** World size in screens (each side): 1.5 = 1.5 × 1.5 screens of 1920×1200 at zoom 1. */
  screens: number;
  /** How many figures (Tato not counted). */
  figures: number;
  /** Dark grey cats like Tato, without his cape and star. */
  grayDecoys: number;
  /** Cats and bunnies with capes of other soft colours. */
  capeDecoys: number;
  /** Red things that are not Tato: balloons, umbrellas, scarves, hats, parasols, awnings, kites. */
  redThings: number;
  /** Cats of other colours with a red cape. */
  redCapes: number;
  /** 0 in the open, 1 next to someone, 2 behind a prop, 3 well behind a prop. */
  hide: 0 | 1 | 2 | 3;
}

/**
 * The difficulty ladder. The first scene is small and has no red but Tato's
 * cape (it is won in under a minute); each scene found climbs one step; the
 * last step repeats with new seeds.
 */
export const LEVELS: Level[] = [
  { screens: 1.5, figures: 90, grayDecoys: 3, capeDecoys: 8, redThings: 0, redCapes: 0, hide: 0 },
  { screens: 2, figures: 190, grayDecoys: 8, capeDecoys: 14, redThings: 5, redCapes: 0, hide: 1 },
  { screens: 2.5, figures: 320, grayDecoys: 14, capeDecoys: 20, redThings: 10, redCapes: 3, hide: 2 },
  { screens: 3, figures: 470, grayDecoys: 22, capeDecoys: 28, redThings: 16, redCapes: 6, hide: 2 },
  { screens: 3, figures: 600, grayDecoys: 30, capeDecoys: 34, redThings: 24, redCapes: 10, hide: 3 },
];
export const MAX_LEVEL = LEVELS.length - 1;

export const levelOf = (index: number): Level => LEVELS[Math.max(0, Math.min(MAX_LEVEL, Math.floor(index)))]!;

// --- Screen and view --------------------------------------------------------------------

export const SCREEN_W = 1920;
export const SCREEN_H = 1200;
/** The closest zoom: a standing figure is about 200 px tall. The atlas is drawn for it. */
export const MAX_ZOOM = 1.5;

/** The fixed things over the map, in design px: nothing important may sit under them at the start. */
export const FIXED_UI = {
  home: { x: 0, y: 0, w: 230, h: 230 },
  clock: { x: SCREEN_W - 230, y: 0, w: 230, h: 230 },
  /** The tray of the extras, bottom middle. */
  tray: { x: SCREEN_W / 2 - 240, y: 1046, w: 480, h: 154 },
  /** Tato's "wanted" picture, bottom left. */
  wanted: { x: 20, y: 930, w: 230, h: 260 },
  /** The plus and minus buttons, bottom right. */
  zoom: { x: SCREEN_W - 210, y: 740, w: 210, h: 460 },
} satisfies Record<string, Box>;

export function worldSize(level: Level): { w: number; h: number } {
  return { w: Math.round(SCREEN_W * level.screens), h: Math.round(SCREEN_H * level.screens) };
}

/** The zoom at which the whole world fits the screen. */
export const fitZoom = (w: number, h: number): number => Math.min(SCREEN_W / w, SCREEN_H / h);

/** A world box seen on the screen at the start (whole world, centred). */
export function atStart(box: Box, w: number, h: number): Box {
  const z = fitZoom(w, h);
  const ox = (SCREEN_W - w * z) / 2;
  const oy = (SCREEN_H - h * z) / 2;
  return { x: ox + box.x * z, y: oy + box.y * z, w: box.w * z, h: box.h * z };
}

// --- Boxes ------------------------------------------------------------------------------------

export const inside = (b: Box, x: number, y: number): boolean => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
export const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const grow = (b: Box, by: number): Box => ({ x: b.x - by, y: b.y - by, w: b.w + 2 * by, h: b.h + 2 * by });
export function union(boxes: Box[]): Box {
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** A box around an anchor, placed in the world at (x, y), scaled and maybe mirrored. */
export function placeBox(b: Box, x: number, y: number, scale: number, flip: boolean): Box {
  const bx = flip ? -(b.x + b.w) : b.x;
  return { x: x + bx * scale, y: y + b.y * scale, w: b.w * scale, h: b.h * scale };
}

// --- Items -------------------------------------------------------------------------------------

export type Gesture = 'hop' | 'wave' | 'spin' | 'squash' | 'roll' | 'rustle' | 'rock';
export type Kind = 'figure' | 'tato' | 'prop' | 'extra' | 'decal';

export interface Placed {
  kind: Kind;
  /** Atlas keys, back to front, all at the same anchor. */
  parts: string[];
  x: number;
  y: number;
  scale: number;
  flip: boolean;
  depth: number;
  /** Bounds in the world. */
  box: Box;
  /** The parts that hide what is behind, in the world. */
  solids: Box[];
  /** The head of a figure, in the world. */
  head?: Box;
  gesture?: Gesture;
  /** Figures: what it is. */
  look?: LookName;
  pose?: Pose;
  /** Wears or is something of the decoy red. */
  red?: boolean;
  /** Why it is there: a grey cat like Tato, a cape of another colour... (for tests and the report). */
  decoy?: 'gray' | 'cape' | 'red-cape' | 'red';
}

/** The ground to paint under everything: a base colour and shapes on it. Tones are names of GROUND_TONES. */
export type GroundShape =
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number; tone: GroundTone }
  | { kind: 'path'; points: Array<[number, number]>; width: number; tone: GroundTone }
  | { kind: 'band'; y: number; amplitude: number; tone: GroundTone; below?: boolean };

export interface Ground {
  base: GroundTone;
  shapes: GroundShape[];
  washes: Array<{ x: number; y: number; r: number; tone: GroundTone; alpha: number }>;
}

/** The colours of the ground, by name. */
export const GROUND_TONES = {
  lawn: '#a9d197',
  lawnShade: '#93c084',
  lawnLight: '#bddca8',
  path: '#e9dcc4',
  pathEdge: '#d9c9ab',
  pond: '#a9d6e8',
  pondEdge: '#8fc2d6',
  pondLight: '#cfeaf3',
  sand: '#f3e3bb',
  sandShade: '#e7d2a3',
  wetSand: '#e2cc9c',
  sea: '#8ecbe0',
  seaDeep: '#78b9d2',
  foam: '#f4fbfb',
  boardwalk: '#dcb488',
  boardwalkShade: '#c99d70',
  plaza: '#ece2cf',
  plazaShade: '#ddd0b6',
  grassEdge: '#b2d4a8',
} as const;
export type GroundTone = keyof typeof GROUND_TONES;

export interface SeekScene {
  theme: Theme;
  level: number;
  seed: number;
  width: number;
  height: number;
  ground: Ground;
  /** Sorted by depth, back to front. */
  items: Placed[];
  /** Index of Tato in items. */
  tato: number;
  /** Indices of the three extras in items. */
  extras: number[];
}

// --- Random --------------------------------------------------------------------------------------

export function random(seed: number): () => number {
  let a = seed >>> 0 || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;
const between = (r: Rng, a: number, b: number): number => a + r() * (b - a);
const pick = <T>(r: Rng, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;
const gauss = (r: Rng): number => (r() + r() + r() - 1.5) / 1.5;
function shuffle<T>(r: Rng, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  return list;
}

// --- Occlusion ------------------------------------------------------------------------------------

/**
 * How much of a box can be seen (0..1): a grid of points over it, each one
 * hidden if a solid of an item drawn in front (higher depth) covers it.
 */
export function visibleFraction(target: Box, depth: number, items: readonly Placed[], ignore: ReadonlySet<Placed> = new Set()): number {
  const front = items.filter((i) => i.depth > depth && !ignore.has(i) && i.solids.length > 0 && overlap(i.box, target));
  const n = 10;
  let seen = 0;
  for (let gx = 0; gx < n; gx++) {
    for (let gy = 0; gy < n; gy++) {
      const x = target.x + ((gx + 0.5) / n) * target.w;
      const y = target.y + ((gy + 0.5) / n) * target.h;
      if (!front.some((i) => i.solids.some((s) => inside(s, x, y)))) seen++;
    }
  }
  return seen / (n * n);
}

/** The visible points of a box: where to touch it (the middle of what shows), or null if nothing shows. */
export function visiblePoint(target: Box, depth: number, items: readonly Placed[]): { x: number; y: number } | null {
  const front = items.filter((i) => i.depth > depth && i.solids.length > 0 && overlap(i.box, target));
  const n = 8;
  let sx = 0;
  let sy = 0;
  let count = 0;
  for (let gx = 0; gx < n; gx++) {
    for (let gy = 0; gy < n; gy++) {
      const x = target.x + ((gx + 0.5) / n) * target.w;
      const y = target.y + ((gy + 0.5) / n) * target.h;
      if (!front.some((i) => i.solids.some((s) => inside(s, x, y)))) {
        sx += x;
        sy += y;
        count++;
      }
    }
  }
  return count ? { x: sx / count, y: sy / count } : null;
}

/**
 * The sides of a cape, where it shows beside the body (world boxes). For a
 * lying figure the cape lies on top: the whole cape.
 */
export function capeWings(item: Placed): Box[] {
  const cape = item.parts.find((p) => p.startsWith('a-cape-'));
  if (!cape || !item.pose) return [];
  const b = partBox(cape);
  if (item.pose === 'lie') return [placeBox(b, item.x, item.y, item.scale, item.flip)];
  const body = bodyBox(item.pose);
  const top = b.y + b.h * 0.35;
  const left = { x: b.x, y: top, w: body.x + 4 - b.x, h: b.y + b.h - top };
  const right = { x: body.x + body.w - 4, y: top, w: b.x + b.w - (body.x + body.w - 4), h: b.y + b.h - top };
  return [left, right].map((w) => placeBox(w, item.x, item.y, item.scale, item.flip));
}

/** The part of a figure to look for: head, body and (for Tato) the cape. */
export function figureTarget(item: Placed): Box {
  return union([item.head!, ...item.solids]);
}

// --- Building items ---------------------------------------------------------------------------------

const FLAT_DEPTH = -1_000_000;
const FLOAT_DEPTH = 1_000_000;

function makeProp(key: string, x: number, y: number, scale = 1, flip = false): Placed {
  const info = PROPS[key]!;
  const depth = info.flat ? FLAT_DEPTH + y : info.floats ? FLOAT_DEPTH + y : y;
  return {
    kind: key.startsWith('d-') ? 'decal' : 'prop',
    parts: [key],
    x,
    y,
    scale,
    flip,
    depth,
    box: placeBox(info.box, x, y, scale, flip),
    solids: info.solids.map((s) => placeBox(s, x, y, scale, flip)),
    gesture: gestureOfProp(key),
    red: key.endsWith('-red'),
  };
}

function gestureOfProp(key: string): Gesture | undefined {
  if (/^p-(tree|pine|bush|hedge|palm)/.test(key)) return 'rustle';
  if (/^p-(kite|boat|parasol|flag|balloons)/.test(key)) return 'rock';
  if (/^p-(duck|ball|bucket)/.test(key)) return 'hop';
  return undefined;
}

export interface Outfit {
  look: LookName;
  pose: Pose;
  accessories: Array<{ a: Accessory; color: AccessoryColor }>;
}

/** The parts of a figure, back to front: back accessories, body, front accessories. */
export function figureParts(o: Outfit): string[] {
  const back = o.accessories.filter(({ a }) => !ACCESSORY_RULES[a].front(o.pose)).map(({ a, color }) => accessoryKey(a, color, o.pose));
  const front = o.accessories.filter(({ a }) => ACCESSORY_RULES[a].front(o.pose)).map(({ a, color }) => accessoryKey(a, color, o.pose));
  return [...back, bodyKey(o.look, o.pose), ...front];
}

function makeFigure(o: Outfit, x: number, y: number, scale: number, flip: boolean, kind: Kind = 'figure'): Placed {
  const parts = figureParts(o);
  const animal = LOOKS[o.look].animal;
  const solids = [placeBox(bodyBox(o.pose), x, y, scale, flip), placeBox(headBox(o.pose, animal), x, y, scale, flip)];
  const umbrella = o.accessories.find(({ a }) => a === 'umbrella');
  if (umbrella) {
    const b = partBox(accessoryKey('umbrella', umbrella.color, o.pose));
    solids.push(placeBox({ x: b.x, y: b.y, w: b.w, h: 52 }, x, y, scale, flip));
  }
  const cape = o.accessories.find(({ a }) => a === 'cape');
  if (cape) solids.push(placeBox(partBox(accessoryKey('cape', cape.color, o.pose)), x, y, scale, flip));
  const red = o.accessories.some(({ color }) => color === 'red');
  return {
    kind,
    parts,
    x,
    y,
    scale,
    flip,
    depth: y,
    box: union(parts.map((p) => placeBox(partBox(p), x, y, scale, flip))),
    solids,
    head: placeBox(headBox(o.pose, animal), x, y, scale, flip),
    gesture: o.pose === 'lie' ? 'roll' : undefined,
    look: o.look,
    pose: o.pose,
    red: kind === 'tato' ? false : red,
  };
}

// --- Themes ------------------------------------------------------------------------------------------

interface Attraction {
  x: number;
  y: number;
  r: number;
  weight: number;
  /** Poses the crowd takes there. */
  poses?: Pose[];
}

interface Layout {
  ground: Ground;
  props: Placed[];
  attractions: Attraction[];
  /** Can a figure stand here (ground only; props are checked apart)? */
  walkable: (x: number, y: number) => boolean;
  /** Fixed spots for figures (vendors behind counters). */
  spots: Array<{ x: number; y: number; pose: Pose }>;
}

interface Budget {
  /** Red props still allowed. */
  red: number;
}

const areaOf = (w: number, h: number): number => (w * h) / (SCREEN_W * SCREEN_H);

/** Distance from a point to a polyline. */
function distanceToPath(points: Array<[number, number]>, x: number, y: number): number {
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i]!;
    const [bx, by] = points[i + 1]!;
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}

/** A wavy path between two points, as a polyline. */
function wavyPath(r: Rng, from: [number, number], to: [number, number], steps = 6): Array<[number, number]> {
  const points: Array<[number, number]> = [from];
  const [fx, fy] = from;
  const [tx, ty] = to;
  const len = Math.hypot(tx - fx, ty - fy);
  const nx = -(ty - fy) / len;
  const ny = (tx - fx) / len;
  const phase = r() * Math.PI * 2;
  const amp = between(r, 60, 160);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const off = Math.sin(t * Math.PI * 2 + phase) * amp * Math.sin(t * Math.PI);
    points.push([fx + (tx - fx) * t + nx * off, fy + (ty - fy) * t + ny * off]);
  }
  points.push(to);
  return points;
}

/** Puts props of one kind where they fit: on allowed ground, apart from the other props. */
function scatter(
  _r: Rng,
  props: Placed[],
  count: number,
  make: (x: number, y: number) => Placed | null,
  where: () => [number, number],
  ok: (x: number, y: number) => boolean,
  gap: number,
): Placed[] {
  const placed: Placed[] = [];
  for (let tries = 0; placed.length < count && tries < count * 40; tries++) {
    const [x, y] = where();
    if (!ok(x, y)) continue;
    const p = make(x, y);
    if (!p) continue;
    const foot = PROPS[p.parts[0]!]!.footprint;
    const fp = grow(placeBox(foot, x, y, p.scale, p.flip), gap);
    if (props.some((o) => o.kind === 'prop' && overlap(fp, placeBox(PROPS[o.parts[0]!]!.footprint, o.x, o.y, o.scale, o.flip)))) continue;
    props.push(p);
    placed.push(p);
  }
  return placed;
}

/** A colour for a prop that comes in colours: red while the budget allows it, else a soft one. */
function propColor(r: Rng, budget: Budget, chance = 0.35): AccessoryColor {
  if (budget.red > 0 && r() < chance) {
    budget.red--;
    return 'red';
  }
  return pick(r, ['blue', 'yellow', 'sage', 'lilac', 'teal'] as const);
}

function decals(r: Rng, props: Placed[], w: number, h: number, list: Array<[string, number]>, ok: (x: number, y: number) => boolean): void {
  for (const [key, count] of list) {
    for (let i = 0, tries = 0; i < count && tries < count * 6; tries++) {
      const x = between(r, 20, w - 20);
      const y = between(r, 30, h - 10);
      if (!ok(x, y)) continue;
      props.push(makeProp(key, x, y, between(r, 0.85, 1.2), r() < 0.5));
      i++;
    }
  }
}

function park(r: Rng, w: number, h: number, budget: Budget): Layout {
  const area = areaOf(w, h);
  const plaza = { x: w * between(r, 0.38, 0.62), y: h * between(r, 0.38, 0.62), r: 230 + Math.min(w, h) * 0.06 };
  const paths: Array<Array<[number, number]>> = [];
  const edges: Array<[number, number]> = [
    [between(r, 0.15, 0.4) * w, -60],
    [w + 60, between(r, 0.2, 0.5) * h],
    [between(r, 0.55, 0.85) * w, h + 60],
    [-60, between(r, 0.5, 0.8) * h],
  ];
  for (const e of edges) paths.push(wavyPath(r, e, [plaza.x, plaza.y]));
  if (w > 3000) paths.push(wavyPath(r, [-60, between(r, 0.15, 0.3) * h], [w + 60, between(r, 0.7, 0.9) * h], 8));
  const PATH_W = 120;
  const ponds: Array<{ x: number; y: number; rx: number; ry: number }> = [];
  for (let i = 0, tries = 0; i < (w > 3500 ? 2 : 1) && tries < 80; tries++) {
    const rx = between(r, 220, 340);
    const ry = rx * between(r, 0.45, 0.6);
    const x = between(r, rx + 100, w - rx - 100);
    const y = between(r, ry + 260, h - ry - 260);
    if (Math.hypot(x - plaza.x, y - plaza.y) < plaza.r + rx + 140) continue;
    if (ponds.some((p) => Math.hypot(x - p.x, y - p.y) < rx + p.rx + 200)) continue;
    if (paths.some((p) => distanceToPath(p, x, y) < Math.max(rx, ry) + 40)) continue;
    ponds.push({ x, y, rx, ry });
    i++;
  }
  const inPond = (x: number, y: number, margin = 0): boolean => ponds.some((p) => ((x - p.x) / (p.rx + margin)) ** 2 + ((y - p.y) / (p.ry + margin)) ** 2 < 1);
  const onPath = (x: number, y: number, margin = 0): boolean => paths.some((p) => distanceToPath(p, x, y) < PATH_W / 2 + margin);
  const inPlaza = (x: number, y: number, margin = 0): boolean => Math.hypot(x - plaza.x, y - plaza.y) < plaza.r + margin;
  const lawn = (x: number, y: number): boolean => !inPond(x, y, 50) && !onPath(x, y, 30) && !inPlaza(x, y, 40);

  const ground: Ground = {
    base: 'lawn',
    shapes: [
      ...paths.map((points) => ({ kind: 'path' as const, points, width: PATH_W + 16, tone: 'pathEdge' as const })),
      ...paths.map((points) => ({ kind: 'path' as const, points, width: PATH_W, tone: 'path' as const })),
      { kind: 'ellipse', x: plaza.x, y: plaza.y, rx: plaza.r + 10, ry: plaza.r * 0.8 + 10, tone: 'pathEdge' },
      { kind: 'ellipse', x: plaza.x, y: plaza.y, rx: plaza.r, ry: plaza.r * 0.8, tone: 'path' },
      ...ponds.flatMap((p) => [
        { kind: 'ellipse' as const, x: p.x, y: p.y + 8, rx: p.rx + 14, ry: p.ry + 12, tone: 'pondEdge' as const },
        { kind: 'ellipse' as const, x: p.x, y: p.y, rx: p.rx, ry: p.ry, tone: 'pond' as const },
        { kind: 'ellipse' as const, x: p.x - p.rx * 0.3, y: p.y - p.ry * 0.3, rx: p.rx * 0.4, ry: p.ry * 0.2, tone: 'pondLight' as const },
      ]),
    ],
    washes: Array.from({ length: Math.round(area * 14) }, () => ({
      x: between(r, 0, w),
      y: between(r, 0, h),
      r: between(r, 120, 320),
      tone: pick(r, ['lawnShade', 'lawnLight'] as const),
      alpha: between(r, 0.25, 0.5),
    })),
  };

  const props: Placed[] = [];
  const attractions: Attraction[] = [];
  const any = (): [number, number] => [between(r, 40, w - 40), between(r, 120, h)];
  props.push(makeProp('p-fountain', plaza.x, plaza.y + 40));
  attractions.push({ x: plaza.x, y: plaza.y + 40, r: plaza.r * 0.9, weight: 4 });
  const trees = scatter(r, props, Math.round(area * 4.5), (x, y) => makeProp(r() < 0.6 ? 'p-tree' : 'p-tree-light', x, y, between(r, 0.9, 1.15), r() < 0.5), any, lawn, 70);
  scatter(r, props, Math.round(area * 1.4), (x, y) => makeProp('p-pine', x, y, between(r, 0.9, 1.1)), any, lawn, 50);
  scatter(
    r,
    props,
    Math.round(area * 6),
    (x, y) => makeProp(r() < 0.5 ? 'p-bush' : 'p-bush-light', x, y, between(r, 0.85, 1.15), r() < 0.5),
    () => {
      if (trees.length && r() < 0.5) {
        const t = pick(r, trees);
        return [t.x + between(r, -140, 140), t.y + between(r, 20, 90)];
      }
      return any();
    },
    lawn,
    10,
  );
  scatter(r, props, Math.round(area * 1), (x, y) => makeProp('p-hedge', x, y), any, lawn, 30);
  const alongPath = (side: number): [number, number] => {
    const p = pick(r, paths);
    const i = Math.floor(r() * (p.length - 1));
    const [ax, ay] = p[i]!;
    const [bx, by] = p[i + 1]!;
    const t = r();
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const off = (PATH_W / 2 + side) * (r() < 0.5 ? -1 : 1);
    return [ax + (bx - ax) * t + (-(by - ay) / len) * off, ay + (by - ay) * t + ((bx - ax) / len) * off];
  };
  const benches = scatter(r, props, Math.round(area * 2), (x, y) => makeProp('p-bench', x, y), () => alongPath(50), (x, y) => lawn(x, y) || !inPond(x, y, 40), 30);
  for (const b of benches) attractions.push({ x: b.x, y: b.y + 2, r: 50, weight: 1.5, poses: ['sit'] });
  scatter(r, props, Math.round(area * 1.5), (x, y) => makeProp('p-lamp', x, y), () => alongPath(24), (x, y) => !inPond(x, y, 30), 20);
  scatter(r, props, Math.round(area * 1.2), (x, y) => makeProp('p-flowerbed', x, y, between(r, 0.9, 1.2)), any, lawn, 40);
  const blankets = scatter(r, props, Math.round(area * 1.2), (x, y) => makeProp(`p-blanket-${propColor(r, budget, 0.3)}`, x, y, 1, r() < 0.5), any, lawn, 60);
  for (const b of blankets) attractions.push({ x: b.x, y: b.y + 10, r: 90, weight: 2, poses: ['sit', 'lie', 'sit', 'wave'] });
  scatter(r, props, Math.round(area * 0.8), (x, y) => makeProp(`p-kite-${propColor(r, budget, 0.4)}`, x, y, between(r, 0.9, 1.2), r() < 0.5), any, () => true, 300);
  for (const p of ponds) {
    for (let i = 0; i < 4; i++) {
      const a = r() * Math.PI * 2;
      const k = between(r, 0.2, 0.7);
      props.push(makeProp('p-duck', p.x + Math.cos(a) * p.rx * k, p.y + Math.sin(a) * p.ry * k, 1, r() < 0.5));
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + r();
      attractions.push({ x: p.x + Math.cos(a) * (p.rx + 70), y: p.y + Math.sin(a) * (p.ry + 60), r: 50, weight: 0.6 });
    }
  }
  for (const p of paths) {
    for (let i = 0; i < p.length; i++) attractions.push({ x: p[i]![0], y: p[i]![1], r: 90, weight: 0.8 });
  }
  decals(
    r,
    props,
    w,
    h,
    [
      ['d-tuft', Math.round(area * 26)],
      ['d-tuft-light', Math.round(area * 16)],
      ['d-daisy', Math.round(area * 12)],
      ['d-daisy-lilac', Math.round(area * 8)],
      ['d-daisy-yellow', Math.round(area * 8)],
    ],
    lawn,
  );
  decals(r, props, w, h, [['d-pebble', Math.round(area * 14)]], (x, y) => onPath(x, y) || inPlaza(x, y));
  return { ground, props, attractions, walkable: (x, y) => !inPond(x, y, 30), spots: [] };
}

function beach(r: Rng, w: number, h: number, budget: Budget): Layout {
  const area = areaOf(w, h);
  const seaY = Math.round(h * between(r, 0.16, 0.2));
  const walkY = h - 230;
  const wave = (x: number): number => seaY + Math.sin(x / 260 + 1.3) * 22 + Math.sin(x / 97) * 8;
  const ground: Ground = {
    base: 'sand',
    shapes: [
      { kind: 'band', y: seaY + 60, amplitude: 26, tone: 'wetSand' },
      { kind: 'band', y: seaY + 14, amplitude: 24, tone: 'foam' },
      { kind: 'band', y: seaY, amplitude: 22, tone: 'sea' },
      { kind: 'band', y: seaY * 0.45, amplitude: 14, tone: 'seaDeep' },
      { kind: 'band', y: walkY - 14, amplitude: 0, tone: 'boardwalkShade', below: true },
      { kind: 'band', y: walkY, amplitude: 0, tone: 'boardwalk', below: true },
    ],
    washes: Array.from({ length: Math.round(area * 12) }, () => ({
      x: between(r, 0, w),
      y: between(r, seaY + 100, walkY),
      r: between(r, 120, 300),
      tone: 'sandShade' as const,
      alpha: between(r, 0.25, 0.5),
    })),
  };
  const inSea = (x: number, y: number): boolean => y < wave(x) + 20;
  const sand = (x: number, y: number): boolean => y > wave(x) + 70 && y < walkY - 30;
  const props: Placed[] = [];
  const attractions: Attraction[] = [];
  const onSand = (): [number, number] => [between(r, 60, w - 60), between(r, seaY + 120, walkY - 40)];
  const parasols = scatter(r, props, Math.round(area * 4), (x, y) => makeProp(`p-parasol-${propColor(r, budget, 0.3)}`, x, y, between(r, 0.9, 1.1)), onSand, sand, 110);
  for (const p of parasols) {
    attractions.push({ x: p.x, y: p.y + 30, r: 90, weight: 2, poses: ['lie', 'sit', 'sit', 'stand'] });
    const n = r() < 0.5 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const t = makeProp(`p-towel-${propColor(r, budget, 0.25)}`, p.x + between(r, -110, 110), p.y + between(r, 10, 70), 1, r() < 0.5);
      props.push(t);
      attractions.push({ x: t.x, y: t.y - 6, r: 30, weight: 1.5, poses: ['lie'] });
    }
  }
  scatter(r, props, Math.round(area * 1.5), (x, y) => makeProp(`p-deckchair-${propColor(r, budget, 0.2)}`, x, y, 1, r() < 0.5), onSand, sand, 20);
  const castles = scatter(r, props, Math.round(area * 1.6), (x, y) => makeProp('p-sandcastle', x, y, between(r, 0.85, 1.1)), () => [between(r, 60, w - 60), between(r, seaY + 110, seaY + 420)], sand, 40);
  for (const c of castles) attractions.push({ x: c.x, y: c.y + 30, r: 70, weight: 2, poses: ['sit', 'sit', 'wave'] });
  scatter(r, props, Math.max(1, Math.round(w / 2600)), (x, y) => makeProp('p-tower', x, y), () => [between(r, 200, w - 200), between(r, seaY + 160, seaY + 300)], sand, 120);
  scatter(r, props, Math.round(area * 0.8), (x, y) => makeProp('p-rock', x, y, between(r, 0.8, 1.2), r() < 0.5), () => [between(r, 60, w - 60), between(r, seaY + 80, seaY + 140)], () => true, 60);
  scatter(r, props, Math.round(area * 1.2), (x, y) => makeProp('p-palm', x, y, between(r, 0.9, 1.1), r() < 0.5), () => [between(r, 80, w - 80), between(r, walkY - 50, walkY - 20)], () => true, 260);
  scatter(r, props, Math.round(area * 1.4), (x, y) => makeProp('p-bucket', x, y), onSand, sand, 20);
  scatter(r, props, Math.round(area * 1.6), (x, y) => makeProp(`p-ball-${propColor(r, budget, 0.3)}`, x, y), onSand, sand, 20);
  scatter(r, props, Math.round(area * 1.1), (x, y) => makeProp(`p-boat-${propColor(r, budget, 0.25)}`, x, y, between(r, 0.8, 1.05), r() < 0.5), () => [between(r, 120, w - 120), between(r, 200, seaY - 30)], (x, y) => y < wave(x) - 20, 120);
  scatter(r, props, Math.round(area * 0.5), (x, y) => makeProp('p-cart', x, y, 1, r() < 0.5), () => [between(r, 120, w - 120), between(r, walkY + 70, h - 30)], () => true, 200);
  for (let x = 100; x < w; x += 220) attractions.push({ x, y: seaY + 95, r: 60, weight: 0.7 });
  for (let x = 100; x < w; x += 260) attractions.push({ x, y: walkY + 110, r: 70, weight: 0.8 });
  decals(r, props, w, h, [['d-shell', Math.round(area * 22)], ['d-pebble-sand', Math.round(area * 10)]], sand);
  decals(r, props, w, h, [['d-tuft-dune', Math.round(area * 12)]], (_x, y) => y > walkY - 50 && y < walkY - 10);
  return { ground, props, attractions, walkable: (x, y) => !inSea(x, y), spots: [] };
}

function fair(r: Rng, w: number, h: number, budget: Budget): Layout {
  const area = areaOf(w, h);
  const ground: Ground = {
    base: 'plaza',
    shapes: [
      { kind: 'band', y: 150, amplitude: 18, tone: 'grassEdge' },
      ...Array.from({ length: Math.round(area * 3) }, () => {
        const x = r() < 0.5 ? between(r, 0, w * 0.12) : between(r, w * 0.88, w);
        return { kind: 'ellipse' as const, x, y: between(r, 200, h), rx: between(r, 140, 260), ry: between(r, 80, 140), tone: 'grassEdge' as const };
      }),
    ],
    washes: Array.from({ length: Math.round(area * 14) }, () => ({
      x: between(r, 0, w),
      y: between(r, 0, h),
      r: between(r, 100, 260),
      tone: 'plazaShade' as const,
      alpha: between(r, 0.3, 0.6),
    })),
  };
  const props: Placed[] = [];
  const attractions: Attraction[] = [];
  const spots: Layout['spots'] = [];
  const carousel = makeProp('p-carousel', w * between(r, 0.35, 0.65), h * between(r, 0.4, 0.62));
  props.push(carousel);
  attractions.push({ x: carousel.x, y: carousel.y + 60, r: 240, weight: 4 });
  // Rows of stalls with aisles between them.
  const rows = Math.max(2, Math.round((h - 300) / 460));
  for (let i = 0; i < rows; i++) {
    const y = 330 + ((h - 420) * (i + 0.5)) / rows;
    for (let x = between(r, 140, 300); x < w - 140; x += between(r, 330, 470)) {
      if (Math.abs(x - carousel.x) < 340 && Math.abs(y - carousel.y) < 300) continue;
      if (r() < 0.18) continue;
      const key = r() < 0.75 ? `p-stall-${propColor(r, budget, 0.3)}` : `p-tent-${propColor(r, budget, 0.2)}`;
      const s = makeProp(key, x + between(r, -30, 30), y + between(r, -30, 30));
      if (props.some((o) => o.kind === 'prop' && overlap(grow(placeBox(PROPS[key]!.footprint, s.x, s.y, 1, false), 30), placeBox(PROPS[o.parts[0]!]!.footprint, o.x, o.y, o.scale, o.flip)))) continue;
      props.push(s);
      attractions.push({ x: s.x, y: s.y + 70, r: 80, weight: 2 });
      // The stallkeeper stands behind the counter: only the head and shoulders show.
      if (key.startsWith('p-stall')) spots.push({ x: s.x + between(r, -50, 50), y: s.y - between(r, 26, 36), pose: r() < 0.7 ? 'stand' : 'wave' });
    }
  }
  const any = (): [number, number] => [between(r, 60, w - 60), between(r, 220, h - 20)];
  const free = (): boolean => true;
  scatter(r, props, Math.round(area * 0.7), (x, y) => makeProp('p-balloons', x, y), any, free, 40);
  scatter(r, props, Math.round(area * 2.2), (x, y) => makeProp('p-crates', x, y, between(r, 0.9, 1.1), r() < 0.5), any, free, 20);
  scatter(r, props, Math.round(area * 1.6), (x, y) => makeProp('p-barrel', x, y), any, free, 20);
  scatter(r, props, Math.round(area * 1), (x, y) => makeProp(`p-flag-${propColor(r, budget, 0.3)}`, x, y, 1, r() < 0.5), any, free, 60);
  scatter(r, props, Math.round(area * 1), (x, y) => makeProp('p-lamp', x, y), any, free, 40);
  scatter(r, props, Math.round(area * 0.5), (x, y) => makeProp('p-cart', x, y, 1, r() < 0.5), any, free, 60);
  scatter(r, props, Math.round(area * 1.2), (x, y) => makeProp('p-tree-light', x, y, between(r, 0.8, 1), r() < 0.5), () => [r() < 0.5 ? between(r, 60, 220) : between(r, w - 220, w - 60), between(r, 200, h)], free, 60);
  decals(r, props, w, h, [['d-cobbles', Math.round(area * 30)]], () => true);
  decals(r, props, w, h, [['d-tuft-light', Math.round(area * 10)]], (_x, y) => y < 170);
  return { ground, props, attractions, walkable: () => true, spots };
}

const THEME_LAYOUT: Record<Theme, (r: Rng, w: number, h: number, budget: Budget) => Layout> = { park, beach, fair };

// --- The crowd --------------------------------------------------------------------------------------

/** Ordinary looks and how often they appear. 'gray' and 'graycollar' come only as decoys, 'black' in hard levels. */
const CROWD_LOOKS: Array<[LookName, number]> = [
  ['cream', 3],
  ['sand', 3],
  ['silver', 3],
  ['brown', 2.5],
  ['white', 3],
  ['lilac', 2],
  ['ginger', 2.5],
  ['bun-white', 1.6],
  ['bun-sand', 1.4],
  ['bun-brown', 1.2],
  ['bun-silver', 1.2],
];

function weighted<T>(r: Rng, list: Array<[T, number]>): T {
  const total = list.reduce((s, [, w]) => s + w, 0);
  let x = r() * total;
  for (const [v, w] of list) {
    x -= w;
    if (x <= 0) return v;
  }
  return list[list.length - 1]![0];
}

const SOFT: AccessoryColor[] = ['blue', 'yellow', 'sage', 'lilac', 'teal'];

/** A random outfit for an ordinary figure: never Tato's (grey fur with a red cape, or his star). */
function outfit(r: Rng, look: LookName, pose: Pose, options: { red?: Accessory; cape?: AccessoryColor; noCape?: boolean }): Outfit {
  const animal = LOOKS[look].animal;
  const accessories: Outfit['accessories'] = [];
  const add = (a: Accessory, color: AccessoryColor): boolean => {
    if (!accessoryAllowed(a, pose, animal) || !ACCESSORY_RULES[a].colors.includes(color)) return false;
    if (accessories.some((o) => accessoriesClash(o.a, a))) return false;
    accessories.push({ a, color });
    return true;
  };
  if (options.cape) add('cape', options.cape);
  if (options.red) {
    if (!add(options.red, 'red')) {
      for (const a of ['scarf', 'balloon', 'umbrella', 'beanie', 'cone'] as Accessory[]) if (add(a, 'red')) break;
    }
  }
  const extra = r() < 0.38 ? 0 : r() < 0.72 ? 1 : 2;
  for (let i = 0, tries = 0; accessories.length < extra + (options.cape ? 1 : 0) + (options.red ? 1 : 0) && tries < 8; tries++) {
    const a = pick(r, ['scarf', 'beanie', 'cone', 'bow', 'glasses', 'balloon', 'umbrella', 'flower', 'cape', 'scarf', 'bow'] as Accessory[]);
    if (a === 'cape' && options.noCape) continue;
    if (add(a, pick(r, ACCESSORY_RULES[a].colors.filter((c) => c !== 'red')))) i++;
  }
  // Tato's look is his alone.
  if (look === 'gray' || look === 'graycollar') {
    const cape = accessories.find((o) => o.a === 'cape');
    if (cape && cape.color === 'red') cape.color = 'blue';
  }
  return { look, pose, accessories };
}

function poseFor(r: Rng, poses?: Pose[]): Pose {
  if (poses) return pick(r, poses);
  return weighted(r, [
    ['stand', 5.5],
    ['wave', 1.6],
    ['sit', 2],
    ['lie', 0.7],
  ]);
}

// --- The scene -----------------------------------------------------------------------------------------

/** Margin from the world's edges where Tato and the extras never are. */
const EDGE = { left: 110, right: 110, top: 200, bottom: 50 };

/** Is a world box clear of the fixed buttons at the start view? */
export function clearOfUi(box: Box, w: number, h: number): boolean {
  const s = atStart(box, w, h);
  return !Object.values(FIXED_UI).some((u) => overlap(grow(u, 14), s));
}

export const TATO_OUTFIT_POSES: Record<number, Pose[]> = {
  0: ['stand'],
  1: ['stand', 'wave'],
  2: ['stand', 'wave', 'sit'],
  3: ['stand', 'wave', 'sit', 'lie'],
};

/** How much of Tato must show at each hiding level: [least, most] of the whole, least of the head. */
export const HIDE_BANDS: Record<Level['hide'], { min: number; max: number; head: number; cape: number }> = {
  0: { min: 0.9, max: 1, head: 0.95, cape: 0.95 },
  1: { min: 0.62, max: 0.94, head: 0.85, cape: 0.6 },
  2: { min: 0.42, max: 0.82, head: 0.75, cape: 0.45 },
  3: { min: 0.3, max: 0.68, head: 0.7, cape: 0.35 },
};

/** How much of a cape's sides shows (0..1): the mean of both sides. */
export function capeVisible(item: Placed, items: readonly Placed[], ignore: ReadonlySet<Placed> = new Set()): number {
  const wings = capeWings(item);
  if (!wings.length) return 0;
  return wings.reduce((s, w) => s + visibleFraction(w, item.depth, items, ignore), 0) / wings.length;
}

export function generate(theme: Theme, levelIndex: number, seed: number): SeekScene {
  const level = levelOf(levelIndex);
  const li = Math.max(0, Math.min(MAX_LEVEL, Math.floor(levelIndex)));
  const r = random((seed * 2654435761) ^ (li * 97) ^ theme.length * 7919);
  const { w, h } = worldSize(level);
  const redProps = Math.round(level.redThings * 0.35);
  const budget: Budget = { red: redProps };
  const layout = THEME_LAYOUT[theme](r, w, h, budget);
  const props = layout.props;
  const feet = props
    .filter((p) => p.kind === 'prop' && !PROPS[p.parts[0]!]!.water)
    .map((p) => ({ prop: p, box: grow(placeBox(PROPS[p.parts[0]!]!.footprint, p.x, p.y, p.scale, p.flip), 6) }));
  const blocked = (x: number, y: number, except?: Placed): boolean => feet.some((f) => f.prop !== except && inside(f.box, x, y));

  // Where the figures stand: around the attractions, and some anywhere.
  const spots: Array<{ x: number; y: number; pose: Pose }> = [...layout.spots];
  const totalWeight = layout.attractions.reduce((s, a) => s + a.weight, 0);
  const near = (x: number, y: number): boolean => spots.some((s) => Math.abs(s.x - x) < 46 && Math.abs(s.y - y) < 22);
  for (let tries = 0; spots.length < level.figures && tries < level.figures * 40; tries++) {
    let x: number;
    let y: number;
    let poses: Pose[] | undefined;
    if (layout.attractions.length && r() < 0.68) {
      let k = r() * totalWeight;
      let a = layout.attractions[0]!;
      for (const c of layout.attractions) {
        k -= c.weight;
        if (k <= 0) {
          a = c;
          break;
        }
      }
      x = a.x + gauss(r) * a.r * 1.6;
      y = a.y + gauss(r) * a.r * 0.9;
      poses = a.poses;
    } else {
      x = between(r, 50, w - 50);
      y = between(r, 150, h - 10);
    }
    if (x < 50 || x > w - 50 || y < 150 || y > h - 8) continue;
    if (!layout.walkable(x, y) || blocked(x, y) || near(x, y)) continue;
    spots.push({ x, y, pose: poseFor(r, poses) });
  }
  shuffle(r, spots);

  // Who is who: the decoys first, then an ordinary crowd.
  const figures: Placed[] = [];
  let gray = level.grayDecoys;
  let capes = level.capeDecoys;
  let redCapes = level.redCapes;
  let redItems = Math.max(0, level.redThings - (redProps - budget.red));
  const blackAllowed = li >= 3;
  for (const s of spots) {
    let o: Outfit;
    let decoy: Placed['decoy'];
    if (gray > 0) {
      gray--;
      decoy = 'gray';
      const look: LookName = r() < 0.7 ? 'gray' : 'graycollar';
      const withRed = redItems > 0 && r() < 0.35;
      if (withRed) redItems--;
      o = outfit(r, look, s.pose, { cape: r() < 0.4 ? pick(r, SOFT) : undefined, red: withRed ? pick(r, ['scarf', 'balloon', 'umbrella', 'beanie'] as Accessory[]) : undefined, noCape: false });
    } else if (redCapes > 0) {
      redCapes--;
      decoy = 'red-cape';
      o = outfit(r, weighted(r, CROWD_LOOKS), s.pose, { cape: 'red', noCape: true });
    } else if (capes > 0) {
      capes--;
      decoy = 'cape';
      o = outfit(r, weighted(r, CROWD_LOOKS), s.pose, { cape: pick(r, SOFT), noCape: true });
    } else if (redItems > 0) {
      redItems--;
      decoy = 'red';
      o = outfit(r, weighted(r, CROWD_LOOKS), s.pose, { red: pick(r, ['scarf', 'balloon', 'umbrella', 'beanie', 'cone'] as Accessory[]), noCape: true });
    } else {
      const look = blackAllowed && r() < 0.06 ? 'black' : weighted(r, CROWD_LOOKS);
      o = outfit(r, look, s.pose, { noCape: r() < 0.7 });
    }
    const kitten = r() < 0.15;
    const f = makeFigure(o, s.x, s.y, kitten ? between(r, 0.72, 0.8) : between(r, 0.92, 1.04), r() < 0.5);
    f.decoy = decoy;
    f.gesture = f.gesture ?? pick(r, ['hop', 'wave', 'spin', 'squash'] as Gesture[]);
    figures.push(f);
  }

  let items: Placed[] = [...props, ...figures];

  // Tato: somewhere fair for the level.
  const band = HIDE_BANDS[level.hide];
  const tatoPoses = TATO_OUTFIT_POSES[Math.min(3, li)]!;
  const hiders = props.filter((p) => PROPS[p.parts[0]!]!.hides);
  let best: { item: Placed; remove: Set<Placed>; score: number } | null = null;
  for (let attempt = 0; attempt < 500; attempt++) {
    const pose = pick(r, tatoPoses);
    let x: number;
    let y: number;
    let behind: Placed | null = null;
    if (level.hide >= 2 && hiders.length && r() < 0.85) {
      behind = pick(r, hiders);
      x = behind.x + between(r, -0.3, 0.3) * PROPS[behind.parts[0]!]!.box.w * behind.scale;
      y = behind.y - between(r, 6, level.hide === 3 ? 18 : 30);
    } else if (level.hide === 1 && figures.length && r() < 0.8) {
      const f = pick(r, figures);
      x = f.x + between(r, -34, 34);
      y = f.y - between(r, 14, 30);
    } else {
      x = between(r, EDGE.left, w - EDGE.right);
      y = between(r, EDGE.top, h - EDGE.bottom);
    }
    if (x < EDGE.left || x > w - EDGE.right || y < EDGE.top || y > h - EDGE.bottom) continue;
    if (!layout.walkable(x, y)) continue;
    if (blocked(x, y, behind ?? undefined)) continue;
    const tato = makeFigure({ look: 'tato', pose, accessories: [{ a: 'cape', color: 'red' }] }, x, y, 1, r() < 0.5, 'tato');
    if (!clearOfUi(tato.box, w, h)) continue;
    // Nobody stands right on top of him.
    const remove = new Set(figures.filter((f) => Math.abs(f.x - x) < 40 && Math.abs(f.y - y) < 18));
    const target = figureTarget(tato);
    const seen = visibleFraction(target, tato.depth, items, remove);
    const head = visibleFraction(tato.head!, tato.depth, items, remove);
    const cape = capeVisible(tato, items, remove);
    const inBand = seen >= band.min && seen <= band.max && head >= band.head && cape >= band.cape;
    const score = inBand
      ? 1000 - remove.size
      : -Math.abs(seen - (band.min + band.max) / 2) - Math.max(0, band.head - head) * 3 - Math.max(0, band.cape - cape) * 3;
    if (!best || score > best.score) best = { item: tato, remove, score };
    if (inBand && remove.size <= 2) break;
  }
  const tato = best!.item;
  items = items.filter((i) => !best!.remove.has(i));
  items.push(tato);

  // Three extras, small, on the ground among things.
  const extraKeys = shuffle(r, [...EXTRA_KEYS]).slice(0, 3);
  const extras: Placed[] = [];
  for (const key of extraKeys) {
    let chosen: Placed | null = null;
    for (let attempt = 0; attempt < 400 && !chosen; attempt++) {
      const anchor = r() < 0.7 ? pick(r, items.filter((i) => i.kind === 'prop' || i.kind === 'figure')) : null;
      const x = anchor ? anchor.x + between(r, -90, 90) : between(r, EDGE.left, w - EDGE.right);
      const y = anchor ? anchor.y + between(r, 4, 50) : between(r, EDGE.top, h - EDGE.bottom);
      if (x < EDGE.left || x > w - EDGE.right || y < EDGE.top || y > h - EDGE.bottom) continue;
      if (!layout.walkable(x, y) || blocked(x, y)) continue;
      const box = placeBox(partBox(key), x, y, 1, false);
      const e: Placed = { kind: 'extra', parts: [key], x, y, scale: 1, flip: false, depth: y, box, solids: [], gesture: 'hop' };
      if (!clearOfUi(box, w, h) || overlap(grow(box, 30), tato.box) || extras.some((o) => overlap(grow(o.box, 200), box))) continue;
      if (visibleFraction(box, e.depth, items) < 0.7) continue;
      chosen = e;
    }
    if (chosen) {
      extras.push(chosen);
      items.push(chosen);
    }
  }

  items.sort((a, b) => a.depth - b.depth || a.x - b.x);
  return {
    theme,
    level: li,
    seed,
    width: w,
    height: h,
    ground: layout.ground,
    items,
    tato: items.indexOf(tato),
    extras: extras.map((e) => items.indexOf(e)),
  };
}

/** The theme after this one, so consecutive scenes look different. */
export const nextTheme = (t: Theme): Theme => (t === 'park' ? 'beach' : t === 'beach' ? 'fair' : 'park');

// --- Help when stuck (D-34) -------------------------------------------------------------------------

export type HintKind = 'nudge';

/**
 * After how long without finding anything the map drifts a little towards Tato's side, by the
 * adult's setting. Nothing ever points at him: no glow, no zone (the game has to be a search).
 */
export const HINTS: Record<'none' | 'gentle' | 'normal', { ms: number; kind: HintKind }> = {
  none: { ms: 30_000, kind: 'nudge' },
  gentle: { ms: 60_000, kind: 'nudge' },
  normal: { ms: 120_000, kind: 'nudge' },
};

/** The voice has to last this long before Tato answers it, and then he only shivers this often. */
export const VOICE_ANSWER_AFTER_MS = 2500;
export const VOICE_ANSWER_EVERY_MS = 1400;
