import { describe, expect, it } from 'vitest';
import { BALLOON_SHEET } from '../src/art/balloon';
import { CAT_SHEET } from '../src/art/cat';
import { FIND_RED_SHEET } from '../src/art/find-red';
import { HOUSE_SHEET } from '../src/art/house';
import { LAVA_SHEET, raftKey, rockKey } from '../src/art/lava';
import { MAZE_SHEET } from '../src/art/maze';
import { MEMORY_SHEET } from '../src/art/memory';
import { NONSENSE_SHEET } from '../src/art/nonsense';
import { toSvg } from '../src/art/svg';
import { TOYS_SHEET } from '../src/art/toys';
import {
  FIRST_LOOP,
  GLIDE_REACH,
  HIGHEST_PLATFORM,
  LAVA_Y,
  LEVELS,
  LOWEST_PLATFORM,
  PLATFORM_WIDTHS,
  PUSH_WARNING_MS,
  REACH,
  SINKING,
  TOUCH_ABOVE,
  arcPoint,
  canJump,
  findPath,
  glideOnly,
  inTouchArea,
  isFirm,
  JETS,
  JET_HALF_WIDTH,
  canReach,
  jetState,
  levelAt,
  placed,
  platformAt,
  reachableFrom,
  sinkState,
  touchPoint,
  type Level,
} from '../src/content/lava';

/** Enough levels to go through every hand-written one and several rounds of variations. */
const PLAYED = Array.from({ length: LEVELS.length + (LEVELS.length - FIRST_LOOP) * 5 }, (_, n) => [n, levelAt(n)] as [number, Level]);

describe('levels', () => {
  it('the first level is a few stones in a row: nothing sinks, no slugs, no jets, no dots', () => {
    const first = levelAt(0);
    expect(first.platforms.length).toBeGreaterThanOrEqual(4);
    expect(first.platforms.length).toBeLessThanOrEqual(5);
    expect(first.platforms.every((q) => !q.sink && !q.critter && !q.dot)).toBe(true);
    // In a row: each stone only reaches its neighbours.
    const path = findPath(first, first.start, first.goal)!;
    expect(path).toEqual(first.platforms.map((_, i) => i));
  });

  it.each(PLAYED)('level %i: the flag is reachable without the voice', (_n, level) => {
    const path = findPath(level, level.start, level.goal, REACH);
    expect(path).not.toBeNull();
    expect(path![0]).toBe(level.start);
    expect(path!.at(-1)).toBe(level.goal);
  });

  it.each(PLAYED)('level %i: from every platform the flag is still reachable without the voice (no dead ends)', (_n, level) => {
    level.platforms.forEach((_q, i) => expect(findPath(level, i, level.goal, REACH), `platform ${i}`).not.toBeNull());
  });

  it.each(PLAYED)('level %i: platforms are drawable, touchable and clear of the home button and the clock', (_n, level) => {
    for (const q of level.platforms) {
      expect(PLATFORM_WIDTHS).toContain(q.w);
      expect(q.y).toBeGreaterThanOrEqual(HIGHEST_PLATFORM);
      expect(q.y).toBeLessThanOrEqual(LOWEST_PLATFORM);
      // The whole touch area is below the home button and the clock (y < 230).
      expect(q.y - TOUCH_ABOVE).toBeGreaterThan(230);
      expect(q.x - q.w / 2).toBeGreaterThan(0);
      expect(q.x + q.w / 2).toBeLessThan(level.width);
      expect(q.w).toBeGreaterThanOrEqual(140);
      if (q.dot !== undefined) expect(q.dot).toBeGreaterThanOrEqual(1);
      if (q.dot !== undefined) expect(q.dot).toBeLessThanOrEqual(5);
    }
  });

  it.each(PLAYED)('level %i: touching a platform at its touch point picks that platform', (_n, level) => {
    level.platforms.forEach((q, i) => {
      const t = touchPoint(q);
      expect(platformAt(level, t.x, t.y), `platform ${i}`).toBe(i);
    });
  });

  it.each(PLAYED)('level %i: platforms do not overlap each other', (_n, level) => {
    level.platforms.forEach((a, i) =>
      level.platforms.forEach((b, j) => {
        if (j <= i) return;
        const apart = Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + 40 || Math.abs(a.y - b.y) >= 200;
        expect(apart, `${i} and ${j}`).toBe(true);
      }),
    );
  });

  it.each(PLAYED)('level %i: the start and the flag are firm stones without slugs', (_n, level) => {
    for (const i of [level.start, level.goal]) {
      const q = level.platforms[i]!;
      expect(q.sink).toBeFalsy();
      expect(q.critter).toBeFalsy();
    }
  });

  it('the touch areas are at least 140 px on each side', () => {
    const q = { x: 500, y: 700, w: 260 as const };
    expect(inTouchArea(q, 500 - 130 - 25, 700)).toBe(true);
    expect(inTouchArea(q, 500, 700 - 200)).toBe(true);
    expect(inTouchArea(q, 500, 700 + 110)).toBe(true);
  });

  it('dots appear only after the first levels, 1 to 5 along the way to the flag, in order', () => {
    for (const [n, level] of PLAYED) {
      const dotted = level.platforms.flatMap((q, i) => (q.dot ? [{ i, dot: q.dot }] : [])).sort((a, b) => a.dot - b.dot);
      if (n < 3) {
        expect(dotted).toEqual([]);
        continue;
      }
      if (dotted.length === 0) continue;
      expect(dotted.map((d) => d.dot)).toEqual(dotted.map((_, k) => k + 1));
      // Each dotted platform reaches the next one, and the last reaches the flag.
      for (let k = 0; k + 1 < dotted.length; k++) {
        expect(findPath(level, dotted[k]!.i, dotted[k + 1]!.i)).not.toBeNull();
      }
      expect(canJump(level.platforms[level.start]!, level.platforms[dotted[0]!.i]!, REACH)).toBe(true);
    }
  });

  it('later levels bring rafts that sink and slugs, and some branches with rewards', () => {
    const later = LEVELS.slice(2);
    expect(later.some((l) => l.platforms.some((q) => q.sink))).toBe(true);
    expect(later.some((l) => l.platforms.some((q) => q.critter))).toBe(true);
    for (const def of LEVELS) expect(def.platforms.some((q) => q.reward)).toBe(true);
  });

  it('levels never run out, and the repeats vary (mirrored, rewards swapped)', () => {
    const repeated = PLAYED.filter(([n]) => n >= LEVELS.length).map(([, l]) => l);
    expect(repeated.some((l) => l.mirrored)).toBe(true);
    expect(repeated.some((l) => !l.mirrored)).toBe(true);
    // A level is never played twice in a row in the same shape.
    for (let n = 1; n < PLAYED.length; n++) {
      const [a, b] = [PLAYED[n - 1]![1], PLAYED[n]![1]];
      expect(a.source === b.source && a.mirrored === b.mirrored, `levels ${n - 1} and ${n}`).toBe(false);
    }
    // A mirrored level has its flag to the left of the start.
    const mirrored = repeated.find((l) => l.mirrored)!;
    expect(mirrored.platforms[mirrored.goal]!.x).toBeLessThan(mirrored.platforms[mirrored.start]!.x);
    // And a far-away level still works.
    const far = levelAt(1000);
    expect(findPath(far, far.start, far.goal)).not.toBeNull();
  });
});

describe('gliding with the voice', () => {
  it('some levels have far platforms only a glide reaches, each with a reward', () => {
    const withGlide = LEVELS.filter((def) => glideOnly(def).length > 0);
    expect(withGlide.length).toBeGreaterThanOrEqual(3);
    for (const def of LEVELS) for (const i of glideOnly(def)) expect(def.platforms[i]!.reward, `platform ${i}`).toBeDefined();
  });

  it.each(PLAYED)('level %i: every glide-only platform is reachable gliding, and the cat can come back without the voice', (_n, level) => {
    for (const i of glideOnly(level)) {
      expect(findPath(level, level.start, i, GLIDE_REACH), `platform ${i}`).not.toBeNull();
      expect(findPath(level, i, level.goal, REACH), `platform ${i}`).not.toBeNull();
    }
  });

  it('the second level has a glide platform right from the start', () => {
    const second = levelAt(1);
    const near = reachableFrom(second, second.start, GLIDE_REACH).filter((i) => glideOnly(second).includes(i));
    expect(near.length).toBeGreaterThan(0);
  });

  it('gliding reaches farther than jumping', () => {
    expect(GLIDE_REACH.gap).toBeGreaterThan(REACH.gap);
    expect(GLIDE_REACH.up).toBeGreaterThan(REACH.up);
  });
});

describe('jumps', () => {
  const from = { x: 100, y: 800 };
  const to = { x: 600, y: 700 };

  it('the arc starts and ends on the platforms and goes over the higher one', () => {
    expect(arcPoint(from, to, 0)).toEqual(from);
    const end = arcPoint(from, to, 1);
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
    const top = Math.min(...Array.from({ length: 101 }, (_, k) => arcPoint(from, to, k / 100, 200).y));
    expect(Math.abs(top - (700 - 200))).toBeLessThan(5);
  });

  it('reach: a near gap and a small climb yes; a big climb or a wide gap no; going down always', () => {
    const a = { x: 300, y: 800, w: 340 as const };
    expect(canJump(a, { x: 760, y: 780, w: 340 }, REACH)).toBe(true);
    expect(canJump(a, { x: 760, y: 500, w: 340 }, REACH)).toBe(false);
    expect(canJump(a, { x: 1300, y: 800, w: 340 }, REACH)).toBe(false);
    expect(canJump({ x: 300, y: 450, w: 260 }, { x: 600, y: 860, w: 340 }, REACH)).toBe(true);
    expect(canJump(a, a, REACH)).toBe(false);
  });
});

describe('slips', () => {
  it("with 'none' rafts never sink and slugs never push", () => {
    expect(SINKING.none).toBeNull();
    expect(PUSH_WARNING_MS.none).toBeNull();
    for (const ms of [0, 1000, 5000, 60_000]) expect(sinkState(ms, 'none')).toEqual({ wobbling: false, depth: 0, under: false });
  });

  it("'gentle' warns longer than 'normal'", () => {
    expect(SINKING.gentle!.wobbleMs).toBeGreaterThan(SINKING.normal!.wobbleMs);
    expect(SINKING.gentle!.sinkMs).toBeGreaterThanOrEqual(SINKING.normal!.sinkMs);
    expect(PUSH_WARNING_MS.gentle!).toBeGreaterThan(PUSH_WARNING_MS.normal!);
    expect(SINKING.gentle!.wobbleMs).toBeGreaterThanOrEqual(1500);
  });
});

describe('stones that drift and jets of lava', () => {
  it('a drifting stone swings around its place and is within reach only part of the time', () => {
    const first = levelAt(0);
    const i = first.platforms.findIndex((q) => q.move);
    expect(i).toBeGreaterThan(0);
    const [before, mover] = [first.platforms[i - 1]!, first.platforms[i]!];
    const xs = Array.from({ length: 100 }, (_, k) => placed(mover, k * 100).x);
    expect(Math.max(...xs)).toBeGreaterThan(mover.x + 150);
    expect(Math.min(...xs)).toBeLessThan(mover.x - 150);
    const near = Array.from({ length: 100 }, (_, k) => canJump(before, placed(mover, k * 100), REACH));
    expect(near).toContain(true);
    expect(near).toContain(false);
    expect(canReach(before, mover, REACH)).toBe(true);
    // Without the ferry there is no way across.
    expect(canJump(before, first.platforms[i + 1]!, REACH)).toBe(false);
  });

  it('slugs and rafts never drift, and a drifting stone stays above the lava', () => {
    for (const def of LEVELS) for (const q of def.platforms.filter((m) => m.move)) {
      expect(q.sink || q.critter).toBeFalsy();
      expect(q.y + (q.move!.dy ?? 0)).toBeLessThan(LAVA_Y - 100);
    }
  });

  it('every level after the first has something to time: a jet or a drifting stone', () => {
    expect(LEVELS[0]!.jets ?? []).toEqual([]);
    for (const def of LEVELS.slice(1)) expect((def.jets ?? []).length + def.platforms.filter((q) => q.move).length).toBeGreaterThan(0);
  });

  it.each(PLAYED)('level %i: every jet is in a gap, never under a platform', (_n, level) => {
    for (const jet of level.jets ?? []) {
      for (const q of level.platforms) {
        const reach = q.move?.dx ?? 0;
        expect(Math.abs(q.x - jet.x) - q.w / 2 - reach, `jet at ${jet.x}`).toBeGreaterThanOrEqual(JET_HALF_WIDTH - 10);
      }
    }
  });

  it("a jet is calm, then warns, then is up; with 'none' it never comes up, and there is always time to cross", () => {
    for (const def of LEVELS) for (const jet of def.jets ?? []) {
      for (const setbacks of ['gentle', 'normal'] as const) {
        const states = Array.from({ length: Math.ceil(jet.period / 50) }, (_, k) => jetState(jet, k * 50, setbacks));
        expect(new Set(states)).toEqual(new Set(['calm', 'warning', 'up']));
        // Calm for longer than a jump lasts.
        expect(states.filter((x) => x === 'calm').length * 50).toBeGreaterThanOrEqual(1000);
      }
      for (const ms of [0, 1000, 2500, 3900]) expect(jetState(jet, ms, 'none')).toBe('calm');
    }
    expect(JETS.gentle!.warnMs).toBeGreaterThan(JETS.normal!.warnMs);
  });

  it('a raft first wobbles in place, then goes down slowly, then the cat is in the lava', () => {
    for (const setbacks of ['gentle', 'normal'] as const) {
      const { wobbleMs, sinkMs } = SINKING[setbacks]!;
      expect(sinkState(10, setbacks)).toEqual({ wobbling: true, depth: 0, under: false });
      const half = sinkState(wobbleMs + sinkMs / 2, setbacks);
      expect(half.depth).toBeCloseTo(0.5);
      expect(half.under).toBe(false);
      expect(sinkState(wobbleMs + sinkMs, setbacks).under).toBe(true);
    }
  });

  it('the cat comes back to platforms that neither sink nor have an awake slug', () => {
    expect(isFirm({ x: 0, y: 700, w: 340 }, false)).toBe(true);
    expect(isFirm({ x: 0, y: 700, w: 340, sink: true }, false)).toBe(false);
    expect(isFirm({ x: 0, y: 700, w: 340, critter: true }, true)).toBe(false);
    expect(isFirm({ x: 0, y: 700, w: 340, critter: true }, false)).toBe(true);
  });

  it('the lava is below every platform', () => {
    for (const [, level] of PLAYED) for (const q of level.platforms) expect(q.y).toBeLessThan(LAVA_Y - 100);
  });
});

describe('drawings', () => {
  it.each(Object.entries(LAVA_SHEET))('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('has no shared dark outline and no hero red', () => {
    for (const [key, d] of Object.entries(LAVA_SHEET)) {
      expect(toSvg(d), key).not.toMatch(/#3d405b|#2b2d42/i);
      expect(toSvg(d), key).not.toMatch(/#e0362f|#a5221d/i);
    }
  });

  it('has the 300×300 door icon and a drawing for every platform width', () => {
    expect(LAVA_SHEET['icon-lava']).toMatchObject({ width: 300, height: 300 });
    for (const w of PLATFORM_WIDTHS) {
      expect(LAVA_SHEET[rockKey(w)]).toBeDefined();
      expect(LAVA_SHEET[raftKey(w)]).toBeDefined();
    }
  });

  it('no texture key is shared with another sheet', () => {
    const others = [CAT_SHEET, HOUSE_SHEET, TOYS_SHEET, MAZE_SHEET, FIND_RED_SHEET, NONSENSE_SHEET, MEMORY_SHEET, BALLOON_SHEET].flatMap((s) => Object.keys(s));
    expect(Object.keys(LAVA_SHEET).filter((k) => others.includes(k))).toEqual([]);
  });
});
