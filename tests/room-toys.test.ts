import { describe, expect, it } from 'vitest';
import { TOYS, TOYS_SHEET } from '../src/art/toys';
import {
  FAMILIES,
  STACK_KINDS,
  flight,
  familyOf,
  headerArc,
  kindOf,
  launchVelocity,
  pickFamily,
  sneezeSize,
  type Family,
} from '../src/content/room-toys';

/** A repeatable stream of numbers between 0 and 1. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('the toys and their drawings', () => {
  it('every toy has a drawing, and the toys that do their own thing are there', () => {
    for (const toy of TOYS) expect(TOYS_SHEET[toy.key], toy.key).toBeDefined();
    const kinds = TOYS.map((t) => t.key.replace(/^toy-/, ''));
    for (const kind of ['ball', 'yarn', 'mouse', 'box', 'feather', ...STACK_KINDS]) expect(kinds).toContain(kind);
  });

  it('every kind belongs to a family, and a family gives a real kind', () => {
    for (const toy of TOYS) {
      const kind = toy.key.replace(/^toy-/, '');
      expect(FAMILIES).toContain(familyOf(kind));
    }
    expect(familyOf('cube-blue')).toBe('stack');
    expect(familyOf('mouse')).toBe('mouse');
    for (const family of FAMILIES) expect(TOYS.some((t) => t.key === `toy-${kindOf(family, seeded(3))}`)).toBe(true);
  });

  it('the drawings Tato needs for what he does exist', () => {
    for (const key of ['toy-yarn-loops', 'toy-mouse-key', 'toy-box-back', 'toy-box-front', 'toy-puff', 'wish-bubble', 'wish-caress', 'wish-music', 'wish-bath', 'wish-bed']) {
      expect(TOYS_SHEET[key], key).toBeDefined();
    }
  });
});

describe('which toy comes out of the basket', () => {
  const none = new Set<Family>();

  it('never the same family twice in a row', () => {
    const rng = seeded(7);
    let last: Family | null = null;
    const seen = new Set<Family>();
    for (let i = 0; i < 300; i++) {
      const family = pickFamily({ seen, last, wish: null, touchesSinceWish: 0, rng });
      expect(family).not.toBe(last);
      seen.add(family);
      last = family;
    }
  });

  it('all the families come out within a few touches, the new ones first', () => {
    const rng = seeded(11);
    const seen = new Set<Family>();
    let last: Family | null = null;
    const order: Family[] = [];
    for (let i = 0; i < 12; i++) {
      const family = pickFamily({ seen, last, wish: null, touchesSinceWish: 0, rng });
      order.push(family);
      seen.add(family);
      last = family;
    }
    expect(new Set(order)).toEqual(new Set(FAMILIES));
    // Most of the first six are all different: what was not seen is favoured.
    expect(new Set(order.slice(0, 6)).size).toBeGreaterThanOrEqual(5);
  });

  it('the plain stacking toys are the least likely', () => {
    const rng = seeded(5);
    const seen = new Set<Family>(FAMILIES);
    const counts: Record<string, number> = {};
    let last: Family | null = null;
    for (let i = 0; i < 2000; i++) {
      const family = pickFamily({ seen, last, wish: null, touchesSinceWish: 0, rng });
      counts[family] = (counts[family] ?? 0) + 1;
      last = family;
    }
    expect(counts.stack!).toBeLessThan(counts.ball!);
    expect(counts.stack!).toBeGreaterThan(0);
  });

  it('a wished toy comes out within the next two touches', () => {
    for (const wish of ['ball', 'yarn'] as const) {
      for (let seed = 1; seed < 40; seed++) {
        const rng = seeded(seed);
        const first = pickFamily({ seen: none, last: 'mouse', wish, touchesSinceWish: 0, rng });
        const second = pickFamily({ seen: none, last: first, wish, touchesSinceWish: 1, rng });
        expect(first === wish || second === wish, `${wish} ${seed}`).toBe(true);
      }
    }
  });
});

describe('throwing a toy so that it reaches Tato', () => {
  it('lands where it was aimed, in the steps it was given', () => {
    for (const [dx, dy, steps] of [[-645, -200, 80], [-550, 110, 72], [-920, 160, 70], [700, 300, 104]] as const) {
      const { vx, vy } = launchVelocity(dx, dy, steps);
      const end = flight(vx, vy, steps);
      expect(end.x).toBeCloseTo(dx, 3);
      expect(end.y).toBeCloseTo(dy, 3);
    }
  });

  it('with the voice the header goes further and hangs longer in the air', () => {
    const quiet = headerArc(false);
    const loud = headerArc(true);
    expect(loud.reach).toBeGreaterThan(quiet.reach);
    expect(loud.steps).toBeGreaterThan(quiet.steps);
    expect(loud.hop).toBeGreaterThan(quiet.hop);
    // The longer flight reaches a higher top for the same start and end.
    const top = (steps: number, reach: number): number => {
      const { vx, vy } = launchVelocity(reach, 400, steps);
      let best = 0;
      for (let i = 1; i <= steps; i++) best = Math.min(best, flight(vx, vy, i).y);
      return -best;
    };
    expect(top(loud.steps, loud.reach)).toBeGreaterThan(top(quiet.steps, quiet.reach));
  });

  it('with the voice the sneeze is bigger', () => {
    expect(sneezeSize(true).jump).toBeGreaterThan(sneezeSize(false).jump);
    expect(sneezeSize(true).puffs).toBeGreaterThan(sneezeSize(false).puffs);
    expect(sneezeSize(true).hop).toBeGreaterThan(sneezeSize(false).hop);
  });
});
