// Content and rules of the Match door ("Unir"): the child joins, with a finger,
// two things that go together (a rabbit and its carrot). Everything here is
// pure (no Phaser) so it can be unit tested:
//
// - PAIRS: the logical pairs, as data. Each has two drawings (`a` stands on the
//   left, `b` on the right), the word the game says when it is joined (D-38:
//   one word, never an instruction), a `group` and optionally a typical wrong
//   partner with its own gag. To add a pair: draw it (or reuse a drawing of
//   another door), add its word to src/content/words.ts and add ONE entry.
// - `group`: pairs of the same group could be mixed up (a cat and its yarn with
//   a cow and its milk: the cat drinks milk too), so a round never has two of
//   them. Pairs of no group are their own group.
// - GAGS: what happens to a wrong join (D-02: no buzzer, no cross; something
//   ridiculous, then everything is free again). A pair can name the gag of a
//   typical wrong partner; every other wrong join takes the next one in turn.
// - Rounds: how many pairs each one has, which pairs, and in which rows.
// - Hints: after two wrong joins on the same picture its mate glows softly,
//   unless the adult chose normal setbacks (D-34).

import type { Setbacks } from '../data/settings';

/** The silly things that can happen to a wrong join (see src/game/Match.ts). */
export type GagName = 'noodle' | 'hat' | 'boing' | 'swap';

/** All of them, in the order they are taken in turn. */
export const GAGS: readonly GagName[] = ['noodle', 'hat', 'boing', 'swap'];

export interface MatchPair {
  /** Its name for the code and the tests (the child never sees it). */
  id: string;
  /** Drawing id of the left picture (an animal or a character: the one that "does"). */
  a: string;
  /** Drawing id of the right picture (its mate). */
  b: string;
  /** The word the game says when they are joined: a key of WORDS in src/content/words.ts. */
  word: string;
  /** Pairs of the same group are never in the same round. */
  group: string;
  /** `a` eats `b`: the left picture hops to the right one and takes a bite. */
  eats?: boolean;
  /** The gag for a typical wrong partner: the drawing id of the wrong picture → its gag. */
  gags?: Record<string, GagName>;
}

export const PAIRS: MatchPair[] = [
  { id: 'rabbit-carrot', a: 'mem-rabbit', b: 'match-carrot', word: 'thing-carrot', group: 'rabbit-carrot', eats: true, gags: { 'match-cheese': 'hat' } },
  { id: 'cat-yarn', a: 'mem-cat-cream', b: 'goal-yarn', word: 'thing-yarn', group: 'dairy', gags: { 'match-bone': 'boing' } },
  { id: 'bee-flower', a: 'mem-bee', b: 'match-flower', word: 'thing-flower', group: 'plants' },
  { id: 'baby-teddy', a: 'thing-baby', b: 'teddy', word: 'thing-teddy', group: 'baby-teddy', gags: { 'thing-banana': 'hat' } },
  { id: 'bird-tree', a: 'bird', b: 'tree-green', word: 'thing-tree', group: 'plants' },
  { id: 'umbrella-cloud', a: 'umbrella-yellow', b: 'gray-cloud', word: 'thing-cloud', group: 'water' },
  { id: 'fish-water', a: 'thing-fish', b: 'match-water', word: 'thing-water', group: 'water', gags: { 'match-bone': 'noodle' } },
  { id: 'dog-bone', a: 'match-dog', b: 'match-bone', word: 'thing-bone', group: 'dog-bone', eats: true, gags: { 'match-cheese': 'boing' } },
  { id: 'mouse-cheese', a: 'goal-mouse', b: 'match-cheese', word: 'thing-cheese', group: 'dairy', eats: true, gags: { 'match-bone': 'swap' } },
  { id: 'monkey-banana', a: 'match-monkey', b: 'thing-banana', word: 'thing-banana', group: 'monkey-banana', eats: true, gags: { 'match-carrot': 'hat' } },
  { id: 'rocket-star', a: 'mem-rocket', b: 'goal-star', word: 'thing-star', group: 'sky' },
  { id: 'owl-moon', a: 'mem-owl', b: 'match-moon', word: 'thing-moon', group: 'sky' },
  { id: 'snail-leaf', a: 'mem-snail', b: 'match-leaf', word: 'thing-leaf', group: 'plants', eats: true },
  { id: 'shoe-sock', a: 'thing-shoe', b: 'match-sock', word: 'thing-sock', group: 'shoe-sock' },
  { id: 'cow-milk', a: 'cow', b: 'match-milk', word: 'thing-milk', group: 'dairy' },
];

export const pairById = (id: string): MatchPair | undefined => PAIRS.find((p) => p.id === id);

// --- Gags ------------------------------------------------------------------------

/**
 * The gag of a wrong join of two pictures (drawing ids, in any order): the one a
 * pair names for that wrong partner if there is one, else the next in turn
 * (`turn` counts the wrong joins of the visit).
 */
export function gagFor(first: string, second: string, turn: number): GagName {
  for (const pair of PAIRS) {
    if (pair.a === first || pair.b === first) {
      const named = pair.gags?.[second];
      if (named) return named;
    }
    if (pair.a === second || pair.b === second) {
      const named = pair.gags?.[first];
      if (named) return named;
    }
  }
  return GAGS[((turn % GAGS.length) + GAGS.length) % GAGS.length]!;
}

// --- Rounds ----------------------------------------------------------------------

/** How many pairs each round has: 3, then 4, then 5 and the ups and downs after that, so it never stays the same. */
export const ROUND_SIZES = [3, 4, 5, 4, 5] as const;

export const pairsInRound = (round: number): number => ROUND_SIZES[((round % ROUND_SIZES.length) + ROUND_SIZES.length) % ROUND_SIZES.length]!;

/** A small seeded generator (mulberry32): the same seed always gives the same round. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * The pairs of a round: `count` pairs, no two of the same group, preferring
 * the ones that were not in the last round (`recent`: their ids) so the next
 * round shows others. With too few others, the recent ones fill in.
 */
export function pickPairs(count: number, random: () => number, recent: readonly string[] = [], pool: readonly MatchPair[] = PAIRS): MatchPair[] {
  const fresh = shuffle(pool.filter((p) => !recent.includes(p.id)), random);
  const old = shuffle(pool.filter((p) => recent.includes(p.id)), random);
  const picked: MatchPair[] = [];
  for (const pair of [...fresh, ...old]) {
    if (picked.length === count) break;
    if (picked.some((p) => p.group === pair.group)) continue;
    picked.push(pair);
  }
  return picked;
}

/** The rows of a round: which pair sits on each row of the left column and of the right one. */
export interface Rows {
  /** `left[row]` is the index (in the round's pairs) of the pair whose `a` stands on that row. */
  left: number[];
  /** `right[row]` is the index of the pair whose `b` stands on that row. */
  right: number[];
}

/** Shuffles both columns so that no row has a picture next to its own mate (a straight line would be too easy). */
export function layRows(count: number, random: () => number): Rows {
  const order = Array.from({ length: count }, (_, i) => i);
  const left = shuffle(order, random);
  let right = shuffle(order, random);
  if (count > 1) {
    // Few tries are needed; the last resort rotates the left order by one.
    for (let tries = 0; tries < 50 && right.some((p, row) => p === left[row]); tries++) right = shuffle(order, random);
    if (right.some((p, row) => p === left[row])) right = left.map((_, row) => left[(row + 1) % count]!);
  }
  return { left, right };
}

// --- Where things go ---------------------------------------------------------------

/** Side of a picture's tile, in canvas pixels: well over the 140 px of a touch target. */
export const TILE = 184;
/** x of the middle of the left and of the right column. */
export const COLUMN_X = { left: 640, right: 1280 } as const;
/** y of the middle of the columns. */
export const MIDDLE_Y = 600;

/** The distance between two rows, for a round of `count` pairs: the tiles never touch and five rows fit. */
export const rowStep = (count: number): number => (count <= 3 ? 270 : count === 4 ? 235 : 205);

/** The centre of the tile of a row, on a side. */
export function tileCentre(side: 'a' | 'b', row: number, count: number): { x: number; y: number } {
  const step = rowStep(count);
  return { x: side === 'a' ? COLUMN_X.left : COLUMN_X.right, y: MIDDLE_Y + (row - (count - 1) / 2) * step };
}

// --- Hints -----------------------------------------------------------------------

/** After this many wrong joins on the same picture, its mate glows (unless setbacks are normal). */
export const WRONGS_BEFORE_GLOW = 2;

/** Does the mate of a picture glow, after `wrongs` wrong joins on it? */
export const glowsAfter = (wrongs: number, setbacks: Setbacks): boolean => setbacks !== 'normal' && wrongs >= WRONGS_BEFORE_GLOW;
