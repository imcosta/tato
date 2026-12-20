// Content of FindRed: every scene is an entry of SCENES. A scene is a painted
// backdrop, a list of things (scenery and decoys, with position, size, depth
// and maybe a motion) and a list of red things to find, each with several
// possible spots. Every time a scene is played the red things go to
// different spots. To add a scene, add an entry; nothing else has to change.
//
// Coordinates are on the 1920x1200 design canvas. x, y are the bottom-center
// of a drawing; width is how wide it is drawn (the height follows from the
// drawing's proportions).
//
// Some things move (the owner asked for it: "the cars in the street, the red
// balloon"). A car drives along a lane and comes back in from the other side;
// a tractor goes back and forth; balloons float and sway; kites move in the
// wind; the bird flies across. Motion is a pure function of time (poseAt), so
// the tests can check a whole cycle: a moving red thing stays inside the
// screen, out of the home button, the clock, the cat and the row, and can be
// touched nearly all the time. The first scenes move little; the last ones more.

import { FIND_RED_SHEET, type Scenery } from '../art/find-red';
import { roundRect, type BackgroundSpec, type Layer } from '../art/paint';

// --- Types ------------------------------------------------------------------

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The small funny thing a non-red thing does when it is touched. Never an error. */
export type Gesture = 'wobble' | 'honk' | 'tweet' | 'hop' | 'stretch' | 'spin';

/**
 * How a thing moves. The thing's own x, y say where it is at time 0.
 * - drive: along x from `from` to `to`, then it fades out and comes back in at `from`.
 * - shuttle: from `from` to `to` and back, turning round at each end.
 * - sway: around its place, `dx` and `dy` pixels and `angle` degrees, once every `period` ms.
 * Things that share a lane share the same Motion object.
 */
export type Motion =
  | { kind: 'drive'; from: number; to: number; speed: number; bob?: number }
  | { kind: 'shuttle'; from: number; to: number; speed: number }
  | { kind: 'sway'; dx: number; dy: number; angle: number; period: number };

export interface Thing {
  /** To refer to it from a spot ("behind", "front"). */
  id?: string;
  /** Key of the drawing in FIND_RED_SHEET. */
  key: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  /** null: pure scenery, it does not react to touch. */
  gesture: Gesture | null;
  flip?: boolean;
  motion?: Motion;
}

export interface Spot {
  x: number;
  y: number;
  /** Id of a thing that hides it: the red thing goes right behind it. */
  behind?: string;
  /** Id of a thing it sits in front of, on top (an apple on a tree). */
  front?: string;
  /** Overrides the width of the red thing here (things farther away are smaller). */
  width?: number;
  /** Drawn mirrored; for a shuttle, it starts on its way back. */
  flip?: boolean;
  motion?: Motion;
}

export interface RedThing {
  /** Key of the drawing; always starts with "red-". */
  key: string;
  width: number;
  spots: Spot[];
}

export interface FindScene {
  name: string;
  /** The painted backdrop, made with the colour roles of the colour to find. */
  backdrop: (s: Scenery) => Omit<BackgroundSpec, 'key'>;
  things: Thing[];
  reds: RedThing[];
}

// --- Zones that must stay free of anything touchable ------------------------

/** The same rectangles as HOME_BUTTON_ZONE and CLOCK_ZONE in common.ts (that file needs Phaser). */
export const ZONE_HOME: Box = { x: 0, y: 0, w: 230, h: 230 };
export const ZONE_CLOCK: Box = { x: 1690, y: 0, w: 230, h: 230 };
/** Where the hero cat looks on from, bottom left. */
export const ZONE_CAT: Box = { x: 0, y: 900, w: 340, h: 300 };
/** The row of silhouettes, bottom center. */
export const ZONE_ROW: Box = { x: 500, y: 1050, w: 920, h: 150 };
export const FORBIDDEN_ZONES: Box[] = [ZONE_HOME, ZONE_CLOCK, ZONE_CAT, ZONE_ROW];
/** The design canvas: what every screen shows. */
export const CANVAS: Box = { x: 0, y: 0, w: 1920, h: 1200 };

/** Nothing touchable is smaller than this, in design pixels. */
export const MINIMUM_SIZE = 140;

// --- Geometry (pure, so it can be tested without Phaser) ---------------------

/** The solid part of each drawing, as fractions of its box: [x0, y0, x1, y1]. */
const CORES: Array<[prefix: string, core: [number, number, number, number]]> = [
  ['tree-', [0.05, 0.06, 0.95, 0.66]],
  ['pine', [0.2, 0.05, 0.8, 0.82]],
  ['house-', [0.05, 0.1, 0.95, 0.98]],
  ['cloud', [0.08, 0.12, 0.92, 0.98]],
  ['bush-', [0.05, 0.15, 0.95, 0.97]],
  ['find-hedge', [0.04, 0.12, 0.96, 0.96]],
  ['balloon', [0.06, 0.03, 0.94, 0.68]],
  ['red-balloon', [0.06, 0.03, 0.94, 0.68]],
  ['kite', [0.06, 0.03, 0.94, 0.68]],
  ['red-kite', [0.06, 0.03, 0.94, 0.68]],
  ['car-', [0.04, 0.12, 0.96, 0.98]],
  ['red-car', [0.04, 0.12, 0.96, 0.98]],
  ['minicar-', [0.04, 0.12, 0.96, 0.97]],
  ['red-minicar', [0.04, 0.12, 0.96, 0.97]],
  ['umbrella', [0.03, 0.03, 0.97, 0.47]],
  ['sun', [0.08, 0.08, 0.92, 0.92]],
];
const DEFAULT_CORE: [number, number, number, number] = [0.06, 0.06, 0.94, 0.94];

function coreFractions(key: string): [number, number, number, number] {
  return CORES.find(([prefix]) => key.startsWith(prefix))?.[1] ?? DEFAULT_CORE;
}

export function drawnSize(key: string, width: number): { w: number; h: number } {
  const d = FIND_RED_SHEET[key];
  if (!d) throw new Error(`Missing drawing "${key}"`);
  return { w: width, h: (width * d.height) / d.width };
}

/** The whole rectangle a drawing occupies. */
export function boxOf(key: string, x: number, y: number, width: number): Box {
  const { w, h } = drawnSize(key, width);
  return { x: x - w / 2, y: y - h, w, h };
}

/** The solid part: where a touch counts and what hides things behind it. */
export function coreOf(key: string, x: number, y: number, width: number): Box {
  const b = boxOf(key, x, y, width);
  const [x0, y0, x1, y1] = coreFractions(key);
  return { x: b.x + b.w * x0, y: b.y + b.h * y0, w: b.w * (x1 - x0), h: b.h * (y1 - y0) };
}

export const inside = (b: Box, px: number, py: number): boolean => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;

export const overlap = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The area two boxes share. */
export function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export function grow(b: Box, margin: number): Box {
  return { x: b.x - margin, y: b.y - margin, w: b.w + margin * 2, h: b.h + margin * 2 };
}

// --- Motion ---------------------------------------------------------------------

/** Where a moving thing is at a moment. `flip`: it faces left. `alpha`: it fades at the ends of a lane. */
export interface Pose {
  x: number;
  y: number;
  angle: number;
  alpha: number;
  flip: boolean;
  /** Horizontal speed in px/s (negative to the left). */
  vx: number;
}

/** How long (in px of road) a car takes to fade out at the end of its lane, and in at the start. */
export const FADE = 50;

const mod = (a: number, n: number): number => ((a % n) + n) % n;

/** How long one whole cycle of a motion lasts, in ms. */
export function periodOf(m: Motion): number {
  switch (m.kind) {
    case 'drive':
      return (Math.abs(m.to - m.from) / m.speed) * 1000;
    case 'shuttle':
      return ((2 * Math.abs(m.to - m.from)) / m.speed) * 1000;
    case 'sway':
      return m.period;
  }
}

/** A fixed phase from a place, so two floating things do not sway in step. */
const phaseOf = (x: number, y: number): number => mod(x * 0.0131 + y * 0.0217, Math.PI * 2);

/** Where a thing placed at (x, y) with this motion is after `t` ms. */
export function poseAt(m: Motion | undefined, x: number, y: number, t: number, flip = false): Pose {
  if (!m) return { x, y, angle: 0, alpha: 1, flip, vx: 0 };
  switch (m.kind) {
    case 'drive': {
      const length = Math.abs(m.to - m.from);
      const dir = Math.sign(m.to - m.from);
      const s = mod((x - m.from) * dir + (m.speed * t) / 1000, length);
      const alpha = Math.max(0, Math.min(1, s / FADE, (length - s) / FADE));
      const bob = m.bob ? m.bob * Math.sin((t / 700) * Math.PI) : 0;
      return { x: m.from + dir * s, y: y + bob, angle: m.bob ? 4 * Math.sin((t / 700) * Math.PI + 1) : 0, alpha, flip: dir < 0, vx: dir * m.speed };
    }
    case 'shuttle': {
      const length = Math.abs(m.to - m.from);
      const dir = Math.sign(m.to - m.from);
      const start = (x - m.from) * dir;
      const s = mod((flip ? 2 * length - start : start) + (m.speed * t) / 1000, 2 * length);
      const out = s < length;
      return { x: m.from + dir * (out ? s : 2 * length - s), y, angle: 0, alpha: 1, flip: out ? dir < 0 : dir > 0, vx: (out ? dir : -dir) * m.speed };
    }
    case 'sway': {
      const a = (t / m.period) * Math.PI * 2 + phaseOf(x, y);
      return {
        x: x + m.dx * Math.sin(a),
        y: y - Math.abs(m.dy) * (0.5 + 0.5 * Math.sin(2 * a)),
        angle: m.angle * Math.sin(a + Math.PI / 2),
        alpha: 1,
        flip,
        vx: (m.dx * Math.cos(a) * Math.PI * 2 * 1000) / m.period,
      };
    }
  }
}

/** Moving things that cross the screen (not the ones that only sway). */
export const travels = (m: Motion | undefined): boolean => m?.kind === 'drive' || m?.kind === 'shuttle';

/** Forgiveness for little fingers: how far outside a red thing a touch still counts. */
export const NEAR_MISS = 26;
/** More forgiveness for a red thing that moves. */
export const MOVING_NEAR_MISS = 56;
/** A touch lands where the child saw the thing a moment ago: the box stretches back this long. */
export const REACTION_MS = 450;

/**
 * Where a touch finds a red thing: its solid part, grown, and for a moving one
 * stretched back along its way (where it was a moment ago) and a little ahead.
 */
export function hitBox(core: Box, pose: Pose, moving: boolean): Box {
  if (!moving) return grow(core, NEAR_MISS);
  const b = grow(core, MOVING_NEAR_MISS);
  const back = (Math.abs(pose.vx) * REACTION_MS) / 1000;
  const ahead = back / 3;
  return pose.vx >= 0 ? { ...b, x: b.x - back, w: b.w + back + ahead } : { ...b, x: b.x - ahead, w: b.w + back + ahead };
}

// --- Gestures and depths ---------------------------------------------------------

const GESTURE_BY_PREFIX: Array<[string, Gesture]> = [
  ['car-', 'honk'],
  ['minicar-', 'honk'],
  ['cloud', 'stretch'],
  ['sun', 'spin'],
  ['bird', 'tweet'],
  ['cow', 'hop'],
  ['sheep', 'hop'],
  ['teddy', 'hop'],
  ['ball-', 'hop'],
  ['apple-', 'hop'],
  ['bucket', 'hop'],
  ['bench', 'hop'],
  ['plant', 'hop'],
];

/** Things that float (balloons, kites, birds) are always in front of the scenery. */
const FLOATING = ['balloon', 'kite', 'bird', 'red-balloon', 'red-kite'];
/** Things in the sky go behind everything. */
const SKY = ['cloud', 'sun'];

export const floats = (key: string): boolean => FLOATING.some((p) => key.startsWith(p));
export const isRed = (key: string): boolean => key.startsWith('red-');

export function defaultDepth(key: string, y: number): number {
  if (SKY.some((p) => key.startsWith(p))) return y - 600;
  if (floats(key)) return 800 + y / 10;
  return y;
}

/** How things move when a scene says nothing: balloons bob, kites rock, clouds drift. */
export const BALLOON_SWAY: Motion = { kind: 'sway', dx: 6, dy: 12, angle: 3, period: 4200 };
export const KITE_SWAY: Motion = { kind: 'sway', dx: 10, dy: 10, angle: 5, period: 3600 };
const CLOUD_DRIFT: Motion = { kind: 'sway', dx: 24, dy: 0, angle: 0, period: 16000 };
const BIRD_BOB: Motion = { kind: 'sway', dx: 4, dy: 10, angle: 3, period: 1800 };

function defaultMotion(key: string): Motion | undefined {
  if (key.startsWith('cloud')) return CLOUD_DRIFT;
  if (key.startsWith('bird')) return BIRD_BOB;
  if (key.startsWith('kite') || key.startsWith('red-kite')) return KITE_SWAY;
  if (key.startsWith('balloon') || key.startsWith('red-balloon')) return BALLOON_SWAY;
  return undefined;
}

/** A thing of the scene. With no gesture given it gets the one that fits its drawing. */
function thing(key: string, x: number, y: number, width: number, extra: Partial<Thing> = {}): Thing {
  const gesture = GESTURE_BY_PREFIX.find(([p]) => key.startsWith(p))?.[1] ?? 'wobble';
  const motion = defaultMotion(key);
  return { key, x, y, width, depth: defaultDepth(key, y), gesture, ...(motion ? { motion } : {}), ...extra };
}

/** Pure scenery: it does not react to touch. */
const scenery = (key: string, x: number, y: number, width: number, extra: Partial<Thing> = {}): Thing =>
  thing(key, x, y, width, { gesture: null, ...extra });

const spot = (x: number, y: number, extra: Partial<Spot> = {}): Spot => ({ x, y, ...extra });

export function thingById(scene: FindScene, id: string): Thing {
  const found = scene.things.find((t) => t.id === id);
  if (!found) throw new Error(`Scene "${scene.name}": there is no thing "${id}"`);
  return found;
}

/** The depth a red thing has at a spot. */
export function spotDepth(scene: FindScene, red: RedThing, s: Spot): number {
  if (s.behind) return thingById(scene, s.behind).depth - 0.5;
  if (s.front) return thingById(scene, s.front).depth + 0.5;
  return defaultDepth(red.key, s.y);
}

export const widthAt = (red: RedThing, s: Spot): number => s.width ?? red.width;

/** The motion of a red thing at a spot: the spot's own, or the floating one of its kind. */
export const spotMotion = (red: RedThing, s: Spot): Motion | undefined => s.motion ?? defaultMotion(red.key);

/** Where a thing is at time t. */
export const thingPose = (t: Thing, time: number): Pose => poseAt(t.motion, t.x, t.y, time, t.flip);
export const spotPose = (red: RedThing, s: Spot, time: number): Pose => poseAt(spotMotion(red, s), s.x, s.y, time, s.flip);

export interface VisiblePart {
  /** A point inside the visible part, a good place to touch. */
  x: number;
  y: number;
  /** Size of the largest rectangle that is entirely visible. */
  w: number;
  h: number;
  /** What fraction of the solid part can be seen. */
  fraction: number;
}

/**
 * What can be seen (and touched) of a solid part, given what covers it.
 * Null if nothing can be seen.
 */
export function visibleIn(core: Box, covers: Box[], step = 6): VisiblePart | null {
  const near = covers.filter((b) => overlap(b, core));
  const columns = Math.max(1, Math.floor(core.w / step));
  const rows = Math.max(1, Math.floor(core.h / step));
  const sx = core.w / columns;
  const sy = core.h / rows;
  const seen: boolean[][] = [];
  const visible: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    seen.push([]);
    for (let c = 0; c < columns; c++) {
      const px = core.x + (c + 0.5) * sx;
      const py = core.y + (r + 0.5) * sy;
      const ok = !near.some((b) => inside(b, px, py));
      seen[r]!.push(ok);
      if (ok) visible.push([px, py]);
    }
  }
  if (visible.length === 0) return null;

  // Largest fully visible rectangle (the classic histogram method).
  let bestW = 0;
  let bestH = 0;
  let bestArea = 0;
  let bestX = 0;
  let bestY = 0;
  const heights = new Array<number>(columns).fill(0);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) heights[c] = seen[r]![c] ? heights[c]! + 1 : 0;
    for (let c = 0; c < columns; c++) {
      let low = heights[c]!;
      for (let k = c; k >= 0 && low > 0; k--) {
        low = Math.min(low, heights[k]!);
        const area = low * (c - k + 1);
        if (area > bestArea) {
          bestArea = area;
          bestW = (c - k + 1) * sx;
          bestH = low * sy;
          bestX = core.x + k * sx + bestW / 2;
          bestY = core.y + (r + 1) * sy - bestH / 2;
        }
      }
    }
  }
  return { x: bestX, y: bestY, w: bestW, h: bestH, fraction: visible.length / (columns * rows) };
}

/** Everything a touch cannot reach on the design canvas: outside it and the forbidden zones. */
export const UNTOUCHABLE: Box[] = [
  { x: -4000, y: -4000, w: 4000, h: 9200 },
  { x: CANVAS.w, y: -4000, w: 4000, h: 9200 },
  { x: -4000, y: -4000, w: 9920, h: 4000 },
  { x: -4000, y: CANVAS.h, w: 9920, h: 4000 },
  ...FORBIDDEN_ZONES,
];

/** The solid parts of the things in front of a depth, at time t. */
export function coversAt(scene: FindScene, depth: number, time: number): Box[] {
  return scene.things
    .filter((o) => o.depth > depth)
    .map((o) => {
      const p = thingPose(o, time);
      return coreOf(o.key, p.x, p.y, o.width);
    });
}

/**
 * What can be touched of a red thing at a spot at time t (by default, the
 * start), given everything drawn in front of it, the edges of the screen and
 * the zones where a touch does something else. Null if nothing.
 */
export function visiblePart(scene: FindScene, red: RedThing, s: Spot, time = 0): VisiblePart | null {
  const p = spotPose(red, s, time);
  const core = coreOf(red.key, p.x, p.y, widthAt(red, s));
  return visibleIn(core, [...coversAt(scene, spotDepth(scene, red, s), time), ...UNTOUCHABLE]);
}

/** The moments of a scene worth checking: every step ms over its longest cycle (at least 10 s). */
export function sceneTimes(scene: FindScene, step = 200): number[] {
  const motions = [...scene.things.map((t) => t.motion), ...scene.reds.flatMap((r) => r.spots.map((s) => spotMotion(r, s)))].filter(
    (m): m is Motion => m !== undefined && m.kind !== 'sway',
  );
  const longest = Math.max(10_000, ...motions.map(periodOf));
  const times: number[] = [];
  for (let t = 0; t < longest; t += step) times.push(t);
  return times;
}

/** Red things at least this far apart (center to center), so they are not found by accident. */
const MIN_DISTANCE = 230;

function chosenCenter(red: RedThing, s: Spot): { x: number; y: number } {
  const c = coreOf(red.key, s.x, s.y, widthAt(red, s));
  return { x: c.x + c.w / 2, y: c.y + c.h / 2 };
}

/** Two moving red things may pass close, but never cover more than this much of each other. */
export const MAX_SHARED = 0.3;

/** Cache of the slow check between two moving spots. */
const movingPairs = new Map<string, boolean>();

function compatible(a: RedThing, sa: Spot, b: RedThing, sb: Spot): boolean {
  const ma = spotMotion(a, sa);
  const mb = spotMotion(b, sb);
  if (!travels(ma) && !travels(mb)) {
    const ca = chosenCenter(a, sa);
    const cb = chosenCenter(b, sb);
    return Math.hypot(ca.x - cb.x, ca.y - cb.y) >= MIN_DISTANCE && !overlap(boxOf(a.key, sa.x, sa.y, widthAt(a, sa)), boxOf(b.key, sb.x, sb.y, widthAt(b, sb)));
  }
  const id = JSON.stringify([a.key, sa, b.key, sb]);
  const known = movingPairs.get(id);
  if (known !== undefined) return known;
  const longest = Math.max(ma ? periodOf(ma) : 0, mb ? periodOf(mb) : 0);
  let ok = true;
  for (let t = 0; t < longest && ok; t += 250) {
    const pa = spotPose(a, sa, t);
    const pb = spotPose(b, sb, t);
    const ca = coreOf(a.key, pa.x, pa.y, widthAt(a, sa));
    const cb = coreOf(b.key, pb.x, pb.y, widthAt(b, sb));
    ok = overlapArea(ca, cb) <= MAX_SHARED * Math.min(ca.w * ca.h, cb.w * cb.h);
  }
  movingPairs.set(id, ok);
  return ok;
}

function shuffled<T>(list: T[], random: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function oneAssignment(scene: FindScene, random: () => number): number[] | null {
  const order = shuffled(
    scene.reds.map((_, i) => i),
    random,
  );
  const chosen = new Map<number, number>();
  const place = (k: number): boolean => {
    if (k === order.length) return true;
    const i = order[k]!;
    const red = scene.reds[i]!;
    for (const j of shuffled(
      red.spots.map((_, n) => n),
      random,
    )) {
      const s = red.spots[j]!;
      let ok = true;
      for (const [other, otherSpot] of chosen) {
        if (!compatible(red, s, scene.reds[other]!, scene.reds[other]!.spots[otherSpot]!)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      chosen.set(i, j);
      if (place(k + 1)) return true;
      chosen.delete(i);
    }
    return false;
  };
  if (!place(0)) return null;
  return scene.reds.map((_, i) => chosen.get(i)!);
}

/**
 * Chooses a spot for each red thing: returns, for each one, the index of its spot.
 * It avoids repeating what was chosen the last time (`previous`).
 * It is null only if the scene has no valid arrangement (a data mistake).
 */
export function chooseSpots(scene: FindScene, random: () => number = Math.random, previous?: number[]): number[] | null {
  let result: number[] | null = null;
  const different = Math.ceil(scene.reds.length / 2);
  for (let attempt = 0; attempt < 14; attempt++) {
    const candidate = oneAssignment(scene, random);
    if (!candidate) return null;
    result = candidate;
    if (!previous || candidate.filter((j, i) => j !== previous[i]).length >= different) break;
  }
  return result;
}

// --- Backdrops ---------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D;

const LEFT = -700;
const FULL = 3320;

/** A band across the whole painted width. */
const band = (ctx: Ctx, y: number, h: number, color: string): void => roundRect(ctx, LEFT, y, FULL, h, 0, color);

/** Hills and grass for an outdoor scene, from the colour roles. */
function hills(s: Scenery, horizon: number): Layer[] {
  return [
    { y: horizon, color: s.farHill, wave: 44, length: 1300, seed: 3 },
    { y: horizon + 50, color: s.hill, wave: 28, length: 900, seed: 5 },
    { y: horizon + 100, color: [s.grass, s.grassLow], wave: 10, length: 1500, seed: 9 },
  ];
}

const sky = (s: Scenery): string[] => [s.skyTop, s.skyHorizon, s.haze];
const sunGlow = (s: Scenery, x: number, y: number): { x: number; y: number; r: number; color: string; alpha: number } => ({ x, y, r: 340, color: s.sunGlow, alpha: 0.9 });
const skyWashes = (s: Scenery, seed: number): BackgroundSpec['washes'] => [{ seed, count: 6, area: [-300, 40, 2500, 420], color: s.cloud, alpha: 0.18, radius: [200, 360] }];

/** A road with a pavement behind it: `top` is where the pavement starts. */
function road(ctx: Ctx, s: Scenery, top: number, bottom: number, dashes: number[]): void {
  band(ctx, top, 48, s.path);
  band(ctx, top + 44, 10, s.pathEdge);
  band(ctx, top + 54, bottom - top - 54, s.road);
  ctx.globalAlpha = 0.12;
  band(ctx, top + 54, 14, '#4a4f7a');
  ctx.globalAlpha = 1;
  for (const y of dashes) for (let x = -620; x < 2600; x += 250) roundRect(ctx, x, y, 130, 12, 6, s.roadLine);
  band(ctx, bottom, 10, s.roadEdge);
}

// --- The scenes --------------------------------------------------------------------

// The street has two lanes: the back one goes right, the front one left and
// ends behind a hedge, before the cat.
const STREET_BACK: Motion = { kind: 'drive', from: -40, to: 1960, speed: 40 };
const STREET_FRONT: Motion = { kind: 'drive', from: 1960, to: 500, speed: 40 };
// The path of the square: little cars go right.
const SQUARE_PATH: Motion = { kind: 'drive', from: -40, to: 1960, speed: 50 };
const SQUARE_KITE: Motion = { kind: 'sway', dx: 26, dy: 18, angle: 7, period: 4200 };
const SQUARE_BALLOON: Motion = { kind: 'sway', dx: 14, dy: 16, angle: 4, period: 4600 };
// The farm: the tractor ploughs back and forth.
const FARM_FIELD: Motion = { kind: 'shuttle', from: 560, to: 1740, speed: 45 };
const FARM_BIRD: Motion = { kind: 'drive', from: -60, to: 1980, speed: 60, bob: 14 };
// The beach: wind for kites and balloons, a boat that drifts, a bird.
const BEACH_KITE: Motion = { kind: 'sway', dx: 48, dy: 26, angle: 9, period: 4800 };
const BEACH_BALLOON: Motion = { kind: 'sway', dx: 26, dy: 22, angle: 5, period: 5200 };
const BEACH_BOAT: Motion = { kind: 'shuttle', from: 560, to: 1380, speed: 28 };
const BEACH_BIRD: Motion = { kind: 'drive', from: 1980, to: -60, speed: 70, bob: 16 };
// The room: the balloons float about a little more.
const ROOM_BALLOON: Motion = { kind: 'sway', dx: 34, dy: 24, angle: 6, period: 5600 };
// The car park: one aisle where cars drive in, faster.
const PARK_AISLE: Motion = { kind: 'drive', from: 1960, to: -40, speed: 85 };
const PARK_BALLOON: Motion = { kind: 'sway', dx: 40, dy: 26, angle: 7, period: 5000 };
const PARK_BIRD: Motion = { kind: 'drive', from: -60, to: 1980, speed: 80, bob: 16 };

const STREET_TOP = 800;
const STREET_BOTTOM = 1080;

export const SCENES: FindScene[] = [
  // 1. The street: few things, everything red in plain sight; cars drive slowly.
  {
    name: 'street',
    backdrop: (s) => ({
      sky: sky(s),
      skyEnd: 640,
      glows: [sunGlow(s, 1560, 250)],
      layers: hills(s, 590),
      washes: [...skyWashes(s, 3)!, { seed: 9, count: 10, area: [0, 700, 1920, 90], color: s.grassShade, alpha: 0.35 }],
      paint: (ctx) => {
        road(ctx, s, STREET_TOP, STREET_BOTTOM, [968]);
        band(ctx, STREET_BOTTOM + 10, 400, s.grass);
      },
    }),
    things: [
      thing('cloud', 440, 330, 330),
      thing('cloud', 1170, 250, 300),
      thing('sun', 1560, 330, 220),
      thing('house-blue', 340, 806, 430),
      thing('tree-green', 780, 812, 250),
      thing('house-lilac', 1320, 806, 420),
      thing('bird', 960, 300, 185),
      scenery('find-hedge', 330, 1100, 400, { id: 'hedge' }),
      thing('car-blue', 300, 895, 320, { motion: STREET_BACK }),
      thing('car-yellow', 1500, 1048, 320, { motion: STREET_FRONT }),
    ],
    reds: [
      {
        key: 'red-car',
        width: 330,
        spots: [spot(1150, 895, { motion: STREET_BACK }), spot(900, 1048, { motion: STREET_FRONT }), spot(1500, 895, { motion: STREET_BACK })],
      },
      { key: 'red-mailbox', width: 170, spots: [spot(620, 826), spot(1050, 826), spot(1720, 826)] },
      { key: 'red-balloon', width: 160, spots: [spot(1020, 560), spot(1660, 640), spot(560, 560)] },
    ],
  },

  // 2. The square: kites and balloons in the wind, little cars on the path.
  {
    name: 'square',
    backdrop: (s) => ({
      sky: sky(s),
      skyEnd: 620,
      glows: [sunGlow(s, 300, 170)],
      layers: hills(s, 560),
      washes: [...skyWashes(s, 5)!, { seed: 11, count: 14, area: [0, 680, 1920, 420], color: s.grassShade, alpha: 0.3 }],
      paint: (ctx) => {
        // The path across the park, where the little cars go.
        band(ctx, 842, 70, s.path);
        band(ctx, 902, 12, s.pathEdge);
        ctx.globalAlpha = 0.5;
        for (let x = -600; x < 2600; x += 180) roundRect(ctx, x, 868, 70, 10, 5, s.pathEdge);
        ctx.globalAlpha = 1;
      },
    }),
    things: [
      thing('cloud', 600, 300, 320),
      thing('cloud', 1350, 240, 300),
      thing('tree-green', 250, 780, 300),
      thing('tree-lilac', 1690, 758, 320),
      thing('pine', 1080, 770, 240),
      thing('bench', 700, 812, 300),
      thing('bush-green', 1400, 762, 300, { id: 'bush' }),
      scenery('lamppost', 1230, 820, 90),
      thing('balloon-blue', 560, 560, 160, { motion: SQUARE_BALLOON }),
      thing('kite-yellow', 900, 470, 170, { motion: SQUARE_KITE }),
      thing('ball-green', 1190, 1040, 160),
      thing('minicar-yellow', 300, 900, 270, { motion: SQUARE_PATH }),
    ],
    reds: [
      { key: 'red-ball', width: 170, spots: [spot(860, 1042), spot(470, 1040), spot(1612, 764, { behind: 'bush' })] },
      { key: 'red-kite', width: 170, spots: [spot(1240, 500, { motion: SQUARE_KITE }), spot(1760, 600, { motion: SQUARE_KITE }), spot(420, 560, { motion: SQUARE_KITE })] },
      { key: 'red-balloon', width: 160, spots: [spot(1300, 600, { motion: SQUARE_BALLOON }), spot(800, 640, { motion: SQUARE_BALLOON }), spot(1800, 560, { motion: SQUARE_BALLOON })] },
      { key: 'red-minicar', width: 270, spots: [spot(1100, 900, { motion: SQUARE_PATH }), spot(1700, 900, { motion: SQUARE_PATH }), spot(1650, 1045)] },
    ],
  },

  // 3. The farm: the tractor ploughs back and forth and can hide behind the barn.
  {
    name: 'farm',
    backdrop: (s) => ({
      sky: sky(s),
      skyEnd: 620,
      glows: [sunGlow(s, 860, 160)],
      layers: hills(s, 560),
      washes: [...skyWashes(s, 7)!, { seed: 13, count: 10, area: [0, 680, 1920, 220], color: s.grassShade, alpha: 0.3 }],
      paint: (ctx) => {
        // The ploughed field in front.
        roundRect(ctx, LEFT, 900, FULL, 170, 60, s.dirt);
        for (let i = 0; i < 4; i++) band(ctx, 928 + i * 36, 10, s.dirtDark);
        band(ctx, 1068, 400, s.grass);
      },
    }),
    things: [
      thing('cloud', 520, 300, 320),
      thing('cloud', 1260, 330, 300),
      thing('sun', 860, 250, 200),
      scenery('fence', 1060, 700, 400),
      thing('barn', 1500, 760, 440, { id: 'barn' }),
      thing('haystack', 830, 790, 220, { id: 'haystack' }),
      thing('tree-green', 300, 800, 300, { id: 'tree' }),
      thing('cow', 1000, 702, 210),
      thing('sheep', 1240, 712, 200),
      thing('bird', 400, 420, 185, { motion: FARM_BIRD }),
    ],
    reds: [
      { key: 'red-tractor', width: 300, spots: [spot(800, 1010, { motion: FARM_FIELD }), spot(1500, 1010, { motion: FARM_FIELD, flip: true }), spot(1720, 760, { behind: 'barn', width: 280 })] },
      { key: 'red-apple', width: 170, spots: [spot(230, 560, { front: 'tree' }), spot(390, 610, { front: 'tree' }), spot(610, 790)] },
      { key: 'red-mailbox', width: 170, spots: [spot(560, 792), spot(1130, 792), spot(1830, 1040)] },
      { key: 'red-ball', width: 170, spots: [spot(995, 790, { behind: 'haystack' }), spot(430, 1045), spot(1830, 790)] },
    ],
  },

  // 4. The beach: wind for kites and balloons, a boat that drifts, a bird.
  {
    name: 'beach',
    backdrop: (s) => ({
      sky: sky(s),
      skyEnd: 470,
      glows: [sunGlow(s, 1530, 210)],
      layers: [
        { y: 470, color: [s.sea, s.seaLight], wave: 0 },
        { y: 640, color: [s.sand, s.sandShade], wave: 12, length: 1400, seed: 21 },
      ],
      washes: [...skyWashes(s, 11)!, { seed: 17, count: 12, area: [0, 700, 1920, 400], color: s.sandShade, alpha: 0.4 }],
      paint: (ctx) => {
        ctx.globalAlpha = 0.7;
        for (const [y, step] of [[500, 260], [560, 320], [610, 220]] as const) for (let x = -600; x < 2600; x += step) roundRect(ctx, x + (y % 7) * 20, y, 110, 8, 4, s.seaLight);
        ctx.globalAlpha = 1;
        band(ctx, 470, 10, s.seaLight);
      },
    }),
    things: [
      thing('cloud', 560, 300, 320),
      thing('cloud', 1240, 270, 320, { id: 'cloud' }),
      thing('sun', 1530, 300, 210),
      thing('sailboat', 900, 600, 240, { motion: BEACH_BOAT }),
      thing('umbrella-blue', 480, 880, 320),
      thing('umbrella-yellow', 1500, 860, 320),
      scenery('towel', 1000, 950, 300),
      thing('sandcastle', 1060, 840, 280, { id: 'castle' }),
      thing('bucket', 760, 975, 160),
      thing('ball-blue', 1120, 1032, 160),
      thing('kite-lilac', 700, 470, 160, { motion: BEACH_KITE }),
      thing('bird', 1500, 410, 185, { motion: BEACH_BIRD }),
    ],
    reds: [
      { key: 'red-ball', width: 170, spots: [spot(1720, 1035), spot(600, 1040), spot(1350, 1042)] },
      { key: 'red-kite', width: 170, spots: [spot(1060, 420, { motion: BEACH_KITE }), spot(1700, 640, { motion: BEACH_KITE }), spot(420, 620, { motion: BEACH_KITE })] },
      { key: 'red-balloon', width: 160, spots: [spot(1000, 520, { motion: BEACH_BALLOON }), spot(280, 600, { motion: BEACH_BALLOON }), spot(1800, 720, { motion: BEACH_BALLOON })] },
      { key: 'red-minicar', width: 270, spots: [spot(1350, 1040), spot(480, 1040), spot(1650, 1040)] },
      { key: 'red-apple', width: 170, spots: [spot(1270, 842, { behind: 'castle' }), spot(1500, 1045), spot(1800, 880)] },
    ],
  },

  // 5. The room: toys stay still, balloons float about.
  {
    name: 'room',
    backdrop: (s) => ({
      sky: [s.wallTop, s.wall, s.wallLow],
      skyEnd: 800,
      glows: [{ x: 1410, y: 370, r: 640, squash: 0.8, color: s.sunGlow, alpha: 0.75 }],
      layers: [{ y: 800, color: [s.floor, s.floorLow] }],
      washes: [{ seed: 4, count: 9, area: [-300, 80, 2500, 680], color: s.wallLow, alpha: 0.5, radius: [160, 320] }],
      paint: (ctx) => {
        // The window, with the garden outside.
        roundRect(ctx, 1144, 144, 532, 442, 64, s.cream);
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(1170, 170, 480, 390, 46);
        ctx.clip();
        const out = ctx.createLinearGradient(0, 170, 0, 560);
        out.addColorStop(0, s.skyTop);
        out.addColorStop(1, s.skyHorizon);
        ctx.fillStyle = out;
        ctx.fillRect(1170, 170, 480, 390);
        for (const [x, y, r] of [[1260, 300, 36], [1300, 280, 48], [1350, 300, 34]] as const) {
          ctx.fillStyle = s.cloud;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        roundRect(ctx, 1100, 470, 640, 200, 100, s.hill);
        ctx.restore();
        roundRect(ctx, 1398, 170, 24, 390, 12, s.cream);
        // The shelf, the skirting board and the floor planks.
        roundRect(ctx, 120, 420, 560, 26, 13, s.woodDark);
        band(ctx, 796, 16, s.woodDark);
        ctx.fillStyle = s.woodDark;
        for (let i = 0; i < 6; i++) {
          ctx.globalAlpha = 0.3 + i * 0.04;
          band(ctx, 840 + i * i * 9 + i * 26, 4, s.woodDark);
        }
        ctx.globalAlpha = 1;
        // A soft round rug.
        ctx.fillStyle = s.tints.green.light;
        ctx.beginPath();
        ctx.ellipse(1000, 1000, 760, 110, 0, 0, Math.PI * 2);
        ctx.fill();
      },
    }),
    things: [
      thing('bed', 430, 880, 540),
      thing('teddy', 800, 870, 180),
      thing('toybox', 1010, 900, 300, { id: 'toybox' }),
      thing('table', 1520, 890, 420, { id: 'table' }),
      thing('plant', 1830, 880, 170),
      thing('apple-green', 1400, 650, 160, { depth: 891 }),
      thing('ball-blue', 430, 1040, 160),
      thing('minicar-blue', 1770, 1040, 270),
      thing('balloon-green', 780, 470, 160, { motion: ROOM_BALLOON }),
    ],
    reds: [
      { key: 'red-minicar', width: 270, spots: [spot(700, 1040), spot(1250, 915, { behind: 'toybox' }), spot(1500, 1040)] },
      { key: 'red-minicar', width: 270, spots: [spot(980, 1040), spot(1500, 1040), spot(1180, 1045)] },
      { key: 'red-ball', width: 170, spots: [spot(880, 1045), spot(1330, 1035), spot(560, 420)] },
      { key: 'red-balloon', width: 160, spots: [spot(1020, 470, { motion: ROOM_BALLOON }), spot(560, 600, { motion: ROOM_BALLOON }), spot(1740, 580, { motion: ROOM_BALLOON })] },
      { key: 'red-apple', width: 170, spots: [spot(1580, 660, { front: 'table' }), spot(330, 420), spot(1250, 572)] },
    ],
  },

  // 6. The car park: parked cars, half hidden behind the pillars, and an aisle where cars drive in.
  {
    name: 'car-park',
    backdrop: (s) => ({
      sky: sky(s),
      skyEnd: 560,
      glows: [sunGlow(s, 1180, 160)],
      layers: [...hills(s, 470).slice(0, 2), { y: 580, color: [s.concrete, s.road], wave: 0 }],
      washes: [...skyWashes(s, 13)!, { seed: 19, count: 10, area: [0, 620, 1920, 460], color: s.road, alpha: 0.35 }],
      paint: (ctx) => {
        band(ctx, 572, 14, s.pathEdge);
        // Bays at the back and at the front, and the aisle between them.
        for (let x = 165; x < 1900; x += 310) roundRect(ctx, x - 5, 600, 10, 96, 5, s.roadLine);
        for (const x of [730, 1070, 1415, 1760]) roundRect(ctx, x - 5, 930, 10, 120, 5, s.roadLine);
        band(ctx, 1076, 400, s.grass);
      },
    }),
    things: [
      thing('building-blue', 430, 580, 250),
      thing('building-lilac', 1520, 580, 250),
      thing('tree-green', 980, 590, 220),
      thing('cloud', 760, 250, 320),
      thing('cloud', 1220, 330, 310),
      thing('bird', 300, 420, 185, { motion: PARK_BIRD }),
      thing('car-blue', 320, 690, 300),
      thing('minicar-green', 930, 690, 270),
      thing('car-lilac', 560, 1040, 330),
      thing('car-gray', 500, 862, 310, { motion: PARK_AISLE }),
      thing('minicar-blue', 1400, 862, 260, { motion: PARK_AISLE }),
      scenery('pillar', 1070, 1045, 120, { depth: 1045, id: 'pillarMiddle' }),
      scenery('pillar', 1415, 1045, 120, { depth: 1045, id: 'pillarRight' }),
    ],
    reds: [
      { key: 'red-car', width: 330, spots: carParkSpots(true) },
      { key: 'red-car', width: 330, spots: carParkSpots(true) },
      { key: 'red-car', width: 330, spots: [spot(950, 862, { width: 310, motion: PARK_AISLE }), spot(1850, 862, { width: 310, motion: PARK_AISLE }), spot(50, 862, { width: 310, motion: PARK_AISLE })] },
      { key: 'red-minicar', width: 270, spots: carParkSpots(false) },
      { key: 'red-minicar', width: 270, spots: carParkSpots(false) },
      { key: 'red-balloon', width: 160, spots: [spot(1190, 470, { motion: PARK_BALLOON }), spot(760, 520, { motion: PARK_BALLOON }), spot(1780, 580, { motion: PARK_BALLOON })] },
    ],
  },
];

/** The free parking bays of the car park, for a car (wider) or a minicar. */
function carParkSpots(big: boolean): Spot[] {
  const back = big ? 300 : 270;
  const front = big ? 330 : 270;
  return [
    spot(640, 690, { width: back }),
    spot(1230, 690, { width: back }),
    spot(1550, 690, { width: back }),
    spot(900, 1040, { width: front }),
    spot(1240, 1040, { width: front }),
    spot(1595, 1040, { width: front }),
    spot(1170, 1040, { width: front, behind: 'pillarMiddle' }),
  ];
}
