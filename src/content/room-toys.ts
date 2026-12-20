// The toys of the sleeping cat's room: which one comes out of the basket, and how to throw it so
// that it reaches Tato. Pure functions, no Phaser, so they can be tested.

/** The kinds of toy as the child sees them: the three cubes, the can and the brick are one family ("stack"). */
export type Family = 'ball' | 'yarn' | 'mouse' | 'box' | 'feather' | 'stack';

export const FAMILIES: readonly Family[] = ['ball', 'yarn', 'mouse', 'box', 'feather', 'stack'];

/** The kinds (the part of the texture key after "toy-") that stack and only bump. */
export const STACK_KINDS = ['cube-blue', 'cube-yellow', 'cube-green', 'can', 'brick'] as const;

export function familyOf(kind: string): Family {
  switch (kind) {
    case 'ball':
    case 'yarn':
    case 'mouse':
    case 'box':
    case 'feather':
      return kind;
    default:
      return 'stack';
  }
}

/** A concrete kind for a family (a random stacking toy for "stack"). */
export function kindOf(family: Family, rng: () => number = Math.random): string {
  if (family !== 'stack') return family;
  return STACK_KINDS[Math.min(STACK_KINDS.length - 1, Math.floor(rng() * STACK_KINDS.length))]!;
}

export interface PickInput {
  /** Families that have already appeared in this visit. */
  seen: ReadonlySet<Family>;
  /** The family that came out last (never twice in a row). */
  last: Family | null;
  /** The toy Tato wishes for now (only a ball or yarn can be a toy wish), or null. */
  wish: Family | null;
  /** Touches of the basket since that wish appeared. */
  touchesSinceWish: number;
  rng?: () => number;
}

/** How much more likely a toy not yet seen is, and how little the dull stacking toys are. */
const UNSEEN = 6;
const STACK_WEIGHT = 0.6;

/**
 * Which family comes out of the basket now. If Tato wishes for a toy it comes out within two touches
 * (on the first with a chance of one half, on the second for sure); otherwise toys not seen yet come
 * first, the same family never twice in a row, and the plain stacking toys are the least likely.
 */
export function pickFamily({ seen, last, wish, touchesSinceWish, rng = Math.random }: PickInput): Family {
  if (wish !== null && (touchesSinceWish >= 1 || rng() < 0.5)) return wish;
  const weights = FAMILIES.map((family) => {
    if (family === last) return 0;
    const base = family === 'stack' ? STACK_WEIGHT : 1;
    return seen.has(family) ? base : base * UNSEEN;
  });
  const total = weights.reduce((sum, w) => sum + w, 0);
  let roll = rng() * total;
  for (let i = 0; i < FAMILIES.length; i++) {
    roll -= weights[i]!;
    if (roll < 0) return FAMILIES[i]!;
  }
  return FAMILIES[FAMILIES.length - 1]!;
}

// --- Throwing ------------------------------------------------------------------

/** What Matter adds to the speed every step (pixels per step) with the scene's gravity of 1.7. */
export const GRAVITY_STEP = 1.7 * 0.001 * (1000 / 60) ** 2;
/** The air friction the toys are made with. */
export const AIR = 0.012;

/**
 * The velocity (pixels per step, as Phaser's `setVelocity` wants it) that takes a body from the origin to
 * (dx, dy) in `steps` steps, with Matter's gravity and air friction.
 */
export function launchVelocity(dx: number, dy: number, steps: number, air = AIR, gravity = GRAVITY_STEP): { vx: number; vy: number } {
  const f = 1 - air;
  const spread = (f * (1 - f ** steps)) / (1 - f); // the sum of f^n for n = 1..steps
  return { vx: dx / spread, vy: (dy - (gravity / air) * (steps - spread)) / spread };
}

/** Where a body launched like that is after `steps` steps (the same integration Matter does), for the tests. */
export function flight(vx: number, vy: number, steps: number, air = AIR, gravity = GRAVITY_STEP): { x: number; y: number } {
  const f = 1 - air;
  let x = 0;
  let y = 0;
  let sx = vx;
  let sy = vy;
  for (let i = 0; i < steps; i++) {
    sx = sx * f;
    sy = sy * f + gravity;
    x += sx;
    y += sy;
  }
  return { x, y };
}

/** What Tato does when he heads the ball: how far it goes back and how long it hangs in the air. */
export function headerArc(voice: boolean): { reach: number; steps: number; hop: number } {
  return voice ? { reach: 1000, steps: 104, hop: 760 } : { reach: 720, steps: 78, hop: 560 };
}

/** How the feather's sneeze looks: how far the toys around jump and how many puffs. */
export function sneezeSize(voice: boolean): { jump: number; puffs: number; hop: number } {
  return voice ? { jump: 11, puffs: 6, hop: 900 } : { jump: 7, puffs: 4, hop: 640 };
}
