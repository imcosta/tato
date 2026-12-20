import { describe, expect, it } from 'vitest';
import { CAT_SHEET } from '../src/art/cat';
import { FIND_RED_SHEET } from '../src/art/find-red';
import { MAZE_SHEET } from '../src/art/maze';
import { MEMORY_SHEET, pictureKey } from '../src/art/memory';
import { MEMORY_FACES_SHEET } from '../src/art/memory-faces';
import { PALETTE } from '../src/game/colors';
import { NONSENSE_SHEET } from '../src/art/nonsense';
import { toSvg } from '../src/art/svg';
import { TOYS_SHEET } from '../src/art/toys';
import {
  CANVAS,
  CAT_SEATS,
  CAT_ZONES,
  CHOOSER_ZONES,
  FORBIDDEN_ZONES,
  PILE_BASE_Y,
  PILE_STEP,
  PLAY_AREA_TWO,
  SIDE_COLUMNS,
  SIDE_X,
  BADGE_Y,
  ZONES_PLAYERS,
  layoutFor,
  newTurns,
  nextStarter,
  otherPlayer,
  settleTurns,
  taller,
  tapTurns,
  type Turns,
  GRIDS,
  DECKS,
  MIN_GROUPS,
  PLAY_AREA,
  deckByKey,
  groupCount,
  pileBox,
  pileSlots,
  LADDERS,
  PICTURES,
  ZONE_CAT,
  buildDeck,
  cardBox,
  contains,
  isDone,
  isWaiting,
  layoutGrid,
  newGame,
  overlaps,
  pairsFor,
  partnerOf,
  peek,
  pickPictures,
  seededRandom,
  settle,
  tap,
  visibleArea,
  type Box,
  type MemoryLevel,
  type MemoryState,
} from '../src/content/memory';

const LEVELS: MemoryLevel[] = [1, 2, 3];
const ALL_SIZES = [...new Set(Object.values(LADDERS).flat())];
const groupOf = (key: string): string => PICTURES.find((p) => p.key === key)!.group;
const SOURCES = { ...NONSENSE_SHEET, ...MAZE_SHEET, ...TOYS_SHEET, ...FIND_RED_SHEET, ...MEMORY_FACES_SHEET };

/** A game with a known deck: A B A B (pairs at 0-2 and 1-3). */
const small = (): MemoryState => newGame(['a', 'b', 'a', 'b']);

describe('decks', () => {
  it('there are several decks, each with its own key and three sample faces of its own', () => {
    expect(DECKS.map((d) => d.key)).toEqual(['things', 'cats', 'vehicles', 'animals']);
    for (const d of DECKS) {
      expect(new Set(d.sample).size).toBe(3);
      for (const k of d.sample) expect(d.faces.some((f) => f.key === k), `${d.key}: ${k}`).toBe(true);
      expect(deckByKey(d.key)).toBe(d);
    }
  });

  it.each(DECKS.map((d) => [d.key, d] as const))('%s has enough different groups for the biggest round', (_key, deck) => {
    expect(MIN_GROUPS).toBe(10);
    expect(groupCount(deck)).toBeGreaterThanOrEqual(MIN_GROUPS);
    expect(new Set(deck.faces.map((f) => f.key)).size).toBe(deck.faces.length);
  });

  it('every face is a drawing that exists, and the memory sheet has a sharp copy of it', () => {
    for (const p of PICTURES) {
      expect(SOURCES[p.key], p.key).toBeDefined();
      const d = MEMORY_SHEET[pictureKey(p.key)]!;
      expect(d, p.key).toBeDefined();
      expect(Math.max(d.width, d.height) * (d.sharpness ?? 1), p.key).toBeGreaterThanOrEqual(259);
    }
  });

  it('no face is a thing to find (those change colour with the adult setting)', () => {
    for (const p of PICTURES) expect(p.key.startsWith('red-'), p.key).toBe(false);
  });

  it('the new faces never use the hero red', () => {
    for (const [key, d] of Object.entries(MEMORY_FACES_SHEET)) expect(toSvg(d).toLowerCase(), key).not.toContain(PALETTE.red);
  });

  it('a face has the same group in every deck it is in', () => {
    for (const p of DECKS.flatMap((d) => d.faces)) expect(groupOf(p.key), p.key).toBe(p.group);
  });

  it('look-alikes share a group, so they never meet in a round', () => {
    expect(groupOf('thing-ball')).toBe(groupOf('goal-yarn'));
    expect(groupOf('goal-ball')).toBe(groupOf('toy-ball'));
    expect(groupOf('thing-fish')).toBe(groupOf('goal-fish'));
    expect(groupOf('toy-cube-blue')).toBe(groupOf('toy-cube-yellow'));
    expect(groupOf('tree-green')).toBe(groupOf('pine'));
    expect(groupOf('toy-can')).toBe(groupOf('bucket'));
  });

  it.each(DECKS.map((d) => [d.key, d] as const))('a round of %s never has two faces of the same group, for many seeds and every size', (_key, deck) => {
    for (let seed = 0; seed < 200; seed++) {
      for (const n of ALL_SIZES) {
        const chosen = pickPictures(n, seededRandom(seed), [], deck.faces);
        expect(chosen).toHaveLength(n);
        expect(new Set(chosen.map(groupOf)).size).toBe(n);
        for (const k of chosen) expect(deck.faces.some((f) => f.key === k)).toBe(true);
      }
    }
  });

  it('the next round avoids the pictures of the last one when it can', () => {
    for (const deck of DECKS) {
      for (let seed = 0; seed < 50; seed++) {
        const first = pickPictures(4, seededRandom(seed), [], deck.faces);
        const second = pickPictures(4, seededRandom(seed + 1000), first, deck.faces);
        expect(second.filter((k) => first.includes(k))).toEqual([]);
      }
    }
  });

  it('rounds differ: many seeds give many different sets', () => {
    const sets = new Set(Array.from({ length: 40 }, (_, s) => pickPictures(4, seededRandom(s)).sort().join()));
    expect(sets.size).toBeGreaterThan(30);
  });
});

describe('chooser', () => {
  it('the piles fit in a row, inside the play area and clear of every zone', () => {
    const slots = pileSlots(DECKS.length);
    const boxes = slots.map(pileBox);
    for (const b of boxes) {
      expect(contains(PLAY_AREA, b)).toBe(true);
      for (const z of FORBIDDEN_ZONES) expect(overlaps(z, b)).toBe(false);
    }
    for (let i = 1; i < boxes.length; i++) expect(overlaps(boxes[i - 1]!, boxes[i]!)).toBe(false);
  });
});

describe('deck', () => {
  it('has exactly two cards of each picture', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (const n of ALL_SIZES) {
        const pictures = pickPictures(n, seededRandom(seed));
        const deck = buildDeck(pictures, seededRandom(seed));
        expect(deck).toHaveLength(n * 2);
        for (const p of pictures) expect(deck.filter((k) => k === p)).toHaveLength(2);
      }
    }
  });

  it('is reproducible with a seed', () => {
    const make = (seed: number): string[] => {
      const random = seededRandom(seed);
      return buildDeck(pickPictures(8, random), random);
    };
    expect(make(42)).toEqual(make(42));
    expect(make(42)).not.toEqual(make(43));
  });

  it('is shuffled: the pairs are not always side by side', () => {
    const random = seededRandom(7);
    let together = 0;
    for (let i = 0; i < 100; i++) {
      const deck = buildDeck(['a', 'b', 'c', 'd', 'e', 'f'], random);
      if (deck[0] === deck[1]) together++;
    }
    expect(together).toBeLessThan(40);
  });
});

describe('rounds per level', () => {
  it('every ladder size has a grid with exactly one card per cell', () => {
    for (const n of ALL_SIZES) expect(GRIDS[n]!.cols * GRIDS[n]!.rows).toBe(n * 2);
  });

  it('sizes never shrink within a level and then stay at the top', () => {
    for (const level of LEVELS) {
      const sizes = Array.from({ length: 10 }, (_, r) => pairsFor(level, r));
      for (let r = 1; r < sizes.length; r++) expect(sizes[r]).toBeGreaterThanOrEqual(sizes[r - 1]!);
      expect(sizes[1]).toBeGreaterThan(sizes[0]!);
      const top = LADDERS[level].at(-1)!;
      expect(sizes.slice(LADDERS[level].length)).toEqual(Array(10 - LADDERS[level].length).fill(top));
    }
  });

  it('a harder level starts bigger and goes further', () => {
    expect(pairsFor(1, 0)).toBeLessThan(pairsFor(2, 0));
    expect(pairsFor(2, 0)).toBeLessThan(pairsFor(3, 0));
    expect(pairsFor(1, 99)).toBeLessThan(pairsFor(2, 99));
    expect(pairsFor(2, 99)).toBeLessThan(pairsFor(3, 99));
    expect(pairsFor(1, 0)).toBe(2);
    expect(pairsFor(3, 99)).toBe(10);
  });
});

describe('layout', () => {
  const screens: Array<[number, number]> = [
    [1920, 1200],
    [2400, 1080],
    [1600, 1200],
  ];

  it.each(screens)('every size fits on a %ix%i screen, clear of the house button, the clock and the cat', (w, h) => {
    const visible = visibleArea(w, h);
    expect(contains(visible, CANVAS)).toBe(true);
    for (const n of ALL_SIZES) {
      const layout = layoutGrid(n);
      expect(layout.slots).toHaveLength(n * 2);
      for (const s of layout.slots) {
        const box = cardBox(s, layout);
        expect(contains(visible, box), `${n} pairs`).toBe(true);
        // Inside the 4:3 band too, so it never hugs a screen edge.
        expect(box.x).toBeGreaterThanOrEqual(160);
        expect(box.x + box.w).toBeLessThanOrEqual(1760);
        for (const z of FORBIDDEN_ZONES) expect(overlaps(z, box), `${n} pairs over a zone`).toBe(false);
      }
    }
  });

  it('cards never overlap and are centred', () => {
    for (const n of ALL_SIZES) {
      const layout = layoutGrid(n);
      const boxes = layout.slots.map((s) => cardBox(s, layout));
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(overlaps(boxes[i]!, boxes[j]!)).toBe(false);
      const xs = layout.slots.map((s) => s.x);
      const ys = layout.slots.map((s) => s.y);
      expect(Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - 960)).toBeLessThan(1);
      expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - 600)).toBeLessThan(1);
    }
  });

  it('cards are comfortable: at least 200 px for the easy sizes, and never under 140', () => {
    for (const n of ALL_SIZES) {
      const layout = layoutGrid(n);
      expect(layout.cardWidth, `${n} pairs`).toBeGreaterThanOrEqual(n <= 6 ? 200 : 140);
      expect(layout.cardHeight).toBeGreaterThan(layout.cardWidth);
    }
  });

  it('smaller rounds never have smaller cards', () => {
    const widths = [...ALL_SIZES].sort((a, b) => a - b).map((n) => layoutGrid(n).cardWidth);
    for (let i = 1; i < widths.length; i++) expect(widths[i]).toBeLessThanOrEqual(widths[i - 1]!);
  });

  it('the cat zone is where the little cat sits', () => {
    expect(ZONE_CAT).toEqual({ x: 0, y: 900, w: 340, h: 300 });
  });
});

describe('the game', () => {
  it('starts all face down', () => {
    const s = small();
    expect(s.cards.every((c) => c.face === 'down')).toBe(true);
    expect(s.matched).toBe(0);
  });

  it('a match keeps both up for good', () => {
    let s = small();
    let r = tap(s, 0);
    expect(r.result.kind).toBe('flip');
    s = r.state;
    r = tap(s, 2);
    expect(r.result.kind).toBe('match');
    s = r.state;
    expect(s.cards[0]!.face).toBe('matched');
    expect(s.cards[2]!.face).toBe('matched');
    expect(s.matched).toBe(1);
    expect(s.open).toEqual([]);
    expect(isDone(s)).toBe(false);
  });

  it('a mismatch leaves both up until settle, then both are down again and nothing is lost', () => {
    let s = tap(small(), 0).state;
    const r = tap(s, 1);
    expect(r.result.kind).toBe('mismatch');
    s = r.state;
    expect(isWaiting(s)).toBe(true);
    expect(s.cards[0]!.face).toBe('up');
    expect(s.cards[1]!.face).toBe('up');
    const settled = settle(s);
    expect(settled.closed.sort()).toEqual([0, 1]);
    expect(settled.state.cards.every((c) => c.face === 'down')).toBe(true);
    expect(settled.state.matched).toBe(0);
  });

  it('a tap during the pause on another card turns the two back and counts as the next move', () => {
    let s = tap(tap(small(), 0).state, 1).state;
    const r = tap(s, 2);
    expect(r.result.closed.sort()).toEqual([0, 1]);
    expect(r.result.kind).toBe('flip');
    s = r.state;
    expect(s.cards.map((c) => c.face)).toEqual(['down', 'down', 'up', 'down']);
    expect(s.open).toEqual([2]);
  });

  it('a tap during the pause on one of the two only turns them back', () => {
    const s = tap(tap(small(), 0).state, 1).state;
    const r = tap(s, 1);
    expect(r.result.kind).toBe('none');
    expect(r.result.closed.sort()).toEqual([0, 1]);
    expect(r.state.cards.every((c) => c.face === 'down')).toBe(true);
  });

  it('tapping a matched card is a neutral wiggle; tapping the open card does nothing', () => {
    let s = tap(tap(small(), 0).state, 2).state;
    expect(tap(s, 0).result.kind).toBe('wiggle');
    expect(tap(s, 0).state).toBe(s);
    s = tap(s, 1).state;
    expect(tap(s, 1).result.kind).toBe('none');
    expect(tap(s, 1).state).toBe(s);
  });

  it('finishing every pair ends the round', () => {
    let s = small();
    for (const i of [0, 2, 1]) s = tap(s, i).state;
    const r = tap(s, 3);
    expect(r.result.kind).toBe('match');
    expect(r.result.kind === 'match' && r.result.done).toBe(true);
    expect(isDone(r.state)).toBe(true);
  });

  it('peek shows the face-down cards and changes nothing', () => {
    const s = tap(small(), 0).state;
    const before = JSON.stringify(s);
    expect(peek(s)).toEqual([1, 2, 3]);
    expect(JSON.stringify(s)).toBe(before);
    // Not during a mismatch either: the two open cards are not peeked.
    const waiting = tap(s, 1).state;
    expect(peek(waiting)).toEqual([2, 3]);
    expect(waiting.flips).toBe(2);
  });

  it('a whole random game played by reading the deck ends with every pair', () => {
    for (let seed = 0; seed < 20; seed++) {
      const random = seededRandom(seed);
      let s = newGame(buildDeck(pickPictures(10, random), random));
      for (let i = 0; i < s.cards.length; i++) {
        if (s.cards[i]!.face !== 'down') continue;
        s = tap(s, i).state;
        s = tap(s, partnerOf(s, i)).state;
      }
      expect(isDone(s)).toBe(true);
      expect(s.flips).toBe(20);
    }
  });
});

describe('two players', () => {
  /** A deck with a known order: A B A B C D C D (pairs at 0-2, 1-3, 4-6, 5-7). */
  const duo = (): { s: MemoryState; t: Turns } => ({ s: newGame(['a', 'b', 'a', 'b', 'c', 'd', 'c', 'd']), t: newTurns() });

  it('starts with the starter, and nobody has a pair', () => {
    expect(newTurns()).toEqual({ turn: 0, pairs: [0, 0] });
    expect(newTurns(1)).toEqual({ turn: 1, pairs: [0, 0] });
  });

  it('a pair keeps the turn and counts for its finder', () => {
    let { s, t } = duo();
    for (const i of [0, 2]) ({ state: s, turns: t } = tapTurns(s, t, i));
    expect(t).toEqual({ turn: 0, pairs: [1, 0] });
    for (const i of [1, 3]) ({ state: s, turns: t } = tapTurns(s, t, i));
    expect(t).toEqual({ turn: 0, pairs: [2, 0] });
  });

  it('a mismatch keeps the turn while the cards are up and passes it once they turn back', () => {
    let { s, t } = duo();
    for (const i of [0, 1]) ({ state: s, turns: t } = tapTurns(s, t, i));
    expect(isWaiting(s)).toBe(true);
    expect(t.turn).toBe(0);
    const settled = settleTurns(s, t);
    expect(settled.closed).toEqual([0, 1]);
    expect(settled.turns).toEqual({ turn: 1, pairs: [0, 0] });
    // Settling again with nothing to turn back changes nothing.
    expect(settleTurns(settled.state, settled.turns).turns).toEqual({ turn: 1, pairs: [0, 0] });
  });

  it('a tap during the pause turns the cards back, passes the turn, and the new move is the other player\'s', () => {
    let { s, t } = duo();
    for (const i of [0, 1]) ({ state: s, turns: t } = tapTurns(s, t, i));
    // Player 1 now turns card 4 (the pause is cut short).
    const r = tapTurns(s, t, 4);
    expect(r.result.closed).toEqual([0, 1]);
    expect(r.turns.turn).toBe(1);
    // ...and the pair the other player finds next is theirs.
    const second = tapTurns(r.state, r.turns, 6);
    expect(second.result.kind).toBe('match');
    expect(second.finder).toBe(1);
    expect(second.turns).toEqual({ turn: 1, pairs: [0, 1] });
  });

  it('a tap on one of the two cards of a mismatch only turns them back (and still passes the turn)', () => {
    let { s, t } = duo();
    for (const i of [0, 1]) ({ state: s, turns: t } = tapTurns(s, t, i));
    const r = tapTurns(s, t, 1);
    expect(r.result.kind).toBe('none');
    expect(r.turns.turn).toBe(1);
  });

  it('a tap on a card already found, or on one already up, does not pass the turn', () => {
    let { s, t } = duo();
    for (const i of [0, 2]) ({ state: s, turns: t } = tapTurns(s, t, i));
    expect(tapTurns(s, t, 0).turns).toEqual(t);
    ({ state: s, turns: t } = tapTurns(s, t, 1));
    expect(tapTurns(s, t, 1).turns).toEqual(t);
  });

  it('the pairs of the two players always add up to the pairs found, over a whole random game', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const random = seededRandom(seed);
      let s = newGame(buildDeck(pickPictures(6, random), random));
      let t = newTurns();
      let passes = 0;
      for (let guard = 0; guard < 500 && !isDone(s); guard++) {
        // A mix of lucky and unlucky moves.
        const down = s.cards.flatMap((c, i) => (c.face === 'down' ? [i] : []));
        const first = down[Math.floor(random() * down.length)]!;
        const r1 = tapTurns(s, t, first);
        s = r1.state;
        t = r1.turns;
        const open = s.open[0]!;
        const lucky = random() < 0.4;
        const rest = s.cards.flatMap((c, i) => (c.face === 'down' && i !== open ? [i] : []));
        const second = lucky ? partnerOf(s, open) : rest[Math.floor(random() * rest.length)]!;
        const before = t.turn;
        const r2 = tapTurns(s, t, second);
        s = r2.state;
        t = r2.turns;
        if (isWaiting(s)) {
          const settled = settleTurns(s, t);
          s = settled.state;
          t = settled.turns;
          if (t.turn !== before) passes++;
        }
        expect(t.pairs[0] + t.pairs[1]).toBe(s.matched);
      }
      expect(isDone(s)).toBe(true);
      expect(t.pairs[0] + t.pairs[1]).toBe(6);
      expect(passes).toBeGreaterThanOrEqual(0);
    }
  });

  it('the other player starts the next round, and the first one starts the one after', () => {
    expect(otherPlayer(0)).toBe(1);
    expect(otherPlayer(1)).toBe(0);
    expect(nextStarter(0)).toBe(1);
    expect(nextStarter(nextStarter(0))).toBe(0);
  });

  it('knows who has more pairs, and a tie is nobody', () => {
    expect(taller({ turn: 0, pairs: [3, 1] })).toBe(0);
    expect(taller({ turn: 0, pairs: [1, 3] })).toBe(1);
    expect(taller({ turn: 1, pairs: [2, 2] })).toBeNull();
  });
});

describe('the one- or two-player button and the sides', () => {
  const touchables = [...CHOOSER_ZONES];

  it('the two buttons are at least 140 px, side by side, clear of the home button, the clock, the cat, the button back and the piles', () => {
    expect(ZONES_PLAYERS).toHaveLength(2);
    for (const z of ZONES_PLAYERS) {
      expect(z.w).toBeGreaterThanOrEqual(140);
      expect(z.h).toBeGreaterThanOrEqual(140);
      expect(contains(CANVAS, z)).toBe(true);
      for (const other of touchables) if (other !== z) expect(overlaps(other, z)).toBe(false);
      for (const slot of pileSlots(DECKS.length)) expect(overlaps(pileBox(slot), z)).toBe(false);
    }
    // One face on the left, two on the right, centred as a pair.
    expect(ZONES_PLAYERS[0].x).toBeLessThan(ZONES_PLAYERS[1].x);
    expect((ZONES_PLAYERS[0].x + ZONES_PLAYERS[1].x + ZONES_PLAYERS[1].w) / 2).toBe(960);
  });

  it.each([1, 2, 3, 4, 5, 6])('the piles do not overlap the buttons however many decks there are (%i)', (n) => {
    for (const slot of pileSlots(n)) for (const z of ZONES_PLAYERS) expect(overlaps(pileBox(slot), z)).toBe(false);
  });

  it('with two players every size still fits, clear of the zones and of both side columns', () => {
    for (const n of ALL_SIZES) {
      const layout = layoutFor(n, 2);
      expect(layout.slots).toHaveLength(n * 2);
      for (const s of layout.slots) {
        const box = cardBox(s, layout);
        expect(contains(PLAY_AREA_TWO, box), `${n} pairs`).toBe(true);
        for (const z of [...FORBIDDEN_ZONES, ...SIDE_COLUMNS]) expect(overlaps(z, box), `${n} pairs over a zone`).toBe(false);
      }
      expect(layout.cardWidth, `${n} pairs`).toBeGreaterThanOrEqual(n <= 6 ? 200 : 140);
    }
  });

  it('with one player the layout is the same as ever', () => {
    for (const n of ALL_SIZES) expect(layoutFor(n, 1)).toEqual(layoutGrid(n));
  });

  it('each side keeps its face, its pile and (when it is its turn) the cat inside its own column, clear of the home button and the clock', () => {
    for (const side of [0, 1] as const) {
      const column = SIDE_COLUMNS[side];
      expect(contains(CANVAS, column)).toBe(true);
      for (const z of [...FORBIDDEN_ZONES].filter((z) => z === FORBIDDEN_ZONES[0] || z === FORBIDDEN_ZONES[1])) expect(overlaps(z, column)).toBe(false);
      // The face (170 px, a little bigger when lit), the pile at its tallest (20 cards) and the cat's seat.
      const face: Box = { x: SIDE_X[side] - 105, y: BADGE_Y - 105, w: 210, h: 210 };
      const pile: Box = { x: SIDE_X[side] - 62, y: PILE_BASE_Y - 19 * PILE_STEP - 62, w: 124, h: 19 * PILE_STEP + 124 };
      expect(contains(column, face)).toBe(true);
      expect(contains(column, pile)).toBe(true);
      expect(overlaps(face, pile)).toBe(false);
      if (side === 1) {
        expect(contains(column, CAT_ZONES[1])).toBe(true);
        expect(overlaps(pile, CAT_ZONES[1])).toBe(false);
      }
    }
    expect(CAT_SEATS[0]).toEqual({ x: 150, y: 1150 });
    expect(overlaps(CAT_ZONES[1], FORBIDDEN_ZONES[3]!)).toBe(false);
  });
});

describe('drawings', () => {
  it.each(Object.entries({ ...MEMORY_SHEET, ...MEMORY_FACES_SHEET }))('%s does not repeat attributes in a tag', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
  });

  it('has the door icon, 300×300, and no shared dark outline', () => {
    expect(MEMORY_SHEET['icon-memory']).toMatchObject({ width: 300, height: 300 });
    for (const [key, d] of Object.entries(MEMORY_SHEET)) expect(toSvg(d), key).not.toMatch(/#3d405b|#2b2d42/i);
  });

  it('has the two buttons to choose one or two players (at least 140 px), the two side faces, and no text', () => {
    for (const key of ['memory-players-1', 'memory-players-2']) {
      expect(MEMORY_SHEET[key]!.width).toBeGreaterThanOrEqual(140);
      expect(toSvg(MEMORY_SHEET[key]!)).not.toMatch(/<text/);
    }
    for (const key of ['memory-badge-0', 'memory-badge-1']) expect(MEMORY_SHEET[key]).toBeDefined();
  });

  it('uses no key of another sheet', () => {
    const others = new Set(Object.keys({ ...CAT_SHEET, ...NONSENSE_SHEET, ...MAZE_SHEET, ...TOYS_SHEET, ...FIND_RED_SHEET, ...MEMORY_FACES_SHEET }));
    for (const key of Object.keys(MEMORY_SHEET)) expect(others.has(key), key).toBe(false);
    // The sources of the new faces are never loaded, but keep them apart too.
    for (const key of Object.keys(MEMORY_FACES_SHEET)) expect(key.startsWith('mem-'), key).toBe(true);
  });
});

describe('the memoryLevel setting', () => {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Pick<Storage, 'getItem' | 'setItem'> }).localStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
  };

  it('is medium by default, and is kept between 1 and 3', async () => {
    const { readSettings, saveSettings } = await import('../src/data/settings');
    store.clear();
    expect(readSettings().memoryLevel).toBe(2);
    expect(saveSettings({ memoryLevel: 3 }).memoryLevel).toBe(3);
    expect(readSettings().memoryLevel).toBe(3);
    expect(saveSettings({ memoryLevel: 7 }).memoryLevel).toBe(3);
    expect(saveSettings({ memoryLevel: 0 }).memoryLevel).toBe(1);
    store.set('cat.settings', JSON.stringify({ memoryLevel: 'x' }));
    expect(readSettings().memoryLevel).toBe(2);
  });
});
