// Simulated children for the tests of "Tato flies": they play a level with taps
// only, through the same Run the scene uses.

import { CEILING_Y, FLOOR_Y, GRAVITY, HAZARDS, HIT_RADIUS, TATO_X, findHit, flap, gateEdges, hazardPos, stepBody, windAt, type Body, type Gate, type Level } from '../src/content/fly';
import type { Setbacks } from '../src/data/settings';
import { Run } from '../src/game/fly/run';

/** A random generator that always gives the same sequence for the same seed. */
export function seeded(seed: number): () => number {
  let state = seed + 1;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export interface Outcome {
  /** Seconds from the start until the goal. */
  seconds: number;
  bumps: number;
  rewinds: number;
  won: boolean;
}

const LOOKAHEAD = 380;
/** Seconds the careful player looks ahead when he plans, and how often he decides. */
const HORIZON = 1.3;
const DECIDE_EVERY = 5;

interface Sight {
  y: number;
  vy: number;
  distance: number;
  clock: number;
  ox: number;
}

/** Where the middle of the gap is a little ahead, for a Tato at world x `wx` at the time `clock`: it eases from one gate to the next. */
function aimAt(level: Level, wx: number, clock: number, gone: ReadonlySet<number>): number {
  const at = wx + LOOKAHEAD;
  // The middle of a gap at the moment he will be there (a gap that bobs is somewhere else by then).
  const middle = (g: Gate): number => {
    const e = gateEdges(g, clock + Math.max(0, g.x - wx) / level.speed);
    return (e.top + e.bottom) / 2;
  };
  const before = level.gates.filter((g) => g.x <= at).at(-1);
  const after = level.gates.find((g) => g.x > at);
  let aim: number;
  if (before && after) {
    const from = before.x + 200;
    const to = after.x - 260;
    const f = Math.max(0, Math.min(1, (at - from) / (to - from)));
    aim = middle(before) + (middle(after) - middle(before)) * f * f * (3 - 2 * f);
  } else {
    aim = middle((before ?? after)!);
  }
  // Clear of a bird or a balloon that is coming (a pass beneath it when it is high, above it when low).
  for (const [i, h] of level.hazards.entries()) {
    if (gone.has(i)) continue;
    if (h.x < wx - 160 || h.x > at + 160) continue;
    const meet = hazardPos(h, h.x - TATO_X, clock + Math.max(0, h.x - wx) / level.speed);
    const clear = HAZARDS[h.kind].radius + HIT_RADIUS + 45;
    if (Math.abs(meet.y - aim) < clear) aim = meet.y < 560 ? meet.y + clear : meet.y - clear;
  }
  // But in a gate he keeps inside it.
  for (const g of level.gates) {
    if (Math.abs(g.x - wx) > 300) continue;
    const e = gateEdges(g, clock + Math.max(0, g.x - wx) / level.speed);
    aim = Math.max(e.top + 90, Math.min(e.bottom - 90, aim));
  }
  return aim;
}

/** The easy rule: flap when he would peak under the aim if he did not flap again (he feels the wind: `push`). */
function wantsFlap(b: Body, aim: number, push = 0): boolean {
  const peak = b.vy < 0 ? b.y - (b.vy * b.vy) / (2 * (GRAVITY + push)) : b.y;
  return peak > Math.min(FLOOR_Y - 70, Math.max(CEILING_Y + 60, aim)) + 10;
}

/**
 * How many things Tato would hit in the next HORIZON seconds if he flapped now (or
 * not) and from then on followed the easy rule. A plan a child makes with his eyes.
 */
function trouble(level: Level, from: Body, distance: number, clock: number, flapNow: boolean, gone: ReadonlySet<number>): number {
  const b: Body = { ...from };
  if (flapNow) flap(b);
  let d = distance;
  let c = clock;
  let hits = 0;
  let last = 0;
  let touching = false;
  let sinceFlap = 0;
  for (let k = 0; k < HORIZON * 60; k++) {
    d += level.speed / 60;
    c += 1 / 60;
    sinceFlap += 1 / 60;
    const push = windAt(level, d + TATO_X);
    if (k > 0 && sinceFlap > 0.15 && wantsFlap(b, aimAt(level, d + TATO_X, c, gone), push)) {
      flap(b);
      sinceFlap = 0;
    }
    b.vy += push / 60;
    const contact = stepBody(b, 1 / 60, false);
    if (contact === 'ground') {
      hits += 0.3;
      b.vy = -500;
    }
    const hit = findHit(level, d, c, TATO_X, b.y, gone);
    if (hit && !touching) {
      hits++;
      last = k;
    }
    touching = hit !== null;
  }
  return hits + last * 1e-6;
}

/**
 * A careful player: he sees Tato as he was `reaction` seconds ago (and knows what he has
 * done since), plans a second or so ahead with the real world in front of him, and misses
 * some taps. A bird or a balloon he sees coming he touches away, most of the times. The easy rule (flap when under the middle of the next gap) is what he does
 * when nothing is in the way; he changes it only to avoid hitting something.
 */
export function careful(level: Level, setbacks: Setbacks, seed: number, reaction = 0.2, miss = 0.12, limit = 400, pops = 0.8): Outcome {
  const random = seeded(seed);
  const run = new Run(level, setbacks);
  const past: Sight[] = [];
  const lag = Math.round(reaction * 60);
  const taps: number[] = [];
  const seen = new Set<number>();
  let error = 0;
  let lastFlap = -9;
  let t = 0;
  for (; t < limit && run.phase !== 'won'; t += 1 / 60) {
    past.push({ y: run.body.y, vy: run.body.vy, distance: run.distance, clock: run.clock, ox: run.body.ox });
    if (run.phase === 'ready') {
      if (t > 0.5 && random() > 0.05) run.tap();
    } else if (run.phase === 'fly' && past.length % DECIDE_EVERY === 0 && t - lastFlap > 0.15) {
      // What he knows of Tato is `reaction` seconds old, brought up to date with his own flaps since, and not exact.
      // What is coming in the air: each thing he notices once, and most of them he touches away.
      for (const [i, h] of level.hazards.entries()) {
        if (seen.has(i)) continue;
        const sx = hazardPos(h, run.distance, run.clock).x - run.distance;
        if (sx > TATO_X + 250 && sx < TATO_X + 1000) {
          seen.add(i);
          if (random() < pops) run.pop(i);
        }
      }
      const push = windAt(level, run.distance + TATO_X);
      const index = Math.max(0, past.length - 1 - lag);
      const old = past[index]!;
      const guess: Body = { y: old.y, vy: old.vy, ox: 0 };
      for (let k = index; k < past.length - 1; k++) {
        if (taps.includes(k)) flap(guess);
        stepBody(guess, 1 / 60, false);
      }
      guess.y += error;
      if (past.length % 30 === 0) error = (random() - 0.5) * 2 * 20;
      const aim = aimAt(level, run.distance + TATO_X, run.clock, run.gone);
      let flapNow = wantsFlap(guess, aim, push);
      const keep = trouble(level, guess, run.distance, run.clock, flapNow, run.gone);
      if (keep >= 1) {
        const other = trouble(level, guess, run.distance, run.clock, !flapNow, run.gone);
        if (other < keep) flapNow = !flapNow;
      }
      if (flapNow && random() > miss) {
        run.tap();
        taps.push(past.length - 1);
        lastFlap = t;
      }
    }
    run.step(1 / 60, false);
  }
  return { seconds: t, bumps: run.totalBumps, rewinds: run.rewinds, won: run.phase === 'won' };
}

/** A careless player: taps at random, about once a second, looking at nothing. */
export function careless(level: Level, setbacks: Setbacks, seed: number, limit = 400): Outcome {
  const random = seeded(seed);
  const run = new Run(level, setbacks);
  let t = 0;
  for (; t < limit && run.phase !== 'won'; t += 1 / 60) {
    if (run.phase === 'ready' ? t > 0.5 : random() < 1 / 60 / 1.0) run.tap();
    run.step(1 / 60, false);
  }
  return { seconds: t, bumps: run.totalBumps, rewinds: run.rewinds, won: run.phase === 'won' };
}

