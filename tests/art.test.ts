import { describe, expect, it } from 'vitest';
import { BALLOON_SHEET } from '../src/art/balloon';
import { CAT_SHEET } from '../src/art/cat';
import { HALLWAY_LIFE_SHEET } from '../src/art/hallway-life';
import { LAVA_SHEET } from '../src/art/lava';
import { FIND_RED_SHEET } from '../src/art/find-red';
import { FLY_SHEET } from '../src/art/fly';
import { DOOR_TONES, HOUSE_SHEET, doorKey } from '../src/art/house';
import { MATCH_SHEET } from '../src/art/match';
import { MAZE_SHEET } from '../src/art/maze';
import { MEMORY_SHEET } from '../src/art/memory';
import { NONSENSE_SHEET } from '../src/art/nonsense';
import { SEEK_SHEET } from '../src/art/seek';
import { TOYS_SHEET, TOYS } from '../src/art/toys';
import { toSvg } from '../src/art/svg';
import { darker, outlineOf, toHex, toNumber } from '../src/game/colors';

describe('drawings', () => {
  const all = Object.entries({ ...CAT_SHEET, ...HOUSE_SHEET, ...TOYS_SHEET, ...BALLOON_SHEET, ...LAVA_SHEET, ...HALLWAY_LIFE_SHEET, ...MATCH_SHEET, ...SEEK_SHEET, ...FLY_SHEET });

  it.each(all)('%s does not repeat attributes in a tag', (_key, drawing) => {
    // A repeated attribute is an XML error and the browser does not load the image.
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('the house has a door in every door tone, the hallway arrow and the shared buttons', () => {
    for (const key of [...DOOR_TONES.map(doorKey), 'hall-arrow', 'home-button', 'adults-button']) expect(HOUSE_SHEET[key], key).toBeDefined();
  });

  it('every toy has its drawing', () => {
    for (const t of TOYS) expect(TOYS_SHEET[t.key]).toBeDefined();
  });

  it('no texture key is used by two sheets', () => {
    // Textures share one namespace: a repeated key silently keeps only the first drawing.
    const sheets = [CAT_SHEET, HOUSE_SHEET, TOYS_SHEET, MAZE_SHEET, FIND_RED_SHEET, NONSENSE_SHEET, MEMORY_SHEET, MATCH_SHEET, SEEK_SHEET, FLY_SHEET];
    const keys = sheets.flatMap((s) => Object.keys(s));
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });

  it('the cat, the toys and the house have no shared dark outline', () => {
    // Painted look (docs/style.md): borders are a darker tone of each shape's own colour.
    for (const [key, d] of Object.entries({ ...CAT_SHEET, ...TOYS_SHEET, ...HOUSE_SHEET })) {
      expect(toSvg(d), key).not.toMatch(/#3d405b|#2b2d42/i);
    }
  });
});

describe('palette helpers', () => {
  const distance = (a: string, b: string): number => {
    const [x, y] = [toNumber(a), toNumber(b)];
    return Math.max(...[16, 8, 0].map((s) => Math.abs(((x >> s) & 255) - ((y >> s) & 255))));
  };

  it('the own darker tone matches the approved pairs', () => {
    expect(distance(outlineOf('#f0cd62'), '#c7a03f')).toBeLessThan(12);
    expect(distance(outlineOf('#77a9cf'), '#5684a8')).toBeLessThan(12);
    expect(distance(outlineOf('#9cc7a0'), '#74a47b')).toBeLessThan(12);
  });

  it('darker keeps the colour and lowers the light', () => {
    expect(darker('#ffffff', 0)).toBe('#ffffff');
    expect(toNumber(darker('#b2a3d6'))).toBeLessThan(toNumber('#b2a3d6'));
    expect(toHex(0x0a0b0c)).toBe('#0a0b0c');
  });
});
