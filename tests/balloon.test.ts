import { describe, expect, it } from 'vitest';
import { BALLOON_SHEET } from '../src/art/balloon';
import { FIND_RED_SHEET } from '../src/art/find-red';
import { toSvg } from '../src/art/svg';
import { TOYS_SHEET } from '../src/art/toys';
import {
  BOTTOM,
  BOUNCE,
  CORE_RADIUS,
  DRAG,
  GENTLE_BOUNCES,
  GOALS,
  GRAVITY,
  LIFT,
  MAX_X,
  MIN_TOUCH,
  MIN_X,
  FIRST_LOOP,
  MIDDLE_X,
  MOST_WIND,
  NUDGE_FROM_ROUND,
  PECKER_SPEED,
  onThorn,
  sharpOutcome,
  thornSpots,
  PUSH,
  REACH_MARGIN,
  ROUNDS,
  STRETCH,
  THINGS,
  TOUCH_RADIUS,
  balloonHit,
  bounceBody,
  cameraTarget,
  cloudAltitudes,
  cloudsReached,
  floorOutcome,
  goalKey,
  goalReached,
  newBody,
  nudgeOf,
  onFloor,
  pushBody,
  roundSpec,
  stepBody,
  thingBox,
  windAt,
  type Body,
  type RoundSpec,
} from '../src/content/balloon';
import { SETBACKS, type Setbacks } from '../src/data/settings';

/** A random generator that always gives the same sequence for the same seed. */
function seeded(seed: number): () => number {
  let state = seed + 1;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('drawings', () => {
  const all = Object.entries(BALLOON_SHEET);

  it.each(all)('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('has no shared dark outline and no text', () => {
    for (const [key, d] of all) {
      expect(toSvg(d), key).not.toMatch(/#3d405b|#2b2d42/i);
      expect(toSvg(d), key).not.toMatch(/<text/i);
    }
  });

  it('has the door icon at 300x300, the balloon, every goal and every thing', () => {
    expect(BALLOON_SHEET['icon-balloon']).toMatchObject({ width: 300, height: 300 });
    expect(BALLOON_SHEET['balloon-red']).toBeDefined();
    for (const goal of GOALS) expect(BALLOON_SHEET[goalKey(goal)], goal).toBeDefined();
    for (const thing of Object.values(THINGS)) expect(BALLOON_SHEET[thing.key], thing.key).toBeDefined();
  });

  it('shares no texture key with another sheet', () => {
    const others = new Set([...Object.keys(FIND_RED_SHEET), ...Object.keys(TOYS_SHEET)]);
    for (const [key] of all) expect(others.has(key), key).toBe(false);
  });
});

describe('what the child can touch', () => {
  it('the balloon answers to a touch far from its body, and the core is big', () => {
    expect(TOUCH_RADIUS * 2).toBeGreaterThanOrEqual(480);
    expect(CORE_RADIUS * 2).toBeGreaterThanOrEqual(MIN_TOUCH);
    const b = newBody(960, 800);
    expect(balloonHit(b, 960, 800)).toBe(true);
    expect(balloonHit(b, 960 + 200, 800)).toBe(true);
    expect(balloonHit(b, 960, 800 - 230)).toBe(true); // a touch under it counts
    expect(balloonHit(b, 960, 800 + 500)).toBe(false);
  });

  it('every thing has a touch box of at least 140 px', () => {
    for (const kind of Object.keys(THINGS) as Array<keyof typeof THINGS>) {
      const box = thingBox(kind);
      expect(box.width, kind).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(box.height, kind).toBeGreaterThanOrEqual(MIN_TOUCH);
    }
  });
});

describe('the physics is gentle', () => {
  const calm = { weight: 1, wind: 0, lift: false };

  it('falls at a lively pace, never faster than 340 px/s', () => {
    const b = newBody(960, 5000);
    for (let i = 0; i < 600; i++) stepBody(b, 1 / 60, calm);
    expect(-b.vy).toBeLessThanOrEqual(340);
    expect(-b.vy).toBeGreaterThan(250);
    expect(GRAVITY / DRAG).toBeLessThan(340);
  });

  it('one touch lifts it a good way and gives it time', () => {
    const b = newBody(960, 1000, -250);
    pushBody(b, 1, 960);
    expect(b.vy).toBeCloseTo(PUSH, 0);
    let top = b.alt;
    let ticks = 0;
    while (b.vy > 0) {
      stepBody(b, 1 / 60, calm);
      top = Math.max(top, b.alt);
      ticks++;
    }
    expect(top - 1000).toBeGreaterThan(300);
    expect(ticks / 60).toBeGreaterThan(0.6);
  });

  it('a heavy balloon is lifted less by a touch, but still enough', () => {
    const light = newBody(960, 1000);
    const heavy = newBody(960, 1000);
    pushBody(light, 1, null);
    pushBody(heavy, 1.2, null);
    expect(heavy.vy).toBeLessThan(light.vy);
    expect(heavy.vy).toBeGreaterThan(light.vy * 0.9);
  });

  it('a touch to one side drifts it the other way, and it stays between the margins', () => {
    const b = newBody(960, 1000);
    pushBody(b, 1, 960 - TOUCH_RADIUS);
    expect(b.vx).toBeGreaterThan(0);
    for (let i = 0; i < 2000; i++) {
      pushBody(b, 1, 0);
      stepBody(b, 1 / 60, { ...calm, wind: 400 });
      expect(b.x).toBeGreaterThanOrEqual(MIN_X);
      expect(b.x).toBeLessThanOrEqual(MAX_X);
    }
  });

  it('the voice blowing upwards makes it rise by itself', () => {
    const b = newBody(960, 500);
    for (let i = 0; i < 120; i++) stepBody(b, 1 / 60, { weight: 1, wind: 0, lift: true });
    expect(b.vy).toBeGreaterThan(0);
    expect(b.alt).toBeGreaterThan(900);
    expect(LIFT).toBeGreaterThan(GRAVITY);
  });
});

describe('slips (D-34)', () => {
  it("'none' always bounces, 'normal' pops at once, 'gentle' bounces twice first", () => {
    for (const n of [0, 1, 2, 3, 10]) expect(floorOutcome('none', n)).toBe('bounce');
    for (const n of [0, 1, 2, 3, 10]) expect(floorOutcome('normal', n)).toBe('pop');
    expect(GENTLE_BOUNCES).toBe(2);
    expect(floorOutcome('gentle', 0)).toBe('bounce');
    expect(floorOutcome('gentle', 1)).toBe('bounce');
    expect(floorOutcome('gentle', 2)).toBe('pop');
  });

  it('a bounce sends it up softly from the floor', () => {
    const b = newBody(960, 100, -200);
    expect(onFloor(b, 0)).toBe(true);
    bounceBody(b, 0);
    expect(b.alt).toBe(BOTTOM);
    expect(b.vy).toBe(BOUNCE);
    expect(onFloor(b, 0)).toBe(false);
  });
});

describe('rounds', () => {
  it('have at least two stretches and a variety of features', () => {
    expect(ROUNDS.length).toBeGreaterThanOrEqual(5);
    expect(ROUNDS.some((r) => r.wind)).toBe(true);
    expect(ROUNDS.some((r) => r.balloons === 2)).toBe(true);
    expect(ROUNDS.some((r) => r.weight > 1)).toBe(true);
    expect(new Set(ROUNDS.map((r) => r.goal)).size).toBeGreaterThanOrEqual(3);
    for (const r of ROUNDS) expect(r.things.length).toBeGreaterThan(0);
  });

  it('get harder as they go: more wind, up to three balloons, then thorns and peckers', () => {
    const first = roundSpec(0);
    expect(first.balloons).toBe(1);
    expect(first.thorns).toBe(false);
    expect(first.peckers).toBeNull();
    expect(ROUNDS.some((r) => r.balloons === 3)).toBe(true);
    const firstWith = (test: (r: (typeof ROUNDS)[number]) => boolean): number => ROUNDS.findIndex(test);
    expect(firstWith((r) => r.balloons === 2)).toBeLessThan(firstWith((r) => r.balloons === 3));
    expect(firstWith((r) => r.thorns)).toBeGreaterThanOrEqual(3);
    expect(firstWith((r) => !!r.peckers)).toBeGreaterThan(firstWith((r) => r.thorns));
    expect(ROUNDS.at(-1)!.wind!.strength).toBeGreaterThan(ROUNDS[0]!.wind!.strength * 1.5);
    // After the list, each lap blows harder, up to a limit.
    const lap1 = roundSpec(ROUNDS.length);
    const lap3 = roundSpec(ROUNDS.length + (ROUNDS.length - FIRST_LOOP) * 2);
    expect(lap3.wind!.strength).toBeGreaterThan(lap1.wind!.strength);
    for (let i = 0; i < 200; i++) expect(roundSpec(i).wind!.strength).toBeLessThanOrEqual(MOST_WIND);
  });

  it('clouds of thorns: one per stretch, off the middle, clear of where balloons come out and of the gift', () => {
    for (let i = 0; i < 40; i++) {
      const spec = roundSpec(i);
      const spots = thornSpots(spec);
      expect(spots.length).toBe(spec.thorns ? spec.stretches : 0);
      for (const spot of spots) {
        expect(Math.abs(spot.x - MIDDLE_X)).toBeGreaterThan(400);
        // A balloon in the middle passes beside it.
        expect(onThorn(newBody(MIDDLE_X, spot.alt), 1.24, spot)).toBe(false);
        expect(onThorn(newBody(spot.x + 100, spot.alt), 1, spot)).toBe(true);
        expect(spot.alt % STRETCH).toBeGreaterThan(450);
        expect(spot.alt % STRETCH).toBeLessThan(STRETCH - 300);
      }
    }
  });

  it("with no slips nothing sharp pops the balloon; a pecker is slower when slips are gentle", () => {
    expect(sharpOutcome('none')).toBe('shove');
    expect(sharpOutcome('gentle')).toBe('pop');
    expect(sharpOutcome('normal')).toBe('pop');
    expect(PECKER_SPEED.gentle).toBeLessThan(PECKER_SPEED.normal);
    // Slower than the balloon falls and far slower than a touch lifts it: it can be outrun or shooed.
    expect(PECKER_SPEED.normal).toBeLessThan(GRAVITY / DRAG);
    expect(THINGS.pecker.chases).toBe(true);
    expect(thingBox('pecker').width).toBeGreaterThanOrEqual(200);
  });

  it('never run out: they cycle with other goals and stay within the limits', () => {
    for (let i = 0; i < 80; i++) {
      const spec = roundSpec(i);
      expect(spec.index).toBe(i);
      expect(spec.stretches).toBeGreaterThanOrEqual(2);
      expect(spec.stretches).toBeLessThanOrEqual(4);
      expect(GOALS).toContain(spec.goal);
    }
    expect(roundSpec(ROUNDS.length).goal).not.toBe(roundSpec(0).goal);
  });

  it('a bird that crosses shoves the balloon, from the first round with birds', () => {
    expect(NUDGE_FROM_ROUND).toBe(0);
    expect(nudgeOf(roundSpec(1), 'bird')).toBeGreaterThan(250);
    expect(roundSpec(1).things).toContain('bird');
    // Only some of them: a leaf is just a funny gesture.
    expect(nudgeOf(roundSpec(5), 'leaf')).toBe(0);
    // A nudge is a little: far less than a touch.
    for (const t of Object.values(THINGS)) expect(t.nudge).toBeLessThan(PUSH / 2);
  });

  it('the clouds go up in even stretches and the gift is the last', () => {
    const spec = roundSpec(1);
    const clouds = cloudAltitudes(spec);
    expect(clouds[0]).toBe(0);
    expect(clouds.length).toBe(spec.stretches + 1);
    expect(clouds.at(-1)).toBe(spec.stretches * STRETCH);
    expect(cloudsReached(spec, 100)).toBe(0);
    expect(cloudsReached(spec, STRETCH + REACH_MARGIN)).toBe(1);
    expect(cloudsReached(spec, spec.stretches * STRETCH - 50)).toBe(spec.stretches - 1);
    expect(goalReached(spec, spec.stretches * STRETCH - 50)).toBe(false);
    expect(goalReached(spec, spec.stretches * STRETCH + 400)).toBe(true);
  });

  it('the camera keeps the last cloud in view and never goes past the gift', () => {
    const spec = roundSpec(0);
    expect(cameraTarget(spec, 0, 150)).toBe(-150);
    expect(cameraTarget(spec, 0, 1400)).toBeGreaterThan(-150);
    expect(cameraTarget(spec, 0, 99_999)).toBe(spec.stretches * STRETCH - 780);
  });

  it('the side wind gusts both ways, in every round', () => {
    const windy = roundSpec(1);
    const samples = Array.from({ length: 200 }, (_, i) => windAt(windy, i * 100));
    expect(Math.max(...samples)).toBeGreaterThan(300);
    expect(Math.min(...samples)).toBeLessThan(-300);
    for (let i = 0; i < 12; i++) expect(roundSpec(i).wind, `round ${i}`).not.toBeNull();
    expect(windAt({ ...windy, wind: null }, 1234)).toBe(0);
  });
});

/**
 * A child at the screen: every `period` seconds a touch lands on the balloon
 * (some are missed). Plays the whole round as the scene does and returns how
 * many seconds it took to reach the gift, how many balloons popped, and
 * and the floor it ended on.
 */
function play(spec: RoundSpec, setbacks: Setbacks, period: number, missRate: number, seed: number, limit = 400): { seconds: number; popped: number; floor: number } {
  const random = seeded(seed);
  const forces = { weight: spec.weight, wind: 0, lift: false };
  let floor = 0;
  let reached = 0;
  let popped = 0;
  let bounces = 0;
  const fresh = (): Body => newBody(960, floor + BOTTOM + 150, 160);
  let body = fresh();
  let nextTouch = period;
  for (let t = 0; t < limit; t += 1 / 60) {
    if (t >= nextTouch) {
      nextTouch += period * (0.7 + random() * 0.6);
      if (random() >= missRate) {
        pushBody(body, spec.weight, 960 + (random() - 0.5) * 500);
        bounces = 0;
      }
    }
    stepBody(body, 1 / 60, { ...forces, wind: windAt(spec, t * 1000) });
    if (onFloor(body, floor)) {
      if (floorOutcome(setbacks, bounces) === 'pop') {
        popped++;
        body = fresh();
      } else {
        bounces++;
        bounceBody(body, floor);
      }
    }
    const k = cloudsReached(spec, body.alt);
    if (k > reached) {
      reached = k;
      floor = k * STRETCH;
      if (body.alt - BOTTOM < floor) body = fresh();
    }
    if (goalReached(spec, body.alt)) return { seconds: t, popped, floor };
  }
  return { seconds: Infinity, popped, floor };
}

describe('every round can be won with a finger', () => {
  for (let i = 0; i < ROUNDS.length * 2; i++) {
    const spec = roundSpec(i);
    it(`round ${i + 1} (${spec.goal}, ${spec.balloons} balloon(s), weight ${spec.weight}${spec.wind ? ', wind' : ''}) with careful and with clumsy touches`, () => {
      // Careful: a touch about every second.
      expect(play(spec, 'gentle', 1.1, 0, i).seconds).toBeLessThan(90);
      // Clumsy: a touch about every 1.8 s and a third of them miss. Even popping at once, it gets there.
      for (const setbacks of SETBACKS) {
        const result = play(spec, setbacks, 1.8, 0.33, i + 100, 600);
        expect(result.seconds, setbacks).toBeLessThan(300);
        // Slips never cost progress: the floor ends up at the last cloud, never below it.
        expect(result.floor).toBe((spec.stretches - 1) * STRETCH);
        if (setbacks === 'none') expect(result.popped).toBe(0);
      }
    });
  }

  it('with no touch at all a balloon never pops when nothing is lost (none) and always does at once (normal)', () => {
    const spec = roundSpec(0);
    expect(play(spec, 'none', 9999, 1, 1, 60).popped).toBe(0);
    expect(play(spec, 'normal', 9999, 1, 1, 60).popped).toBeGreaterThan(3);
  });
});
