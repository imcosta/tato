import { describe, expect, it } from 'vitest';
import { ROTATION, WISH_TIMING, WishClock, fulfils, nextWish, stillWanted, type WishKind } from '../src/content/room-wishes';

const calm = { sleepy: false, dirty: false };

describe('which wish comes next', () => {
  it('sleepy beats dirty beats the rest', () => {
    expect(nextWish({ sleepy: true, dirty: true, last: null, cursor: 0 }).kind).toBe('bed');
    expect(nextWish({ sleepy: false, dirty: true, last: null, cursor: 0 }).kind).toBe('bath');
    expect(nextWish({ ...calm, last: null, cursor: 0 }).kind).toBe(ROTATION[0]);
  });

  it('never the same wish twice in a row, even when the state asks for it', () => {
    expect(nextWish({ sleepy: true, dirty: true, last: 'bed', cursor: 0 }).kind).toBe('bath');
    expect(nextWish({ sleepy: true, dirty: false, last: 'bed', cursor: 0 }).kind).not.toBe('bed');
    for (let cursor = 0; cursor < 10; cursor++) {
      for (const last of ROTATION) expect(nextWish({ ...calm, last, cursor }).kind).not.toBe(last);
    }
  });

  it('the rest rotate through every wish before one comes round again', () => {
    let cursor = 0;
    let last: WishKind | null = null;
    const got: WishKind[] = [];
    for (let i = 0; i < ROTATION.length * 3; i++) {
      const next = nextWish({ ...calm, last, cursor });
      got.push(next.kind);
      last = next.kind;
      cursor = next.cursor;
    }
    for (let i = 0; i + ROTATION.length <= got.length; i += ROTATION.length) {
      expect(new Set(got.slice(i, i + ROTATION.length))).toEqual(new Set(ROTATION));
    }
  });
});

describe('what fulfils a wish', () => {
  it('the right thing, and only that', () => {
    expect(fulfils('food', 'fed')).toBe(true);
    expect(fulfils('ball', 'toy:ball')).toBe(true);
    expect(fulfils('yarn', 'toy:yarn')).toBe(true);
    expect(fulfils('caress', 'petted')).toBe(true);
    expect(fulfils('caress', 'tickled')).toBe(true);
    expect(fulfils('music', 'music')).toBe(true);
    expect(fulfils('bath', 'bathed')).toBe(true);
    expect(fulfils('bed', 'covered')).toBe(true);
    expect(fulfils('food', 'petted')).toBe(false);
    expect(fulfils('ball', 'toy:yarn')).toBe(false);
    expect(fulfils('bath', 'fed')).toBe(false);
  });

  it('the bath and bed wishes only hold while their state does', () => {
    expect(stillWanted('bed', { sleepy: false, dirty: true })).toBe(false);
    expect(stillWanted('bed', { sleepy: true, dirty: false })).toBe(true);
    expect(stillWanted('bath', { sleepy: true, dirty: false })).toBe(false);
    expect(stillWanted('bath', { sleepy: false, dirty: true })).toBe(true);
    expect(stillWanted('ball', calm)).toBe(true);
  });
});

describe('the timing of the wishes', () => {
  it('the first wish comes some 6 s after he wakes, stays 20 s and rests 8 s', () => {
    const clock = new WishClock();
    expect(clock.tick(WISH_TIMING.first - 1, true)).toBeNull();
    expect(clock.tick(1, true)).toBe('show');
    expect(clock.tick(WISH_TIMING.stay - 1, true)).toBeNull();
    expect(clock.tick(1, true)).toBe('expire');
    expect(clock.tick(WISH_TIMING.pause - 1, true)).toBeNull();
    expect(clock.tick(1, true)).toBe('show');
  });

  it('time does not pass while he is not free (asleep, held, a party), and falling asleep starts over', () => {
    const clock = new WishClock();
    expect(clock.tick(60_000, false)).toBeNull();
    expect(clock.tick(WISH_TIMING.first - 1, true)).toBeNull();
    clock.reset();
    expect(clock.tick(WISH_TIMING.first - 1, true)).toBeNull();
    expect(clock.tick(1, true)).toBe('show');
    expect(clock.showing).toBe(true);
  });

  it('after a wish is given there is a pause before the next', () => {
    const clock = new WishClock();
    clock.startShowing();
    clock.rest();
    expect(clock.showing).toBe(false);
    expect(clock.tick(WISH_TIMING.pause - 1, true)).toBeNull();
    expect(clock.tick(1, true)).toBe('show');
  });
});
