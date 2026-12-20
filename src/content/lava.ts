// "Piso es lava" (the floor is lava): levels as data and the pure rules of
// the game, with no Phaser, so they can be unit tested (D-37).
//
// The world is seen from the side. Platforms float over a band of lava; the
// child touches a platform within reach and the cat jumps there by itself.
// Coordinates are in design pixels: `y` is the top surface of a platform on
// the 1200-high canvas; `x` is its centre along the level, which can be wider
// than the screen (the scene scrolls it).
//
// Reach: a platform is within reach when the horizontal gap between the two
// edges is at most `gap` and it is at most `up` higher. Going down is always
// fine. Some platforms drift (`move`): they are within reach only part of the
// time. While the child vocalizes the cat glides (GLIDE_REACH), so far or high
// platforms with extra rewards become reachable; the goal never needs it.

import type { Setbacks } from '../data/settings';

/** Top of the lava, on the canvas. */
export const LAVA_Y = 1000;
/** Platforms stand at or below this height: their touch area stays clear of the home button and the clock. */
export const HIGHEST_PLATFORM = 440;
export const LOWEST_PLATFORM = 870;
/** Platform widths there are drawings for. */
export const PLATFORM_WIDTHS = [260, 340, 440] as const;
export type PlatformWidth = (typeof PLATFORM_WIDTHS)[number];
/** Touch area of a platform: this much above its top, below it and beyond each side. */
export const TOUCH_ABOVE = 200;
export const TOUCH_BELOW = 120;
export const TOUCH_SIDE = 30;
/** Empty space before the first platform and after the last one. */
export const LEVEL_MARGIN = 260;

export interface Reach {
  /** Largest horizontal gap between the edges of two platforms. */
  gap: number;
  /** Largest climb from one top to the other. */
  up: number;
}

/** How far the cat jumps with the finger alone. */
export const REACH: Reach = { gap: 340, up: 230 };
/** How far it glides while the child vocalizes. */
export const GLIDE_REACH: Reach = { gap: 760, up: 380 };
/** The glide lasts this long after the voice stops, so the child has time to touch. */
export const GLIDE_GRACE_MS = 2500;

export type Reward = 'crumb' | 'star';

export interface PlatformDef {
  /** Centre along the level. */
  x: number;
  /** Top surface on the canvas. */
  y: number;
  w: PlatformWidth;
  /** Sinks slowly while the cat stands on it (unless setbacks are 'none'). */
  sink?: boolean;
  /** A lava slug lives on it. */
  critter?: boolean;
  /** Something to pick up when the cat lands on it. */
  reward?: Reward;
  /** How many of the reward (default 1). */
  count?: number;
  /** 1 to 5 dots: a suggested order along the main path. Decoration only. */
  dot?: number;
  /** It drifts back and forth around its place: the cat has to wait for it to come near. */
  move?: Move;
}

export interface Move {
  /** How far it goes to each side of its place, px. */
  dx?: number;
  /** How far it goes up and down, px. */
  dy?: number;
  /** A whole back-and-forth, ms. */
  period: number;
  /** Where in the cycle it starts, 0..1. */
  phase?: number;
}

/** A jet of lava that comes up from a gap, again and again: jumping through it is a slip. */
export interface JetDef {
  x: number;
  /** Time from one burst to the next, ms. */
  period: number;
  /** Where in the cycle it starts, 0..1. */
  phase?: number;
}

export interface LevelDef {
  /** The cat starts on `start` and the flag is on `goal` (indices in `platforms`). */
  start: number;
  goal: number;
  platforms: PlatformDef[];
  jets?: JetDef[];
}

export interface Level extends LevelDef {
  /** Design width of the level. */
  width: number;
  /** Which hand-written level this is. */
  source: number;
  mirrored: boolean;
}

const p = (x: number, y: number, w: PlatformWidth = 340, extra: Partial<PlatformDef> = {}): PlatformDef => ({ x, y, w, ...extra });

/** A stone that ferries the cat over a gap too wide to jump. */
const ferry = (x: number, y: number, dx: number, period: number, extra: Partial<PlatformDef> = {}): PlatformDef =>
  p(x, y, 260, { move: { dx, period }, ...extra });

/**
 * The hand-written levels, from easy to harder. The challenge is timing: stones
 * that drift (wait for them), jets of lava in the gaps (jump when they are
 * down), rafts that sink soon (do not stay) and slugs. The first version had
 * none of the first two and was too easy on a tablet.
 */
export const LEVELS: LevelDef[] = [
  // 1. Stones in a row, and a ferry in the middle: the cat waits for it. Nothing to fall from yet.
  {
    start: 0,
    goal: 4,
    platforms: [
      p(300, 780),
      p(760, 780, 340, { reward: 'crumb' }),
      ferry(1360, 760, 220, 4200, { reward: 'crumb' }),
      p(1960, 780, 340, { reward: 'crumb' }),
      p(2440, 760, 440),
    ],
  },
  // 2. The first jets, a stone up high with a star, and two far ones for gliding.
  {
    start: 0,
    goal: 6,
    jets: [
      { x: 1000, period: 3800 },
      { x: 1480, period: 4400, phase: 0.4 },
    ],
    platforms: [
      p(300, 800),
      p(760, 760, 340, { reward: 'crumb' }),
      p(1240, 800),
      p(1240, 560, 260, { reward: 'star' }),
      p(1720, 780),
      p(2000, 440, 260, { reward: 'star', count: 2 }),
      p(2240, 780, 440),
      p(620, 470, 260, { reward: 'star' }),
    ],
  },
  // 3. Rafts that sink, with a jet before and after: a short way over them, or a firm way up high with crumbs.
  {
    start: 0,
    goal: 7,
    jets: [
      { x: 990, period: 3600 },
      { x: 1460, period: 4200, phase: 0.5 },
    ],
    platforms: [
      p(300, 800),
      p(760, 820, 340, { sink: true }),
      p(1220, 820, 340, { sink: true }),
      p(1700, 780),
      p(760, 580, 260, { reward: 'crumb' }),
      p(1220, 560, 260, { reward: 'crumb' }),
      p(1700, 540, 260, { reward: 'crumb' }),
      p(2180, 760, 440),
    ],
  },
  // 4. The first slug, on a side stone with a star. A jet and a raft on the main path, which the dots suggest.
  {
    start: 0,
    goal: 5,
    jets: [{ x: 1450, period: 3600 }],
    platforms: [
      p(300, 780),
      p(760, 760, 340, { dot: 1 }),
      p(1220, 760, 340, { dot: 2 }),
      p(1680, 760, 340, { dot: 3 }),
      p(2140, 780, 340, { sink: true, dot: 4 }),
      p(2620, 760, 440, { dot: 5 }),
      p(1000, 540, 340, { critter: true, reward: 'star' }),
      p(1760, 540, 260, { reward: 'crumb', count: 2 }),
      p(2380, 440, 260, { reward: 'star', count: 2 }),
    ],
  },
  // 5. Two ways, both past two jets: low over rafts, or high past a slug with crumbs.
  {
    start: 0,
    goal: 5,
    jets: [
      { x: 1450, period: 3400 },
      { x: 1910, period: 4000, phase: 0.45 },
    ],
    platforms: [
      p(300, 800),
      p(760, 820, 340, { sink: true, dot: 1 }),
      p(1220, 820, 340, { sink: true, dot: 2 }),
      p(1680, 800, 340, { dot: 3 }),
      p(2140, 820, 340, { sink: true, dot: 4 }),
      p(2620, 780, 440, { dot: 5 }),
      p(720, 580, 260, { reward: 'crumb' }),
      p(1180, 560, 340, { critter: true, reward: 'star' }),
      p(1660, 560, 260, { reward: 'crumb' }),
      p(2120, 560, 260, { reward: 'crumb' }),
    ],
  },
  // 6. A long walk: a jet, rafts, and at the end a ferry to catch from a raft that is sinking.
  {
    start: 0,
    goal: 6,
    jets: [{ x: 990, period: 3600 }],
    platforms: [
      p(300, 780),
      p(760, 780, 340, { reward: 'crumb', dot: 1 }),
      p(1220, 740, 340, { sink: true, dot: 2 }),
      p(1680, 700, 340, { dot: 3 }),
      p(2140, 740, 340, { sink: true, dot: 4 }),
      ferry(2740, 760, 220, 3600, { dot: 5 }),
      p(3390, 760, 440),
      p(1420, 480, 260, { critter: true, reward: 'star' }),
      p(2380, 440, 260, { reward: 'star', count: 2 }),
    ],
  },
  // 7. Up and down like a hill, a jet at the start, a stone that goes up and down, and a high gliding prize.
  {
    start: 0,
    goal: 6,
    jets: [{ x: 530, period: 3600 }],
    platforms: [
      p(300, 820),
      p(720, 640, 260, { dot: 1 }),
      p(1140, 480, 260, { reward: 'star', dot: 2 }),
      p(1560, 640, 260, { critter: true, reward: 'crumb', dot: 3 }),
      p(1980, 820, 340, { sink: true, dot: 4 }),
      p(2420, 680, 260, { move: { dy: 190, period: 3600 }, dot: 5 }),
      p(2880, 760, 440),
      p(1140, 860, 340, { sink: true, reward: 'crumb' }),
      p(2200, 440, 260, { reward: 'star', count: 2 }),
    ],
  },
  // 8. A row of rafts and a slug on the way, a jet before the flag, and a firm high road full of crumbs.
  {
    start: 0,
    goal: 6,
    jets: [{ x: 2845, period: 3400 }],
    platforms: [
      p(300, 780),
      p(760, 780, 340, { sink: true, dot: 1 }),
      p(1220, 780, 340, { critter: true, dot: 2 }),
      p(1680, 780, 340, { sink: true, dot: 3 }),
      p(2140, 780, 340, { dot: 4 }),
      p(2600, 780, 340, { sink: true, dot: 5 }),
      p(3140, 760, 440),
      p(990, 560, 260, { reward: 'crumb' }),
      p(1450, 560, 260, { reward: 'crumb' }),
      p(1910, 560, 260, { reward: 'crumb' }),
      p(2370, 560, 260, { reward: 'star' }),
    ],
  },
];

/** After the last hand-written level, play goes on from this one, with variations. */
export const FIRST_LOOP = 2;

/** Design width of a level. */
export function levelWidth(def: LevelDef): number {
  const right = Math.max(...def.platforms.map((q) => q.x + q.w / 2));
  return Math.max(1920, Math.ceil(right + LEVEL_MARGIN));
}

/**
 * The level for the n-th level played (0 = the first). The hand-written ones
 * come first; then they repeat from FIRST_LOOP, every other round mirrored
 * (the flag on the left) and with stars and crumbs swapped, so it never runs
 * out and never repeats exactly right away.
 */
export function levelAt(n: number): Level {
  const step = Math.max(0, Math.floor(n));
  if (step < LEVELS.length) return { ...cloneDef(LEVELS[step]!), width: levelWidth(LEVELS[step]!), source: step, mirrored: false };
  const loop = LEVELS.length - FIRST_LOOP;
  const k = step - LEVELS.length;
  const source = FIRST_LOOP + (k % loop);
  const round = Math.floor(k / loop);
  const def = cloneDef(LEVELS[source]!);
  const width = levelWidth(def);
  const mirrored = round % 2 === 0;
  const swap = round % 4 >= 2;
  for (const q of def.platforms) {
    if (mirrored) q.x = width - q.x;
    if (swap && q.reward) q.reward = q.reward === 'star' ? 'crumb' : 'star';
  }
  if (mirrored) for (const jet of def.jets ?? []) jet.x = width - jet.x;
  return { ...def, width, source, mirrored };
}

function cloneDef(def: LevelDef): LevelDef {
  return { start: def.start, goal: def.goal, platforms: def.platforms.map((q) => ({ ...q })), jets: (def.jets ?? []).map((j) => ({ ...j })) };
}

// --- Reach and paths ---------------------------------------------------------

/** Horizontal gap between the edges of two platforms (0 if they overlap). */
export function edgeGap(a: PlatformDef, b: PlatformDef): number {
  return Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2);
}

/** Whether the cat can jump from one platform to another with a reach. */
export function canJump(from: PlatformDef, to: PlatformDef, reach: Reach): boolean {
  if (from === to) return false;
  return edgeGap(from, to) <= reach.gap && from.y - to.y <= reach.up;
}

/** Where a platform is `ms` into the level: its place, or along its drift. The result does not move. */
export function placed(q: PlatformDef, ms: number): PlatformDef {
  if (!q.move) return q;
  const swing = Math.sin((ms / q.move.period + (q.move.phase ?? 0)) * Math.PI * 2);
  return { ...q, x: q.x + (q.move.dx ?? 0) * swing, y: q.y + (q.move.dy ?? 0) * swing, move: undefined };
}

/**
 * Whether the cat can get from one platform to another at some moment: for
 * platforms that stay, right now; for one that drifts, when it comes near.
 */
export function canReach(from: PlatformDef, to: PlatformDef, reach: Reach): boolean {
  if (from === to) return false;
  if (!from.move && !to.move) return canJump(from, to, reach);
  for (let ms = 0; ms < 60_000; ms += 150) if (canJump(placed(from, ms), placed(to, ms), reach)) return true;
  return false;
}

/** The platforms within reach of one (those that drift, when they come near). */
export function reachableFrom(level: LevelDef, from: number, reach: Reach): number[] {
  const here = level.platforms[from]!;
  return level.platforms.flatMap((q, i) => (canReach(here, q, reach) ? [i] : []));
}

/**
 * The shortest way (fewest jumps) from one platform to another, both ends
 * included, or null if there is none. Ties go to the platform nearer the
 * target, so the path reads left to right.
 */
export function findPath(level: LevelDef, from: number, to: number, reach: Reach = REACH): number[] | null {
  const previous = new Map<number, number>([[from, -1]]);
  const queue = [from];
  const target = level.platforms[to]!;
  while (queue.length > 0) {
    const here = queue.shift()!;
    if (here === to) break;
    const next = reachableFrom(level, here, reach).sort(
      (a, b) => Math.abs(level.platforms[a]!.x - target.x) - Math.abs(level.platforms[b]!.x - target.x),
    );
    for (const i of next) {
      if (previous.has(i)) continue;
      previous.set(i, here);
      queue.push(i);
    }
  }
  if (!previous.has(to)) return null;
  const path: number[] = [];
  for (let i = to; i !== -1; i = previous.get(i)!) path.unshift(i);
  return path;
}

/** Platforms only reachable while gliding: not by the finger alone from anywhere. */
export function glideOnly(level: LevelDef): number[] {
  return level.platforms.flatMap((_, i) => {
    if (i === level.start) return [];
    const byFinger = level.platforms.some((_q, j) => j !== i && canReach(level.platforms[j]!, level.platforms[i]!, REACH));
    return byFinger ? [] : [i];
  });
}

// --- Jumps -------------------------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

/** How high above the higher end a jump goes. */
export function jumpHeight(from: Point, to: Point): number {
  return 150 + Math.min(220, Math.abs(to.x - from.x) * 0.12);
}

/** How long a jump lasts, in ms. Glides are slower and floatier. */
export function jumpDuration(from: Point, to: Point, glide = false): number {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.round((glide ? 1000 : 560) + d * (glide ? 0.5 : 0.25));
}

/**
 * Where the cat is along a jump at t (0..1): a parabola from `from` to `to`
 * whose top is `height` above the higher of the two.
 */
export function arcPoint(from: Point, to: Point, t: number, height = jumpHeight(from, to)): Point {
  const u = Math.min(1, Math.max(0, t));
  const top = Math.min(from.y, to.y) - height;
  // Quadratic Bézier through a control point placed so the curve's peak is at `top`.
  const control = 2 * top - (from.y + to.y) / 2;
  const y = (1 - u) * (1 - u) * from.y + 2 * u * (1 - u) * control + u * u * to.y;
  return { x: from.x + (to.x - from.x) * u, y };
}

// --- Slips (D-34) -------------------------------------------------------------

export interface SinkTiming {
  /** The raft wobbles this long before it starts going down: the warning. */
  wobbleMs: number;
  /** Then it goes down slowly for this long; at the end, it is under the lava. */
  sinkMs: number;
}

/** How rafts sink for each setting; with 'none' they never sink. */
export const SINKING: Record<Setbacks, SinkTiming | null> = {
  none: null,
  gentle: { wobbleMs: 1700, sinkMs: 1300 },
  normal: { wobbleMs: 800, sinkMs: 800 },
};

/** How long a slug warns (puffing up) before it pushes; with 'none' it never pushes. */
export const PUSH_WARNING_MS: Record<Setbacks, number | null> = {
  none: null,
  gentle: 1500,
  normal: 700,
};

// --- Jets of lava --------------------------------------------------------------

export interface JetTiming {
  /** The lava bubbles this long before the jet comes up: the warning. */
  warnMs: number;
  /** Then the jet stays up this long. */
  upMs: number;
}

/** How jets behave for each setting; with 'none' there are none. */
export const JETS: Record<Setbacks, JetTiming | null> = {
  none: null,
  gentle: { warnMs: 1300, upMs: 1000 },
  normal: { warnMs: 800, upMs: 1300 },
};

/** A cat this close to the middle of a jet that is up gets singed, px. */
export const JET_HALF_WIDTH = 55;

export type JetState = 'calm' | 'warning' | 'up';

/** What a jet is doing `ms` into the level: calm most of the time, then it warns, then it is up. */
export function jetState(jet: JetDef, ms: number, setbacks: Setbacks): JetState {
  const timing = JETS[setbacks];
  if (!timing) return 'calm';
  const at = (((ms / jet.period + (jet.phase ?? 0)) % 1) + 1) % 1 * jet.period;
  const calm = jet.period - timing.warnMs - timing.upMs;
  return at < calm ? 'calm' : at < calm + timing.warnMs ? 'warning' : 'up';
}

/** A raft comes back up at this pace once the cat is gone (depth units per second). */
export const RISE_PER_SECOND = 0.8;

export interface SinkState {
  wobbling: boolean;
  /** 0 = at its place, 1 = its top just under the lava. */
  depth: number;
  /** The cat would be in the lava now. */
  under: boolean;
}

/** The state of a sinking raft `ms` after the cat landed on it. */
export function sinkState(ms: number, setbacks: Setbacks): SinkState {
  const timing = SINKING[setbacks];
  if (!timing || ms < 0) return { wobbling: false, depth: 0, under: false };
  if (ms < timing.wobbleMs) return { wobbling: true, depth: 0, under: false };
  const depth = Math.min(1, (ms - timing.wobbleMs) / timing.sinkMs);
  return { wobbling: true, depth, under: depth >= 1 };
}

/** How far down a platform's top goes when it sinks: until it is just below the lava. */
export function sinkDistance(q: PlatformDef): number {
  return LAVA_Y + 50 - q.y;
}

/**
 * The firm platform the cat comes back to after a slip: the last one it
 * stood on that does not sink and has no slug awake on it.
 */
export function isFirm(q: PlatformDef, critterAwake: boolean): boolean {
  return !q.sink && !(q.critter && critterAwake);
}

// --- Touch -------------------------------------------------------------------

/** The point a test (or a finger) touches to pick a platform: just above its top, centred. */
export function touchPoint(q: PlatformDef, drop = 0): Point {
  return { x: q.x, y: q.y + drop - 50 };
}

/** Whether a point is in the touch area of a platform (its top `drop` px lower). */
export function inTouchArea(q: PlatformDef, x: number, y: number, drop = 0): boolean {
  const top = q.y + drop;
  return x >= q.x - q.w / 2 - TOUCH_SIDE && x <= q.x + q.w / 2 + TOUCH_SIDE && y >= top - TOUCH_ABOVE && y <= top + TOUCH_BELOW;
}

/**
 * The platform a touch at (x, y) picks, or -1: of those whose area holds the
 * point, the one whose touch point is nearest. `drop` gives how far each
 * platform has sunk, and `hidden` which ones are under the lava.
 */
export function platformAt(
  level: LevelDef,
  x: number,
  y: number,
  drop: (i: number) => number = () => 0,
  hidden: (i: number) => boolean = () => false,
): number {
  let best = -1;
  let bestDistance = Infinity;
  level.platforms.forEach((q, i) => {
    if (hidden(i) || !inTouchArea(q, x, y, drop(i))) return;
    const t = touchPoint(q, drop(i));
    const d = Math.hypot(t.x - x, (t.y - y) * 1.3);
    if (d < bestDistance) {
      best = i;
      bestDistance = d;
    }
  });
  return best;
}
