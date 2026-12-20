import { describe, expect, it } from 'vitest';
import { CAT_SHEET } from '../src/art/cat';
import { ROOM_BEDTIME_SHEET } from '../src/art/room-bedtime';
import { TOYS_SHEET } from '../src/art/toys';
import { toSvg } from '../src/art/svg';
import { AWAKE_MS_TO_SLEEPY, DARK_SPEEDUP, Day, NAP_REST, dreamOf, isThing, pictureOf } from '../src/content/room-day';
import type { Did } from '../src/game/room/types';

const VARIED: Did[] = ['fed', 'petted', 'tickled', 'music', 'party', 'bathed', 'toy:ball', 'toy:cube-blue', 'toy:cube-green', 'toy:can', 'toy:brick', 'toy:blanket'];

describe('tiredness', () => {
  it('starts rested', () => {
    const day = new Day();
    expect(day.tiredness).toBe(0);
    expect(day.sleepy).toBe(false);
  });

  it('about 11 different things make him sleepy, never fewer than 9 nor more than 12', () => {
    const day = new Day();
    let at = 0;
    VARIED.forEach((what, i) => {
      if (day.hear(what)) at = i + 1;
    });
    expect(at).toBeGreaterThanOrEqual(10);
    expect(at).toBeLessThanOrEqual(12);
    expect(day.sleepy).toBe(true);
  });

  it('the same thing over and over does not make him sleepy', () => {
    const day = new Day();
    for (let i = 0; i < 200; i++) day.hear('petted');
    expect(day.sleepy).toBe(false);
    expect(day.tiredness).toBeLessThan(0.3);
  });

  it('the same thing counts less each time', () => {
    const day = new Day();
    day.hear('fed');
    const first = day.tiredness;
    day.hear('fed');
    expect(day.tiredness - first).toBeLessThan(first);
  });

  it('time awake alone makes him sleepy in about four minutes', () => {
    const day = new Day();
    for (let t = 0; t < AWAKE_MS_TO_SLEEPY - 1000; t += 100) day.pass(100, true, false);
    expect(day.sleepy).toBe(false);
    for (let t = 0; t < 2000; t += 100) day.pass(100, true, false);
    expect(day.sleepy).toBe(true);
  });

  it('asleep, time does not tire him', () => {
    const day = new Day();
    for (let i = 0; i < 10_000; i++) day.pass(1000, false, false);
    expect(day.tiredness).toBe(0);
  });

  it('in the dark he gets sleepy faster', () => {
    const day = new Day();
    for (let t = 0; t < AWAKE_MS_TO_SLEEPY / DARK_SPEEDUP + 2000; t += 100) day.pass(100, true, true);
    expect(day.sleepy).toBe(true);
  });

  it('things and time add up: ten different things and half a minute are enough', () => {
    const day = new Day();
    for (const what of VARIED.slice(0, 10)) day.hear(what);
    expect(day.sleepy).toBe(false);
    for (let t = 0; t < 30_000; t += 100) day.pass(100, true, false);
    expect(day.sleepy).toBe(true);
  });

  it('the lullaby makes him sleepy at once, and tells only once', () => {
    const day = new Day();
    expect(day.hear('lullaby')).toBe(true);
    expect(day.sleepy).toBe(true);
    expect(day.hear('lullaby')).toBe(false);
  });

  it('a nap lowers tiredness a little and does not take sleepy back', () => {
    const day = new Day();
    for (const what of VARIED.slice(0, 6)) day.hear(what);
    const before = day.tiredness;
    day.napped();
    expect(day.tiredness).toBeCloseTo(before - NAP_REST, 5);
    day.napped();
    day.napped();
    day.napped();
    day.napped();
    day.napped();
    expect(day.tiredness).toBe(0);
    const sleepy = new Day();
    sleepy.hear('lullaby');
    sleepy.napped();
    expect(sleepy.sleepy).toBe(true);
  });

  it('a new day resets it all', () => {
    const day = new Day();
    for (const what of VARIED) day.hear(what);
    expect(day.sleepy).toBe(true);
    day.reset();
    expect(day.tiredness).toBe(0);
    expect(day.sleepy).toBe(false);
    expect(day.today()).toEqual([]);
    // And he can get tired again.
    for (const what of VARIED) day.hear(what);
    expect(day.sleepy).toBe(true);
  });

  it('what is not a thing does not tire him', () => {
    for (const what of ['woke', 'napped', 'musicOff', 'covered', 'lightsOut', 'lightsOn', 'slept', 'newDay', 'lullaby'] as Did[]) expect(isThing(what), what).toBe(false);
    const day = new Day();
    for (let i = 0; i < 50; i++) for (const what of ['woke', 'covered', 'lightsOut', 'lightsOn', 'musicOff'] as Did[]) day.hear(what);
    expect(day.tiredness).toBe(0);
  });
});

describe('the dream', () => {
  it('shows what the day had, each thing once, in order', () => {
    const day = new Day();
    for (const what of ['petted', 'fed', 'petted', 'bathed'] as Did[]) day.hear(what);
    expect(dreamOf(day.today())).toEqual(['bed-heart', 'food-fish', 'bed-bubbles']);
  });

  it('uses the toy pictures that exist, a few', () => {
    expect(dreamOf(['toy:ball', 'toy:cube-blue', 'toy:can', 'music'])).toEqual(['toy-ball', 'toy-cube-blue', 'bed-note']);
  });

  it('shows at most five', () => {
    expect(dreamOf(['fed', 'petted', 'tickled', 'music', 'party', 'bathed']).length).toBe(5);
  });

  it('a day with nothing in it dreams of the moon, and the blanket game is not dreamed of', () => {
    expect(dreamOf([])).toEqual(['bed-moon']);
    expect(dreamOf(['toy:blanket'])).toEqual(['bed-moon']);
  });
});

describe('the bedtime drawings', () => {
  it.each(Object.entries(ROOM_BEDTIME_SHEET))('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('no key is used by another sheet, and no shared dark outline', () => {
    const others = new Set([...Object.keys(CAT_SHEET), ...Object.keys(TOYS_SHEET)]);
    for (const [key, drawing] of Object.entries(ROOM_BEDTIME_SHEET)) {
      expect(others.has(key), key).toBe(false);
      expect(toSvg(drawing), key).not.toMatch(/#3d405b|#2b2d42/i);
    }
  });

  it('every picture of a dream has a drawing (the fish and the toys come from the toys sheet)', () => {
    const everything = { ...ROOM_BEDTIME_SHEET, ...TOYS_SHEET };
    const day: Did[] = ['fed', 'petted', 'tickled', 'music', 'party', 'bathed', 'toy:ball', 'toy:cube-blue', 'toy:cube-green', 'toy:can', 'toy:brick'];
    for (const what of day) expect(everything[pictureOf(what)!], what).toBeDefined();
    expect(everything['bed-moon']).toBeDefined();
  });
});
