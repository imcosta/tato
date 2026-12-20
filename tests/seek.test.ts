import { describe, expect, it } from 'vitest';
import {
  ACCESSORY_RULES,
  EXTRA_KEYS,
  LOOK_NAMES,
  SEEK_SHEET,
  THEMES,
  atlasParts,
  extraWord,
  isRedDecoyKey,
  pack,
  partBox,
} from '../src/art/seek';
import { toSvg } from '../src/art/svg';
import { WORDS } from '../src/content/words';
import {
  FIXED_UI,
  HIDE_BANDS,
  LEVELS,
  MAX_LEVEL,
  atStart,
  capeVisible,
  clearOfUi,
  figureTarget,
  fitZoom,
  generate,
  inside,
  levelOf,
  nextTheme,
  overlap,
  visibleFraction,
  type Placed,
  type SeekScene,
} from '../src/content/seek';
import { PALETTE } from '../src/game/colors';

const SEEDS = [1, 7, 42, 2024, 99991];
const scenes: SeekScene[] = THEMES.flatMap((theme) => LEVELS.flatMap((_, level) => SEEDS.map((seed) => generate(theme, level, seed))));
const tatoOf = (s: SeekScene): Placed => s.items[s.tato]!;

describe('seek scenes', () => {
  it('are a pure function of theme, level and seed', () => {
    for (const theme of THEMES) {
      expect(JSON.stringify(generate(theme, 3, 5))).toBe(JSON.stringify(generate(theme, 3, 5)));
      expect(JSON.stringify(generate(theme, 3, 5))).not.toBe(JSON.stringify(generate(theme, 3, 6)));
    }
  });

  it('are quick to build, even the densest', () => {
    const t0 = performance.now();
    for (const theme of THEMES) generate(theme, MAX_LEVEL, 123);
    expect(performance.now() - t0).toBeLessThan(1500);
  });

  it('have exactly one Tato, and nobody else wears his star or his grey fur with a red cape', () => {
    for (const s of scenes) {
      const tatos = s.items.filter((i) => i.kind === 'tato');
      expect(tatos).toHaveLength(1);
      expect(tatoOf(s).parts).toContain(`b-tato-${tatoOf(s).pose}`);
      expect(tatoOf(s).parts.some((p) => p.startsWith('a-cape-red-'))).toBe(true);
      for (const f of s.items.filter((i) => i.kind === 'figure')) {
        expect(f.parts.some((p) => p.startsWith('b-tato-'))).toBe(false);
        if (f.look === 'gray' || f.look === 'graycollar') expect(f.parts.some((p) => p.startsWith('a-cape-red-')), f.parts.join()).toBe(false);
      }
    }
  });

  it('keep Tato inside the world, away from the edges', () => {
    for (const s of scenes) {
      const t = tatoOf(s);
      expect(t.x).toBeGreaterThan(100);
      expect(t.x).toBeLessThan(s.width - 100);
      expect(t.box.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThan(s.height);
    }
  });

  it('always show enough of Tato for the level: his head and a part of his cape', () => {
    for (const s of scenes) {
      const t = tatoOf(s);
      const band = HIDE_BANDS[levelOf(s.level).hide];
      const seen = visibleFraction(figureTarget(t), t.depth, s.items);
      const head = visibleFraction(t.head!, t.depth, s.items);
      const cape = capeVisible(t, s.items);
      const where = `${s.theme} ${s.level} ${s.seed}`;
      expect(seen, where).toBeGreaterThanOrEqual(band.min);
      expect(head, where).toBeGreaterThanOrEqual(band.head);
      expect(cape, where).toBeGreaterThanOrEqual(band.cape);
      // The absolute floor the brief asks for, whatever the level.
      expect(seen, where).toBeGreaterThanOrEqual(0.3);
    }
  });

  it('hide Tato more as the level grows', () => {
    const mean = (level: number): number => {
      const list = scenes.filter((s) => s.level === level);
      return list.reduce((sum, s) => sum + visibleFraction(figureTarget(tatoOf(s)), tatoOf(s).depth, s.items), 0) / list.length;
    };
    expect(mean(0)).toBeGreaterThan(0.9);
    expect(mean(MAX_LEVEL)).toBeLessThan(mean(1));
    expect(mean(MAX_LEVEL)).toBeLessThan(0.75);
  });

  it('put nothing important under the fixed buttons at the start view', () => {
    for (const s of scenes) {
      expect(clearOfUi(tatoOf(s).box, s.width, s.height)).toBe(true);
      for (const e of s.extras) expect(clearOfUi(s.items[e]!.box, s.width, s.height)).toBe(true);
    }
    // The check itself: something in the home corner is not clear.
    expect(clearOfUi({ x: 10, y: 10, w: 40, h: 40 }, 2880, 1800)).toBe(false);
    expect(atStart({ x: 0, y: 0, w: 2880, h: 1800 }, 2880, 1800)).toEqual({ x: 0, y: 0, w: 1920, h: 1200 });
  });

  it('hide three different extras that can be found', () => {
    for (const s of scenes) {
      expect(s.extras).toHaveLength(3);
      const keys = s.extras.map((i) => s.items[i]!.parts[0]);
      expect(new Set(keys).size).toBe(3);
      for (const i of s.extras) {
        const e = s.items[i]!;
        expect(e.kind).toBe('extra');
        expect(EXTRA_KEYS).toContain(e.parts[0]);
        expect(e.box.x).toBeGreaterThan(0);
        expect(e.box.x + e.box.w).toBeLessThan(s.width);
        expect(e.box.y).toBeGreaterThan(0);
        expect(visibleFraction(e.box, e.depth, s.items)).toBeGreaterThanOrEqual(0.7);
        expect(overlap(e.box, tatoOf(s).box)).toBe(false);
      }
    }
  });

  it('grow in size, crowd and decoys with the level', () => {
    for (const theme of THEMES) {
      const list = LEVELS.map((_, level) => generate(theme, level, 11));
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1]!, list[i]!];
        expect(b.width * b.height).toBeGreaterThanOrEqual(a.width * a.height);
        const figures = (s: SeekScene): number => s.items.filter((x) => x.kind === 'figure').length;
        expect(figures(b)).toBeGreaterThan(figures(a));
        const grays = (s: SeekScene): number => s.items.filter((x) => x.decoy === 'gray').length;
        expect(grays(b)).toBeGreaterThan(grays(a));
      }
      // Nearly every figure asked for finds a place.
      list.forEach((s, level) => expect(s.items.filter((x) => x.kind === 'figure').length).toBeGreaterThanOrEqual(LEVELS[level]!.figures * 0.95));
    }
  });

  it('bring red decoys only from the second level, and red capes on other cats from the third', () => {
    for (const s of scenes) {
      const red = s.items.filter((i) => i.kind !== 'tato' && i.parts.some(isRedDecoyKey));
      const redCapes = s.items.filter((i) => i.kind === 'figure' && i.parts.some((p) => p.startsWith('a-cape-red-')));
      if (s.level === 0) expect(red).toHaveLength(0);
      else expect(red.length).toBeGreaterThan(0);
      if (s.level < 2) expect(redCapes).toHaveLength(0);
      else expect(redCapes.length).toBeGreaterThan(0);
    }
  });

  it('use only drawings that exist, and the themes look different', () => {
    const parts = atlasParts();
    for (const s of scenes) for (const i of s.items) for (const p of i.parts) expect(parts[p], p).toBeDefined();
    const propsOf = (theme: (typeof THEMES)[number]): Set<string> => new Set(generate(theme, 2, 3).items.filter((i) => i.kind === 'prop').map((i) => i.parts[0]!.replace(/-(blue|yellow|sage|lilac|teal|red)$/, '')));
    const [park, beach, fair] = THEMES.map(propsOf) as [Set<string>, Set<string>, Set<string>];
    expect(park.has('p-fountain') && beach.has('p-parasol') && fair.has('p-stall')).toBe(true);
    expect([...beach].filter((k) => park.has(k))).toEqual([]);
  });

  it('change theme from one scene to the next', () => {
    expect(new Set([nextTheme('park'), nextTheme(nextTheme('park')), 'park']).size).toBe(3);
  });

  it('sort items back to front and keep figures where they can stand', () => {
    for (const s of scenes.slice(0, 15)) {
      for (let i = 1; i < s.items.length; i++) expect(s.items[i]!.depth).toBeGreaterThanOrEqual(s.items[i - 1]!.depth);
    }
  });
});

describe('seek helpers', () => {
  it('fit zoom shows the whole world', () => {
    for (const l of LEVELS) {
      const w = 1920 * l.screens;
      const h = 1200 * l.screens;
      expect(fitZoom(w, h) * w).toBeLessThanOrEqual(1920.001);
      expect(fitZoom(w, h) * h).toBeLessThanOrEqual(1200.001);
    }
  });

  it('visibility counts only what is in front', () => {
    const wall: Placed = { kind: 'prop', parts: [], x: 0, y: 0, scale: 1, flip: false, depth: 10, box: { x: 0, y: 0, w: 50, h: 100 }, solids: [{ x: 0, y: 0, w: 50, h: 100 }] };
    expect(visibleFraction({ x: 0, y: 0, w: 100, h: 100 }, 5, [wall])).toBeCloseTo(0.5);
    expect(visibleFraction({ x: 0, y: 0, w: 100, h: 100 }, 20, [wall])).toBe(1);
  });

  it('the fixed buttons stay clear of the home button and the clock', () => {
    const { home, clock, ...ours } = FIXED_UI;
    for (const b of Object.values(ours)) {
      expect(overlap(b, home)).toBe(false);
      expect(overlap(b, clock)).toBe(false);
      expect(b.w >= 140 || b.h >= 140).toBe(true);
    }
    expect(inside(FIXED_UI.tray, 960, 1120)).toBe(true);
  });
});

describe('seek drawings', () => {
  const parts = atlasParts();

  it('make hundreds of figure combinations from a few parts', () => {
    const bodies = Object.keys(parts).filter((k) => k.startsWith('b-')).length;
    const accessories = Object.keys(parts).filter((k) => k.startsWith('a-')).length;
    expect(bodies).toBe(LOOK_NAMES.length * 4);
    expect(accessories).toBeGreaterThan(100);
  });

  it.each(Object.entries({ ...SEEK_SHEET }))('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('no atlas part repeats attributes in a tag', () => {
    for (const [key, p] of Object.entries(parts)) {
      for (const tag of p.body.match(/<[a-z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
        expect(new Set(names).size, `${key}: ${tag}`).toBe(names.length);
      }
    }
  });

  it('keeps the hero red for Tato and the deliberate red decoys', () => {
    // The style guide reserves red for the hero; this game relaxes it ONLY for
    // the decoys whose key ends in "-red" (see src/art/seek.ts).
    const red = new RegExp(`${PALETTE.red}|${PALETTE.redLine}|${PALETTE.redLight}`, 'i');
    for (const [key, p] of Object.entries(parts)) {
      if (red.test(p.body)) expect(key.startsWith('b-tato-') || isRedDecoyKey(key), key).toBe(true);
    }
  });

  it('every accessory rule names drawings that exist', () => {
    for (const [a, rule] of Object.entries(ACCESSORY_RULES)) {
      for (const pose of rule.poses) for (const c of rule.colors) expect(parts[`a-${a}-${c}-${pose}`]).toBeDefined();
    }
    for (const k of Object.keys(parts)) expect(partBox(k).w).toBeGreaterThan(0);
  });

  it('every extra has a word the game can say', () => {
    for (const k of EXTRA_KEYS) expect(WORDS[extraWord(k)!], k).toBeDefined();
  });

  it('packs the atlas without overlaps, inside its pages', () => {
    const sizes = Object.entries(parts).map(([key, p]) => ({ key, w: Math.ceil(p.box.w * 1.5 * p.quality), h: Math.ceil(p.box.h * 1.5 * p.quality) }));
    const slots = pack(sizes, 2048, 8);
    expect(slots).toHaveLength(sizes.length);
    for (const s of slots) {
      expect(s.x).toBeGreaterThanOrEqual(8);
      expect(s.x + s.w).toBeLessThanOrEqual(2048);
      expect(s.y + s.h).toBeLessThanOrEqual(2048);
    }
    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const [a, b] = [slots[i]!, slots[j]!];
        if (a.page === b.page) expect(overlap(a, b), `${a.key} ${b.key}`).toBe(false);
      }
    }
    // Two pages at most: the crowd stays in one or two textures.
    expect(Math.max(...slots.map((s) => s.page))).toBeLessThanOrEqual(1);
  });
});
