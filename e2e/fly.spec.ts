import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

type Setbacks = 'none' | 'gentle' | 'normal';

interface State {
  level: number;
  phase: string;
  y: number;
  vy: number;
  distance: number;
  taps: number;
  voiceFlaps: number;
  bumps: number;
  totalBumps: number;
  rewinds: number;
  checkpoint: number;
  stars: number;
  fish: number;
  collected: number;
  completed: number;
  hints: number;
  prizing: boolean;
  gap: { x: number; y: number; gap: number } | null;
}

interface Level {
  items: Array<{ id: number; x: number; y: number }>;
  checkpoints: Array<{ x: number; y: number }>;
  gates: Array<{ x: number; y: number; gap: number }>;
}

interface FlyScene {
  state: State;
  level: Level;
  run: { tatoX: number };
  skipTo(distance: number, y?: number): void;
}

/** Opens the scene from the first screen, with the setbacks the test wants (set before the page loads). */
async function enter(page: Page, url: string, setbacks?: Setbacks): Promise<void> {
  if (setbacks) await page.addInitScript((value) => localStorage.setItem('cat.settings', JSON.stringify({ setbacks: value })), setbacks);
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Fly'));
}

function read(page: Page): Promise<State> {
  return page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as FlyScene).state);
}

/** Moves the world on (as if it had been flown) and keeps Tato where it says. */
function skip(page: Page, distance: number, y?: number): Promise<void> {
  return page.evaluate(([d, h]) => (window.__game.game.scene.getScene('Fly') as unknown as FlyScene).skipTo(d!, h), [distance, y] as const);
}

function level(page: Page): Promise<Level> {
  return page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as FlyScene).level);
}

/** A child's finger: flaps when Tato would peak under the middle of the next gap. */
async function fly(page: Page): Promise<State> {
  const s = await read(page);
  if (s.phase === 'ready' || s.phase === 'fly') {
    const aim = Math.min(880, Math.max(260, s.gap ? s.gap.y : 560));
    const peak = s.vy < 0 ? s.y - (s.vy * s.vy) / (2 * 850) : s.y;
    if (s.phase === 'ready' || peak > aim + 10) await tap(page, 960 + 400, 700);
  }
  return s;
}

test.describe('without a microphone: everything is played with a finger', () => {
  test('nothing moves until the first touch, and then the world goes by itself', async ({ page }) => {
    await enter(page, '/?nomic&scene=Fly');
    const first = await read(page);
    expect(first.phase).toBe('ready');
    await page.waitForTimeout(2500);
    const waited = await read(page);
    expect(waited.distance).toBe(0);
    expect(waited.phase).toBe('ready');
    expect(waited.taps).toBe(0);
    await tap(page, 1300, 700);
    await expect.poll(async () => (await read(page)).distance, { timeout: 8000 }).toBeGreaterThan(200);
    expect((await read(page)).phase).toBe('fly');
  });

  test('a touch on the home button or the clock is not a flap', async ({ page }) => {
    await enter(page, '/?nomic&scene=Fly');
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('Fly');
      scene.input.emit('pointerdown', { worldX: 100, worldY: 100 });
      scene.input.emit('pointerdown', { worldX: 1820, worldY: 100 });
    });
    const state = await read(page);
    expect(state.taps).toBe(0);
    expect(state.phase).toBe('ready');
  });

  test('after a few quiet seconds a hand shows where to touch', async ({ page }) => {
    await enter(page, '/?nomic&scene=Fly');
    await expect.poll(async () => (await read(page)).hints, { timeout: 12_000 }).toBeGreaterThan(0);
  });

  test('with taps only the first level is finished and the next one starts', async ({ page }) => {
    test.setTimeout(280_000);
    await enter(page, '/?nomic&scene=Fly', 'gentle');
    expect((await read(page)).level).toBe(0);
    await expect
      .poll(
        async () => {
          await fly(page);
          return (await read(page)).completed;
        },
        { timeout: 240_000, intervals: [40] },
      )
      .toBe(1);
    // The next level waits for the first touch, from its start.
    await expect.poll(async () => (await read(page)).level, { timeout: 20_000 }).toBe(1);
    await expect.poll(async () => (await read(page)).phase, { timeout: 10_000 }).toBe('ready');
    const next = await read(page);
    expect(next.distance).toBe(0);
    expect(next.stars + next.fish).toBe(0);
  });

  test("with 'normal' a bump sends Tato back to the last checkpoint and keeps what he collected", async ({ page }) => {
    await enter(page, '/?nomic&scene=Fly', 'normal');
    const data = await level(page);
    const item = data.items[0]!;
    const checkpoint = data.checkpoints[0]!;
    // Pick up the first star, passing through it.
    await skip(page, item.x - 560 - 30, item.y);
    await expect.poll(async () => (await read(page)).collected, { timeout: 5000 }).toBeGreaterThanOrEqual(1);
    const collected = (await read(page)).collected;
    // Fly through the first checkpoint ring.
    await skip(page, checkpoint.x - 560 + 60, checkpoint.y);
    await expect.poll(async () => (await read(page)).checkpoint, { timeout: 5000 }).toBeGreaterThanOrEqual(0);
    // And now touch the ground: with 'normal' that is a bump.
    await skip(page, checkpoint.x - 560 + 1500, 960);
    await expect.poll(async () => (await read(page)).rewinds, { timeout: 5000 }).toBe(1);
    // A quick swirl and he is waiting before the ring, with everything he had.
    await expect.poll(async () => (await read(page)).phase, { timeout: 25_000 }).toBe('ready');
    const back = await read(page);
    expect(back.distance).toBeLessThan(checkpoint.x - 560);
    expect(back.distance).toBeGreaterThan(checkpoint.x - 560 - 1500);
    expect(back.collected).toBe(collected);
    expect(back.completed).toBe(0);
  });

  test("with 'none' nothing sends him back", async ({ page }) => {
    await enter(page, '/?nomic&scene=Fly', 'none');
    const data = await level(page);
    const checkpoint = data.checkpoints[0]!;
    await skip(page, checkpoint.x - 560 + 60, checkpoint.y);
    await expect.poll(async () => (await read(page)).checkpoint, { timeout: 5000 }).toBeGreaterThanOrEqual(0);
    // The ground three times, and a column.
    for (let i = 0; i < 3; i++) {
      await skip(page, checkpoint.x - 560 + 200 + i * 40, 965);
      await page.waitForTimeout(300);
    }
    const gate = data.gates.find((g) => g.x > checkpoint.x + 300)!;
    await skip(page, gate.x - 560 - 30, gate.y + gate.gap / 2 + 70);
    await page.waitForTimeout(800);
    const state = await read(page);
    expect(state.rewinds).toBe(0);
    expect(state.phase).toBe('fly');
    expect(state.distance).toBeGreaterThan(checkpoint.x - 560);
  });
});

test('with a microphone: the voice lifts Tato without a single touch', async ({ page }) => {
  await enter(page, '/?scene=Fly', 'none');
  await page.evaluate(() => {
    const w = window as unknown as { minY: number };
    w.minY = 9999;
    const scene = window.__game.game.scene.getScene('Fly') as unknown as FlyScene;
    setInterval(() => (w.minY = Math.min(w.minY, scene.state.y)), 16);
  });
  // The first "voice" of the simulated audio starts the flight and flaps.
  await expect.poll(async () => (await read(page)).voiceFlaps, { timeout: 12_000, intervals: [50] }).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  const state = await read(page);
  const minY = await page.evaluate(() => (window as unknown as { minY: number }).minY);
  // Never a touch, and he went up from where he started (560), the way a voice that lasts holds him.
  expect(state.taps).toBe(0);
  expect(state.distance).toBeGreaterThan(0);
  expect(minY).toBeLessThan(560 - 50);
});

test('screenshots of the flight for a look (test-results/fly-*.png)', async ({ page }) => {
  test.setTimeout(120_000);
  await enter(page, '/?nomic&scene=Fly', 'gentle');
  const shot = (name: string) => page.screenshot({ path: `test-results/fly-${name}.png` });
  await page.waitForTimeout(600);
  await shot('start');
  const data = await level(page);
  // Early in the level, flying.
  await skip(page, data.gates[3]!.x - 560 - 300, data.gates[3]!.y);
  await page.waitForTimeout(300);
  await shot('early');
  // A bump (gentle): Tato spins.
  await skip(page, data.gates[4]!.x - 560 - 10, data.gates[4]!.y + data.gates[4]!.gap / 2 + 60);
  await page.waitForTimeout(250);
  await shot('bump');
  // A later level, with things that move.
  await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Fly') as unknown as { startLevel(i: number): void };
    s.startLevel(3);
  });
  const later = await level(page);
  await skip(page, later.gates[5]!.x - 560 - 500, later.gates[5]!.y);
  await page.waitForTimeout(400);
  await shot('later');
  // The goal (of that level).
  await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Fly') as unknown as FlyScene & { level: { stopDistance: number } };
    s.skipTo(s.level.stopDistance - 700, 600);
  });
  await expect.poll(async () => (await read(page)).phase, { timeout: 20_000 }).toBe('won');
  await shot('goal');
});

test('a touch on a balloon in the way pops it, and is not a flap; the wind shows where it blows', async ({ page }) => {
  test.setTimeout(60_000);
  await enter(page, '/?nomic&scene=Fly', 'none');
  type Hazards = Array<{ kind: string; x: number; y: number; gone: boolean }>;
  const scene = (): Promise<{ hazards: Hazards; popped: number; taps: number; winds: Array<{ x0: number; x1: number; push: number }> }> =>
    page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as { state: never }).state);
  await page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as { startLevel(i: number): void }).startLevel(1));
  const world = await page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as { level: { hazards: Array<{ kind: string; x: number; y: number }> } }).level.hazards);
  const index = world.findIndex((h) => h.kind === 'party');
  expect(index).toBeGreaterThanOrEqual(0);
  // Put it ahead on the screen, flying level with it.
  await skip(page, world[index]!.x - 1500, world[index]!.y);
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/fly-party.png' });
  const before = await scene();
  const at = before.hazards[index]!;
  // It comes towards Tato while the touch travels: aim a little ahead of it.
  await tap(page, at.x - 30, at.y);
  await expect.poll(async () => (await scene()).popped).toBe(1);
  const after = await scene();
  expect(after.hazards[index]!.gone).toBe(true);
  expect(after.taps).toBe(before.taps);

  // A level with wind: the streaks cross the air.
  await page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as { startLevel(i: number): void }).startLevel(4));
  const winds = (await scene()).winds;
  expect(winds.length).toBeGreaterThan(0);
  await skip(page, winds[0]!.x0 - 900, 500);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/fly-wind.png' });
});

interface ShowScene {
  show: { shows: number; heard: number; pretending: boolean; showNow(): void };
  state: Record<string, number | string>;
  calmForShow(): boolean;
}

test.describe('Tato shows what the voice does (D-57)', () => {
  test('while he waits for the first touch Tato sings and rises, and the run is not touched', async ({ page }) => {
    test.setTimeout(240_000);
    await enter(page, '/?nomic&voiceshow&scene=Fly', 'normal');
    await page.evaluate(() => {
      const w = window as unknown as { seen: { samples: number; lift: number } };
      w.seen = { samples: 0, lift: 0 };
      const scene = window.__game.game.scene.getScene('Fly') as unknown as ShowScene;
      setInterval(() => {
        if (!scene.show.pretending) return;
        w.seen.samples++;
        w.seen.lift = Math.max(w.seen.lift, scene.state.showLift as number);
      }, 16);
    });
    const shows = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).show.shows);
    await expect.poll(shows, { timeout: 180_000, intervals: [100] }).toBe(1);
    await expect.poll(async () => page.evaluate(() => (window as unknown as { seen: { samples: number } }).seen.samples), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/fly-show.png' });
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).show.pretending), { timeout: 30_000 }).toBe(false);
    const seen = await page.evaluate(() => (window as unknown as { seen: { lift: number } }).seen);
    expect(seen.lift).toBeGreaterThan(40);
    // Nothing started, nothing was counted, nothing bumped; it is still waiting for a touch.
    const s = await read(page);
    expect(s.phase).toBe('ready');
    expect(s.distance).toBe(0);
    expect(s.taps).toBe(0);
    expect(s.voiceFlaps).toBe(0);
    expect(s.totalBumps).toBe(0);
    expect(s.y).toBe(560);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
    // A touch starts the flight as ever.
    await tap(page, 1300, 700);
    await expect.poll(async () => (await read(page)).phase, { timeout: 10_000 }).toBe('fly');
  });

  test('in flight a show waits for open air: never near a gate, and never lifts the run itself', async ({ page }) => {
    test.setTimeout(120_000);
    // With 'none' the ground is not a bump, so nobody flapping cannot add one to the count.
    await enter(page, '/?nomic&voiceshow&scene=Fly', 'none');
    const calm = (): Promise<boolean> => page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).calmForShow());
    expect(await calm()).toBe(true);
    await tap(page, 1300, 700);
    await expect.poll(async () => (await read(page)).phase, { timeout: 10_000 }).toBe('fly');
    // A gate close ahead: not calm.
    const data = await level(page);
    await skip(page, data.gates[2]!.x - 560 - 500, data.gates[2]!.y);
    expect(await calm()).toBe(false);
    // The run is not told about a show: a show asked for in flight leaves the body alone.
    await skip(page, 100, 560);
    const before = await read(page);
    await page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).show.showNow());
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).show.pretending), { timeout: 30_000 }).toBe(false);
    const after = await read(page);
    expect(after.voiceFlaps).toBe(before.voiceFlaps);
    expect(after.taps).toBe(before.taps);
    expect(after.totalBumps).toBe(before.totalBumps);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
  });

  test('a real voice start draws the waves at Tato', async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&voiceshow&scene=Fly', 'none');
    const heard = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Fly') as unknown as ShowScene).show.heard);
    expect(await heard()).toBe(0);
    await page.evaluate(() => {
      const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners;
      listeners.voiceStart.forEach((l) => l());
    });
    await expect.poll(heard).toBe(1);
  });
});
