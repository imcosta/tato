// "Tato flies" (D-50): the content of the game, as data, and its pure functions
// (no Phaser here, so they are easy to test).
//
// The world scrolls sideways by itself; Tato hangs at a fixed place on the
// screen and each tap is a flap. Everything is in canvas pixels (1920×1200)
// with y going DOWN, as on the screen. The ground is at the bottom, the sky
// goes up past the top, and the things the child flies through are "gates":
// a gap with something below it and something above it.
//
// A level is a list of sections (a pattern of gaps, how wide, how far apart,
// which things stand there); `buildLevel` lays them out into gates, hazards,
// things to collect and checkpoints. Adding a level is adding an entry to
// LEVELS; when they run out they repeat with variations (levelData).

import type { Setbacks } from '../data/settings';

// --- The world's geometry --------------------------------------------------------

/** Where Tato hangs on the screen, x. */
export const TATO_X = 560;
/** The top of the ground. */
export const GROUND_Y = 1070;
/** The highest and the lowest Tato's centre can be (the sky and the ground are soft). */
export const CEILING_Y = 120;
export const FLOOR_Y = 975;
/** Where Tato hovers while the level waits for the first tap. */
export const START_Y = 560;
/** The top edge of the highest gap and the bottom edge of the lowest one. */
export const FIELD_TOP = 150;
export const FIELD_BOTTOM = 1010;
/** Radius of Tato's hit circle: much smaller than the drawing (about 90 px from the middle to the cape). */
export const HIT_RADIUS = 44;
/** Smallest side of anything the child can touch, px (rule 8 of the guide). */
export const MIN_TOUCH = 140;

// --- Flying ----------------------------------------------------------------------------

/** Downward acceleration, px/s². Gentle: a fall from rest takes a good while. */
export const GRAVITY = 850;
/** Air drag (1/s). */
export const DRAG = 0.4;
/** Speed a flap gives upwards, px/s. About one flap a second holds the height. */
export const FLAP = 465;
/** The fastest Tato can go up and down, px/s. */
export const MAX_RISE = 560;
export const MAX_FALL = 820;
/** While the voice lasts Tato is held up and rises this fast, px/s, and gets there at this rate (1/s). */
export const VOICE_RISE = 170;
export const VOICE_PULL = 6;
/** A short burst of voice is a flap this strong. */
export const VOICE_FLAP = 0.9;
/** The soft ground throws Tato back up at this speed, px/s; the soft sky pushes him down this much. */
export const GROUND_BOUNCE = 560;
export const CEILING_PUSH = 120;
/** A hop up after a bump that spins him, px/s. */
export const BUMP_HOP = 230;
/** How far a bump pushes Tato back along the screen, px, and how fast he comes back (1/s). */
export const PUSH_BACK = 150;
export const PUSH_RETURN = 3.2;

export interface Body {
  /** Height of Tato's centre. */
  y: number;
  /** Vertical speed, down is positive. */
  vy: number;
  /** How far he has been pushed back from TATO_X (negative: to the left). */
  ox: number;
}

export function newBody(y = START_Y): Body {
  return { y, vy: 0, ox: 0 };
}

/** A flap: if Tato is falling he stops falling; if he is already rising he rises a little faster. */
export function flap(b: Body, strength = 1): void {
  b.vy = Math.max(-MAX_RISE, Math.min(b.vy, 0) - FLAP * strength);
}

export type Contact = 'ground' | 'ceiling' | null;

/**
 * Moves Tato `dt` seconds. With `lift` (the voice) he is held up: he rises
 * slowly and never falls. Returns what he touched: the soft ground (arriving
 * from above) or the soft sky.
 */
export function stepBody(b: Body, dt: number, lift: boolean): Contact {
  if (lift && b.vy > -VOICE_RISE) {
    b.vy += (-VOICE_RISE - b.vy) * Math.min(1, VOICE_PULL * dt);
  } else {
    b.vy = Math.min(MAX_FALL, b.vy + (GRAVITY - DRAG * b.vy) * dt);
  }
  b.y += b.vy * dt;
  b.ox *= Math.exp(-PUSH_RETURN * dt);
  if (Math.abs(b.ox) < 0.5) b.ox = 0;
  if (b.y >= FLOOR_Y) {
    const arriving = b.vy > 0;
    b.y = FLOOR_Y;
    if (arriving) return 'ground';
    b.vy = Math.min(b.vy, 0);
  } else if (b.y <= CEILING_Y) {
    const arriving = b.vy < 0;
    b.y = CEILING_Y;
    if (arriving) return 'ceiling';
    b.vy = Math.max(b.vy, 0);
  }
  return null;
}

/** The soft ground throws him back up. */
export function bounceOffGround(b: Body): void {
  b.y = FLOOR_Y;
  b.vy = -GROUND_BOUNCE;
}

/** The soft sky gives way: he is pushed gently back down. */
export function bounceOffCeiling(b: Body): void {
  b.y = CEILING_Y;
  b.vy = CEILING_PUSH;
}

// --- Bumps (D-34) --------------------------------------------------------------------------

/** How many bumps since the last checkpoint ('gentle') send him back to it: the second. */
export const GENTLE_BUMPS = 2;
/** How long Tato is safe, blinking, after a bump, seconds. */
export const SAFE_SECONDS: Record<Setbacks, number> = { none: 1.1, gentle: 1.5, normal: 1.5 };
/** And after being sent back to a checkpoint, from the first tap on. */
export const RESTART_SAFE_SECONDS = 1.2;
/** How long the swirl back to a checkpoint takes, seconds. */
export const SWIRL_SECONDS = 1.0;
/** After a swirl Tato stands this far (px of world) before the checkpoint ring. */
export const REWIND_LEAD = 700;

export type BumpOutcome = 'pass' | 'spin' | 'rewind';

/**
 * What hitting something does. `bumps` counts the bumps since the last
 * checkpoint, this one included. 'none': Tato passes through, blinking.
 * 'gentle': he spins and is pushed back a little; the second one sends him to
 * the checkpoint. 'normal': back to the checkpoint at once.
 */
export function bumpOutcome(setbacks: Setbacks, bumps: number): BumpOutcome {
  if (setbacks === 'none') return 'pass';
  if (setbacks === 'normal') return 'rewind';
  return bumps >= GENTLE_BUMPS ? 'rewind' : 'spin';
}

/**
 * What touching the ground does: a bump, except with 'none', where it bounces softly.
 * So a child who does nothing does not get carried along: Tato falls, bumps, and soon
 * is back at the checkpoint, waiting for a touch.
 */
export function groundOutcome(setbacks: Setbacks): 'bounce' | 'bump' {
  return setbacks === 'none' ? 'bounce' : 'bump';
}

// --- Things in the way: gates -------------------------------------------------------------------

export type BottomKind = 'tree' | 'lighthouse' | 'sunflower' | 'hill' | 'cloudbank';
export type TopKind = 'raincloud' | 'kite' | 'vine' | 'cloud';
export type ColumnKind = BottomKind | TopKind;

/**
 * How a column is drawn and where it hurts. A column is a cap (what stands at
 * the edge of the gap) and a shaft (what goes on to the ground or the sky). The
 * hit box of the cap is smaller than its drawing: `hitDy` px in from the edge of
 * the gap, `hitH` tall, `hitW` wide (the drawing is `capW` wide). The shaft
 * hurts `shaftHitW` wide (0: it is soft, like a kite's string).
 */
export interface ColumnSpec {
  cap: string;
  shaft: string;
  capW: number;
  capH: number;
  shaftW: number;
  /** Height of one repeat of the shaft's drawing. */
  shaftH: number;
  hitW: number;
  hitH: number;
  hitDy: number;
  shaftHitW: number;
}

export const COLUMNS: Record<ColumnKind, ColumnSpec> = {
  tree: { cap: 'fly-tree-top', shaft: 'fly-trunk', capW: 380, capH: 320, shaftW: 96, shaftH: 160, hitW: 290, hitH: 220, hitDy: 34, shaftHitW: 58 },
  lighthouse: { cap: 'fly-lighthouse-top', shaft: 'fly-lighthouse-body', capW: 240, capH: 300, shaftW: 172, shaftH: 200, hitW: 190, hitH: 240, hitDy: 26, shaftHitW: 138 },
  sunflower: { cap: 'fly-sunflower-top', shaft: 'fly-stem', capW: 320, capH: 320, shaftW: 56, shaftH: 160, hitW: 240, hitH: 230, hitDy: 34, shaftHitW: 36 },
  hill: { cap: 'fly-hill-top', shaft: 'fly-hill-body', capW: 420, capH: 220, shaftW: 340, shaftH: 160, hitW: 330, hitH: 150, hitDy: 44, shaftHitW: 296 },
  cloudbank: { cap: 'fly-cloudbank-top', shaft: 'fly-cloud-mass', capW: 400, capH: 230, shaftW: 400, shaftH: 200, hitW: 320, hitH: 150, hitDy: 44, shaftHitW: 240 },
  raincloud: { cap: 'fly-raincloud-bottom', shaft: 'fly-storm-mass', capW: 400, capH: 250, shaftW: 400, shaftH: 200, hitW: 320, hitH: 160, hitDy: 40, shaftHitW: 240 },
  cloud: { cap: 'fly-cloud-bottom', shaft: 'fly-cloud-mass', capW: 400, capH: 230, shaftW: 400, shaftH: 200, hitW: 320, hitH: 150, hitDy: 44, shaftHitW: 240 },
  kite: { cap: 'fly-kite', shaft: 'fly-string', capW: 240, capH: 400, shaftW: 20, shaftH: 200, hitW: 150, hitH: 230, hitDy: 120, shaftHitW: 0 },
  vine: { cap: 'fly-vine-bulb', shaft: 'fly-vine', capW: 220, capH: 260, shaftW: 84, shaftH: 200, hitW: 170, hitH: 190, hitDy: 24, shaftHitW: 40 },
};

/** A gap that bobs up and down: how far (px), how long a round trip takes (s), where in it the gate starts (0..1). */
export interface Move {
  amp: number;
  period: number;
  phase: number;
}

export interface Gate {
  /** World x of the middle of the columns. */
  x: number;
  /** Height of the middle of the gap (at rest, if it moves). */
  y: number;
  /** The gap between the two edges that can be seen. */
  gap: number;
  bottom: BottomKind;
  top: TopKind;
  move: Move | null;
}

/** Axis-aligned box, world x and screen y. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** How far the gap of a gate is from its resting place at a moment of the clock (seconds). */
export function moveOffset(move: Move | null, clock: number): number {
  return move ? move.amp * Math.sin((clock / move.period + move.phase) * Math.PI * 2) : 0;
}

/** The two edges of the gap of a gate: the bottom of the top column and the top of the bottom one. */
export function gateEdges(g: Gate, clock: number): { top: number; bottom: number } {
  const y = g.y + moveOffset(g.move, clock);
  return { top: y - g.gap / 2, bottom: y + g.gap / 2 };
}

const SKY_LIMIT = -900;
const SOIL_LIMIT = GROUND_Y + 300;

/** The boxes where a gate hurts at a moment of the clock: the cap and the shaft of each of its two columns. */
export function gateBoxes(g: Gate, clock: number): Box[] {
  const { top, bottom } = gateEdges(g, clock);
  const boxes: Box[] = [];
  const low = COLUMNS[g.bottom];
  const high = COLUMNS[g.top];
  boxes.push({ x0: g.x - low.hitW / 2, x1: g.x + low.hitW / 2, y0: bottom + low.hitDy, y1: bottom + low.hitDy + low.hitH });
  if (low.shaftHitW > 0) boxes.push({ x0: g.x - low.shaftHitW / 2, x1: g.x + low.shaftHitW / 2, y0: bottom + low.hitDy + low.hitH, y1: SOIL_LIMIT });
  boxes.push({ x0: g.x - high.hitW / 2, x1: g.x + high.hitW / 2, y0: top - high.hitDy - high.hitH, y1: top - high.hitDy });
  if (high.shaftHitW > 0) boxes.push({ x0: g.x - high.shaftHitW / 2, x1: g.x + high.shaftHitW / 2, y0: SKY_LIMIT, y1: top - high.hitDy - high.hitH });
  return boxes;
}

/** Whether a circle touches a box. */
export function circleHitsBox(cx: number, cy: number, r: number, box: Box): boolean {
  const dx = cx - Math.max(box.x0, Math.min(cx, box.x1));
  const dy = cy - Math.max(box.y0, Math.min(cy, box.y1));
  return dx * dx + dy * dy < r * r;
}

// --- Things in the way: hazards -------------------------------------------------------------------

/** A bird crosses the air, a hot-air balloon sways, and party balloons hang right on the way. Touching any of them takes it away. */
export type HazardKind = 'bird' | 'balloon' | 'party';

export interface HazardSpec {
  /** Texture key (the bird has two, `-a` and `-b`, for its wings). */
  key: string;
  width: number;
  height: number;
  /** Where the middle of its body is inside the drawing, px from the top left. */
  centerX: number;
  centerY: number;
  /** Radius of its hit circle. */
  radius: number;
}

export const HAZARDS: Record<HazardKind, HazardSpec> = {
  bird: { key: 'fly-bird', width: 240, height: 180, centerX: 118, centerY: 98, radius: 50 },
  balloon: { key: 'fly-hotair', width: 230, height: 330, centerX: 115, centerY: 112, radius: 80 },
  party: { key: 'fly-party', width: 150, height: 240, centerX: 75, centerY: 82, radius: 56 },
};

export interface Hazard {
  kind: HazardKind;
  /** World x where it meets Tato (a bird) or where it floats (a balloon). */
  x: number;
  /** Height where it meets Tato (a bird) or the middle of its swing (a balloon). */
  y: number;
  /** A bird flies towards Tato, this much faster than the world scrolls (1: twice as fast). */
  rel: number;
  /** A balloon's swing: how far and how long a round trip takes (s); a bird bobs a little. */
  amp: number;
  period: number;
  phase: number;
}

/** Where a hazard is: world x and height. A bird crosses the world, a balloon sways in place. */
export function hazardPos(h: Hazard, distance: number, clock: number): { x: number; y: number } {
  const swing = h.amp * Math.sin((clock / h.period + h.phase) * Math.PI * 2);
  if (h.kind === 'bird') return { x: h.x - h.rel * (distance - (h.x - TATO_X)), y: h.y + swing };
  return { x: h.x, y: h.y + swing };
}

/** The drawings of a party balloon: one colour each. */
export const PARTY_KEYS = ['fly-party-a', 'fly-party-b', 'fly-party-c'] as const;

/** A touch takes away a hazard this far from its middle, px: generous, for a small finger on a moving thing. */
export const TOUCH_REACH = 70;

/** The hazard under a touch at the screen's (sx, sy), if any (the nearest one). */
export function hazardAt(level: Level, distance: number, clock: number, sx: number, sy: number, gone: ReadonlySet<number>): number {
  let best = -1;
  let bestD = Infinity;
  level.hazards.forEach((h, i) => {
    if (gone.has(i)) return;
    const p = hazardPos(h, distance, clock);
    const d = Math.hypot(p.x - distance - sx, p.y - sy);
    if (d < HAZARDS[h.kind].radius + TOUCH_REACH && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

// --- Wind ----------------------------------------------------------------------------------------------

/** A stretch of open air where the wind blows up or down. */
export interface Wind {
  x0: number;
  x1: number;
  /** Acceleration it gives Tato, px/s² (negative: upwards). Always less than gravity. */
  push: number;
}

/** The wind where Tato is (world x), px/s². */
export function windAt(level: Level, wx: number): number {
  for (const w of level.winds) if (wx >= w.x0 && wx <= w.x1) return w.push;
  return 0;
}

// --- Things to collect ---------------------------------------------------------------------------------

export type ItemKind = 'star' | 'fish';

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  /** Off the easy line: it takes some skill to get it. */
  bonus: boolean;
}

/** A thing is collected when it is this close to Tato's middle, px (more than the drawing: a generous reach). */
export const COLLECT_RADIUS = 112;
/** How many stars and fish follow Tato as a tail, at most. */
export const TAIL_MAX = 14;

// --- Checkpoints and goals ----------------------------------------------------------------------

export interface Checkpoint {
  x: number;
  y: number;
}

export const GOALS = ['rainbow', 'castle', 'rooftop'] as const;
export type GoalKind = (typeof GOALS)[number];
export const SKIES = ['day', 'dusk', 'mint'] as const;
export type SkyKind = (typeof SKIES)[number];

/** Where Tato ends up at each goal (screen x, y), and where on the screen the goal stops. */
export const GOAL_SPOTS: Record<GoalKind, { x: number; y: number }> = {
  rainbow: { x: 1170, y: 640 },
  castle: { x: 1120, y: 520 },
  rooftop: { x: 1100, y: 600 },
};
export const GOAL_SCREEN_X = 1260;
/** The goal takes the control for this long, seconds, and the world slows to a stop in the first part. */
export const GOAL_SECONDS = 2.6;
export const GOAL_SLOW_SECONDS = 1.5;

// --- Levels ---------------------------------------------------------------------------------------------

export const PATTERNS = ['steady', 'wave', 'zigzag', 'rise', 'fall', 'pairs', 'steps'] as const;
export type Pattern = (typeof PATTERNS)[number];

/**
 * Where the middle of gate `i` of `count` is, from 0 (as high as it can be) to 1
 * (as low). `amp` is how much of the free range the pattern uses (1: all of it).
 */
export function patternFraction(pattern: Pattern, i: number, count: number, amp: number): number {
  const half = amp / 2;
  switch (pattern) {
    case 'steady':
      return 0.5;
    case 'wave':
      return 0.5 + half * Math.sin((i * Math.PI * 2) / 5);
    case 'zigzag':
      return 0.5 + (i % 2 === 0 ? -half : half);
    case 'rise':
      return count <= 1 ? 0.5 : 0.5 + half - (amp * i) / (count - 1);
    case 'fall':
      return count <= 1 ? 0.5 : 0.5 - half + (amp * i) / (count - 1);
    case 'pairs':
      return 0.5 + (Math.floor(i / 2) % 2 === 0 ? -half : half);
    case 'steps':
      return 0.5 + half * [-1, 0, 1, 0][i % 4]!;
  }
}

export interface Section {
  pattern: Pattern;
  count: number;
  /** The visible gap between the two columns, px. */
  gap: number;
  /** Distance from the gate before to each gate of the section, px. */
  spacing: number;
  /** How much of the free range the pattern uses, 0..1. */
  amp: number;
  /** The columns that stand below and above, in turn. */
  bottoms: BottomKind[];
  tops: TopKind[];
  /** The gaps bob up and down. */
  move?: { amp: number; period: number };
  /** Between every `every` gates a hazard flies or floats in the open air. */
  hazard?: { kind: HazardKind; every: number };
  /** In the open air after every `every` gates the wind blows, up and down in turn, this strong (px/s²). */
  wind?: { push: number; every: number };
}

export interface LevelData {
  /** How fast the world scrolls, px/s. */
  speed: number;
  goal: GoalKind;
  sky: SkyKind;
  sections: Section[];
}

/** How far, at most, a gate's middle is from the one before, as a part of the narrower gap. */
export const MOST_STEP = 0.92;

/** World x of the first gate and the open air from the last gate to the goal, px. */
export const FIRST_GATE_X = 1900;
export const FINAL_RUN = 2000;

const sec = (pattern: Pattern, count: number, gap: number, spacing: number, amp: number, bottoms: BottomKind[], tops: TopKind[], extra: Partial<Section> = {}): Section => ({
  pattern,
  count,
  gap,
  spacing,
  amp,
  bottoms,
  tops,
  ...extra,
});

/**
 * The levels, in order, each a little harder than the one before: narrower gaps,
 * closer together, faster, then gaps that alternate high and low, birds,
 * balloons and gaps that bob up and down. Each takes about 45–60 seconds.
 * Add one to add variety: nothing else changes.
 */
export const LEVELS: LevelData[] = [
  // 1: wide gaps, calm; the first things from below and from above.
  {
    speed: 400,
    goal: 'rainbow',
    sky: 'day',
    sections: [
      sec('steady', 2, 560, 1300, 0, ['tree', 'hill'], ['cloud', 'vine']),
      sec('wave', 5, 540, 1200, 0.8, ['tree', 'sunflower', 'hill'], ['cloud', 'vine', 'kite']),
      sec('zigzag', 4, 520, 1200, 0.7, ['sunflower', 'tree', 'hill'], ['kite', 'cloud']),
      sec('rise', 3, 520, 1150, 0.8, ['tree', 'hill'], ['vine', 'cloud']),
    ],
  },
  // 2: lighthouses, a little narrower, up and down in pairs; the first party balloons, to touch away.
  {
    speed: 420,
    goal: 'castle',
    sky: 'day',
    sections: [
      sec('fall', 3, 520, 1200, 0.8, ['lighthouse', 'tree'], ['raincloud', 'kite']),
      sec('pairs', 4, 500, 1150, 0.9, ['lighthouse', 'sunflower', 'hill'], ['kite', 'vine', 'raincloud'], { hazard: { kind: 'party', every: 2 } }),
      sec('wave', 5, 490, 1150, 1, ['tree', 'lighthouse', 'sunflower'], ['raincloud', 'cloud', 'kite'], { hazard: { kind: 'party', every: 3 } }),
      sec('zigzag', 3, 490, 1120, 0.8, ['hill', 'lighthouse'], ['vine', 'raincloud']),
    ],
  },
  // 3: the first birds, crossing the open air between the gates.
  {
    speed: 440,
    goal: 'rooftop',
    sky: 'mint',
    sections: [
      sec('steps', 4, 480, 1150, 0.9, ['sunflower', 'tree', 'lighthouse'], ['kite', 'vine', 'raincloud'], { hazard: { kind: 'bird', every: 3 } }),
      sec('zigzag', 4, 470, 1100, 0.9, ['tree', 'hill', 'sunflower'], ['raincloud', 'kite'], { hazard: { kind: 'bird', every: 2 } }),
      sec('rise', 4, 470, 1100, 0.9, ['lighthouse', 'tree'], ['vine', 'raincloud', 'cloud'], { hazard: { kind: 'party', every: 2 } }),
      sec('pairs', 4, 460, 1080, 0.9, ['hill', 'sunflower', 'lighthouse'], ['kite', 'cloud'], { hazard: { kind: 'bird', every: 3 } }),
    ],
  },
  // 4: clouds whose gap bobs up and down, slowly.
  {
    speed: 455,
    goal: 'castle',
    sky: 'dusk',
    sections: [
      sec('steady', 3, 470, 1100, 0, ['cloudbank', 'hill'], ['cloud', 'raincloud'], { move: { amp: 90, period: 4.4 } }),
      sec('wave', 5, 460, 1080, 0.9, ['tree', 'lighthouse', 'sunflower'], ['kite', 'vine', 'raincloud'], { hazard: { kind: 'party', every: 2 } }),
      sec('steady', 4, 450, 1100, 0, ['cloudbank'], ['cloud', 'raincloud'], { move: { amp: 130, period: 4.2 } }),
      sec('zigzag', 5, 450, 1050, 0.9, ['hill', 'tree', 'lighthouse'], ['vine', 'kite'], { hazard: { kind: 'bird', every: 3 } }),
      sec('rise', 2, 450, 1050, 0.9, ['tree', 'lighthouse'], ['vine', 'cloud']),
    ],
  },
  // 5: gaps that alternate high and low, the first hot-air balloons and the first wind.
  {
    speed: 470,
    goal: 'rainbow',
    sky: 'day',
    sections: [
      sec('zigzag', 5, 440, 1060, 1, ['sunflower', 'tree', 'hill'], ['kite', 'vine', 'raincloud'], { hazard: { kind: 'balloon', every: 3 } }),
      sec('wave', 5, 440, 1040, 1, ['lighthouse', 'tree'], ['raincloud', 'cloud', 'kite'], { hazard: { kind: 'party', every: 2 }, wind: { push: 300, every: 3 } }),
      sec('pairs', 5, 430, 1040, 1, ['hill', 'sunflower', 'lighthouse'], ['vine', 'kite'], { hazard: { kind: 'balloon', every: 2 } }),
      sec('steady', 3, 430, 1040, 0, ['cloudbank', 'tree'], ['cloud', 'raincloud'], { move: { amp: 120, period: 4 } }),
    ],
  },
  // 6: moving gaps, birds and balloons together.
  {
    speed: 485,
    goal: 'rooftop',
    sky: 'mint',
    sections: [
      sec('steady', 4, 430, 1040, 0, ['cloudbank', 'hill'], ['cloud', 'raincloud'], { move: { amp: 140, period: 3.8 } }),
      sec('steps', 5, 420, 1020, 1, ['lighthouse', 'sunflower', 'tree'], ['kite', 'raincloud', 'vine'], { hazard: { kind: 'bird', every: 2 }, wind: { push: 260, every: 3 } }),
      sec('zigzag', 5, 410, 1020, 1, ['tree', 'hill', 'sunflower'], ['vine', 'cloud', 'kite'], { hazard: { kind: 'balloon', every: 2 } }),
      sec('wave', 5, 410, 1020, 1, ['cloudbank', 'lighthouse'], ['raincloud', 'cloud'], { move: { amp: 100, period: 3.6 }, hazard: { kind: 'party', every: 2 } }),
    ],
  },
  // 7: narrow and quick, high-low-high, with everything moving.
  {
    speed: 500,
    goal: 'castle',
    sky: 'dusk',
    sections: [
      sec('zigzag', 5, 400, 1000, 1, ['sunflower', 'lighthouse', 'tree'], ['kite', 'raincloud', 'vine'], { hazard: { kind: 'bird', every: 2 }, wind: { push: 360, every: 3 } }),
      sec('steady', 5, 400, 1000, 0, ['cloudbank'], ['cloud', 'raincloud'], { move: { amp: 150, period: 3.6 } }),
      sec('pairs', 5, 390, 980, 1, ['hill', 'tree', 'lighthouse'], ['vine', 'kite', 'raincloud'], { hazard: { kind: 'balloon', every: 2 } }),
      sec('wave', 5, 390, 980, 1, ['sunflower', 'cloudbank'], ['cloud', 'kite'], { move: { amp: 110, period: 3.4 }, hazard: { kind: 'party', every: 2 }, wind: { push: 360, every: 2 } }),
    ],
  },
  // 8: the narrowest gaps and the quickest world: everything, together.
  {
    speed: 520,
    goal: 'rainbow',
    sky: 'day',
    sections: [
      sec('steps', 5, 380, 980, 1, ['lighthouse', 'sunflower', 'tree', 'hill'], ['raincloud', 'kite', 'vine'], { hazard: { kind: 'bird', every: 2 } }),
      sec('steady', 5, 380, 980, 0, ['cloudbank'], ['cloud', 'raincloud'], { move: { amp: 160, period: 3.4 }, hazard: { kind: 'party', every: 2 }, wind: { push: 380, every: 2 } }),
      sec('zigzag', 5, 370, 960, 1, ['tree', 'sunflower', 'lighthouse'], ['kite', 'vine', 'raincloud'], { hazard: { kind: 'balloon', every: 2 } }),
      sec('pairs', 6, 370, 960, 1, ['hill', 'lighthouse', 'sunflower'], ['vine', 'raincloud', 'kite'], { hazard: { kind: 'bird', every: 2 }, wind: { push: 380, every: 3 } }),
    ],
  },
];

/** After the last level, play goes on from this one, each lap a little faster and narrower. */
export const LOOP_FROM = 3;
/** Each lap adds this much speed (px/s) and takes this much off the gaps (px), up to the limits. */
export const LAP_SPEED = 14;
export const LAP_GAP = 8;
export const MOST_SPEED = 600;
export const LEAST_GAP = 330;

/**
 * The `index`-th level (0-based). When LEVELS run out, the later ones repeat:
 * each lap a bit faster and narrower (never past the limits), with another goal
 * and sky, other columns, and every other lap mirrored high to low.
 */
export function levelData(index: number): LevelData {
  const n = LEVELS.length;
  if (index < n) return LEVELS[index]!;
  const k = index - n;
  const loop = n - LOOP_FROM;
  const lap = 1 + Math.floor(k / loop);
  const base = LEVELS[LOOP_FROM + (k % loop)]!;
  const shift = lap;
  return {
    speed: Math.min(MOST_SPEED, base.speed + LAP_SPEED * lap),
    goal: GOALS[(GOALS.indexOf(base.goal) + lap) % GOALS.length]!,
    sky: SKIES[(SKIES.indexOf(base.sky) + lap) % SKIES.length]!,
    sections: base.sections.map((s) => ({
      ...s,
      gap: Math.max(LEAST_GAP, s.gap - LAP_GAP * lap),
      spacing: Math.max(900, s.spacing - 10 * lap),
      bottoms: s.bottoms.map((_, i) => s.bottoms[(i + shift) % s.bottoms.length]!),
      tops: s.tops.map((_, i) => s.tops[(i + shift) % s.tops.length]!),
      // Odd laps are the same level the other way up.
      pattern: s.pattern,
      amp: lap % 2 === 1 ? -s.amp : s.amp,
    })),
  };
}

export interface Level {
  index: number;
  speed: number;
  goal: GoalKind;
  sky: SkyKind;
  gates: Gate[];
  hazards: Hazard[];
  winds: Wind[];
  items: Item[];
  checkpoints: Checkpoint[];
  /** World x of the goal's middle. */
  goalX: number;
  /** The scroll stops at this distance. */
  stopDistance: number;
}

/** Seconds a level lasts at its speed, the goal included. */
export function levelSeconds(level: Level): number {
  return level.stopDistance / level.speed + GOAL_SECONDS;
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Lays the sections out: gates, hazards, things to collect and checkpoints. */
export function buildLevel(index: number): Level {
  const data = levelData(index);
  const gates: Gate[] = [];
  const marks: Array<{ section: Section; i: number }> = [];
  let x = FIRST_GATE_X - (data.sections[0]?.spacing ?? 0);
  let n = 0;
  for (const section of data.sections) {
    for (let i = 0; i < section.count; i++) {
      x += section.spacing;
      const range = FIELD_BOTTOM - FIELD_TOP - section.gap;
      // A negative amp mirrors the pattern (see levelData).
      const swing = Math.abs(section.amp);
      let frac = patternFraction(section.pattern, i, section.count, swing);
      if (section.amp < 0) frac = 1 - frac;
      const resting = FIELD_TOP + section.gap / 2 + clamp(frac, 0, 1) * range;
      const reach = section.move?.amp ?? 0;
      const low = FIELD_TOP + section.gap / 2 + reach;
      const high = FIELD_BOTTOM - section.gap / 2 - reach;
      let y = Math.round(clamp(resting, low, Math.max(low, high)));
      // Two gates in a row are never so far apart that a straight line cannot go through both
      // (a small part of the gap overlaps): the climb or the dive is a choice of how, never of whether.
      const before = gates.at(-1);
      if (before) {
        const most = MOST_STEP * Math.min(section.gap, before.gap);
        y = Math.round(clamp(y, before.y - most, before.y + most));
      }
      gates.push({
        x,
        y,
        gap: section.gap,
        bottom: section.bottoms[n % section.bottoms.length]!,
        top: section.tops[(n + Math.floor(n / 3)) % section.tops.length]!,
        move: section.move ? { amp: section.move.amp, period: section.move.period, phase: (n * 0.37) % 1 } : null,
      });
      marks.push({ section, i });
      n++;
    }
  }
  const lastX = gates.at(-1)?.x ?? FIRST_GATE_X;
  const goalX = lastX + FINAL_RUN;

  // Checkpoints: in the open air between two gates, a third and two thirds of the way.
  const checkpoints: Checkpoint[] = [];
  const checkAfter = new Set<number>();
  for (const third of [1, 2]) {
    const k = clamp(Math.round((gates.length * third) / 3) - 1, 0, gates.length - 2);
    if (checkAfter.has(k)) continue;
    checkAfter.add(k);
    const a = gates[k]!;
    const b = gates[k + 1]!;
    checkpoints.push({ x: Math.round((a.x + b.x) / 2), y: Math.round((a.y + b.y) / 2) });
  }

  // Hazards: in the open air between two gates, never where a checkpoint stands.
  const hazards: Hazard[] = [];
  marks.forEach(({ section }, k) => {
    const h = section.hazard;
    if (!h || k >= gates.length - 1 || checkAfter.has(k)) return;
    if ((k + 1) % h.every !== 0) return;
    const a = gates[k]!;
    const b = gates[k + 1]!;
    const line = (a.y + b.y) / 2;
    const side = k % 2 === 0 ? 1 : -1;
    const midX = Math.round((a.x + b.x) / 2);
    if (h.kind === 'party') {
      // Right on the way: the easy thing is to touch it.
      hazards.push({ kind: 'party', x: midX, y: Math.round(clamp(line, FIELD_TOP + 120, FIELD_BOTTOM - 160)), rel: 0, amp: 60, period: 2.8, phase: (k * 0.37) % 1 });
    } else if (h.kind === 'bird') {
      hazards.push({ kind: 'bird', x: midX, y: Math.round(clamp(line + side * 150, FIELD_TOP + 60, FIELD_BOTTOM - 60)), rel: 0.55, amp: 24, period: 1.6, phase: (k * 0.29) % 1 });
    } else {
      hazards.push({ kind: 'balloon', x: midX, y: Math.round(clamp(line, FIELD_TOP + 200, FIELD_BOTTOM - 200)), rel: 0, amp: 170, period: 4.2, phase: (k * 0.43) % 1 });
    }
  });

  // Wind: in the open air between two gates, clear of both.
  const winds: Wind[] = [];
  marks.forEach(({ section }, k) => {
    const w = section.wind;
    if (!w || k >= gates.length - 1 || (k + 1) % w.every !== 0) return;
    const blows = winds.length % 2 === 0 ? -w.push : w.push;
    winds.push({ x0: gates[k]!.x + 300, x1: gates[k + 1]!.x - 300, push: blows });
  });

  // Things to collect: a line of stars through each gate and on to the next, a fish near the
  // edge of some gaps, and a few stars off the line, up in the sky or down by the ground.
  const items: Item[] = [];
  const add = (kind: ItemKind, ix: number, iy: number, bonus: boolean): void => {
    items.push({ id: items.length, kind, x: Math.round(ix), y: Math.round(clamp(iy, CEILING_Y + 20, FLOOR_Y - 10)), bonus });
  };
  gates.forEach((g, k) => {
    const moves = g.move !== null;
    if (moves) add('star', g.x - 330, g.y, false);
    else for (const dx of [-210, 0, 210]) add('star', g.x + dx, g.y, false);
    const next = gates[k + 1];
    if (next) {
      for (const f of [0.34, 0.66]) {
        const s = f * f * (3 - 2 * f);
        add('star', g.x + (next.x - g.x) * f, g.y + (next.y - g.y) * s, false);
      }
    }
    // A fish close to the edge of the gap, on alternate sides, in every other gate.
    if (!moves && k % 2 === 1) add('fish', g.x, g.y + (k % 4 === 1 ? -1 : 1) * g.gap * 0.3, true);
    // A pair of stars far off the line.
    if (next && k % 3 === 2) {
      const midX = (g.x + next.x) / 2;
      const up = (k / 3) % 2 < 1;
      add('star', midX - 70, up ? FIELD_TOP + 30 : FIELD_BOTTOM - 60, true);
      add('star', midX + 70, up ? FIELD_TOP + 30 : FIELD_BOTTOM - 60, true);
    }
  });

  return {
    index,
    speed: data.speed,
    goal: data.goal,
    sky: data.sky,
    gates,
    hazards,
    winds,
    items: items.sort((p, q) => p.x - q.x).map((it, id) => ({ ...it, id })),
    checkpoints,
    goalX,
    stopDistance: goalX - GOAL_SCREEN_X,
  };
}

// --- Whether Tato touches something -------------------------------------------------------------------

export interface Hit {
  what: 'gate' | 'hazard';
  index: number;
}

/**
 * The first thing Tato's hit circle touches, if any. `distance` is how far the
 * world has scrolled and `clock` the seconds the moving things have moved.
 */
export function findHit(level: Level, distance: number, clock: number, tatoX: number, y: number, gone?: ReadonlySet<number>): Hit | null {
  const wx = distance + tatoX;
  for (let i = 0; i < level.gates.length; i++) {
    const g = level.gates[i]!;
    if (Math.abs(g.x - wx) > 420) continue;
    for (const box of gateBoxes(g, clock)) if (circleHitsBox(wx, y, HIT_RADIUS, box)) return { what: 'gate', index: i };
  }
  for (let i = 0; i < level.hazards.length; i++) {
    if (gone?.has(i)) continue;
    const h = level.hazards[i]!;
    const p = hazardPos(h, distance, clock);
    if (Math.abs(p.x - wx) > 300) continue;
    if (Math.hypot(p.x - wx, p.y - y) < HIT_RADIUS + HAZARDS[h.kind].radius) return { what: 'hazard', index: i };
  }
  return null;
}
