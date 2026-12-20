// Content and rules of the Memory door (a pairs-matching game, "memotest").
// Everything here is pure (no Phaser) so it can be unit tested:
//
// - DECKS: the decks the child picks from (things, cats, vehicles,
//   animals). A deck is a list of faces; a face is a drawing, reused from
//   another door (the nonsense things, the maze goals, the toys, the find
//   door's scenery) or new (src/art/memory-faces.ts). Each face has a
//   `group`: faces of the same group look too much alike to be in the same
//   round (a ball and a red yarn, two fish, cubes that only differ in colour).
//   To add a deck: draw its faces (at least MIN_GROUPS groups, so the biggest
//   round fits) and add ONE entry to DECKS; nothing else changes.
// - LADDERS: how many pairs each round has, per level (the adult chooses it in
//   the panel). Within a level it grows a little round after round and then
//   stays at its top size, with new pictures every time.
// - layoutGrid: where the cards go for a number of pairs, centred on the
//   canvas and never under the house button, the clock or the cat.
// - The game itself, as a small state machine (flip, match, mismatch,
//   settle, peek). There are no errors: a mismatch simply turns back.
// - Two players (D-40): the child and an adult take turns. A pair keeps the
//   turn; a mismatch passes it once the cards have turned back. Each found
//   pair is counted for its finder. Nobody loses: the rules only say whose
//   turn it is and how many pairs each side has.

// --- Pictures ------------------------------------------------------------------

export interface Picture {
  /** Texture key of an existing drawing. */
  key: string;
  /** Pictures of the same group are never in the same round. */
  group: string;
}

export interface Deck {
  /** Its name, for the code and the tests (the child never sees it). */
  key: string;
  /** Three faces fanned on top of its pile in the chooser. */
  sample: [string, string, string];
  faces: Picture[];
}

/** Every face is its own group, unless said otherwise. */
const own = (...keys: string[]): Picture[] => keys.map((key) => ({ key, group: key }));

export const DECKS: Deck[] = [
  {
    key: 'things',
    sample: ['thing-cake', 'goal-ball', 'thing-banana'],
    faces: [
      { key: 'thing-ball', group: 'ball' },
      { key: 'goal-yarn', group: 'ball' },
      { key: 'goal-ball', group: 'ball' },
      { key: 'toy-ball', group: 'ball' },
      { key: 'thing-cloud', group: 'cloud' },
      { key: 'toy-cube-blue', group: 'cube' },
      { key: 'toy-cube-yellow', group: 'cube' },
      { key: 'toy-cube-green', group: 'cube' },
      { key: 'toy-can', group: 'pot' },
      { key: 'bucket', group: 'pot' },
      { key: 'tree-green', group: 'tree' },
      { key: 'pine', group: 'tree' },
      ...own('thing-shoe', 'thing-cake', 'thing-hat', 'thing-banana', 'thing-baby', 'goal-star', 'goal-gift', 'teddy', 'sun', 'umbrella-yellow', 'plant'),
      // (toy-brick is left out: a flat bar does not read as anything on a
      // card; so is the sandcastle: sand on a cream card is nearly invisible.)
    ],
  },
  {
    // The harder deck: faces are alike on purpose, but every cat has its own
    // coat AND its own feature (a bow, a hat, asleep...), never only a detail.
    key: 'cats',
    sample: ['mem-cat-cream', 'mem-cat-tuxedo', 'mem-cat-calico'],
    faces: own(
      'mem-cat-slate',
      'mem-cat-cream',
      'mem-cat-white',
      'mem-cat-tuxedo',
      'mem-cat-brown',
      'mem-cat-siamese',
      'mem-cat-calico',
      'mem-cat-grey',
      'mem-cat-spotted',
      'mem-cat-lilac',
    ),
  },
  {
    key: 'vehicles',
    sample: ['mem-bus', 'mem-rocket', 'mem-plane'],
    faces: own(
      'thing-car',
      'sailboat',
      'mem-bus',
      'mem-truck',
      'mem-train',
      'mem-plane',
      'mem-bike',
      'mem-rocket',
      'mem-helicopter',
      'mem-scooter',
      'mem-tractor',
    ),
  },
  {
    key: 'animals',
    sample: ['mem-frog', 'thing-duck', 'mem-owl'],
    faces: [
      { key: 'thing-fish', group: 'fish' },
      { key: 'goal-fish', group: 'fish' },
      ...own('thing-duck', 'goal-mouse', 'bird', 'cow', 'sheep', 'mem-frog', 'mem-bee', 'mem-snail', 'mem-turtle', 'mem-rabbit', 'mem-owl'),
    ],
  },
];

/** Every face of every deck (a face may be in more than one deck). */
export const PICTURES: Picture[] = [...new Map(DECKS.flatMap((d) => d.faces).map((p) => [p.key, p])).values()];

export const deckByKey = (key: string): Deck | undefined => DECKS.find((d) => d.key === key);

/** How many groups a deck has: the most pairs a round of it can have. */
export const groupCount = (deck: Deck): number => new Set(deck.faces.map((p) => p.group)).size;

// --- Random numbers --------------------------------------------------------------

/** A small seeded generator (mulberry32): the same seed always gives the same deck. */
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
 * Picks `count` pictures with no two of the same group. Pictures in `avoid`
 * (the ones of the last round) are used only if there are not enough others,
 * so consecutive rounds look different.
 */
export function pickPictures(count: number, random: () => number, avoid: readonly string[] = [], pool: readonly Picture[] = DECKS[0]!.faces): string[] {
  const groups = new Set(pool.map((p) => p.group));
  if (count > groups.size) throw new Error(`Only ${groups.size} different groups for ${count} pairs`);
  const fresh = shuffle(
    pool.filter((p) => !avoid.includes(p.key)),
    random,
  );
  const old = shuffle(
    pool.filter((p) => avoid.includes(p.key)),
    random,
  );
  const chosen: Picture[] = [];
  const used = new Set<string>();
  for (const p of [...fresh, ...old]) {
    if (chosen.length === count) break;
    if (used.has(p.group)) continue;
    used.add(p.group);
    chosen.push(p);
  }
  return chosen.map((p) => p.key);
}

/** Two cards of every picture, shuffled. */
export function buildDeck(pictures: readonly string[], random: () => number): string[] {
  return shuffle([...pictures, ...pictures], random);
}

// --- Levels and rounds -----------------------------------------------------------

export type MemoryLevel = 1 | 2 | 3;

/**
 * Pairs per round, per level. The round number picks an entry; after the last
 * one the round keeps the top size (with new pictures each time).
 * - 1, easy:   2 (2×2), 3 (3×2), 4 (4×2), then 4 pairs.
 * - 2, medium: 3 (3×2), 4 (4×2), 6 (4×3), then 6 pairs.
 * - 3, hard:   4 (4×2), 6 (4×3), 8 (4×4), 10 (5×4), then 10 pairs.
 */
export const LADDERS: Record<MemoryLevel, number[]> = {
  1: [2, 3, 4],
  2: [3, 4, 6],
  3: [4, 6, 8, 10],
};

/** The biggest round of any level: every deck needs at least this many groups. */
export const MIN_GROUPS = Math.max(...Object.values(LADDERS).flat());

/** How many pairs round `round` (0 = the first one) of a level has. */
export function pairsFor(level: MemoryLevel, round: number): number {
  const ladder = LADDERS[level];
  return ladder[Math.min(Math.max(0, round), ladder.length - 1)]!;
}

/** Columns × rows of the grid for a number of pairs. */
export const GRIDS: Record<number, { cols: number; rows: number }> = {
  2: { cols: 2, rows: 2 },
  3: { cols: 3, rows: 2 },
  4: { cols: 4, rows: 2 },
  6: { cols: 4, rows: 3 },
  8: { cols: 4, rows: 4 },
  10: { cols: 5, rows: 4 },
};

// --- Layout ----------------------------------------------------------------------

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The same rectangles as HOME_BUTTON_ZONE and CLOCK_ZONE in common.ts (that file needs Phaser). */
export const ZONE_HOME: Box = { x: 0, y: 0, w: 230, h: 230 };
export const ZONE_CLOCK: Box = { x: 1690, y: 0, w: 230, h: 230 };
/** Where the little cat looks on from, bottom left, as in the find door. */
export const ZONE_CAT: Box = { x: 0, y: 900, w: 340, h: 300 };

/** The button back to the piles, bottom right (the cat's corner mirrored). */
export const ZONE_PILES: Box = { x: 1690, y: 970, w: 230, h: 230 };
export const FORBIDDEN_ZONES: Box[] = [ZONE_HOME, ZONE_CLOCK, ZONE_CAT, ZONE_PILES];

/**
 * The two big buttons of the chooser, side by side under the piles, bottom
 * centre: [0] one face (play alone), [1] two faces (child and adult, by
 * turns). Both are always there; the chosen one is lit. They are only there
 * while choosing, so they are not in FORBIDDEN_ZONES (the cards would lose
 * room for nothing).
 */
export const ZONES_PLAYERS: [Box, Box] = [
  { x: 730, y: 900, w: 220, h: 220 },
  { x: 970, y: 900, w: 220, h: 220 },
];
/** Everything touchable on the chooser besides the piles: none of it may overlap. */
export const CHOOSER_ZONES: Box[] = [ZONE_HOME, ZONE_CLOCK, ZONE_CAT, ZONE_PILES, ...ZONES_PLAYERS];

/**
 * Two players: each side has a column at the edge of the canvas with its
 * little face, its pile of found pairs and, when it is its turn, the cat.
 * Left is player 0 (it starts the first round), right is player 1.
 */
export type Player = 0 | 1;
export const SIDE_COLUMNS: [Box, Box] = [
  { x: 0, y: 240, w: 260, h: 660 },
  { x: 1660, y: 240, w: 260, h: 720 },
];
/** Centre x of each side's face, pile and cat. */
export const SIDE_X: [number, number] = [130, 1790];
/** Where the little face of each side sits (its centre). */
export const BADGE_Y = 350;
/** Where the bottom card of a pile sits, and how far each next card rises. */
export const PILE_BASE_Y = 635;
export const PILE_STEP = 6;
/** Where the cat's feet are when it is each side's turn (the left one is the cat's corner of one-player mode). */
export const CAT_SEATS: [Slot, Slot] = [
  { x: 150, y: 1150 },
  { x: 1775, y: 925 },
];
/** Where touching the cat pets it, per side: its corner, or its seat in the right column. */
export const CAT_ZONES: [Box, Box] = [ZONE_CAT, { x: 1660, y: 700, w: 260, h: 260 }];
/** Where the cards may go with two players: narrower, so the side columns stay free. */
export const PLAY_AREA_TWO: Box = { x: 270, y: 30, w: 1380, h: 1140 };

/** The design canvas, always visible whole whatever the screen. */
export const CANVAS: Box = { x: 0, y: 0, w: 1920, h: 1200 };
/**
 * Where cards may go: the canvas minus a margin, and inside the 4:3 band
 * (x 160–1760) the adult panel also keeps to, so nothing is ever cramped
 * against a screen edge.
 */
export const PLAY_AREA: Box = { x: 180, y: 30, w: 1560, h: 1140 };

/** Card height / width: a little taller than wide, like real cards. */
export const CARD_RATIO = 1.1;
/** The gap between cards, as a fraction of the card width. */
export const GAP_RATIO = 0.1;
/** The largest card width: small grids are not giant. */
export const MAX_CARD_WIDTH = 330;
/** Air kept around a forbidden zone. */
const ZONE_MARGIN = 12;

export interface Slot {
  /** Centre of the card. */
  x: number;
  y: number;
}

export interface GridLayout {
  cols: number;
  rows: number;
  cardWidth: number;
  cardHeight: number;
  /** Card centres, row by row. */
  slots: Slot[];
}

export const cardBox = (slot: Slot, layout: Pick<GridLayout, 'cardWidth' | 'cardHeight'>): Box => ({
  x: slot.x - layout.cardWidth / 2,
  y: slot.y - layout.cardHeight / 2,
  w: layout.cardWidth,
  h: layout.cardHeight,
});

export const overlaps = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export const contains = (outer: Box, inner: Box): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

const grow = (b: Box, m: number): Box => ({ x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 });

function gridAt(cols: number, rows: number, width: number, cx: number, cy: number): GridLayout {
  const height = width * CARD_RATIO;
  const gap = width * GAP_RATIO;
  const totalW = cols * width + (cols - 1) * gap;
  const totalH = rows * height + (rows - 1) * gap;
  const slots: Slot[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({ x: cx - totalW / 2 + width / 2 + c * (width + gap), y: cy - totalH / 2 + height / 2 + r * (height + gap) });
    }
  }
  return { cols, rows, cardWidth: width, cardHeight: height, slots };
}

/** Whether every card is inside the area and clear of every zone. */
export function fits(layout: GridLayout, area: Box = PLAY_AREA, zones: Box[] = FORBIDDEN_ZONES): boolean {
  return layout.slots.every((s) => {
    const box = cardBox(s, layout);
    return contains(area, box) && zones.every((z) => !overlaps(grow(z, ZONE_MARGIN), box));
  });
}

/** The grid of a round for one or two players. */
export function layoutFor(pairs: number, players: 1 | 2): GridLayout {
  return players === 2 ? layoutGrid(pairs, PLAY_AREA_TWO, [...FORBIDDEN_ZONES, ...SIDE_COLUMNS]) : layoutGrid(pairs);
}

/**
 * The biggest cards that fit for a number of pairs: the grid is centred in the
 * area, and the cards shrink until none is outside it or over a zone.
 */
export function layoutGrid(pairs: number, area: Box = PLAY_AREA, zones: Box[] = FORBIDDEN_ZONES): GridLayout {
  const grid = GRIDS[pairs];
  if (!grid) throw new Error(`No grid for ${pairs} pairs`);
  const cx = area.x + area.w / 2;
  const cy = area.y + area.h / 2;
  // Bisection on the card width: "fits" only gets worse as the cards grow.
  let low = 40;
  let high = MAX_CARD_WIDTH;
  if (fits(gridAt(grid.cols, grid.rows, high, cx, cy), area, zones)) low = high;
  for (let i = 0; i < 30 && high - low > 0.5; i++) {
    const mid = (low + high) / 2;
    if (fits(gridAt(grid.cols, grid.rows, mid, cx, cy), area, zones)) low = mid;
    else high = mid;
  }
  return gridAt(grid.cols, grid.rows, Math.floor(low), cx, cy);
}

/**
 * The part of the design canvas a screen of a given aspect ratio shows: the
 * camera keeps the whole canvas visible and adds background on one side
 * (screen.ts), so the canvas is always inside it.
 */
export function visibleArea(screenWidth: number, screenHeight: number): Box {
  const ratio = screenWidth / screenHeight;
  if (ratio >= CANVAS.w / CANVAS.h) {
    const w = CANVAS.h * ratio;
    return { x: (CANVAS.w - w) / 2, y: 0, w, h: CANVAS.h };
  }
  const h = CANVAS.w / ratio;
  return { x: 0, y: (CANVAS.h - h) / 2, w: CANVAS.w, h };
}

// --- The game ----------------------------------------------------------------------

export type Face = 'down' | 'up' | 'matched';

export interface Card {
  picture: string;
  face: Face;
}

export interface MemoryState {
  cards: Card[];
  /** Face-up cards that are not matched yet: none, one, or the two of a mismatch. */
  open: number[];
  /** Pairs found. */
  matched: number;
  /** Real moves (a card turned face up by a tap). */
  flips: number;
}

/**
 * What a tap did, so the scene knows what to show:
 * - flip: a card was turned face up and waits for its partner.
 * - match: the second card is the same picture; both stay up.
 * - mismatch: the second card is different; both stay up until `settle`.
 * - wiggle: the card is already matched (a tiny neutral wiggle).
 * - none: nothing (the card is already up, or out of range).
 * `closed` lists cards a tap turned back early (a tap during a mismatch pause).
 */
export type TapResult =
  | { kind: 'flip'; index: number; closed: number[] }
  | { kind: 'match'; index: number; pair: [number, number]; closed: number[]; done: boolean }
  | { kind: 'mismatch'; index: number; pair: [number, number]; closed: number[] }
  | { kind: 'wiggle'; index: number; closed: number[] }
  | { kind: 'none'; index: number; closed: number[] };

export function newGame(deck: readonly string[]): MemoryState {
  return { cards: deck.map((picture) => ({ picture, face: 'down' })), open: [], matched: 0, flips: 0 };
}

export const pairsIn = (s: MemoryState): number => s.cards.length / 2;
export const isDone = (s: MemoryState): boolean => s.matched === pairsIn(s);
/** True while two different cards are face up, waiting to turn back. */
export const isWaiting = (s: MemoryState): boolean => s.open.length === 2;

/** The two cards of a mismatch turn face down again. Nothing is lost. */
export function settle(s: MemoryState): { state: MemoryState; closed: number[] } {
  if (!isWaiting(s)) return { state: s, closed: [] };
  const closed = [...s.open];
  const cards = s.cards.map((c, i) => (closed.includes(i) ? { ...c, face: 'down' as const } : c));
  return { state: { ...s, cards, open: [] }, closed };
}

/**
 * A tap on a card. During a mismatch pause the two cards turn back first; if
 * the tap was on one of them, that is all it does (it does not open it again
 * at once); on any other face-down card it is the next move.
 */
export function tap(s: MemoryState, index: number): { state: MemoryState; result: TapResult } {
  const card = s.cards[index];
  if (!card) return { state: s, result: { kind: 'none', index, closed: [] } };
  if (card.face === 'matched') return { state: s, result: { kind: 'wiggle', index, closed: [] } };

  let closed: number[] = [];
  if (isWaiting(s)) {
    const settled = settle(s);
    closed = settled.closed;
    if (closed.includes(index)) return { state: settled.state, result: { kind: 'none', index, closed } };
    s = settled.state;
  }
  if (s.cards[index]!.face !== 'down') return { state: s, result: { kind: 'none', index, closed } };

  const cards = s.cards.map((c, i) => (i === index ? { ...c, face: 'up' as const } : c));
  const flips = s.flips + 1;
  if (s.open.length === 0) return { state: { ...s, cards, open: [index], flips }, result: { kind: 'flip', index, closed } };

  const other = s.open[0]!;
  const pair: [number, number] = [other, index];
  if (cards[other]!.picture === cards[index]!.picture) {
    cards[other] = { ...cards[other]!, face: 'matched' };
    cards[index] = { ...cards[index]!, face: 'matched' };
    const state = { cards, open: [], matched: s.matched + 1, flips };
    return { state, result: { kind: 'match', index, pair, closed, done: isDone(state) } };
  }
  return { state: { ...s, cards, open: pair, flips }, result: { kind: 'mismatch', index, pair, closed } };
}

/**
 * The voice peek: which cards show their picture for a moment (the face-down
 * ones). It is only a look: the state does not change and it is not a move.
 */
export function peek(s: MemoryState): number[] {
  return s.cards.flatMap((c, i) => (c.face === 'down' && !s.open.includes(i) ? [i] : []));
}

/** Where the matching card of `index` is (for tests and for the hint). */
export function partnerOf(s: MemoryState, index: number): number {
  const picture = s.cards[index]?.picture;
  return s.cards.findIndex((c, i) => i !== index && c.picture === picture);
}

// --- Two players ---------------------------------------------------------------------

export interface Turns {
  /** Whose turn it is. */
  turn: Player;
  /** Pairs found by each player. */
  pairs: [number, number];
}

export const otherPlayer = (p: Player): Player => (p === 0 ? 1 : 0);

export const newTurns = (starter: Player = 0): Turns => ({ turn: starter, pairs: [0, 0] });

/** Who has more pairs, or null on a tie (the view only makes that pile sparkle a little more). */
export function taller(t: Turns): Player | null {
  if (t.pairs[0] === t.pairs[1]) return null;
  return t.pairs[0] > t.pairs[1] ? 0 : 1;
}

/**
 * The starter of the round after one started by `starter`: the other one, so
 * both take the first turn in turn.
 */
export const nextStarter = otherPlayer;

function passTurn(t: Turns): Turns {
  return { ...t, turn: otherPlayer(t.turn) };
}

/**
 * `tap` for two players. The turn passes when the cards of a mismatch turn
 * back, whether by themselves (`settleTurns`) or because the tap came during
 * their pause; the tap that follows already belongs to the new player. A match
 * counts for the player who found it, who keeps the turn.
 */
export function tapTurns(s: MemoryState, t: Turns, index: number): { state: MemoryState; turns: Turns; result: TapResult; finder: Player } {
  const { state, result } = tap(s, index);
  const turns = result.closed.length ? passTurn(t) : t;
  const finder = turns.turn;
  if (result.kind !== 'match') return { state, turns, result, finder };
  const pairs: [number, number] = [turns.pairs[0], turns.pairs[1]];
  pairs[finder]++;
  return { state, turns: { ...turns, pairs }, result, finder };
}

/** `settle` for two players: if two cards turn back, the other player is next. */
export function settleTurns(s: MemoryState, t: Turns): { state: MemoryState; turns: Turns; closed: number[] } {
  const { state, closed } = settle(s);
  return { state, turns: closed.length ? passTurn(t) : t, closed };
}

// --- The pile chooser ------------------------------------------------------------

/** Width of a card in a pile of the chooser. */
export const PILE_CARD_WIDTH = 205;
/** What a pile takes on screen, fanned cards included, around its centre. */
export const PILE_SIZE = { w: 360, h: 360 };

/** Centres of the piles of the chooser: one row, centred, clear of every zone. */
export function pileSlots(count: number): Slot[] {
  const gap = Math.min(400, PLAY_AREA.w / count);
  const x0 = PLAY_AREA.x + PLAY_AREA.w / 2 - (gap * (count - 1)) / 2;
  return Array.from({ length: count }, (_, i) => ({ x: x0 + i * gap, y: 580 }));
}

export const pileBox = (slot: Slot): Box => ({ x: slot.x - PILE_SIZE.w / 2, y: slot.y - PILE_SIZE.h / 2, w: PILE_SIZE.w, h: PILE_SIZE.h });
