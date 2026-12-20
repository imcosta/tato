import { expect, test, type Page } from '@playwright/test';
import { DECKS, deckByKey, pairsFor } from '../src/content/memory';
import { activeScenes, tap, waitForGame } from './helpers';

interface Card {
  picture: string;
  face: 'down' | 'up' | 'matched';
  showing: boolean;
  x: number;
  y: number;
}

interface State {
  mode: 'choose' | 'play';
  deck: string | null;
  piles: Array<{ key: string; x: number; y: number }>;
  pilesButtonAt: { x: number; y: number; visible: boolean };
  playersButtonsAt: Array<{ x: number; y: number; visible: boolean; chosen: boolean }>;
  players: 1 | 2;
  turn: 0 | 1;
  starter: 0 | 1;
  pairsOf: [number, number];
  level: number;
  round: number;
  completed: number;
  pairs: number;
  matched: number;
  flips: number;
  finished: boolean;
  dealing: boolean;
  voicePeeks: number;
  hints: number;
  wiggles: number;
  cards: Card[];
}

/** Opens the memory door with a level chosen in the settings (and no microphone unless asked): the piles show. */
async function open(page: Page, level: number, microphone = false, query = ''): Promise<void> {
  await page.addInitScript((l) => localStorage.setItem('cat.settings', JSON.stringify({ memoryLevel: l })), level);
  await page.goto((microphone ? '/?scene=Memory' : '/?nomic&scene=Memory') + query);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Memory'));
  await expect.poll(async () => (await state(page)).piles.length, { timeout: 20_000 }).toBe(DECKS.length);
}

/** Touches the pile of a deck and waits for its first cards to be dealt. */
async function choose(page: Page, deck: string): Promise<void> {
  const pile = (await state(page)).piles.find((p) => p.key === deck)!;
  await tap(page, pile.x, pile.y);
  await expect.poll(async () => {
    const s = await state(page);
    return s.mode === 'play' && s.deck === deck && !s.dealing && s.cards.length > 0;
  }, { timeout: 20_000 }).toBe(true);
}

/** Opens the door and picks the things deck. */
async function enter(page: Page, level: number, microphone = false): Promise<void> {
  await open(page, level, microphone);
  await choose(page, 'things');
}

/** Touches one of the two big buttons of the chooser (1 = one face, 2 = two faces). */
async function selectPlayers(page: Page, players: 1 | 2): Promise<void> {
  const button = (await state(page)).playersButtonsAt[players - 1]!;
  await tap(page, button.x, button.y);
  await expect.poll(async () => (await state(page)).players).toBe(players);
}

async function buttonsShow(page: Page): Promise<void> {
  await expect.poll(async () => (await state(page)).playersButtonsAt.every((b) => b.visible), { timeout: 20_000 }).toBe(true);
}

/** Opens the door, switches to two players and picks a deck. */
async function enterTwo(page: Page, level: number, deck = 'things', query = ''): Promise<void> {
  await open(page, level, false, query);
  await buttonsShow(page);
  await selectPlayers(page, 2);
  await choose(page, deck);
}

function state(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Memory') as unknown as State & { play?: { matched: number; flips: number } };
    return {
      mode: s.mode,
      deck: s.deck,
      piles: s.piles,
      pilesButtonAt: s.pilesButtonAt,
      playersButtonsAt: s.playersButtonsAt,
      players: s.players,
      turn: s.turn,
      starter: s.starter,
      pairsOf: s.pairsOf,
      level: s.level,
      round: s.round,
      completed: s.completed,
      pairs: s.pairs,
      matched: s.play?.matched ?? 0,
      flips: s.play?.flips ?? 0,
      finished: s.finished,
      dealing: s.dealing,
      voicePeeks: s.voicePeeks,
      hints: s.hints,
      wiggles: s.wiggles,
      cards: s.cards ?? [],
    };
  });
}

async function tapCard(page: Page, i: number): Promise<void> {
  const c = (await state(page)).cards[i]!;
  await tap(page, c.x, c.y);
}

/** Finds every pair by reading the deck, with taps only. */
async function playRound(page: Page): Promise<void> {
  const cards = (await state(page)).cards;
  const done = new Set<number>();
  for (let i = 0; i < cards.length; i++) {
    if (done.has(i)) continue;
    const j = cards.findIndex((c, k) => k !== i && c.picture === cards[i]!.picture);
    await tapCard(page, i);
    await page.waitForTimeout(250);
    await tapCard(page, j);
    done.add(i).add(j);
    await expect.poll(async () => (await state(page)).cards[j]!.face).toBe('matched');
  }
}

test.describe('without microphone: it is all played with a finger', () => {
  test('finding every pair finishes the round, and the next round is dealt by itself and is bigger', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, 1);
    const first = await state(page);
    expect(first.level).toBe(1);
    expect(first.pairs).toBe(pairsFor(1, 0));
    expect(first.cards.every((c) => c.face === 'down' && !c.showing)).toBe(true);
    // Exactly two of each picture.
    const counts = new Map<string, number>();
    for (const c of first.cards) counts.set(c.picture, (counts.get(c.picture) ?? 0) + 1);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);

    await playRound(page);
    await expect.poll(async () => (await state(page)).finished).toBe(true);
    // The prize, and then the next round with nothing more to touch.
    await expect.poll(async () => (await state(page)).round, { timeout: 40_000 }).toBe(1);
    await expect.poll(async () => (await state(page)).dealing, { timeout: 10_000 }).toBe(false);
    const second = await state(page);
    expect(second.completed).toBe(1);
    expect(second.pairs).toBe(pairsFor(1, 1));
    expect(second.pairs).toBeGreaterThan(first.pairs);
    expect(second.matched).toBe(0);
    expect(second.cards.every((c) => c.face === 'down')).toBe(true);
    expect(await activeScenes(page)).toContain('Memory');
  });

  test('two different cards are not a mistake: they simply turn back and nothing is lost', async ({ page }) => {
    await enter(page, 2);
    const cards = (await state(page)).cards;
    const j = cards.findIndex((c) => c.picture !== cards[0]!.picture);
    await tapCard(page, 0);
    await page.waitForTimeout(250);
    await tapCard(page, j);
    await expect.poll(async () => (await state(page)).cards[j]!.showing).toBe(true);
    const during = await state(page);
    expect(during.cards[0]!.face).toBe('up');
    expect(during.cards[j]!.face).toBe('up');
    // After the calm pause both turn face down again by themselves.
    await expect
      .poll(async () => {
        const s = await state(page);
        return [s.cards[0]!.face, s.cards[j]!.face, s.cards[0]!.showing, s.cards[j]!.showing];
      }, { timeout: 10_000 })
      .toEqual(['down', 'down', false, false]);
    const after = await state(page);
    expect(after.matched).toBe(0);
    expect(after.finished).toBe(false);
    expect(after.round).toBe(0);
    expect(after.pairs).toBe(during.pairs);
    // And a pair still counts afterwards.
    const k = after.cards.findIndex((c, i) => i !== 0 && c.picture === after.cards[0]!.picture);
    await tapCard(page, 0);
    await page.waitForTimeout(250);
    await tapCard(page, k);
    await expect.poll(async () => (await state(page)).matched).toBe(1);
  });

  test('touching a card already matched only wiggles it', async ({ page }) => {
    await enter(page, 2);
    const cards = (await state(page)).cards;
    const k = cards.findIndex((c, i) => i !== 0 && c.picture === cards[0]!.picture);
    await tapCard(page, 0);
    await page.waitForTimeout(250);
    await tapCard(page, k);
    await expect.poll(async () => (await state(page)).matched).toBe(1);
    const before = await state(page);
    await tapCard(page, 0);
    await expect.poll(async () => (await state(page)).wiggles).toBe(1);
    const after = await state(page);
    expect(after.matched).toBe(1);
    expect(after.flips).toBe(before.flips);
    expect(after.cards.map((c) => c.face)).toEqual(before.cards.map((c) => c.face));
  });

  test('the hard level starts bigger than the easy one', async ({ page }) => {
    await enter(page, 3);
    const hard = await state(page);
    expect(hard.level).toBe(3);
    expect(hard.pairs).toBe(pairsFor(3, 0));
    expect(hard.pairs).toBeGreaterThan(pairsFor(1, 0));
    expect(hard.cards).toHaveLength(hard.pairs * 2);
  });

  test('after a while without touching, a card gives a soft hop and nothing is turned', async ({ page }) => {
    await enter(page, 2);
    await page.evaluate(() => {
      (window.__game.game.scene.getScene('Memory') as unknown as { msUntilHint: number }).msUntilHint = 1500;
    });
    await expect.poll(async () => (await state(page)).hints, { timeout: 15_000 }).toBeGreaterThan(0);
    const s = await state(page);
    expect(s.flips).toBe(0);
    expect(s.cards.every((c) => c.face === 'down')).toBe(true);
  });
});

test.describe('decks: the child picks the pile', () => {
  test('the door opens on the piles; a pile starts a round with only faces of that deck', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, 3);
    const first = await state(page);
    expect(first.mode).toBe('choose');
    expect(first.cards).toEqual([]);
    expect(first.pilesButtonAt.visible).toBe(false);
    expect(first.piles.map((p) => p.key)).toEqual(DECKS.map((d) => d.key));
    await choose(page, 'cats');
    const s = await state(page);
    const faces = new Set(deckByKey('cats')!.faces.map((f) => f.key));
    expect(s.cards.length).toBe(pairsFor(3, 0) * 2);
    expect(s.cards.every((c) => faces.has(c.picture))).toBe(true);
    expect(s.pilesButtonAt.visible).toBe(true);
  });

  test('the piles button goes back to the piles at any time, and another deck can be chosen', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, 2);
    await choose(page, 'vehicles');
    // Half a move: one card up. Going back loses nothing and says nothing.
    await tapCard(page, 0);
    await page.waitForTimeout(300);
    const button = (await state(page)).pilesButtonAt;
    await tap(page, button.x, button.y);
    await expect.poll(async () => (await state(page)).piles.length, { timeout: 10_000 }).toBe(DECKS.length);
    const back = await state(page);
    expect(back.mode).toBe('choose');
    expect(back.cards).toEqual([]);
    await choose(page, 'animals');
    const s = await state(page);
    const faces = new Set(deckByKey('animals')!.faces.map((f) => f.key));
    expect(s.cards.every((c) => faces.has(c.picture) && c.face === 'down')).toBe(true);
    // The same deck goes on round after round.
    await playRound(page);
    await expect.poll(async () => (await state(page)).round, { timeout: 40_000 }).toBe(1);
    await expect.poll(async () => (await state(page)).dealing, { timeout: 10_000 }).toBe(false);
    const next = await state(page);
    expect(next.deck).toBe('animals');
    expect(next.cards.every((c) => faces.has(c.picture))).toBe(true);
  });
});

test.describe('one or two players', () => {
  test('two big buttons on the piles choose one or two players, and the choice is remembered', async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, 2);
    await buttonsShow(page);
    const first = await state(page);
    // One player is chosen by default; both buttons are there, apart from each other and from the piles.
    expect(first.players).toBe(1);
    expect(first.playersButtonsAt.map((b) => b.chosen)).toEqual([true, false]);
    expect(Math.abs(first.playersButtonsAt[1]!.x - first.playersButtonsAt[0]!.x)).toBeGreaterThanOrEqual(140);
    // Touching them never picks a deck.
    await selectPlayers(page, 2);
    expect((await state(page)).mode).toBe('choose');
    expect((await state(page)).playersButtonsAt.map((b) => b.chosen)).toEqual([false, true]);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'test-results/memory-toggle.png' });
    // Touching the chosen one again changes nothing; the other one is still touchable.
    const again = (await state(page)).playersButtonsAt[1]!;
    await tap(page, again.x, again.y);
    await page.waitForTimeout(300);
    expect((await state(page)).players).toBe(2);
    await selectPlayers(page, 1);
    expect((await state(page)).playersButtonsAt.map((b) => b.chosen)).toEqual([true, false]);
    await selectPlayers(page, 2);
    // Remembered between visits: the scene starts again and still has two players.
    await page.evaluate(() => {
      window.__game.game.scene.getScene('Memory').scene.restart();
    });
    await expect.poll(async () => (await state(page)).piles.length, { timeout: 20_000 }).toBe(DECKS.length);
    expect((await state(page)).players).toBe(2);
    expect((await state(page)).playersButtonsAt.map((b) => b.chosen)).toEqual([false, true]);
    await choose(page, 'things');
    const s = await state(page);
    expect(s.players).toBe(2);
    expect(s.turn).toBe(0);
    expect(s.pairsOf).toEqual([0, 0]);
    // The buttons are gone while playing; the piles button is there.
    expect(s.playersButtonsAt.some((b) => b.visible)).toBe(false);
    expect(s.pilesButtonAt.visible).toBe(true);
    // Back to the piles and back to one player.
    await tap(page, s.pilesButtonAt.x, s.pilesButtonAt.y);
    await expect.poll(async () => (await state(page)).piles.length, { timeout: 10_000 }).toBe(DECKS.length);
    await buttonsShow(page);
    await selectPlayers(page, 1);
    await choose(page, 'things');
    expect((await state(page)).players).toBe(1);
  });

  test('with one player the turn never passes and every pair is the first one\'s', async ({ page }) => {
    await enter(page, 2);
    const cards = (await state(page)).cards;
    const j = cards.findIndex((c) => c.picture !== cards[0]!.picture);
    await tapCard(page, 0);
    await page.waitForTimeout(250);
    await tapCard(page, j);
    await expect.poll(async () => (await state(page)).cards[j]!.face, { timeout: 45_000 }).toBe('down');
    const s = await state(page);
    expect(s.players).toBe(1);
    expect(s.turn).toBe(0);
    expect(s.pairsOf).toEqual([0, 0]);
  });

  test('with two players a mismatch passes the turn and a pair keeps it; the pairs add up', async ({ page }) => {
    test.setTimeout(180_000);
    await enterTwo(page, 3);
    const total = (await state(page)).pairs;
    expect(total).toBe(pairsFor(3, 0));
    const pairOf = (cards: Card[], i: number): number => cards.findIndex((c, k) => k !== i && c.picture === cards[i]!.picture);
    const differentFrom = (cards: Card[], i: number): number => cards.findIndex((c) => c.face === 'down' && c.picture !== cards[i]!.picture);
    const find = async (a: number, b: number): Promise<void> => {
      await tapCard(page, a);
      await page.waitForTimeout(250);
      await tapCard(page, b);
    };
    let cards = (await state(page)).cards;
    expect((await state(page)).turn).toBe(0);
    // Player 0 misses: the turn passes only after the two cards turn back.
    const d = differentFrom(cards, 0);
    await find(0, d);
    await expect.poll(async () => (await state(page)).cards[d]!.showing).toBe(true);
    expect((await state(page)).turn).toBe(0);
    await expect.poll(async () => (await state(page)).turn, { timeout: 45_000 }).toBe(1);
    // The card finishes turning back a moment after the turn passes.
    await expect.poll(async () => (await state(page)).cards[0]!.showing, { timeout: 15_000 }).toBe(false);
    // Player 1 finds a pair and keeps the turn, then finds another.
    cards = (await state(page)).cards;
    const first = cards.findIndex((c) => c.face === 'down');
    await find(first, pairOf(cards, first));
    await expect.poll(async () => (await state(page)).pairsOf).toEqual([0, 1]);
    expect((await state(page)).turn).toBe(1);
    // Player 1 misses: the turn goes back to player 0, who finds a pair.
    cards = (await state(page)).cards;
    const down = cards.flatMap((c, i) => (c.face === 'down' ? [i] : []));
    const a = down[0]!;
    await find(a, differentFrom(cards, a));
    await expect.poll(async () => (await state(page)).turn, { timeout: 45_000 }).toBe(0);
    cards = (await state(page)).cards;
    const b = cards.findIndex((c) => c.face === 'down');
    await find(b, pairOf(cards, b));
    await expect.poll(async () => (await state(page)).pairsOf).toEqual([1, 1]);
    const s = await state(page);
    expect(s.turn).toBe(0);
    expect(s.pairsOf[0] + s.pairsOf[1]).toBe(s.matched);
    expect(s.matched).toBe(2);
    expect(s.finished).toBe(false);
    // Let the cards land on their piles and look at it.
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'test-results/memory-two.png' });
  });

  test('a finished two-player round gives the prize, and the other player starts the next one', async ({ page }) => {
    test.setTimeout(120_000);
    await enterTwo(page, 1);
    const first = await state(page);
    expect(first.turn).toBe(0);
    expect(first.starter).toBe(0);
    await playRound(page);
    await expect.poll(async () => (await state(page)).finished).toBe(true);
    const end = await state(page);
    // Nobody lost anything: every pair is somebody's.
    expect(end.pairsOf[0] + end.pairsOf[1]).toBe(end.pairs);
    // The prize, then the next round, with the other player to move.
    await expect.poll(async () => (await state(page)).round, { timeout: 60_000 }).toBe(1);
    await expect.poll(async () => (await state(page)).dealing, { timeout: 10_000 }).toBe(false);
    const second = await state(page);
    expect(second.completed).toBe(1);
    expect(second.players).toBe(2);
    expect(second.turn).toBe(1);
    expect(second.starter).toBe(1);
    expect(second.pairsOf).toEqual([0, 0]);
    expect(second.cards.every((c) => c.face === 'down')).toBe(true);
    expect(await activeScenes(page)).toContain('Memory');
  });
});

test('with microphone: when the child makes a sound the cards peek, and nothing changes', async ({ page }) => {
  await enter(page, 2, true);
  expect((await state(page)).voicePeeks).toBe(0);
  // While peeking, the pictures show for a moment...
  await expect.poll(async () => (await state(page)).voicePeeks, { timeout: 12_000 }).toBeGreaterThan(0);
  await expect.poll(async () => (await state(page)).cards.some((c) => c.showing), { timeout: 3_000 }).toBe(true);
  // ...and turn back by themselves: not a move, nothing found.
  await expect.poll(async () => (await state(page)).cards.every((c) => !c.showing), { timeout: 15_000 }).toBe(true);
  const s = await state(page);
  expect(s.flips).toBe(0);
  expect(s.matched).toBe(0);
  expect(s.cards.every((c) => c.face === 'down')).toBe(true);
});

// --- Tato shows what the voice does (D-57) ---------------------------------------------------------

interface Shown {
  shows: number;
  heard: number;
  pretending: boolean;
  /** True once a probe saw the effect while the show pretended a voice. */
  sawEffect: boolean;
  /** The real voice count of the microphone (a show must never raise it). */
  voiceCount: number;
}

/** Starts a probe in the page that notes if `effect` was true while the show pretended a voice. */
async function watchShow(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __saw: boolean };
    w.__saw = false;
    const s = window.__game.game.scene.getScene('Memory') as unknown as {
      mode: string;
      show: { pretending: boolean };
      cards: Array<{ showing: boolean }>;
      pileViews: Array<{ root: { y: number }; y: number }>;
      events: { on(e: string, f: () => void): void };
    };
    // Looked at in every frame, so a slow machine misses nothing.
    s.events.on('update', () => {
      if (!s.show?.pretending) return;
      // In play every face-down card peeks; on the chooser the piles hop.
      const seen = s.mode === 'play' ? s.cards.some((c) => c.showing) : s.pileViews.some((p) => p.root.y < p.y - 8);
      if (seen) w.__saw = true;
    });
  });
}

function shown(page: Page): Promise<Shown> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Memory') as unknown as { show: { shows: number; heard: number; pretending: boolean } };
    return { shows: s.show.shows, heard: s.show.heard, pretending: s.show.pretending, sawEffect: (window as unknown as { __saw: boolean }).__saw, voiceCount: window.__game.voice.count };
  });
}

/** What a real voice would call: the same listeners the microphone calls (nothing is counted by this). */
async function fakeVoice(page: Page): Promise<void> {
  await page.evaluate(() => {
    const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void>; voiceEnd: Set<(v?: unknown) => void> } }).listeners;
    listeners.voiceStart.forEach((l) => l());
  });
}

test('with ?voiceshow: on the chooser Tato shows the voice by himself and nothing is chosen or counted', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, 2, false, '&voiceshow');
  await watchShow(page);
  // After the first calm seconds a show happens by itself and the piles hop.
  await expect.poll(async () => (await shown(page)).shows, { timeout: 30_000 }).toBe(1);
  await expect.poll(async () => (await shown(page)).sawEffect, { timeout: 5_000 }).toBe(true);
  const after = await state(page);
  expect(after.mode).toBe('choose');
  expect(after.voicePeeks).toBe(0);
  expect((await shown(page)).voiceCount).toBe(0);
  expect(after.piles.length).toBe(DECKS.length);
  // A real voice makes the waves of "I hear you" appear, and it is counted as a voice peek.
  await expect.poll(async () => (await shown(page)).pretending, { timeout: 5_000 }).toBe(false);
  const heard = (await shown(page)).heard;
  await fakeVoice(page);
  expect((await shown(page)).heard).toBe(heard + 1);
  expect((await state(page)).voicePeeks).toBe(1);
});

test('with ?voiceshow: in a two-player game the show peeks the cards and leaves the turn and the pairs alone', async ({ page }) => {
  test.setTimeout(60_000);
  await enterTwo(page, 2, 'things', '&voiceshow');
  await watchShow(page);
  const before = await state(page);
  await expect.poll(async () => (await shown(page)).shows, { timeout: 30_000 }).toBe(1);
  await expect.poll(async () => (await shown(page)).sawEffect, { timeout: 5_000 }).toBe(true);
  // The cards turn back by themselves: nothing was moved.
  await expect.poll(async () => (await state(page)).cards.every((c) => !c.showing), { timeout: 10_000 }).toBe(true);
  const after = await state(page);
  expect(after.turn).toBe(before.turn);
  expect(after.pairsOf).toEqual([0, 0]);
  expect(after.flips).toBe(0);
  expect(after.matched).toBe(0);
  expect(after.voicePeeks).toBe(0);
  expect(after.cards.every((c) => c.face === 'down')).toBe(true);
  expect((await shown(page)).voiceCount).toBe(0);
  // A real voice draws waves on the cards.
  await expect.poll(async () => (await shown(page)).pretending, { timeout: 5_000 }).toBe(false);
  const heard = (await shown(page)).heard;
  await fakeVoice(page);
  expect((await shown(page)).heard).toBe(heard + 1);
  await page.screenshot({ path: 'test-results/memory-voice-heard.png' });
  // And the game goes on: a tap still turns a card.
  const card = after.cards[0]!;
  await expect.poll(async () => (await state(page)).dealing).toBe(false);
  await expect.poll(async () => (await state(page)).cards.every((c) => !c.showing), { timeout: 10_000 }).toBe(true);
  await tap(page, card.x, card.y);
  await expect.poll(async () => (await state(page)).flips).toBe(1);
});
