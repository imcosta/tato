import { describe, expect, it } from 'vitest';
import { FIND_RED_SHEET, ICON_KEY, TARGET_PALETTES, TINT_NAMES, findSheet, iconGlass, isTargetKey, sceneryFor } from '../src/art/find-red';
import { FIND_COLORS, type FindColor } from '../src/data/settings';
import { toSvg } from '../src/art/svg';
import {
  FORBIDDEN_ZONES,
  MAX_SHARED,
  MINIMUM_SIZE,
  SCENES,
  chooseSpots,
  coreOf,
  hitBox,
  inside,
  isRed,
  overlap,
  overlapArea,
  periodOf,
  sceneTimes,
  spotMotion,
  spotPose,
  thingPose,
  travels,
  visiblePart,
  widthAt,
  type Box,
  type FindScene,
  type Motion,
  type RedThing,
  type Spot,
} from '../src/content/find-red';

/** A random generator that always gives the same sequence for the same seed. */
function seeded(seed: number): () => number {
  let state = seed + 1;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** Hue (0-360), saturation and lightness (0-1) of a "#rrggbb" color. */
function hsl(hex: string): { h: number; s: number; l: number } {
  const n = hex.length === 4 ? [...hex.slice(1)].map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = n.map((v) => v! / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : max === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
  return { h, s, l };
}

const hueDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

/** Chroma (max - min of r, g, b, from 0 to 1): how colourful it is, whatever its lightness. */
function chroma(hex: string): number {
  const { s, l } = hsl(hex);
  return s * (1 - Math.abs(2 * l - 1));
}

/**
 * How close to the target hue a colour can be. With 30 degrees each side, red
 * (2) keeps pink and reddish orange away but allows browns leaning to yellow
 * (33 and more), and orange (26) keeps away yellow (44-48) and those browns.
 */
const HUE_DISTANCE = 30;
/**
 * A drawing's colour counts if it is clearly coloured (chroma 0.15 or more)
 * and neither nearly black nor nearly white (lightness from 0.15 to 0.87):
 * grays, glass and creams cannot be taken for the colour to find.
 */
const DRAWING_CHROMA = 0.15;
/**
 * Backdrops (sky, grass, floors) are large and behind everything, so a pale
 * tone of a neighbouring hue is allowed (a pale sky with blue to find, the
 * pale grass with green): only chroma 0.22 or more counts.
 */
const BACKDROP_CHROMA = 0.22;

const targetHue = (color: FindColor): number => hsl(TARGET_PALETTES[color].base).h;

/** Whether a colour could be taken for the colour to find. */
function competes(hex: string, color: FindColor, minChroma = DRAWING_CHROMA): boolean {
  const { h, l } = hsl(hex);
  if (l < 0.15 || l > 0.87 || chroma(hex) < minChroma) return false;
  return hueDistance(h, targetHue(color)) < HUE_DISTANCE;
}

const colorsIn = (svg: string): string[] => svg.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? [];

/** Every colour a backdrop uses: its gradients, glows, layers, washes and what its `paint` draws. */
function backdropColors(scene: FindScene, color: FindColor): string[] {
  const spec = scene.backdrop(sceneryFor(color));
  const colors: string[] = [...spec.sky];
  spec.glows?.forEach((g) => colors.push(g.color));
  spec.layers?.forEach((l) => colors.push(...(typeof l.color === 'string' ? [l.color] : l.color)));
  spec.washes?.forEach((w) => colors.push(w.color));
  const gradient = { addColorStop: (_: number, c: string) => colors.push(c) };
  const record = (value: unknown): void => {
    if (typeof value === 'string') colors.push(value);
  };
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (_t, name) => (name === 'createLinearGradient' || name === 'createRadialGradient' ? () => gradient : () => undefined),
    set: (_t, name, value) => {
      if (name === 'fillStyle' || name === 'strokeStyle') record(value);
      return true;
    },
  });
  spec.paint?.(ctx as unknown as CanvasRenderingContext2D);
  return colors.map((c) => c.toLowerCase());
}

const targetKeys = Object.keys(FIND_RED_SHEET).filter(isTargetKey);
const decoyKeys = Object.keys(FIND_RED_SHEET).filter((k) => !isTargetKey(k) && k !== ICON_KEY);

describe('drawings of FindRed', () => {
  it('the detector catches red, pink and reddish orange when red is the colour, but not the soft colours', () => {
    for (const bad of ['#e0362f', '#f26a5c', '#eeaab8', '#f28482', '#ff5a2a', '#a98462']) expect(competes(bad, 'red'), bad).toBe(true);
    for (const good of ['#77a9cf', '#9cc7a0', '#f0cd62', '#b2a3d6', '#7f8fa8', '#a39073', '#d9b98f', '#fbf3e4']) expect(competes(good, 'red'), good).toBe(false);
  });

  it('the detector catches the neighbours of each colour', () => {
    expect(competes('#77a9cf', 'blue')).toBe(true);
    expect(competes('#9fcde4', 'blue', BACKDROP_CHROMA)).toBe(true);
    expect(competes('#7fb07a', 'green')).toBe(true);
    expect(competes('#f0cd62', 'yellow')).toBe(true);
    expect(competes('#fcd56b', 'orange')).toBe(true);
    expect(competes('#a98462', 'orange')).toBe(true);
    expect(competes('#b2a3d6', 'purple')).toBe(true);
  });

  it.each(Object.entries(FIND_RED_SHEET))('%s does not repeat attributes in a tag', (_key, drawing) => {
    // A repeated attribute is an XML error and the browser does not load the image.
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('has no shared dark outline, in any colour', () => {
    for (const color of FIND_COLORS) for (const [key, d] of Object.entries(findSheet(color))) expect(toSvg(d), `${color} ${key}`).not.toMatch(/#3d405b|#2b2d42/i);
  });

  it('only the things to find have a border', () => {
    for (const key of targetKeys) expect(toSvg(FIND_RED_SHEET[key]!), key).toContain(`stroke="${TARGET_PALETTES.red.dark}"`);
    for (const key of decoyKeys) expect(toSvg(FIND_RED_SHEET[key]!), key).not.toContain(TARGET_PALETTES.red.dark);
  });

  it('has the door icon, 300x300', () => {
    expect(FIND_RED_SHEET[ICON_KEY]).toMatchObject({ width: 300, height: 300 });
  });

  it('has several kinds of things to find, and the cars come in other colours too', () => {
    expect(targetKeys.length).toBeGreaterThanOrEqual(6);
    for (const name of TINT_NAMES) {
      expect(FIND_RED_SHEET[`car-${name}`], name).toBeDefined();
      expect(FIND_RED_SHEET[`minicar-${name}`], name).toBeDefined();
    }
  });

  it('the red sheet is the default one', () => {
    expect(FIND_RED_SHEET).toEqual(findSheet('red'));
  });
});

describe.each(FIND_COLORS.map((c) => [c] as const))('with %s to find', (color: FindColor) => {
  const sheet = findSheet(color);

  it('has the same drawings, of the same size, as the red sheet', () => {
    expect(Object.keys(sheet).sort()).toEqual(Object.keys(FIND_RED_SHEET).sort());
    for (const [key, d] of Object.entries(sheet)) expect([d.width, d.height], key).toEqual([FIND_RED_SHEET[key]!.width, FIND_RED_SHEET[key]!.height]);
  });

  it.each(targetKeys)('%s is drawn in the colour', (key) => {
    expect(toSvg(sheet[key]!)).toContain(TARGET_PALETTES[color].base);
  });

  it('the door icon shows the colour', () => {
    expect(toSvg(sheet[ICON_KEY]!)).toContain(TARGET_PALETTES[color].base);
  });

  it.each(decoyKeys)('%s uses nothing that could be taken for it', (key) => {
    expect(colorsIn(toSvg(sheet[key]!)).filter((c) => competes(c, color))).toEqual([]);
  });

  it('the magnifying glass of the icon does not use it either', () => {
    expect(colorsIn(iconGlass(sceneryFor(color))).filter((c) => competes(c, color))).toEqual([]);
  });

  it.each(SCENES.map((s) => [s.name, s] as const))('the backdrop of %s does not use it', (_name, scene: FindScene) => {
    const colors = backdropColors(scene, color);
    expect(colors.length).toBeGreaterThan(5);
    expect(colors.filter((c) => competes(c, color, BACKDROP_CHROMA))).toEqual([]);
  });
});

// --- Scenes ----------------------------------------------------------------------------

/** Longest stretch of time, in ms, during which `ok` is false (the cycle wraps around). */
function longestGap(ok: boolean[], step: number): number {
  if (ok.every((v) => !v)) return Infinity;
  const start = ok.indexOf(true);
  let longest = 0;
  let run = 0;
  for (let k = 1; k <= ok.length; k++) {
    if (ok[(start + k) % ok.length]) run = 0;
    else longest = Math.max(longest, ++run * step);
  }
  return longest;
}

/** A red thing may be out of reach (fading at the end of its lane, behind a pillar) at most this long at a time. */
const MAX_OUT_OF_REACH_MS = 2500;
const STEP = 100;

/** Every red spot of a scene, with its red thing. */
const allSpots = (scene: FindScene): Array<{ red: RedThing; s: Spot; name: string }> =>
  scene.reds.flatMap((red) => red.spots.map((s) => ({ red, s, name: `${red.key} at ${s.x},${s.y}` })));

const fastest = (scene: FindScene): number =>
  Math.max(0, ...[...scene.things.map((t) => t.motion), ...scene.reds.flatMap((r) => r.spots.map((s) => spotMotion(r, s)))].map((m) => (travels(m) ? (m as { speed: number }).speed : 0)));

describe('scenes of FindRed', () => {
  it('has 5 or 6 scenes', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(5);
    expect(SCENES.length).toBeLessThanOrEqual(6);
  });

  it('the first scenes are easier than the last ones', () => {
    expect(SCENES[SCENES.length - 1]!.things.length).toBeGreaterThan(SCENES[0]!.things.length);
    expect(SCENES[SCENES.length - 1]!.reds.length).toBeGreaterThan(SCENES[0]!.reds.length);
  });

  it('things move slowly at first and faster later, never too fast to catch', () => {
    const speeds = SCENES.map(fastest);
    expect(speeds[0]).toBeGreaterThanOrEqual(30);
    expect(speeds[0]).toBeLessThanOrEqual(45);
    expect(speeds.at(-1)!).toBeGreaterThan(speeds[0]!);
    for (const v of speeds) expect(v).toBeLessThanOrEqual(90);
  });

  it('the street has cars that drive, and the red car is always one of them', () => {
    const street = SCENES[0]!;
    expect(street.things.filter((t) => t.key.startsWith('car-') && travels(t.motion)).length).toBeGreaterThanOrEqual(2);
    for (const s of street.reds.find((r) => r.key === 'red-car')!.spots) expect(travels(s.motion)).toBe(true);
  });

  describe.each(SCENES.map((s) => [s.name, s] as const))('%s', (_name, scene: FindScene) => {
    const times = sceneTimes(scene, STEP);

    it('has between 3 and 6 red things', () => {
      expect(scene.reds.length).toBeGreaterThanOrEqual(3);
      expect(scene.reds.length).toBeLessThanOrEqual(6);
    });

    it('uses only drawings that exist, and red drawings only for red things', () => {
      for (const t of scene.things) {
        expect(FIND_RED_SHEET[t.key], t.key).toBeDefined();
        expect(isRed(t.key), `${t.key} is not a target`).toBe(false);
      }
      for (const r of scene.reds) {
        expect(FIND_RED_SHEET[r.key], r.key).toBeDefined();
        expect(isRed(r.key), r.key).toBe(true);
      }
    });

    it('has several spots for each red thing, so they change places', () => {
      for (const r of scene.reds) expect(r.spots.length, r.key).toBeGreaterThanOrEqual(3);
    });

    it('keeps everything touchable out of the home button, the clock, the cat and the row, all the time', () => {
      const touchable = [
        ...scene.things.filter((t) => t.gesture).map((t) => ({ name: t.key, at: (time: number) => ({ pose: thingPose(t, time), key: t.key, width: t.width }) })),
        ...allSpots(scene).map(({ red, s, name }) => ({ name, at: (time: number) => ({ pose: spotPose(red, s, time), key: red.key, width: widthAt(red, s) }) })),
      ];
      for (const { name, at } of touchable) {
        for (const time of times) {
          const { pose, key, width } = at(time);
          if (pose.alpha === 0) continue;
          const core = coreOf(key, pose.x, pose.y, width);
          for (const zone of FORBIDDEN_ZONES) expect(overlap(core, zone), `${name} at ${time} ms overlaps ${JSON.stringify(zone)}`).toBe(false);
        }
      }
    });

    it('everything touchable is at least 140 px on each side', () => {
      for (const t of scene.things.filter((x) => x.gesture)) {
        const core = coreOf(t.key, t.x, t.y, t.width);
        expect(core.w, `${t.key} wide`).toBeGreaterThanOrEqual(MINIMUM_SIZE);
        expect(core.h, `${t.key} tall`).toBeGreaterThanOrEqual(MINIMUM_SIZE);
      }
    });

    it('every spot starts with at least 140 x 140 px of the red thing in sight', () => {
      for (const { red, s, name } of allSpots(scene)) {
        const part = visiblePart(scene, red, s);
        expect(part, `${name} is hidden`).not.toBeNull();
        expect(part!.w, `${name} wide`).toBeGreaterThanOrEqual(MINIMUM_SIZE);
        expect(part!.h, `${name} tall`).toBeGreaterThanOrEqual(MINIMUM_SIZE);
      }
    });

    it('every red thing, moving or not, can be touched nearly all the time over a whole cycle', () => {
      for (const { red, s, name } of allSpots(scene)) {
        const ok = times.map((time) => {
          if (spotPose(red, s, time).alpha < 0.5) return false;
          const part = visiblePart(scene, red, s, time);
          return part !== null && part.w >= MINIMUM_SIZE && part.h >= MINIMUM_SIZE;
        });
        expect(longestGap(ok, STEP), `${name}: longest time out of reach`).toBeLessThanOrEqual(MAX_OUT_OF_REACH_MS);
      }
    });

    it('a moving red thing is caught where the child saw it a moment ago', () => {
      for (const { red, s, name } of allSpots(scene).filter(({ red, s }) => spotMotion(red, s))) {
        const moving = travels(spotMotion(red, s));
        for (const time of times.filter((t) => t >= 400)) {
          const now = spotPose(red, s, time);
          const before = spotPose(red, s, time - 300);
          if (now.alpha < 0.5 || before.alpha < 0.5) continue;
          const box = hitBox(coreOf(red.key, now.x, now.y, widthAt(red, s)), now, moving);
          const seen = coreOf(red.key, before.x, before.y, widthAt(red, s));
          expect(inside(box, seen.x + seen.w / 2, seen.y + seen.h / 2), `${name} at ${time} ms`).toBe(true);
        }
      }
    });

    it('things that share a lane never run into each other', () => {
      const lanes = new Map<Motion, Array<{ name: string; core: (time: number) => Box }>>();
      const add = (m: Motion | undefined, name: string, core: (time: number) => Box): void => {
        if (!travels(m)) return;
        lanes.set(m!, [...(lanes.get(m!) ?? []), { name, core }]);
      };
      for (const t of scene.things) add(t.motion, t.key, (time) => {
        const p = thingPose(t, time);
        return coreOf(t.key, p.x, p.y, t.width);
      });
      for (const [m, list] of lanes) {
        const decoys = [...list];
        for (const { red, s, name } of allSpots(scene).filter(({ red, s }) => spotMotion(red, s) === m)) {
          for (const d of decoys) {
            for (let time = 0; time < periodOf(m); time += STEP) {
              const p = spotPose(red, s, time);
              expect(overlap(coreOf(red.key, p.x, p.y, widthAt(red, s)), d.core(time)), `${name} runs into ${d.name} at ${time} ms`).toBe(false);
            }
          }
        }
        for (let a = 0; a < list.length; a++)
          for (let b = a + 1; b < list.length; b++)
            for (let time = 0; time < periodOf(m); time += STEP) expect(overlap(list[a]!.core(time), list[b]!.core(time)), `${list[a]!.name} and ${list[b]!.name}`).toBe(false);
      }
    });

    it('always finds a valid arrangement and it changes from play to play', () => {
      const seen = new Set<string>();
      let previous: number[] | undefined;
      for (let seed = 0; seed < 60; seed++) {
        const chosen = chooseSpots(scene, seeded(seed), previous);
        expect(chosen, `seed ${seed}`).not.toBeNull();
        if (previous) expect(chosen!.some((j, i) => j !== previous![i])).toBe(true);
        seen.add(chosen!.join());
        previous = chosen!;
      }
      expect(seen.size).toBeGreaterThan(3);
    });

    it('never puts two red things on top of each other, even when they move', () => {
      for (let seed = 0; seed < 20; seed++) {
        const chosen = chooseSpots(scene, seeded(seed))!;
        const spots = scene.reds.map((r, i) => ({ red: r, s: r.spots[chosen[i]!]! }));
        for (const time of times.filter((_, k) => k % 5 === 0)) {
          const cores = spots.map(({ red, s }) => {
            const p = spotPose(red, s, time);
            return coreOf(red.key, p.x, p.y, widthAt(red, s));
          });
          for (let a = 0; a < cores.length; a++)
            for (let b = a + 1; b < cores.length; b++) {
              const still = !travels(spotMotion(spots[a]!.red, spots[a]!.s)) && !travels(spotMotion(spots[b]!.red, spots[b]!.s));
              const limit = still && time === 0 ? 0 : MAX_SHARED * Math.min(cores[a]!.w * cores[a]!.h, cores[b]!.w * cores[b]!.h);
              expect(overlapArea(cores[a]!, cores[b]!), `${spots[a]!.red.key} and ${spots[b]!.red.key} at ${time} ms`).toBeLessThanOrEqual(limit);
            }
        }
      }
    });
  });
});
