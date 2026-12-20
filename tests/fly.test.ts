import { describe, expect, it } from 'vitest';
import { FLY_SHEET } from '../src/art/fly';
import { toSvg } from '../src/art/svg';
import {
  BUMP_HOP,
  CEILING_Y,
  COLUMNS,
  FIELD_BOTTOM,
  FIELD_TOP,
  FLAP,
  FLOOR_Y,
  GENTLE_BUMPS,
  GOALS,
  GOAL_SECONDS,
  GRAVITY,
  HAZARDS,
  PARTY_KEYS,
  HIT_RADIUS,
  LAP_GAP,
  LEAST_GAP,
  LEVELS,
  LOOP_FROM,
  MAX_FALL,
  MAX_RISE,
  MOST_SPEED,
  PATTERNS,
  PUSH_BACK,
  SAFE_SECONDS,
  SKIES,
  START_Y,
  TATO_X,
  VOICE_RISE,
  bounceOffCeiling,
  bounceOffGround,
  buildLevel,
  bumpOutcome,
  circleHitsBox,
  flap,
  gateBoxes,
  gateEdges,
  groundOutcome,
  hazardAt,
  hazardPos,
  windAt,
  levelData,
  levelSeconds,
  moveOffset,
  newBody,
  patternFraction,
  stepBody,
  type Body,
  type Level,
} from '../src/content/fly';
import { SETBACKS, type Setbacks } from '../src/data/settings';
import { Run } from '../src/game/fly/run';
import { careful, careless, type Outcome } from './fly-players';

describe('drawings', () => {
  const all = Object.entries(FLY_SHEET);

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

  it('has the door icon at 300x300', () => {
    expect(FLY_SHEET['icon-fly']).toMatchObject({ width: 300, height: 300 });
  });

  it('draws every column, hazard, goal, thing to collect and the checkpoint', () => {
    for (const [kind, c] of Object.entries(COLUMNS)) {
      expect(FLY_SHEET[c.cap], `${kind} cap`).toMatchObject({ width: c.capW, height: c.capH });
      expect(FLY_SHEET[c.shaft], `${kind} shaft`).toMatchObject({ width: c.shaftW, height: c.shaftH });
    }
    for (const h of Object.values(HAZARDS)) {
      for (const key of h.key === 'fly-bird' ? ['fly-bird-a', 'fly-bird-b'] : h.key === 'fly-party' ? [...PARTY_KEYS] : [h.key]) {
        expect(FLY_SHEET[key], key).toMatchObject({ width: h.width, height: h.height });
      }
    }
    for (const key of GOALS.map((g) => `fly-goal-${g}`).concat(['fly-star', 'fly-fish', 'fly-ring', 'fly-ring-lit', 'fly-hand', 'fly-wind', 'fly-puff'])) {
      expect(FLY_SHEET[key], key).toBeDefined();
    }
  });

  it('keeps the hero red off every obstacle and thing: only Tato is red', () => {
    for (const [key, d] of all) {
      // Tato himself (his flying body, cape and heads) and the icon, where he is.
      if (key === 'icon-fly' || key.startsWith('fly-hero-')) continue;
      expect(toSvg(d), key).not.toMatch(/#e0362f|#a5221d|#f26a5c/i);
    }
  });

  it('every hit box is smaller than its drawing', () => {
    for (const [kind, c] of Object.entries(COLUMNS)) {
      expect(c.hitW, kind).toBeLessThan(c.capW);
      expect(c.hitDy + c.hitH, kind).toBeLessThanOrEqual(c.capH);
      expect(c.shaftHitW, kind).toBeLessThan(c.shaftW + 1);
    }
    for (const [kind, h] of Object.entries(HAZARDS)) {
      expect(h.radius * 2, kind).toBeLessThan(Math.min(h.width, h.height));
    }
  });
});

describe('flying', () => {
  it('about one flap a second holds the height, a little bobbing around it', () => {
    const b = newBody(500);
    flap(b);
    let low = 0;
    let high = 0;
    for (let t = 0, next = 1; t < 30; t += 1 / 60) {
      stepBody(b, 1 / 60, false);
      if (t >= next) {
        flap(b);
        next += 1;
      }
      low = Math.max(low, b.y - 500);
      high = Math.max(high, 500 - b.y);
    }
    // After thirty flaps it is still where it started, within a couple of Tato's heights.
    expect(Math.abs(b.y - 500)).toBeLessThan(120);
    expect(low).toBeLessThan(140);
    expect(high).toBeLessThan(180);
  });

  it('a flap from a fall stops the fall; a quick second one climbs faster, up to a limit', () => {
    const b: Body = { y: 500, vy: 700, ox: 0 };
    flap(b);
    expect(b.vy).toBe(-FLAP);
    flap(b);
    expect(b.vy).toBe(-MAX_RISE);
    flap(b);
    expect(b.vy).toBe(-MAX_RISE);
  });

  it('never falls faster than the limit, and floats: a fall from rest takes its time', () => {
    const b = newBody(CEILING_Y + 1);
    let t = 0;
    for (; t < 10 && b.y < FLOOR_Y; t += 1 / 60) {
      stepBody(b, 1 / 60, false);
      expect(b.vy).toBeLessThanOrEqual(MAX_FALL);
    }
    // All the way down takes more than a second and a half (gentle).
    expect(t).toBeGreaterThan(1.5);
    expect(GRAVITY).toBeLessThan(1000);
  });

  it('the voice holds Tato up: he rises slowly and does not fall, even from a fall', () => {
    const b: Body = { y: 700, vy: 600, ox: 0 };
    for (let t = 0; t < 1.5; t += 1 / 60) stepBody(b, 1 / 60, true);
    expect(b.vy).toBeLessThan(0);
    expect(b.vy).toBeGreaterThan(-VOICE_RISE - 5);
    expect(b.y).toBeLessThan(700);
    // Slowly: at most VOICE_RISE px/s.
    const c = newBody(900);
    for (let t = 0; t < 2; t += 1 / 60) stepBody(c, 1 / 60, true);
    expect(900 - c.y).toBeLessThan(VOICE_RISE * 2 + 1);
    expect(900 - c.y).toBeGreaterThan(VOICE_RISE);
  });

  it('the ground and the sky are soft: they throw him back, never through', () => {
    const b: Body = { y: FLOOR_Y - 2, vy: 400, ox: 0 };
    expect(stepBody(b, 1 / 60, false)).toBe('ground');
    bounceOffGround(b);
    expect(b.vy).toBeLessThan(0);
    expect(b.y).toBe(FLOOR_Y);
    const c: Body = { y: CEILING_Y + 2, vy: -400, ox: 0 };
    expect(stepBody(c, 1 / 60, false)).toBe('ceiling');
    bounceOffCeiling(c);
    expect(c.vy).toBeGreaterThan(0);
    expect(c.y).toBe(CEILING_Y);
    // Resting on the ground (not arriving) is not a new touch.
    const d: Body = { y: FLOOR_Y, vy: 0, ox: 0 };
    expect(stepBody(d, 1 / 60, true)).toBeNull();
  });

  it('a push back along the screen goes away by itself', () => {
    const b: Body = { y: 600, vy: 0, ox: -PUSH_BACK };
    for (let t = 0; t < 2; t += 1 / 60) stepBody(b, 1 / 60, true);
    expect(Math.abs(b.ox)).toBeLessThan(PUSH_BACK * 0.05);
  });
});

describe('bumps (D-34)', () => {
  it("'none': Tato passes through, whatever the count", () => {
    for (let n = 1; n < 10; n++) expect(bumpOutcome('none', n)).toBe('pass');
    expect(groundOutcome('none')).toBe('bounce');
  });

  it("'gentle': the first bump spins him, the second since the checkpoint sends him back; the ground is a bump", () => {
    expect(bumpOutcome('gentle', 1)).toBe('spin');
    expect(bumpOutcome('gentle', GENTLE_BUMPS - 1)).toBe('spin');
    expect(bumpOutcome('gentle', GENTLE_BUMPS)).toBe('rewind');
    expect(groundOutcome('gentle')).toBe('bump');
  });

  it("'normal': the first bump sends him back, and the ground is a bump", () => {
    expect(bumpOutcome('normal', 1)).toBe('rewind');
    expect(groundOutcome('normal')).toBe('bump');
  });

  it('after a bump Tato is safe for a moment: a second and a half when it spins or sends him back', () => {
    expect(SAFE_SECONDS.gentle).toBeGreaterThanOrEqual(1.4);
    expect(SAFE_SECONDS.gentle).toBeLessThanOrEqual(1.6);
    expect(SAFE_SECONDS.normal).toBeGreaterThanOrEqual(1.4);
    expect(BUMP_HOP).toBeGreaterThan(0);
  });
});

describe('the levels', () => {
  const built = Array.from({ length: 24 }, (_, i) => buildLevel(i));

  it('there are at least eight, and they have a clear goal each', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(8);
    for (const level of built) expect(GOALS).toContain(level.goal);
    expect(new Set(built.slice(0, 8).map((l) => l.goal)).size).toBe(GOALS.length);
    expect(new Set(built.slice(0, 8).map((l) => l.sky)).size).toBeGreaterThan(1);
    for (const s of SKIES) expect(built.some((l) => l.sky === s)).toBe(true);
  });

  it('each lasts 40 to 60 seconds', () => {
    for (const level of built) {
      const seconds = levelSeconds(level);
      expect(seconds, `level ${level.index + 1}`).toBeGreaterThanOrEqual(40);
      expect(seconds, `level ${level.index + 1}`).toBeLessThanOrEqual(62);
    }
  });

  it('each is a little harder than the one before: faster, narrower, never wider', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i]!.speed, `level ${i + 1}`).toBeGreaterThan(LEVELS[i - 1]!.speed);
      const widest = (l: (typeof LEVELS)[number]): number => Math.max(...l.sections.map((s) => s.gap));
      const narrowest = (l: (typeof LEVELS)[number]): number => Math.min(...l.sections.map((s) => s.gap));
      expect(widest(LEVELS[i]!), `level ${i + 1}`).toBeLessThanOrEqual(widest(LEVELS[i - 1]!));
      expect(narrowest(LEVELS[i]!), `level ${i + 1}`).toBeLessThanOrEqual(narrowest(LEVELS[i - 1]!));
    }
    // The first is gentle (wide gaps, no moving things) and not trivial (gates high and low).
    const first = buildLevel(0);
    expect(Math.min(...first.gates.map((g) => g.gap))).toBeGreaterThanOrEqual(500);
    expect(first.hazards.length).toBe(0);
    expect(first.gates.every((g) => g.move === null)).toBe(true);
    const ys = first.gates.map((g) => g.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(150);
    // The last of them is narrow and has everything that moves.
    const last = buildLevel(LEVELS.length - 1);
    expect(Math.min(...last.gates.map((g) => g.gap))).toBeLessThanOrEqual(380);
    expect(last.gates.some((g) => g.move)).toBe(true);
    expect(last.hazards.some((h) => h.kind === 'bird')).toBe(true);
    expect(last.hazards.some((h) => h.kind === 'balloon')).toBe(true);
  });

  it('they bring in the things step by step: birds, then balloons, gaps that bob', () => {
    const firstWith = (test: (l: Level) => boolean): number => built.findIndex(test);
    expect(firstWith((l) => l.hazards.some((h) => h.kind === 'bird'))).toBe(2);
    expect(firstWith((l) => l.gates.some((g) => g.move))).toBe(3);
    expect(firstWith((l) => l.hazards.some((h) => h.kind === 'balloon'))).toBe(4);
    // Things from below and from above, of every kind, show up in the first levels.
    const bottoms = new Set(built.slice(0, 3).flatMap((l) => l.gates.map((g) => g.bottom)));
    const tops = new Set(built.slice(0, 3).flatMap((l) => l.gates.map((g) => g.top)));
    for (const k of ['tree', 'lighthouse', 'sunflower', 'hill']) expect(bottoms.has(k as never), k).toBe(true);
    for (const k of ['raincloud', 'kite', 'vine', 'cloud']) expect(tops.has(k as never), k).toBe(true);
  });

  it('gaps alternate high and low in the later levels', () => {
    for (const i of [4, 6, 7]) {
      const ys = buildLevel(i).gates.map((g) => g.y);
      let swings = 0;
      for (let k = 2; k < ys.length; k++) if (Math.abs(ys[k]! - ys[k - 1]!) > 150 && Math.sign(ys[k]! - ys[k - 1]!) !== Math.sign(ys[k - 1]! - ys[k - 2]!)) swings++;
      expect(swings, `level ${i + 1}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('every gap is inside the field, wholly, at every moment, and the gates are apart', () => {
    for (const level of built) {
      level.gates.forEach((g, k) => {
        for (let t = 0; t < 30; t += 0.25) {
          const { top, bottom } = gateEdges(g, t);
          expect(top, `level ${level.index + 1} gate ${k}`).toBeGreaterThanOrEqual(FIELD_TOP - 1);
          expect(bottom, `level ${level.index + 1} gate ${k}`).toBeLessThanOrEqual(FIELD_BOTTOM + 1);
        }
        if (k > 0) expect(g.x - level.gates[k - 1]!.x).toBeGreaterThanOrEqual(880);
        expect(g.gap).toBeGreaterThanOrEqual(LEAST_GAP);
      });
    }
  });

  it('a path through every gap exists: the gap is wider than Tato by far, even at its narrowest', () => {
    for (const level of built) {
      for (const g of level.gates) {
        const edges = gateEdges(g, 0);
        // What is left for Tato's middle once his hit circle and the hit boxes are counted.
        const low = COLUMNS[g.bottom];
        const high = COLUMNS[g.top];
        const room = edges.bottom + low.hitDy - (edges.top - high.hitDy) - 2 * HIT_RADIUS;
        expect(room, `level ${level.index + 1}`).toBeGreaterThan(260);
      }
    }
  });

  it('they never run out: they repeat with variations and a little more speed, capped', () => {
    const n = LEVELS.length;
    for (let i = 0; i < 80; i++) {
      const data = levelData(i);
      expect(data.speed).toBeLessThanOrEqual(MOST_SPEED);
      for (const s of data.sections) expect(s.gap).toBeGreaterThanOrEqual(LEAST_GAP);
    }
    // The first lap past the last is the fourth level again, a little faster and narrower, with another goal.
    expect(levelData(n).speed).toBeGreaterThan(LEVELS[LOOP_FROM]!.speed);
    expect(levelData(n).sections[0]!.gap).toBe(Math.max(LEAST_GAP, LEVELS[LOOP_FROM]!.sections[0]!.gap - LAP_GAP));
    expect(levelData(n).goal).not.toBe(LEVELS[LOOP_FROM]!.goal);
    // The speed grows lap after lap until the limit.
    expect(levelData(n + (n - LOOP_FROM) * 30).speed).toBe(MOST_SPEED);
    // Odd laps are mirrored: where it was high it is low.
    const a = buildLevel(LOOP_FROM + 1);
    const b = buildLevel(n + 1);
    expect(b.gates.length).toBe(a.gates.length);
    expect(a.gates.some((g, k) => Math.abs(g.y - b.gates[k]!.y) > 100)).toBe(true);
  });

  it('every pattern gives a fraction between 0 and 1', () => {
    for (const p of PATTERNS) for (let i = 0; i < 8; i++) for (const amp of [0, 0.5, 1]) {
      const f = patternFraction(p, i, 8, amp);
      expect(f).toBeGreaterThanOrEqual(-1e-9);
      expect(f).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('two checkpoints a third and two thirds of the way, in open air and apart from the gates', () => {
    for (const level of built) {
      expect(level.checkpoints.length, `level ${level.index + 1}`).toBe(2);
      const [a, b] = level.checkpoints as [(typeof level.checkpoints)[0], (typeof level.checkpoints)[0]];
      const first = level.gates[0]!.x;
      const last = level.gates.at(-1)!.x;
      expect((a.x - first) / (last - first)).toBeGreaterThan(0.25);
      expect((a.x - first) / (last - first)).toBeLessThan(0.45);
      expect((b.x - first) / (last - first)).toBeGreaterThan(0.58);
      expect((b.x - first) / (last - first)).toBeLessThan(0.78);
      for (const cp of level.checkpoints) {
        for (const g of level.gates) expect(Math.abs(g.x - cp.x), `level ${level.index + 1}`).toBeGreaterThan(380);
        for (const h of level.hazards) expect(Math.abs(h.x - cp.x), `level ${level.index + 1}`).toBeGreaterThan(300);
      }
    }
  });

  it('things to collect: a line through the gaps, some off the line, none inside an obstacle, none under the zones', () => {
    for (const level of built) {
      const stars = level.items.filter((i) => i.kind === 'star').length;
      const fish = level.items.filter((i) => i.kind === 'fish').length;
      const bonus = level.items.filter((i) => i.bonus).length;
      expect(stars, `level ${level.index + 1}`).toBeGreaterThan(level.gates.length * 3);
      expect(fish, `level ${level.index + 1}`).toBeGreaterThanOrEqual(3);
      expect(bonus, `level ${level.index + 1}`).toBeGreaterThanOrEqual(5);
      expect(bonus, `level ${level.index + 1}`).toBeLessThan(level.items.length / 2);
      expect(level.items.map((i) => i.id)).toEqual(level.items.map((_, k) => k));
      for (const item of level.items) {
        expect(item.y).toBeGreaterThan(CEILING_Y);
        expect(item.y).toBeLessThan(FLOOR_Y);
        // Items on a gate that does not move are never inside a column's hit box.
        for (const g of level.gates.filter((g) => g.move === null)) {
          for (const box of gateBoxes(g, 0)) expect(circleHitsBox(item.x, item.y, 50, box), `level ${level.index + 1}`).toBe(false);
        }
      }
    }
  });

  it('a bird is met at the height set, and a hot-air balloon swings in place', () => {
    const level = buildLevel(7);
    const bird = level.hazards.find((h) => h.kind === 'bird')!;
    const meet = bird.x - TATO_X;
    expect(hazardPos(bird, meet, 0).x).toBeCloseTo(bird.x, 5);
    expect(hazardPos(bird, meet - 1000, 0).x).toBeGreaterThan(bird.x);
    expect(hazardPos(bird, meet + 500, 0).x).toBeLessThan(bird.x);
    const balloon = level.hazards.find((h) => h.kind === 'balloon')!;
    const ys = Array.from({ length: 40 }, (_, i) => hazardPos(balloon, 0, i * 0.2).y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(balloon.amp);
    expect(hazardPos(balloon, 0, 1).x).toBe(balloon.x);
    expect(moveOffset(null, 5)).toBe(0);
  });

  it('a gap that bobs moves its two columns together', () => {
    const g = buildLevel(3).gates.find((g) => g.move)!;
    const at = (t: number): number => gateEdges(g, t).bottom - gateEdges(g, t).top;
    expect(at(0)).toBe(g.gap);
    expect(at(1.7)).toBeCloseTo(g.gap, 6);
    const tops = Array.from({ length: 30 }, (_, i) => gateEdges(g, i * 0.2).top);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(g.move!.amp);
  });
});

/** Plays `seconds` of the flight in small steps (a single step never takes more than a quarter of a second). */
function wait(run: Run, seconds: number, lift = false): void {
  for (let t = 0; t < seconds - 1e-9; t += 1 / 60) run.step(1 / 60, lift);
}

describe('the flight (Run)', () => {
  it('nothing moves until the first tap; the first tap sets it going', () => {
    const run = new Run(buildLevel(0), 'gentle');
    for (let i = 0; i < 300; i++) run.step(1 / 60, false);
    expect(run.phase).toBe('ready');
    expect(run.distance).toBe(0);
    expect(run.body.y).toBe(START_Y);
    run.tap();
    expect(run.phase).toBe('fly');
    wait(run, 0.5);
    expect(run.distance).toBeGreaterThan(100);
    expect(run.body.y).toBeLessThan(START_Y);
  });

  it('a burst of voice sets it going like a tap, and counts as a flap', () => {
    const run = new Run(buildLevel(0), 'gentle');
    run.voiceBurst();
    expect(run.phase).toBe('fly');
    expect(run.voiceFlaps).toBe(1);
    expect(run.taps).toBe(0);
  });

  /** Puts Tato right in a column of the first gate that has one, as if he had flown into it. */
  function crash(run: Run): void {
    const g = run.level.gates[0]!;
    run.distance = g.x - run.tatoX;
    run.body.y = gateEdges(g, run.clock).bottom + 60;
    run.body.vy = 0;
  }

  it("'normal': a bump sends him back to the start swirling, and keeps what was collected", () => {
    const run = new Run(buildLevel(0), 'normal');
    run.tap();
    // Fly to just before the first gate, collecting what is in the way.
    run.collected.add(0);
    run.stars = 1;
    crash(run);
    wait(run, 1 / 30);
    expect(run.phase).toBe('swirl');
    expect(run.totalBumps).toBe(1);
    expect(run.events.some((e) => e.type === 'swirl')).toBe(true);
    for (let t = 0; t < 1.4 && run.phase === 'swirl'; t += 1 / 60) run.step(1 / 60, false);
    expect(run.phase).toBe('ready');
    expect(run.distance).toBe(0);
    expect(run.stars).toBe(1);
    expect(run.collected.has(0)).toBe(true);
  });

  it('the swirl is quick: under a second and a half', () => {
    const run = new Run(buildLevel(0), 'normal');
    run.tap();
    crash(run);
    let t = 0;
    run.step(1 / 60, false);
    while (run.phase === 'swirl') {
      run.step(1 / 60, false);
      t += 1 / 60;
    }
    expect(t).toBeLessThan(1.5);
  });

  it("'normal': after a checkpoint a bump sends him back to it, not to the start", () => {
    const level = buildLevel(0);
    const run = new Run(level, 'normal');
    run.tap();
    const cp = level.checkpoints[0]!;
    run.distance = cp.x - TATO_X - 100;
    run.body.y = cp.y;
    run.body.vy = 0;
    wait(run, 0.4);
    expect(run.checkpoint).toBe(0);
    // Now into the next gate.
    const next = level.gates.find((g) => g.x > cp.x)!;
    run.distance = next.x - run.tatoX;
    run.body.y = gateEdges(next, run.clock).bottom + 60;
    wait(run, 1 / 30);
    expect(run.phase).toBe('swirl');
    for (let t = 0; t < 1.4 && run.phase === 'swirl'; t += 1 / 60) run.step(1 / 60, false);
    expect(run.distance).toBeGreaterThan(cp.x - TATO_X - 800);
    expect(run.distance).toBeLessThan(cp.x - TATO_X - 600);
    expect(run.body.y).toBeCloseTo(cp.y, 0);
  });

  it("'gentle': one bump spins him and is forgiven; the second sends him back", () => {
    const level = buildLevel(0);
    const run = new Run(level, 'gentle');
    run.tap();
    const g = level.gates[0]!;
    const into = (): void => {
      run.distance = g.x - run.tatoX;
      run.body.y = gateEdges(g, run.clock).bottom + 60;
    };
    into();
    wait(run, 1 / 30);
    expect(run.phase).toBe('fly');
    expect(run.bumps).toBe(1);
    expect(run.immune).toBe(true);
    expect(run.body.ox).toBeLessThan(-PUSH_BACK * 0.5);
    // While he is safe, flying through the same thing again changes nothing.
    into();
    wait(run, 1 / 30);
    expect(run.bumps).toBe(1);
    wait(run, SAFE_SECONDS.gentle + 0.1);
    expect(run.immune).toBe(false);
    into();
    wait(run, 1 / 30);
    expect(run.phase).toBe('swirl');
    expect(run.bumps).toBe(GENTLE_BUMPS);
  });

  it("sent back, Tato waits still: time and the voice do not set him going, a touch does", () => {
    const run = new Run(buildLevel(0), 'normal');
    run.tap();
    run.body.y = FLOOR_Y - 3;
    run.body.vy = 500;
    wait(run, 1 / 20);
    expect(run.phase).toBe('swirl');
    wait(run, 2);
    expect(run.phase).toBe('ready');
    const at = run.distance;
    run.voiceBurst();
    wait(run, 5);
    expect(run.phase).toBe('ready');
    expect(run.distance).toBe(at);
    run.tap();
    expect(run.phase).toBe('fly');
  });

  it("a child who does nothing is not carried along: with 'gentle' Tato falls twice and waits", () => {
    const run = new Run(buildLevel(0), 'gentle');
    run.tap();
    wait(run, 8);
    expect(run.phase).toBe('ready');
    expect(run.rewinds).toBe(1);
    expect(run.distance).toBe(0);
  });

  it('a touched bird or balloon goes away for good and no longer bumps', () => {
    const level = buildLevel(1);
    const index = level.hazards.findIndex((h) => h.kind === 'party');
    expect(index).toBeGreaterThanOrEqual(0);
    const h = level.hazards[index]!;
    const meet = (run: Run): void => {
      run.distance = h.x - run.tatoX;
      run.body.y = hazardPos(h, run.distance, run.clock).y;
      run.body.vy = 0;
    };
    const hit = new Run(level, 'gentle');
    hit.tap();
    meet(hit);
    wait(hit, 1 / 30);
    expect(hit.totalBumps).toBe(1);
    const clear = new Run(level, 'gentle');
    clear.tap();
    const p = hazardPos(h, h.x - 1400, 0);
    expect(hazardAt(level, h.x - 1400, 0, p.x - (h.x - 1400) + 40, p.y - 30, clear.gone)).toBe(index);
    expect(hazardAt(level, h.x - 1400, 0, 200, 200, clear.gone)).toBe(-1);
    clear.pop(index);
    expect(clear.drain().some((e) => e.type === 'pop')).toBe(true);
    expect(hazardAt(level, h.x - 1400, 0, p.x - (h.x - 1400), p.y, clear.gone)).toBe(-1);
    meet(clear);
    wait(clear, 1 / 30);
    expect(clear.totalBumps).toBe(0);
  });

  it('the wind blows only in the later levels, in the open air, always weaker than gravity', () => {
    expect(firstWithWind()).toBe(4);
    for (let i = 0; i < LEVELS.length + 4; i++) {
      const level = buildLevel(i);
      for (const w of level.winds) {
        expect(Math.abs(w.push)).toBeLessThan(GRAVITY * 0.5);
        expect(w.x1 - w.x0).toBeGreaterThan(300);
        for (const g of level.gates) expect(g.x < w.x0 - 250 || g.x > w.x1 + 250, `level ${i + 1}`).toBe(true);
        expect(windAt(level, (w.x0 + w.x1) / 2)).toBe(w.push);
      }
      expect(windAt(level, 0)).toBe(0);
    }
    // An up-draught lifts a falling Tato more slowly than a flap, a down-draught pulls him.
    const level = buildLevel(4);
    const up = level.winds.find((w) => w.push < 0)!;
    const still = new Run(level, 'none');
    const blown = new Run(level, 'none');
    for (const run of [still, blown]) run.tap(0);
    still.distance = up.x0 - 3000;
    blown.distance = up.x0 - still.tatoX + 50;
    for (const run of [still, blown]) {
      run.body.y = 400;
      run.body.vy = 0;
      wait(run, 0.4);
    }
    expect(blown.body.vy).toBeLessThan(still.body.vy);
  });

  it("'none': a bump only makes him blink; he is never sent back, nothing is lost", () => {
    const level = buildLevel(0);
    const run = new Run(level, 'none');
    run.tap();
    const g = level.gates[0]!;
    for (let k = 0; k < 6; k++) {
      run.distance = g.x - run.tatoX;
      run.body.y = gateEdges(g, run.clock).bottom + 60;
      wait(run, 1 / 30);
      wait(run, SAFE_SECONDS.none + 0.1);
      run.distance = Math.min(run.distance, g.x - 700);
      wait(run, 0.1);
      expect(run.phase).toBe('fly');
    }
    expect(run.rewinds).toBe(0);
    expect(run.totalBumps).toBeGreaterThan(3);
  });

  it("the ground: it bounces him softly with 'none', is a bump that spins him with 'gentle' and sends him back with 'normal'", () => {
    for (const setbacks of SETBACKS) {
      const run = new Run(buildLevel(0), setbacks);
      run.tap();
      run.body.y = FLOOR_Y - 3;
      run.body.vy = 500;
      wait(run, 1 / 20);
      if (setbacks === 'normal') {
        expect(run.phase, setbacks).toBe('swirl');
      } else {
        expect(run.phase, setbacks).toBe('fly');
        expect(run.body.vy, setbacks).toBeLessThan(0);
        expect(run.totalBumps, setbacks).toBe(setbacks === 'gentle' ? 1 : 0);
      }
    }
  });

  it('collecting: a star or a fish near Tato is taken once', () => {
    const level = buildLevel(0);
    const run = new Run(level, 'none');
    run.tap();
    const item = level.items[0]!;
    run.distance = item.x - run.tatoX - 20;
    run.body.y = item.y;
    wait(run, 0.2);
    expect(run.collected.has(item.id)).toBe(true);
    expect(run.events.filter((e) => e.type === 'collect').length).toBeGreaterThanOrEqual(1);
    const before = run.stars + run.fish;
    expect(before).toBeGreaterThanOrEqual(1);
    run.distance = item.x - run.tatoX - 20;
    run.body.y = item.y;
    wait(run, 0.2);
    // Flying through the same place again takes nothing more (only what was not yet taken counts).
    const taken = [...run.collected].length;
    expect(run.stars + run.fish).toBe(taken);
  });

  it('at the end the world slows to a stop, Tato flies to the goal and the level is won', () => {
    const level = buildLevel(0);
    const run = new Run(level, 'none');
    run.tap();
    run.distance = level.stopDistance - 3000;
    run.body.y = 500;
    for (let t = 0; t < 12 && run.phase !== 'won'; t += 1 / 60) run.step(1 / 60, false);
    expect(run.phase).toBe('won');
    expect(run.distance).toBeCloseTo(level.stopDistance, 0);
    expect(run.events.map((e) => e.type)).toContain('goal');
    expect(run.events.map((e) => e.type)).toContain('won');
    expect(GOAL_SECONDS).toBeLessThan(4);
  });
});

/** How many times the level's own length a careful child may take: with 'normal' each bump costs a part of it. */
const LIMIT: Record<Setbacks, number> = { none: 1.3, gentle: 2.6, normal: 4 };

const firstWithWind = (): number => Array.from({ length: LEVELS.length }, (_, i) => buildLevel(i)).findIndex((l) => l.winds.length > 0);

describe('every level can be finished with taps only', () => {
  const count = LEVELS.length + 4;
  for (let i = 0; i < count; i++) {
    const level = buildLevel(i);
    it(`level ${i + 1}: a careful child gets to the goal in every setting`, () => {
      for (const setbacks of SETBACKS) {
        // Several children (seeds): all of them get there.
        for (const seed of [1, 2, 3, 4]) {
          const out = careful(level, setbacks, seed * 31 + i);
          expect(out.won, `${setbacks} seed ${seed}`).toBe(true);
          // Within a reasonable time: the level's own length, and room for being sent back a few times.
          expect(out.seconds, `${setbacks} seed ${seed}`).toBeLessThan(levelSeconds(level) * LIMIT[setbacks]);
          if (setbacks === 'none') expect(out.rewinds).toBe(0);
        }
      }
    });
  }

  it('prints how many bumps a careful and a careless child get in each level (for the report)', () => {
    const rows: string[] = [];
    for (let i = 0; i < LEVELS.length; i++) {
      const level = buildLevel(i);
      const mean = (f: (seed: number) => Outcome): { bumps: number; rewinds: number; seconds: number } => {
        const outs = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => f(s * 17 + i));
        const avg = (k: 'bumps' | 'rewinds' | 'seconds'): number => outs.reduce((a, o) => a + o[k], 0) / outs.length;
        return { bumps: avg('bumps'), rewinds: avg('rewinds'), seconds: avg('seconds') };
      };
      const c = mean((s) => careful(level, 'gentle', s));
      const cn = mean((s) => careful(level, 'normal', s));
      const r = mean((s) => careless(level, 'none', s));
      rows.push(
        `L${i + 1} ${levelSeconds(level).toFixed(0)}s gates ${level.gates.length} | careful gentle: bumps ${c.bumps.toFixed(1)} back ${c.rewinds.toFixed(1)} ${c.seconds.toFixed(0)}s | careful normal: bumps ${cn.bumps.toFixed(1)} ${cn.seconds.toFixed(0)}s | careless (none): bumps ${r.bumps.toFixed(1)}`,
      );
    }
    process.stderr.write(rows.join('\n') + '\n');
    expect(rows.length).toBe(LEVELS.length);
  }, 30_000);

  it('a careless child (random taps) does get bumped in the later levels, so they are not trivial', () => {
    for (let i = 2; i < LEVELS.length; i++) {
      const level = buildLevel(i);
      const bumps = [1, 2, 3, 4, 5].map((s) => careless(level, 'none', s * 7 + i).bumps);
      expect(Math.min(...bumps), `level ${i + 1}`).toBeGreaterThanOrEqual(1);
    }
    // And even the first level is not free: most random children bump at least once.
    const first = [1, 2, 3, 4, 5, 6].map((s) => careless(buildLevel(0), 'none', s * 11).bumps);
    expect(first.filter((b) => b > 0).length).toBeGreaterThanOrEqual(4);
  });

  it('a child who does nothing never gets sent back with no bumps, and the ground only bounces him', () => {
    const run = new Run(buildLevel(0), 'none');
    run.tap();
    for (let t = 0; t < 20; t += 1 / 60) run.step(1 / 60, false);
    expect(run.rewinds).toBe(0);
    expect(run.body.y).toBeGreaterThan(START_Y);
  });

  it('a voice that lasts carries Tato over everything high with no taps at all', () => {
    // From the start of level 1 with only voice: he rises and stays up near the sky.
    const run = new Run(buildLevel(0), 'none');
    run.voiceBurst();
    let top = Infinity;
    for (let t = 0; t < 8; t += 1 / 60) {
      run.step(1 / 60, true);
      top = Math.min(top, run.body.y);
    }
    expect(top).toBeLessThan(START_Y - 300);
    expect(run.taps).toBe(0);
  });
});
