import { describe, expect, it } from 'vitest';
import { ROOM_BATH_SHEET } from '../src/art/room-bath';
import { toSvg } from '../src/art/svg';
import {
  FOAM_CAP,
  FOAM_EVERY,
  LAUGH_MAX_MS,
  PURR_MAX_MS,
  RUB_GOAL,
  RUB_STEP_MAX,
  THINGS_MAX,
  THINGS_MIN,
  addThing,
  afterBath,
  bubbleCap,
  bubbleEvery,
  dirtShown,
  foamMade,
  freshMess,
  laughLeft,
  needFor,
  purrLeft,
  rubProgress,
  rubbed,
  tickleAt,
  weightOf,
  type Mess,
} from '../src/content/room-bath';
import type { Did } from '../src/game/room/types';

function play(mess: Mess, things: Did[], start = 0, step = 1000): Mess {
  return things.reduce((m, what, i) => addThing(m, what, start + i * step), mess);
}

describe('getting dirty', () => {
  it('needs between 4 and 6 things, whatever the roll', () => {
    const needs = [0, 0.1, 0.34, 0.5, 0.67, 0.99, 1].map(needFor);
    expect(Math.min(...needs)).toBe(THINGS_MIN);
    expect(Math.max(...needs)).toBe(THINGS_MAX);
    expect(new Set(needs)).toEqual(new Set([4, 5, 6]));
  });

  it('eating and playing count; the rest of what happens does not', () => {
    expect(weightOf('fed')).toBe(1);
    expect(weightOf('toy:ball')).toBe(1);
    expect(weightOf('party')).toBeGreaterThan(1);
    for (const what of ['woke', 'napped', 'petted', 'tickled', 'music', 'lullaby', 'musicOff', 'bathed', 'covered', 'lightsOut', 'lightsOn', 'slept', 'newDay'] as Did[]) {
      expect(weightOf(what), what).toBe(0);
    }
  });

  it('becomes dirty exactly when the count reaches what it needs, and never before', () => {
    for (const need of [4, 5, 6]) {
      let mess: Mess = { ...freshMess(0), need };
      for (let i = 1; i < need; i++) {
        mess = addThing(mess, 'fed', i * 1000);
        expect(mess.dirty, `${i} of ${need}`).toBe(false);
      }
      mess = addThing(mess, 'fed', need * 1000);
      expect(mess.dirty).toBe(true);
    }
  });

  it('a toy rolling on him again and again is one thing, not many; other kinds and food count', () => {
    let mess: Mess = { ...freshMess(0), need: 6 };
    mess = addThing(mess, 'toy:ball', 0);
    mess = addThing(mess, 'toy:ball', 100);
    mess = addThing(mess, 'toy:ball', 400);
    expect(mess.things).toBe(1);
    mess = addThing(mess, 'toy:cube-blue', 450);
    mess = addThing(mess, 'fed', 460);
    mess = addThing(mess, 'fed', 470);
    expect(mess.things).toBe(4);
    mess = addThing(mess, 'toy:ball', 2000);
    expect(mess.things).toBe(5);
  });

  it('stays dirty until the bath, which starts a new count that needs 4 or more things', () => {
    let mess = play(freshMess(0), ['fed', 'fed', 'fed', 'fed']);
    expect(mess.dirty).toBe(true);
    mess = play(mess, ['fed', 'fed']);
    expect(mess.dirty).toBe(true);
    for (const roll of [0, 0.5, 0.99]) {
      let clean = afterBath(roll);
      expect(clean.dirty).toBe(false);
      expect(clean.things).toBe(0);
      // Never right after a bath: fewer than the least number of things leaves him clean.
      clean = play(clean, ['fed', 'toy:ball', 'toy:can']);
      expect(clean.dirty).toBe(false);
    }
  });
});

describe('the bath', () => {
  it('a few good strokes are enough, and the rubbing needs no precision', () => {
    // A stroke up or down his body is about 500 px: the goal is a few of them.
    expect(RUB_GOAL / 500).toBeGreaterThanOrEqual(3);
    expect(RUB_GOAL / 500).toBeLessThanOrEqual(5);
    let total = 0;
    let strokes = 0;
    while (rubProgress(total) < 1) {
      for (let moved = 0; moved < 500; moved += 25) total = rubbed(total, 25);
      strokes++;
    }
    expect(strokes).toBeLessThanOrEqual(5);
    expect(strokes).toBeGreaterThanOrEqual(3);
  });

  it('a finger that jumps across the screen counts as one short step, and going back counts nothing', () => {
    expect(rubbed(0, 1500)).toBe(RUB_STEP_MAX);
    expect(rubbed(100, -50)).toBe(100);
    expect(rubProgress(0)).toBe(0);
    expect(rubProgress(RUB_GOAL * 3)).toBe(1);
  });

  it('foam grows with the rubbing, one puff for each stretch of travel', () => {
    expect(foamMade(0)).toBe(0);
    expect(foamMade(FOAM_EVERY - 1)).toBe(0);
    expect(foamMade(FOAM_EVERY)).toBe(1);
    expect(foamMade(RUB_GOAL)).toBeGreaterThan(FOAM_CAP / 2);
  });

  it('the dirt is shown in full at the start and is gone a little before the end', () => {
    expect(dirtShown(0)).toBe(1);
    expect(dirtShown(0.35)).toBeCloseTo(0.5);
    expect(dirtShown(0.7)).toBe(0);
    expect(dirtShown(1)).toBe(0);
  });

  it('there are about 8 bubbles at most, a few more and faster with the voice', () => {
    expect(bubbleCap(false)).toBe(8);
    expect(bubbleCap(true)).toBeGreaterThan(8);
    expect(bubbleEvery(true)).toBeLessThan(bubbleEvery(false));
  });
});

describe('tickles', () => {
  // dx, dy are from the centre of his head: his face is around it, the belly is well below.
  it('the belly laughs, the top of the head purrs, the face and neck keep the hop and the meow', () => {
    expect(tickleAt(0, 350)).toBe('belly');
    expect(tickleAt(-120, 260)).toBe('belly');
    expect(tickleAt(0, -90)).toBe('ears');
    expect(tickleAt(150, -60)).toBe('ears');
    expect(tickleAt(0, 20)).toBe('face');
    expect(tickleAt(100, 70)).toBe('face');
    expect(tickleAt(0, 180)).toBe('face');
  });

  it('the zones follow his size', () => {
    expect(tickleAt(0, 300, 1.5)).toBe('face');
    expect(tickleAt(0, 300, 0.8)).toBe('belly');
  });

  it('repeated taps make the laugh and the purr longer, up to a limit', () => {
    let laugh = 0;
    let purr = 0;
    const laughs: number[] = [];
    for (let i = 0; i < 12; i++) {
      laugh = laughLeft(laugh);
      purr = purrLeft(purr);
      laughs.push(laugh);
    }
    expect(laughs[1]).toBeGreaterThan(laughs[0]!);
    expect(laugh).toBe(LAUGH_MAX_MS);
    expect(purr).toBe(PURR_MAX_MS);
  });
});

describe('the drawings', () => {
  it.each(Object.entries(ROOM_BATH_SHEET))('%s does not repeat attributes in a tag nor use a dark outline', (_key, drawing) => {
    const svg = toSvg(drawing);
    for (const tag of svg.match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
    expect(svg).not.toMatch(/#3d405b|#2b2d42/i);
  });

  it('has every drawing the feature uses, and none of the keys is used by another sheet', async () => {
    for (const key of ['bath-soap', 'bath-tub-back', 'bath-tub-front', 'bath-foam', 'bath-bubble', 'bath-drop', 'bath-dirt-mud', 'bath-dirt-crumbs', 'bath-dirt-paint', 'tickle-ha']) {
      expect(ROOM_BATH_SHEET[key], key).toBeDefined();
    }
    const others = await Promise.all([import('../src/art/cat'), import('../src/art/toys'), import('../src/art/house'), import('../src/art/room-party'), import('../src/art/room-bedtime')]);
    const taken = new Set(others.flatMap((m) => Object.values(m).flatMap((v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : []))));
    for (const key of Object.keys(ROOM_BATH_SHEET)) expect(taken.has(key), key).toBe(false);
  });
});
