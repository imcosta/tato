import { expect, test, type Page } from '@playwright/test';
import { GAGS, rowStep } from '../src/content/match';
import { tap, toPage, waitForGame } from './helpers';

interface Item {
  side: 'a' | 'b';
  pair: number;
  picture: string;
  x: number;
  y: number;
  joined: boolean;
  locked: boolean;
  glow: boolean;
  chosen: boolean;
}

interface State {
  round: number;
  completed: number;
  phase: 'play' | 'prize';
  joins: number;
  wrongs: number;
  gag: string | null;
  gagLog: string[];
  catDoubts: number;
  wiggles: number;
  dragging: boolean;
  ropes: number;
  pairCount: number;
  items: Item[];
}

/** Opens the door (no microphone), with some settings, and waits for the round to be laid out. */
async function open(page: Page, settings: Record<string, unknown> = {}, query = ''): Promise<void> {
  await page.addInitScript((s) => localStorage.setItem('cat.settings', JSON.stringify(s)), settings);
  await page.goto(`/?nomic&scene=Match${query}`);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Match'));
  await expect.poll(async () => (await state(page)).items.length, { timeout: 20_000 }).toBeGreaterThan(0);
  await settled(page);
}

function state(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Match') as unknown as Omit<State, 'items' | 'pairCount'> & { itemsAt?: Item[]; pairs?: unknown[] };
    return {
      round: s.round,
      completed: s.completed,
      phase: s.phase,
      joins: s.joins,
      wrongs: s.wrongs,
      gag: s.gag,
      gagLog: [...s.gagLog],
      catDoubts: s.catDoubts,
      wiggles: s.wiggles,
      dragging: s.dragging,
      ropes: s.ropes,
      pairCount: s.pairs?.length ?? 0,
      items: s.itemsAt ?? [],
    };
  });
}

/** Waits until no picture is busy (the pop-in and every animation are over). */
async function settled(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      const s = await state(page);
      return s.phase === 'play' && s.gag === null && s.items.length > 0 && s.items.every((i) => !i.locked);
    }, { timeout: 20_000 })
    .toBe(true);
  await page.waitForTimeout(450); // the pictures pop in over a third of a second
}

const left = (s: State, pair: number): Item => s.items.find((i) => i.side === 'a' && i.pair === pair)!;
const right = (s: State, pair: number): Item => s.items.find((i) => i.side === 'b' && i.pair === pair)!;

/** Puts a finger on a point and drags to another, in steps; `hold` leaves the finger down at the end. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, hold = false): Promise<void> {
  const a = await toPage(page, from.x, from.y);
  const b = await toPage(page, to.x, to.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(a.x + ((b.x - a.x) * i) / 8, a.y + ((b.y - a.y) * i) / 8);
  if (!hold) await page.mouse.up();
}

/** Joins a pair the right way, by dragging, and waits for its animation to end. */
async function joinPair(page: Page, pair: number): Promise<void> {
  const s = await state(page);
  await drag(page, left(s, pair), right(s, pair));
  await expect.poll(async () => right(await state(page), pair).joined).toBe(true);
  await expect.poll(async () => (await state(page)).items.every((i) => !i.locked), { timeout: 15_000 }).toBe(true);
}

test.describe('Match (Unir)', () => {
  test('a fresh round has two columns of big pictures, mixed up', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    const s = await state(page);
    expect(s.pairCount).toBe(3);
    expect(s.items.length).toBe(6);
    expect(s.items.filter((i) => i.side === 'a').length).toBe(3);
    expect(s.items.filter((i) => i.side === 'b').length).toBe(3);
    // Nothing is joined, nobody glows, and no picture sits right next to its own mate.
    expect(s.joins).toBe(0);
    expect(s.items.some((i) => i.joined || i.glow)).toBe(false);
    for (const item of s.items.filter((i) => i.side === 'a')) {
      const same = s.items.find((i) => i.side === 'b' && i.y === item.y)!;
      expect(same.pair).not.toBe(item.pair);
    }
    await page.screenshot({ path: 'test-results/match-fresh.png' });
  });

  test('joining every right pair by dragging ends the round, gives the prize and starts the next', async ({ page }) => {
    test.setTimeout(180_000);
    await open(page);
    let s = await state(page);
    const first = s.items.map((i) => i.picture).sort();
    await joinPair(page, 0);
    s = await state(page);
    expect(s.joins).toBe(1);
    expect(s.ropes).toBe(1);
    expect(s.wrongs).toBe(0);
    await joinPair(page, 1);
    // The last one: look at the round as it ends.
    s = await state(page);
    await drag(page, left(s, 2), right(s, 2));
    await expect.poll(async () => (await state(page)).joins, { timeout: 15_000 }).toBe(3);
    await page.screenshot({ path: 'test-results/match-done.png' });
    // The prize, then the next round: four pairs this time, other ones.
    await expect.poll(async () => (await state(page)).round, { timeout: 90_000, intervals: [500] }).toBe(1);
    await expect.poll(async () => (await state(page)).items.length, { timeout: 20_000 }).toBe(8);
    s = await state(page);
    expect(s.completed).toBe(1);
    expect(s.joins).toBe(0);
    expect(s.ropes).toBe(0);
    expect(s.pairCount).toBe(4);
    const second = s.items.map((i) => i.picture);
    expect(second.filter((p) => first.includes(p))).toEqual([]);
    await settled(page);
    // And it can be finished too.
    for (let pair = 0; pair < 4; pair++) await joinPair(page, pair);
    await expect.poll(async () => (await state(page)).round, { timeout: 90_000, intervals: [500] }).toBe(2);
    await expect.poll(async () => (await state(page)).items.length, { timeout: 20_000 }).toBe(10);
  });

  test('a wrong join changes nothing for good: a gag, the cat doubts, then everything is free again', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    let s = await state(page);
    const before = s.items;
    await drag(page, left(s, 0), right(s, 1));
    await expect.poll(async () => (await state(page)).wrongs).toBe(1);
    await page.waitForTimeout(650);
    s = await state(page);
    expect(s.gag).not.toBeNull();
    expect(s.catDoubts).toBe(1);
    expect(s.joins).toBe(0);
    expect(left(s, 0).locked && right(s, 1).locked).toBe(true);
    // The other pictures stay free during the gag.
    expect(left(s, 2).locked).toBe(false);
    await page.screenshot({ path: 'test-results/match-wrong.png' });
    await settled(page);
    s = await state(page);
    expect(s.gag).toBeNull();
    expect(s.joins).toBe(0);
    expect(s.ropes).toBe(0);
    expect(s.items).toEqual(before);
    // And the real pair still joins.
    await joinPair(page, 0);
    expect((await state(page)).joins).toBe(1);
  });

  test('wrong joins are ridiculous in several ways, one after another', async ({ page }) => {
    test.setTimeout(150_000);
    await open(page);
    for (let n = 0; n < GAGS.length; n++) {
      const s = await state(page);
      // Pair 0's left with pair 1's right: no pair names a gag for these, so they come in turn.
      await drag(page, left(s, 0), right(s, 1));
      await expect.poll(async () => (await state(page)).wrongs).toBe(n + 1);
      await page.waitForTimeout(500);
      const name = (await state(page)).gag;
      expect(name).not.toBeNull();
      await page.screenshot({ path: `test-results/match-gag-${name}.png` });
      await settled(page);
    }
    const s = await state(page);
    expect(new Set(s.gagLog).size).toBeGreaterThanOrEqual(3);
    expect(s.catDoubts).toBe(GAGS.length);
    expect(s.joins).toBe(0);
  });

  test('touching one picture and then one of the other column joins them too', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    let s = await state(page);
    await tap(page, left(s, 1).x, left(s, 1).y);
    await expect.poll(async () => left(await state(page), 1).chosen).toBe(true);
    // Touching the same one again lets go of it.
    await tap(page, left(s, 1).x, left(s, 1).y);
    await expect.poll(async () => left(await state(page), 1).chosen).toBe(false);
    await tap(page, left(s, 1).x, left(s, 1).y);
    await expect.poll(async () => left(await state(page), 1).chosen).toBe(true);
    await tap(page, right(s, 1).x, right(s, 1).y);
    await expect.poll(async () => (await state(page)).joins).toBe(1);
    s = await state(page);
    expect(left(s, 1).joined && right(s, 1).joined).toBe(true);
    expect(s.items.some((i) => i.chosen)).toBe(false);
    // Tapping a wrong one after choosing is a gag, not a join.
    await settled(page);
    s = await state(page);
    await tap(page, right(s, 0).x, right(s, 0).y);
    await tap(page, left(s, 2).x, left(s, 2).y);
    await expect.poll(async () => (await state(page)).wrongs).toBe(1);
    expect((await state(page)).joins).toBe(1);
  });

  test('letting go on nothing springs the rope back and nothing happens', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    let s = await state(page);
    // Held in the middle: the rope is out, the arrow follows the finger.
    await drag(page, left(s, 0), { x: 960, y: 600 }, true);
    await expect.poll(async () => (await state(page)).dragging).toBe(true);
    expect((await state(page)).ropes).toBe(1);
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/match-drag.png' });
    await page.mouse.up();
    await expect.poll(async () => (await state(page)).ropes, { timeout: 5_000 }).toBe(0);
    s = await state(page);
    expect(s.dragging).toBe(false);
    expect(s.wrongs).toBe(0);
    expect(s.joins).toBe(0);
    expect(s.catDoubts).toBe(0);
    expect(s.gag).toBeNull();
    expect(s.items.some((i) => i.joined || i.locked || i.chosen)).toBe(false);
    // The same on a picture of its own column: nothing.
    await drag(page, left(s, 0), left(s, 1));
    await expect.poll(async () => (await state(page)).ropes, { timeout: 5_000 }).toBe(0);
    expect((await state(page)).wrongs).toBe(0);
  });

  test('a touch on the background does nothing', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await tap(page, 960, 600);
    await tap(page, 300, 700);
    await page.waitForTimeout(300);
    const s = await state(page);
    expect(s.dragging || s.ropes > 0 || s.wrongs > 0 || s.joins > 0).toBe(false);
  });

  test('after two wrong joins on a picture its mate glows, unless setbacks are normal', async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, { setbacks: 'gentle' });
    let s = await state(page);
    for (let n = 1; n <= 2; n++) {
      expect(right(s, 0).glow).toBe(false);
      await drag(page, left(s, 0), right(s, 1));
      await expect.poll(async () => (await state(page)).wrongs).toBe(n);
      await settled(page);
      s = await state(page);
    }
    expect(right(s, 0).glow).toBe(true);
    expect(s.items.filter((i) => i.glow).length).toBe(1);
    await page.screenshot({ path: 'test-results/match-hint.png' });
    // Joining the pair puts the light out.
    await joinPair(page, 0);
    expect((await state(page)).items.some((i) => i.glow)).toBe(false);
  });

  test('with normal setbacks there is no glow', async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, { setbacks: 'normal' });
    let s = await state(page);
    for (let n = 1; n <= 3; n++) {
      await drag(page, left(s, 0), right(s, 1));
      await expect.poll(async () => (await state(page)).wrongs).toBe(n);
      await settled(page);
      s = await state(page);
    }
    expect(s.items.some((i) => i.glow)).toBe(false);
  });

  test('the voice makes the other column wiggle and it is never needed', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    const before = (await state(page)).wiggles;
    await page.evaluate(() => {
      const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners;
      listeners.voiceStart.forEach((l) => l());
    });
    await expect.poll(async () => (await state(page)).wiggles).toBe(before + 1);
    // The game plays on as usual.
    await settled(page);
    await joinPair(page, 0);
    expect((await state(page)).joins).toBe(1);
  });

  test('with ?voiceshow: Tato shows the voice by himself, nothing is counted and nothing changes', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page, {}, '&voiceshow');
    const before = await state(page);
    // The probe notes whether a picture of the right column was turned while the show pretended a voice.
    await page.evaluate(() => {
      const w = window as unknown as { __saw: boolean };
      w.__saw = false;
      const s = window.__game.game.scene.getScene('Match') as unknown as { show: { pretending: boolean }; items: Array<{ side: string; root: { angle: number } }> } & { events: { on(e: string, f: () => void): void } };
      // Looked at in every frame, so a slow machine misses nothing.
      s.events.on('update', () => {
        if (s.show.pretending && s.items.some((i) => i.side === 'b' && Math.abs(i.root.angle) > 1)) w.__saw = true;
      });
    });
    const shows = (): Promise<{ shows: number; heard: number; saw: boolean; voice: number }> =>
      page.evaluate(() => {
        const s = window.__game.game.scene.getScene('Match') as unknown as { show: { shows: number; heard: number } };
        return { shows: s.show.shows, heard: s.show.heard, saw: (window as unknown as { __saw: boolean }).__saw, voice: window.__game.voice.count };
      });
    await expect.poll(async () => (await shows()).shows, { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await shows()).saw, { timeout: 5_000 }).toBe(true);
    await page.screenshot({ path: 'test-results/match-voice-show.png' });
    await settled(page);
    const after = await state(page);
    expect(after.wiggles).toBe(0);
    expect((await shows()).voice).toBe(0);
    expect(after.joins).toBe(before.joins);
    expect(after.wrongs).toBe(0);
    expect(after.gag).toBeNull();
    expect(after.items.map((i) => [i.pair, i.x, i.y, i.joined, i.glow, i.chosen])).toEqual(before.items.map((i) => [i.pair, i.x, i.y, i.joined, i.glow, i.chosen]));
    // A real voice draws waves beside the column that wiggles, and it is counted.
    const heard = (await shows()).heard;
    await page.evaluate(() => {
      const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners;
      listeners.voiceStart.forEach((l) => l());
    });
    expect((await shows()).heard).toBe(heard + 1);
    await expect.poll(async () => (await state(page)).wiggles).toBe(1);
    await page.screenshot({ path: 'test-results/match-voice-heard.png' });
    // The game plays on as usual.
    await settled(page);
    await joinPair(page, 0);
    expect((await state(page)).joins).toBe(1);
  });

  test('five rows fit on the canvas', () => {
    expect(rowStep(5) * 4 + 184).toBeLessThan(1100);
  });
});
