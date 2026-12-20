import { afterEach, describe, expect, it, vi } from 'vitest';
import { BOW_SIZE, DOOR_TONES, HOUSE_SHEET, bowKey, giftKey, scrapKey } from '../src/art/house';
import { toSvg } from '../src/art/svg';
import {
  canDisable,
  disableDoor,
  doorRows,
  doorUsage,
  enableDoor,
  knownDoors,
  moveDoor,
  openDoor,
  usageText,
  wrappedDoors,
} from '../src/content/doors';
import type { SessionRecord } from '../src/data/log';
import { DEFAULT_DOORS } from '../src/data/settings';
import { pinLanguage } from './language';

const KNOWN = ['SleepingCat', 'Maze', 'FindRed', 'Nonsense', 'Memory', 'Balloon', 'Lava'];
const FOUR = [...DEFAULT_DOORS];

describe('enabling and disabling doors', () => {
  it('a new door goes at the end and the others do not move', () => {
    expect(enableDoor(FOUR, 'Memory', KNOWN)).toEqual([...FOUR, 'Memory']);
    expect(enableDoor(['Maze', 'SleepingCat'], 'Lava', KNOWN)).toEqual(['Maze', 'SleepingCat', 'Lava']);
  });

  it('enabling a door that is already enabled changes nothing', () => {
    expect(enableDoor(FOUR, 'Maze', KNOWN)).toEqual(FOUR);
  });

  it('hiding a door keeps the order of the rest', () => {
    expect(disableDoor(FOUR, 'Maze', KNOWN)).toEqual(['SleepingCat', 'FindRed', 'Nonsense']);
  });

  it('the last enabled door cannot be hidden', () => {
    expect(canDisable(['Maze'], 'Maze', KNOWN)).toBe(false);
    expect(disableDoor(['Maze'], 'Maze', KNOWN)).toEqual(['Maze']);
    expect(canDisable(['Maze', 'Lava'], 'Maze', KNOWN)).toBe(true);
    // Hiding every door one by one stops at one.
    let doors = [...FOUR];
    for (const key of FOUR) doors = disableDoor(doors, key, KNOWN);
    expect(doors).toEqual(['Nonsense']);
  });

  it('a door that is not enabled cannot be "hidden"', () => {
    expect(canDisable(FOUR, 'Memory', KNOWN)).toBe(false);
    expect(disableDoor(FOUR, 'Memory', KNOWN)).toEqual(FOUR);
  });

  it('keys that are not in the registry are ignored', () => {
    expect(enableDoor(FOUR, 'Gone', KNOWN)).toEqual(FOUR);
    expect(knownDoors(['Gone', 'Maze', 'Maze', 'Lava'], KNOWN)).toEqual(['Maze', 'Lava']);
    expect(moveDoor(['Gone', 'Maze', 'Lava'], 'Lava', -1, KNOWN)).toEqual(['Lava', 'Maze']);
    expect(disableDoor(['Gone', 'Maze'], 'Maze', KNOWN)).toEqual(['Maze']);
  });
});

describe('moving doors', () => {
  it('up and down swap with the neighbour', () => {
    expect(moveDoor(FOUR, 'FindRed', -1, KNOWN)).toEqual(['SleepingCat', 'FindRed', 'Maze', 'Nonsense']);
    expect(moveDoor(FOUR, 'Maze', 1, KNOWN)).toEqual(['SleepingCat', 'FindRed', 'Maze', 'Nonsense']);
  });

  it('at the ends nothing moves, and a hidden door does not move', () => {
    expect(moveDoor(FOUR, 'SleepingCat', -1, KNOWN)).toEqual(FOUR);
    expect(moveDoor(FOUR, 'Nonsense', 1, KNOWN)).toEqual(FOUR);
    expect(moveDoor(FOUR, 'Lava', -1, KNOWN)).toEqual(FOUR);
  });

  it('does not change the list it is given', () => {
    const doors = [...FOUR];
    moveDoor(doors, 'Maze', 1, KNOWN);
    disableDoor(doors, 'Maze', KNOWN);
    enableDoor(doors, 'Lava', KNOWN);
    expect(doors).toEqual(FOUR);
  });
});

describe('the rows of the screen', () => {
  it('enabled doors first in hallway order, then the hidden ones in registry order', () => {
    const rows = doorRows(['Lava', 'Maze'], KNOWN);
    expect(rows.map((r) => r.key)).toEqual(['Lava', 'Maze', 'SleepingCat', 'FindRed', 'Nonsense', 'Memory', 'Balloon']);
    expect(rows.map((r) => r.enabled)).toEqual([true, true, false, false, false, false, false]);
  });

  it('there is one row per game, whatever the settings say', () => {
    expect(doorRows(['Gone'], KNOWN)).toHaveLength(KNOWN.length);
  });
});

describe('gifts', () => {
  it('an enabled door the child has not opened is wrapped, in hallway order', () => {
    expect(wrappedDoors([...FOUR, 'Memory', 'Lava'], FOUR)).toEqual(['Memory', 'Lava']);
    expect(wrappedDoors(FOUR, FOUR)).toEqual([]);
  });

  it('hiding an opened door and enabling it again is not a gift again', () => {
    const opened = [...FOUR, 'Memory'];
    const hidden = disableDoor([...FOUR, 'Memory'], 'Memory', KNOWN);
    expect(wrappedDoors(enableDoor(hidden, 'Memory', KNOWN), opened, KNOWN)).toEqual([]);
  });

  it('opening a door is remembered once', () => {
    expect(openDoor(FOUR, 'Memory')).toEqual([...FOUR, 'Memory']);
    expect(openDoor([...FOUR, 'Memory'], 'Memory')).toEqual([...FOUR, 'Memory']);
  });

  it('every door tone has its wrapping, bow and scrap, with no shared dark outline', () => {
    for (const tone of DOOR_TONES) {
      for (const key of [giftKey(tone), bowKey(tone), scrapKey(tone)]) {
        const drawing = HOUSE_SHEET[key];
        expect(drawing, key).toBeDefined();
        expect(toSvg(drawing!), key).not.toMatch(/#3d405b|#2b2d42|<text/i);
        for (const tag of toSvg(drawing!).match(/<[a-z][^>]*>/g) ?? []) {
          const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
          expect(new Set(names).size, tag).toBe(names.length);
        }
      }
    }
    expect(HOUSE_SHEET['gift-spark']).toBeDefined();
    // The knot of the bow is inside its drawing.
    expect(BOW_SIZE.knotX).toBeLessThan(BOW_SIZE.width);
    expect(BOW_SIZE.knotY).toBeLessThan(BOW_SIZE.height);
  });

  it('the wrapping is not the hero red', () => {
    for (const tone of DOOR_TONES) expect(toSvg(HOUSE_SHEET[giftKey(tone)]!)).not.toMatch(/#e0362f|#a5221d|#f26a5c/i);
  });
});

describe('usage', () => {
  afterEach(() => vi.unstubAllGlobals());
  const log = (doors: SessionRecord['doors'][]): SessionRecord[] =>
    doors.map((d) => ({ start: '2026-12-19T10:00:00', durationMs: 0, vocalizations: 0, doors: d }));

  it('adds up minutes and vocalizations across sessions', () => {
    pinLanguage('es');
    const sessions = log([{ Maze: { ms: 20 * 60000, vocalizations: 5 } }, { Maze: { ms: 14 * 60000, vocalizations: 7 }, Lava: { ms: 1000, vocalizations: 0 } }]);
    expect(doorUsage(sessions, 'Maze')).toEqual({ ms: 34 * 60000, vocalizations: 12 });
    expect(usageText(doorUsage(sessions, 'Maze'))).toBe('34 min · voz 12');
  });

  it('says "sin jugar" for a door never played and shows at least 1 min once played', () => {
    pinLanguage('es');
    expect(usageText(doorUsage([], 'Maze'))).toBe('sin jugar');
    expect(usageText(doorUsage(log([{ Maze: { ms: 4000, vocalizations: 0 } }]), 'Maze'))).toBe('1 min · voz 0');
    expect(doorUsage(log([{ Maze: { ms: 1, vocalizations: 1 } }]), 'Gone')).toEqual({ ms: 0, vocalizations: 0 });
  });

  it('reads in English when the game is in English', () => {
    pinLanguage('en');
    expect(usageText(doorUsage([], 'Maze'))).toBe('not played');
    expect(usageText(doorUsage(log([{ Maze: { ms: 20 * 60000, vocalizations: 5 } }]), 'Maze'))).toBe('20 min · voice 5');
  });

  it('survives a damaged log', () => {
    const damaged = [{ start: 'x', durationMs: 0, vocalizations: 0 } as unknown as SessionRecord, ...log([{ Maze: { ms: NaN, vocalizations: 2 } }])];
    expect(doorUsage(damaged, 'Maze')).toEqual({ ms: 0, vocalizations: 2 });
  });
});
