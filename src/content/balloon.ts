// "Balloon up" (D-36): the content of the game, as data, and its pure
// functions (no Phaser here, so they are easy to test).
//
// Altitudes are in canvas pixels, going up from the meadow (altitude 0). A
// round is a climb through banks of clouds: each bank is a resting place (a
// checkpoint) and the last one holds the gift. Adding a round is adding an
// entry to ROUNDS; the list is cycled when it runs out (roundSpec).
//
// The balloon has to be chased: it falls at a lively pace and the wind carries
// it from side to side from the first round (the forgiving first version
// was too easy on a tablet). A slip still costs
// very little (D-34).

import type { Setbacks } from '../data/settings';

// --- The balloon's world ------------------------------------------------------

/** Distance from the centre of the balloon to its lowest point (the knot), in px. */
export const BOTTOM = 140;
/** Radius of the balloon's body, in px. */
export const BODY_RADIUS = 108;

/** Downward acceleration of a balloon of weight 1, px/s². */
export const GRAVITY = 260;
/** Air drag: with it the balloon never falls faster than GRAVITY / DRAG (325 px/s). */
export const DRAG = 0.8;
/** Fastest it can go up, px/s. */
export const MAX_RISE = 760;
/** Speed a touch gives upwards, px/s (about 400 px of climb). */
export const PUSH = 680;
/** Sideways speed a touch at the very edge of the reach gives, px/s. */
export const SIDE_PUSH = 200;
/** Upward acceleration of the wind the voice blows while it lasts, px/s². */
export const LIFT = 620;
/** The balloon is pulled gently to the middle so it does not stay in a corner. */
export const CENTER_PULL = 0.18;
/** The balloon stays between these x (clear of the home button and the clock). */
export const MIN_X = 270;
export const MAX_X = 1650;
export const MIDDLE_X = 960;
/** Speed it bounces up from a cloud or the meadow, px/s. */
export const BOUNCE = 470;
/** A balloon that bounces twice on the floor pops on the third time ('gentle'). */
export const GENTLE_BOUNCES = 2;

/** A touch within this many px of the balloon lifts it (a circle 480 px wide). */
export const TOUCH_RADIUS = 240;
/** Inside this radius a touch is always for the balloon, even if a thing is in front of it. */
export const CORE_RADIUS = 150;
/** Smallest side of anything the child can touch, px (rule 8 of the guide). */
export const MIN_TOUCH = 140;

// --- Clouds ------------------------------------------------------------------------

/** Altitude between one bank of clouds and the next, px. */
export const STRETCH = 950;
/** A cloud counts as reached when the balloon's centre is this far above it. */
export const REACH_MARGIN = 220;
/** The gift is reached when the balloon's centre is this far above the goal cloud. */
export const GOAL_MARGIN = 190;

/** Altitudes of the banks of clouds of a round: the meadow (0), the checkpoints and the goal last. */
export function cloudAltitudes(spec: RoundSpec): number[] {
  return Array.from({ length: spec.stretches + 1 }, (_, i) => i * STRETCH);
}

/** How many clouds a balloon at this altitude has reached (0: only the meadow), the goal not counted. */
export function cloudsReached(spec: RoundSpec, altitude: number): number {
  let reached = 0;
  for (let k = 1; k < spec.stretches; k++) if (altitude >= k * STRETCH + REACH_MARGIN) reached = k;
  return reached;
}

/** Whether a balloon at this altitude has reached the gift. */
export function goalReached(spec: RoundSpec, altitude: number): boolean {
  return altitude >= spec.stretches * STRETCH + GOAL_MARGIN;
}

// --- Slips (D-34) -------------------------------------------------------------------

export type FloorOutcome = 'bounce' | 'pop';

/**
 * What happens when the balloon touches the floor. `bounces` counts the soft
 * bounces since the child last touched it. Nothing else is ever lost.
 */
export function floorOutcome(setbacks: Setbacks, bounces: number): FloorOutcome {
  if (setbacks === 'none') return 'bounce';
  if (setbacks === 'normal') return 'pop';
  return bounces < GENTLE_BOUNCES ? 'bounce' : 'pop';
}

// --- Physics -------------------------------------------------------------------------

export interface Body {
  x: number;
  /** Altitude of the centre of the balloon (up is positive). */
  alt: number;
  vx: number;
  /** Vertical speed, up is positive. */
  vy: number;
}

export interface Forces {
  /** 1 is a normal balloon; more falls faster and is lifted less by a touch. */
  weight: number;
  /** Side wind, px/s² (positive blows to the right). */
  wind: number;
  /** The child's voice is blowing the wind upwards. */
  lift: boolean;
}

export function newBody(x: number, alt: number, vy = 0): Body {
  return { x, alt, vx: 0, vy };
}

/** How much a touch lifts a balloon of this weight (a heavy one a little less). */
export function pushFactor(weight: number): number {
  return 1 / Math.pow(weight, 0.25);
}

/** Moves the balloon `dt` seconds. */
export function stepBody(b: Body, dt: number, f: Forces): void {
  const up = (f.lift ? LIFT : 0) - GRAVITY * f.weight - DRAG * b.vy;
  b.vy = Math.min(MAX_RISE, b.vy + up * dt);
  b.alt += b.vy * dt;
  b.vx += (f.wind + (MIDDLE_X - b.x) * CENTER_PULL - 1.4 * b.vx) * dt;
  b.x += b.vx * dt;
  if (b.x < MIN_X) {
    b.x = MIN_X;
    b.vx = Math.abs(b.vx) * 0.4;
  } else if (b.x > MAX_X) {
    b.x = MAX_X;
    b.vx = -Math.abs(b.vx) * 0.4;
  }
}

/**
 * A touch (or a header, or a burst of voice) lifts the balloon. If it is
 * falling it stops falling; if it is already going up it goes a bit faster.
 * `fromX` is where it was touched: the balloon drifts away from that side.
 */
export function pushBody(b: Body, weight: number, fromX: number | null, strength = 1): void {
  b.vy = Math.min(MAX_RISE, Math.max(b.vy, 0) + PUSH * pushFactor(weight) * strength);
  if (fromX !== null) {
    const away = Math.max(-1, Math.min(1, (b.x - fromX) / TOUCH_RADIUS));
    b.vx += away * SIDE_PUSH;
  }
}

/** How big a balloon of this weight is drawn: a heavy one is a bigger, rounder balloon. */
export function sizeOf(weight: number): number {
  return 1 + (weight - 1) * 1.2;
}

/** The balloon bounces softly off the floor. */
export function bounceBody(b: Body, floor: number, size = 1): void {
  b.alt = floor + BOTTOM * size;
  b.vy = BOUNCE;
}

/** Whether the balloon's lowest point is on the floor (and heading down). */
export function onFloor(b: Body, floor: number, size = 1): boolean {
  return b.alt - BOTTOM * size <= floor && b.vy <= 0;
}

/** Whether a touch at (x, altitude) is for this balloon: a generous circle, a little below its centre. */
export function balloonHit(b: Body, x: number, altitude: number, radius = TOUCH_RADIUS): boolean {
  return Math.hypot(x - b.x, altitude - (b.alt - 50)) <= radius;
}

/** The altitude at the bottom of the screen, for a camera that follows the balloons. */
export function cameraTarget(spec: RoundSpec, floor: number, balloonAltitude: number): number {
  const goal = spec.stretches * STRETCH;
  return Math.min(goal - 780, Math.max(floor - 150, balloonAltitude - 880));
}

// --- Things that fall or cross -----------------------------------------------------------

export type ThingKind = 'leaf' | 'feather' | 'bird' | 'pecker';
/** The funny little gesture a thing makes when touched. Never a penalty. */
export type ThingGesture = 'twirl' | 'tickle' | 'loop' | 'flee';

export interface ThingSpec {
  /** Texture key (src/art/balloon.ts). */
  key: string;
  /** Drawn size, px. */
  width: number;
  height: number;
  gesture: ThingGesture;
  /** How fast it falls, px/s (a bird crosses instead: its speed is sideways). */
  speed: number;
  /** Side-to-side sway, px, and its period, ms. */
  sway: number;
  period: number;
  /** Speed (px/s) with which it nudges a balloon it meets, from the third round on. */
  nudge: number;
  crosses: boolean;
  /** It flies straight at a balloon to pop it, until the child touches it and it flees. */
  chases: boolean;
}

export const THINGS: Record<ThingKind, ThingSpec> = {
  leaf: { key: 'balloon-leaf', width: 170, height: 150, gesture: 'twirl', speed: 120, sway: 110, period: 3600, nudge: 0, crosses: false, chases: false },
  feather: { key: 'balloon-feather', width: 120, height: 200, gesture: 'tickle', speed: 80, sway: 150, period: 4600, nudge: 120, crosses: false, chases: false },
  bird: { key: 'balloon-bird', width: 220, height: 170, gesture: 'loop', speed: 300, sway: 40, period: 2200, nudge: 320, crosses: true, chases: false },
  pecker: { key: 'balloon-pecker', width: 270, height: 180, gesture: 'flee', speed: 170, sway: 26, period: 1500, nudge: 0, crosses: false, chases: true },
};

/** The size of the box in which a touch is for the thing: the drawing plus a margin, never under MIN_TOUCH. */
export function thingBox(kind: ThingKind): { width: number; height: number } {
  const t = THINGS[kind];
  return { width: Math.max(MIN_TOUCH, t.width + 40), height: Math.max(MIN_TOUCH, t.height + 40) };
}

/** Round index (0-based) from which the things may nudge the balloon: from the start (a bird that crosses is a bother). */
export const NUDGE_FROM_ROUND = 0;

// --- Things that pop the balloon ------------------------------------------------------------

/** How fast a pecker flies at a balloon, px/s: slower when the slips are gentle. */
export const PECKER_SPEED: Record<Setbacks, number> = { none: 150, gentle: 150, normal: 215 };
/** A pecker this close to the centre of a balloon (of size 1) reaches it. */
export const PECKER_REACH = 135;
/** Drawn size of a cloud of thorns, and how close to its centre the body of a balloon may come. */
export const THORN_WIDTH = 330;
export const THORN_HEIGHT = 250;
export const THORN_RADIUS = 105;

/** What a pecker or a cloud of thorns does to a balloon: with no slips, only a shove. */
export function sharpOutcome(setbacks: Setbacks): 'pop' | 'shove' {
  return setbacks === 'none' ? 'shove' : 'pop';
}

/** Where the clouds of thorns of a round are: one in the middle of each stretch, on alternate sides. */
export function thornSpots(spec: RoundSpec): Array<{ x: number; alt: number }> {
  if (!spec.thorns) return [];
  return Array.from({ length: spec.stretches }, (_, k) => ({ x: (k + spec.index) % 2 === 0 ? 500 : 1420, alt: k * STRETCH + 560 }));
}

/** Whether a balloon is on a cloud of thorns. */
export function onThorn(b: Body, size: number, thorn: { x: number; alt: number }): boolean {
  return Math.hypot(b.x - thorn.x, b.alt - thorn.alt) < BODY_RADIUS * size + THORN_RADIUS;
}

// --- Goals ---------------------------------------------------------------------------

export const GOALS = ['gift-blue', 'gift-yellow', 'cake', 'star'] as const;
export type GoalKind = (typeof GOALS)[number];

export const goalKey = (goal: GoalKind): string => `balloon-goal-${goal}`;

// --- Rounds ----------------------------------------------------------------------------

export interface RoundSpec {
  /** Position in the sequence (0-based); it keeps growing, ROUNDS repeat. */
  index: number;
  /** How many stretches the climb has (the last cloud holds the gift). */
  stretches: number;
  /** How many balloons are in the sky at once: the round ends when every one has reached the gift. */
  balloons: 1 | 2 | 3;
  /** 1 is a normal balloon; a heavier one falls faster and is lifted less by a touch. */
  weight: number;
  /**
   * Side wind: acceleration at its strongest (px/s²) and the time a back-and-forth takes (ms).
   * 420 swings the balloon about 250 px to each side; 760, about 450.
   */
  wind: { strength: number; period: number } | null;
  goal: GoalKind;
  /** The things that fall or cross in this round. */
  things: ThingKind[];
  /** Time between one thing and the next, ms. */
  thingEvery: [min: number, max: number];
  /** Whether the things may nudge the balloon. */
  nudges: boolean;
  /** Clouds of thorns on the way: a balloon that touches one pops. */
  thorns: boolean;
  /** Peckers come for the balloons: time between one and the next, ms. */
  peckers: [min: number, max: number] | null;
}

type RoundData = Omit<RoundSpec, 'index' | 'nudges'>;

/**
 * The rounds, in order, each a little harder than the one before: more wind,
 * more balloons to take up (all of them must arrive), then thorns and peckers.
 * Add one to add variety: nothing else changes.
 */
export const ROUNDS: RoundData[] = [
  { stretches: 2, balloons: 1, weight: 1, wind: { strength: 420, period: 6500 }, goal: 'gift-blue', things: ['leaf'], thingEvery: [3200, 5200], thorns: false, peckers: null },
  { stretches: 3, balloons: 1, weight: 1, wind: { strength: 520, period: 6000 }, goal: 'gift-yellow', things: ['leaf', 'bird'], thingEvery: [2800, 4600], thorns: false, peckers: null },
  { stretches: 2, balloons: 2, weight: 1, wind: { strength: 420, period: 7000 }, goal: 'cake', things: ['leaf', 'feather', 'bird'], thingEvery: [2800, 4600], thorns: false, peckers: null },
  { stretches: 3, balloons: 1, weight: 1, wind: { strength: 560, period: 6000 }, goal: 'star', things: ['leaf', 'bird'], thingEvery: [2800, 4600], thorns: true, peckers: null },
  { stretches: 3, balloons: 2, weight: 1, wind: { strength: 520, period: 6000 }, goal: 'gift-blue', things: ['feather', 'bird'], thingEvery: [2600, 4200], thorns: false, peckers: [9000, 13000] },
  { stretches: 3, balloons: 1, weight: 1.2, wind: { strength: 640, period: 5500 }, goal: 'cake', things: ['leaf', 'bird'], thingEvery: [2600, 4200], thorns: true, peckers: [9000, 13000] },
  { stretches: 3, balloons: 3, weight: 1, wind: { strength: 480, period: 6500 }, goal: 'gift-yellow', things: ['leaf', 'feather', 'bird'], thingEvery: [2600, 4200], thorns: false, peckers: null },
  { stretches: 3, balloons: 2, weight: 1, wind: { strength: 640, period: 5500 }, goal: 'star', things: ['bird', 'feather'], thingEvery: [2400, 4000], thorns: true, peckers: [7500, 11000] },
  { stretches: 3, balloons: 3, weight: 1, wind: { strength: 560, period: 6000 }, goal: 'gift-blue', things: ['leaf', 'bird'], thingEvery: [2400, 4000], thorns: true, peckers: [8000, 12000] },
  { stretches: 3, balloons: 2, weight: 1.2, wind: { strength: 760, period: 5000 }, goal: 'cake', things: ['bird', 'feather'], thingEvery: [2200, 3600], thorns: true, peckers: [6000, 9000] },
];

/** The most stretches any round has: the climbs never get long. */
export const MOST_STRETCHES = 4;
/** After the last round, play goes on from this one, each lap with more wind. */
export const FIRST_LOOP = 4;
/** The wind never gets stronger than this, px/s². */
export const MOST_WIND = 900;

/**
 * The round that comes `index`-th. When ROUNDS run out the later ones repeat
 * with another goal, a stretch more or less and a little more wind each lap.
 */
export function roundSpec(index: number): RoundSpec {
  const n = ROUNDS.length;
  const k = Math.max(0, index - n);
  const loop = n - FIRST_LOOP;
  const lap = index < n ? 0 : 1 + Math.floor(k / loop);
  const base = index < n ? ROUNDS[index]! : ROUNDS[FIRST_LOOP + (k % loop)]!;
  const goal = GOALS[(GOALS.indexOf(base.goal) + lap) % GOALS.length]!;
  const stretches = Math.min(MOST_STRETCHES, Math.max(2, base.stretches + (lap % 2)));
  const wind = base.wind && { ...base.wind, strength: Math.min(MOST_WIND, Math.round(base.wind.strength * (1 + 0.1 * lap))) };
  return { ...base, index, stretches, goal, wind, nudges: index >= NUDGE_FROM_ROUND };
}

/** Side wind acceleration of a round at a moment of its clock (ms), px/s². */
export function windAt(spec: RoundSpec, ms: number): number {
  if (!spec.wind) return 0;
  const { strength, period } = spec.wind;
  // Two slow waves: it gusts, it is not a metronome.
  return strength * (0.75 * Math.sin((ms / period) * Math.PI * 2) + 0.25 * Math.sin((ms / (period * 0.37)) * Math.PI * 2));
}

/** Whether a thing touching a balloon nudges it: only from the third round, and only some of them. */
export function nudgeOf(spec: RoundSpec, kind: ThingKind): number {
  return spec.nudges ? THINGS[kind].nudge : 0;
}
