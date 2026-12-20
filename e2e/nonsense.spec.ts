import { expect, test, type Page } from '@playwright/test';
import { toPage, waitForGame, tap } from './helpers';

interface ThingState {
  id: string;
  x: number;
  y: number;
}

interface SceneState {
  playing: boolean;
  turns: number;
  round: number;
  lastEffect: string | null;
  things: ThingState[];
  cat: { x: number; y: number };
}

async function enter(page: Page, scene: string): Promise<void> {
  await page.goto(`/?nomic&scene=${scene}`);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction((key) => window.__game.game.scene.isActive(key), scene);
}

function state(page: Page): Promise<SceneState> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Nonsense') as unknown as {
      playing: boolean;
      turns: number;
      round: number;
      lastEffect: string | null;
      things: Array<{ id: string; height: number; body: { x: number; y: number; scale: number } }>;
      catActor: { body: { x: number; y: number } };
    };
    return {
      playing: s.playing,
      turns: s.turns,
      round: s.round,
      lastEffect: s.lastEffect,
      // Center of each thing, where a finger would grab it.
      things: s.things.map((t) => ({ id: t.id, x: t.body.x, y: t.body.y - t.height / 2 })),
      cat: { x: s.catActor.body.x, y: s.catActor.body.y - 180 },
    };
  });
}

/** Drags with the finger (a mouse here) from one point of the canvas to another. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const a = await toPage(page, from.x, from.y);
  const b = await toPage(page, to.x, to.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
}

/** Waits until the things have popped in and nothing is playing. */
async function settled(page: Page): Promise<SceneState> {
  await expect.poll(async () => (await state(page)).playing, { timeout: 20_000 }).toBe(false);
  await page.waitForTimeout(800);
  return state(page);
}

test('dragging one thing onto another plays an effect, and then play goes on', async ({ page }) => {
  await enter(page, 'Nonsense');
  let s = await settled(page);
  expect(s.things.length).toBe(5);

  // Two floor things next to each other; dropping "near" is enough, so aim a bit off.
  const [a, b] = s.things;
  await drag(page, a!, { x: b!.x + 60, y: b!.y - 50 });
  await expect.poll(async () => (await state(page)).playing, { timeout: 5000 }).toBe(true);
  expect((await state(page)).lastEffect).not.toBeNull();

  s = await settled(page);
  expect(s.turns).toBe(1);
  // Everything went back home: the dragged thing is where it was.
  expect(s.things[0]!.id).toBe(a!.id);
  expect(Math.abs(s.things[0]!.x - a!.x)).toBeLessThan(2);
  expect(Math.abs(s.things[0]!.y - a!.y)).toBeLessThan(2);

  // And it can go on: a second one, this time onto the cat.
  const c = s.things[2]!;
  await drag(page, c, s.cat);
  await expect.poll(async () => (await state(page)).playing, { timeout: 5000 }).toBe(true);
  s = await settled(page);
  expect(s.turns).toBe(2);
});

test('dropping far from everything is not an error: the thing just goes back', async ({ page }) => {
  await enter(page, 'Nonsense');
  const s = await settled(page);
  const a = s.things[0]!;
  await drag(page, a, { x: a.x + 10, y: 300 });
  await page.waitForTimeout(1200);
  const after = await state(page);
  expect(after.turns).toBe(0);
  expect(after.playing).toBe(false);
  expect(Math.abs(after.things[0]!.y - a.y)).toBeLessThan(2);
});

test('after a few turns the things change', async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page, 'Nonsense');
  let s = await settled(page);
  const first = s.things.map((t) => t.id).sort();
  for (let i = 0; i < 4; i++) {
    const [a, b] = s.things;
    await drag(page, a!, b!);
    await expect.poll(async () => (await state(page)).turns, { timeout: 20_000 }).toBe(i + 1);
    s = await settled(page);
  }
  expect(s.round).toBe(2);
  expect(s.things.map((t) => t.id).sort()).not.toEqual(first);
});

test('the prize is a short nonsense surprise that works on another scene and cleans up', async ({ page }) => {
  await enter(page, 'House');
  await page.waitForTimeout(2000);
  const before = await page.evaluate(() => window.__game.game.scene.getScene('House')!.children.length);
  await page.evaluate(async () => {
    // The same module instance the game uses (Vite serves it by path).
    const path = '/src/game/prize.ts';
    const prize = (await import(/* @vite-ignore */ path)) as { givePrize: (s: unknown, done: () => void) => void };
    const w = window as unknown as { prizeDone: number };
    const scene = window.__game.game.scene.getScene('House')!;
    const start = performance.now();
    w.prizeDone = 0;
    prize.givePrize(scene, () => (w.prizeDone = performance.now() - start));
  });
  // While it plays there are more things on screen.
  const during = await page.evaluate(() => window.__game.game.scene.getScene('House')!.children.length);
  expect(during).toBeGreaterThan(before);
  await page.waitForFunction(() => (window as unknown as { prizeDone: number }).prizeDone > 0, undefined, { timeout: 20_000 });
  // About two seconds on a real device. Software rendering stretches it a lot
  // and unevenly, so here it only has to end in reasonable time.
  const ms = await page.evaluate(() => (window as unknown as { prizeDone: number }).prizeDone);
  expect(ms).toBeLessThan(12_000);
  const after = await page.evaluate(() => window.__game.game.scene.getScene('House')!.children.length);
  expect(after).toBe(before);
});

test('with a microphone: a voice with everything still makes the things jump', async ({ page }) => {
  await page.goto('/?scene=Nonsense');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Nonsense'));
  // The simulated microphone says something every few seconds.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const s = window.__game.game.scene.getScene('Nonsense') as unknown as {
            things: Array<{ home: { y: number }; body: { y: number } }>;
          };
          return Math.max(...s.things.map((t) => t.home.y - t.body.y));
        }),
      { timeout: 15_000, intervals: [50] },
    )
    .toBeGreaterThan(50);
});

// --- What the voice does, shown and never asked for (D-57) ------------------------

interface ShowReading {
  shows: number;
  heard: number;
  pretending: boolean;
  /** Voices the session counted (a show must never add to it). */
  voices: number;
  playing: boolean;
  turns: number;
  round: number;
  altitude: number;
  /** How far up the highest thing is above its place. */
  lift: number;
  /** The yellow arcs of the waves that exist right now. */
  arcs: number;
}

function reading(page: Page): Promise<ShowReading> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Nonsense') as unknown as {
      show: { shows: number; heard: number; pretending: boolean };
      playing: boolean;
      turns: number;
      round: number;
      cat: { altitude: number };
      things: Array<{ home: { y: number }; body: { y: number } }>;
      children: { list: Array<{ type: string }> };
    };
    return {
      shows: s.show.shows,
      heard: s.show.heard,
      pretending: s.show.pretending,
      voices: window.__game.voice.count,
      playing: s.playing,
      turns: s.turns,
      round: s.round,
      altitude: s.cat.altitude,
      lift: Math.max(0, ...s.things.map((t) => t.home.y - t.body.y)),
      arcs: s.children.list.filter((c) => c.type === 'Arc').length,
    };
  });
}

/**
 * Records, on every frame, the highest the cat flew while a show lasted and the most any thing jumped
 * (a poll from the test could miss a short moment on a busy machine).
 */
async function watchShow(page: Page): Promise<void> {
  await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Nonsense') as unknown as {
      show: { pretending: boolean };
      cat: { altitude: number };
      things: Array<{ home: { y: number }; body: { y: number } }>;
      events: { on(event: string, fn: () => void): void };
    };
    const seen = { altitude: 0, lift: 0 };
    (window as unknown as { seen: typeof seen }).seen = seen;
    s.events.on('update', () => {
      if (s.show.pretending) seen.altitude = Math.max(seen.altitude, s.cat.altitude);
      seen.lift = Math.max(seen.lift, ...s.things.map((t) => t.home.y - t.body.y));
    });
  });
}

test.describe('Tato shows what the voice does', () => {
  // A show comes after a few calm seconds of the game's own clock, which runs slow on a busy machine.
  test.describe.configure({ timeout: 90_000 });

  test('by himself, he talks and flies, then everything jumps, and no turn nor voice is counted', async ({ page }) => {
    await page.goto('/?nomic&voiceshow&scene=Nonsense');
    await waitForGame(page);
    await tap(page, 960, 600);
    await page.waitForFunction(() => window.__game.game.scene.isActive('Nonsense'));
    await watchShow(page);
    const before = await reading(page);
    expect(before).toMatchObject({ shows: 0, voices: 0, turns: 0, round: 1 });
    await page.waitForFunction(() => (window.__game.game.scene.getScene('Nonsense') as unknown as { show: { pretending: boolean } }).show.pretending, undefined, {
      polling: 'raf',
      timeout: 45_000,
    });
    const during = await reading(page);
    expect(during).toMatchObject({ shows: 1, voices: 0, playing: false });
    expect(during.arcs).toBeGreaterThanOrEqual(before.arcs + 3);
    await page.screenshot({ path: 'test-results/voice-show-nonsense.png' });
    await expect.poll(async () => (await reading(page)).pretending, { timeout: 30_000 }).toBe(false);
    // The cat flew while the pretended voice lasted, and when it ended the things jumped, as after a real voice.
    await page.waitForFunction(() => (window as unknown as { seen: { lift: number } }).seen.lift > 50, undefined, { timeout: 30_000 });
    expect(await page.evaluate(() => (window as unknown as { seen: { altitude: number } }).seen.altitude)).toBeGreaterThan(60);
    await expect.poll(async () => (await reading(page)).lift, { timeout: 30_000 }).toBe(0);
    // He is still coming down when the pretended voice ends.
    await expect.poll(async () => (await reading(page)).altitude, { timeout: 15_000 }).toBe(0);
    expect(await reading(page)).toMatchObject({ heard: 0, voices: 0, turns: 0, round: 1, playing: false, altitude: 0 });
  });

  test('a real voice draws its waves at the cat', async ({ page }) => {
    await page.goto('/?scene=Nonsense');
    await waitForGame(page);
    await tap(page, 960, 600);
    await page.waitForFunction(() => window.__game.game.scene.isActive('Nonsense'));
    await expect.poll(async () => (await reading(page)).heard, { timeout: 15_000 }).toBeGreaterThan(0);
    expect((await reading(page)).shows).toBe(0);
  });
});
