import { describe, expect, it } from 'vitest';
import { MATCH_SHEET, MATCH_SOURCES, matchPictureKey } from '../src/art/match';
import { toSvg } from '../src/art/svg';
import {
  COLUMN_X,
  GAGS,
  PAIRS,
  ROUND_SIZES,
  TILE,
  WRONGS_BEFORE_GLOW,
  gagFor,
  glowsAfter,
  layRows,
  pairById,
  pairsInRound,
  pickPairs,
  rowStep,
  seededRandom,
  tileCentre,
  type MatchPair,
} from '../src/content/match';
import { WORDS, wordOfMatch } from '../src/content/words';
import { PALETTE } from '../src/game/colors';

/** The corners the home button and the clock take (src/game/common.ts, which cannot be imported without Phaser). */
const CORNERS = [
  { left: 0, right: 230, top: 0, bottom: 230 },
  { left: 1920 - 230, right: 1920, top: 0, bottom: 230 },
];

describe('the pairs', () => {
  it('has at least 14 logical pairs with their own id', () => {
    expect(PAIRS.length).toBeGreaterThanOrEqual(14);
    expect(new Set(PAIRS.map((p) => p.id)).size).toBe(PAIRS.length);
    for (const p of PAIRS) expect(pairById(p.id)).toBe(p);
  });

  it('never uses a picture in two pairs, or twice in one', () => {
    const pictures = PAIRS.flatMap((p) => [p.a, p.b]);
    expect(pictures.filter((k, i) => pictures.indexOf(k) !== i)).toEqual([]);
  });

  it('has a drawing in the sheet for every picture', () => {
    for (const p of PAIRS) {
      for (const id of [p.a, p.b]) expect(MATCH_SHEET[matchPictureKey(id)], id).toBeDefined();
    }
  });

  it('draws every new picture of the door and nothing else new', () => {
    const used = new Set(PAIRS.flatMap((p) => [p.a, p.b]));
    for (const key of Object.keys(MATCH_SOURCES)) expect(used.has(key), `${key} is drawn but no pair uses it`).toBe(true);
  });

  it('says one word that exists for every pair, and has a word for every picture', () => {
    for (const p of PAIRS) {
      expect(WORDS, p.id).toHaveProperty(p.word);
      expect(wordOfMatch(p.b), p.id).toBe(p.word);
      expect(wordOfMatch(p.a), `${p.id} left`).toBeDefined();
      expect(WORDS[wordOfMatch(p.a)!], p.id).toBeDefined();
    }
  });

  it('knows the word of a picture by its texture key too', () => {
    expect(wordOfMatch('match-pic-match-carrot')).toBe('thing-carrot');
    expect(wordOfMatch('match-pic-mem-rabbit')).toBe('animal-rabbit');
    expect(wordOfMatch('nothing')).toBeUndefined();
  });

  it('keeps similar pairs apart: the cat, the mouse and the cow share a group, so do the plants', () => {
    const group = (id: string): string => pairById(id)!.group;
    expect(group('cat-yarn')).toBe(group('mouse-cheese'));
    expect(group('mouse-cheese')).toBe(group('cow-milk'));
    expect(group('bee-flower')).toBe(group('bird-tree'));
    expect(group('fish-water')).toBe(group('umbrella-cloud'));
    expect(group('owl-moon')).toBe(group('rocket-star'));
  });

  it('has enough groups for the biggest round', () => {
    expect(new Set(PAIRS.map((p) => p.group)).size).toBeGreaterThanOrEqual(Math.max(...ROUND_SIZES) + 3);
  });
});

describe('the gags', () => {
  it('names a gag that exists for a wrong partner that exists and is not its own mate', () => {
    const pictures = new Set(PAIRS.flatMap((p) => [p.a, p.b]));
    for (const p of PAIRS) {
      for (const [other, gag] of Object.entries(p.gags ?? {})) {
        expect(GAGS, `${p.id} → ${other}`).toContain(gag);
        expect(pictures.has(other), `${p.id} names ${other}, which no pair uses`).toBe(true);
        expect([p.a, p.b]).not.toContain(other);
      }
    }
  });

  it('uses the gag a pair names for its typical wrong partner, whichever way round they are joined', () => {
    const named = PAIRS.find((p) => p.gags)!;
    const [other, gag] = Object.entries(named.gags!)[0]!;
    expect(gagFor(named.a, other, 0)).toBe(gag);
    expect(gagFor(other, named.b, 3)).toBe(gag);
  });

  it('takes the gags in turn for the rest, and has several different ones', () => {
    expect(GAGS.length).toBeGreaterThanOrEqual(3);
    const seen = [0, 1, 2, 3, 4, 5, 6, 7].map((turn) => gagFor('mem-rabbit', 'goal-star', turn));
    expect(new Set(seen).size).toBe(GAGS.length);
    expect(seen.slice(0, GAGS.length)).toEqual([...GAGS]);
    expect(gagFor('mem-rabbit', 'goal-star', GAGS.length)).toBe(GAGS[0]);
    expect(gagFor('mem-rabbit', 'goal-star', -1)).toBe(GAGS[GAGS.length - 1]);
  });
});

describe('the rounds', () => {
  it('start with 3 pairs, then 4, then 5, and never run out', () => {
    expect([0, 1, 2].map(pairsInRound)).toEqual([3, 4, 5]);
    for (let round = 0; round < 40; round++) {
      expect(pairsInRound(round)).toBeGreaterThanOrEqual(3);
      expect(pairsInRound(round)).toBeLessThanOrEqual(5);
    }
  });

  it('never has two pairs of the same group, whatever the seed or the size', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const count of [3, 4, 5]) {
        const picked = pickPairs(count, seededRandom(seed));
        expect(picked.length).toBe(count);
        expect(new Set(picked.map((p) => p.group)).size, `seed ${seed}`).toBe(count);
      }
    }
  });

  it('shows other pairs than the last round when there are others', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const random = seededRandom(seed);
      const first = pickPairs(5, random);
      const second = pickPairs(5, random, first.map((p) => p.id));
      expect(second.filter((p) => first.includes(p)), `seed ${seed}`).toEqual([]);
    }
  });

  it('falls back on recent pairs when there are not enough others', () => {
    const pool: MatchPair[] = PAIRS.slice(0, 4);
    const picked = pickPairs(4, seededRandom(1), pool.map((p) => p.id), pool);
    expect(picked.length).toBe(4);
  });

  it('is varied: every pair shows up over a few rounds', () => {
    const random = seededRandom(5);
    const seen = new Set<string>();
    let recent: string[] = [];
    for (let round = 0; round < 12; round++) {
      const picked = pickPairs(pairsInRound(round), random, recent);
      picked.forEach((p) => seen.add(p.id));
      recent = picked.map((p) => p.id);
    }
    expect(seen.size).toBe(PAIRS.length);
  });

  it('puts the right column in another order than the left one: no picture sits next to its own mate', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const count of [2, 3, 4, 5]) {
        const { left, right } = layRows(count, seededRandom(seed));
        expect([...left].sort()).toEqual([...Array(count).keys()]);
        expect([...right].sort()).toEqual([...Array(count).keys()]);
        left.forEach((p, row) => expect(right[row], `seed ${seed}`).not.toBe(p));
      }
    }
  });
});

describe('the layout', () => {
  it('has tiles of at least 140 px that never touch, five rows included', () => {
    expect(TILE).toBeGreaterThanOrEqual(140);
    for (const count of [3, 4, 5]) expect(rowStep(count)).toBeGreaterThan(TILE);
  });

  it('keeps every tile on the canvas and away from the home button and the clock', () => {
    for (const count of [3, 4, 5]) {
      for (const side of ['a', 'b'] as const) {
        for (let row = 0; row < count; row++) {
          const c = tileCentre(side, row, count);
          const box = { x0: c.x - TILE / 2, x1: c.x + TILE / 2, y0: c.y - TILE / 2, y1: c.y + TILE / 2 };
          expect(box.x0).toBeGreaterThan(0);
          expect(box.x1).toBeLessThan(1920);
          expect(box.y0).toBeGreaterThan(0);
          expect(box.y1).toBeLessThan(1200);
          for (const zone of CORNERS) {
            const overlaps = box.x0 < zone.right && box.x1 > zone.left && box.y0 < zone.bottom && box.y1 > zone.top;
            expect(overlaps, `${side}${row} of ${count} under a corner`).toBe(false);
          }
        }
      }
    }
  });

  it('puts the left column left of the right one, with room for a rope between them', () => {
    expect(COLUMN_X.right - COLUMN_X.left).toBeGreaterThan(TILE + 200);
  });
});

describe('the hint', () => {
  it('glows after two wrong joins unless the setbacks are normal', () => {
    expect(WRONGS_BEFORE_GLOW).toBe(2);
    for (const setbacks of ['none', 'gentle'] as const) {
      expect(glowsAfter(1, setbacks)).toBe(false);
      expect(glowsAfter(2, setbacks)).toBe(true);
    }
    expect(glowsAfter(5, 'normal')).toBe(false);
  });
});

describe('the drawings', () => {
  it('has the door icon and the tiles', () => {
    expect(MATCH_SHEET['icon-match']).toMatchObject({ width: 300, height: 300 });
    expect(MATCH_SHEET['match-tile-0']).toBeDefined();
    expect(MATCH_SHEET['match-tile-1']).toBeDefined();
    expect(MATCH_SHEET['match-ring']).toBeDefined();
  });

  it('has no text, no shared dark outline and never the hero red', () => {
    for (const [key, d] of Object.entries(MATCH_SHEET)) {
      const svg = toSvg(d);
      expect(svg, key).not.toMatch(/<text/);
      expect(svg, key).not.toMatch(/#3d405b|#2b2d42/i);
    }
    for (const [key, d] of Object.entries(MATCH_SOURCES)) {
      for (const red of [PALETTE.red, PALETTE.redLine, PALETTE.redLight]) expect(toSvg(d).toLowerCase(), key).not.toContain(red);
    }
  });
});
