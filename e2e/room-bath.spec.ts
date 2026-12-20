import { expect, test, type Page } from '@playwright/test';
import { tap, toPage, waitForGame } from './helpers';

// The bath: dirt that shows on Tato, the soap, the tub, rubbing, foam, bubbles, and the end of the bath.

const CAT = { x: 700, y: 820 };
const SHOTS = process.env.SHOT_DIR ?? 'test-results';

interface BathReading {
  phase: string;
  rubbedPx: number;
  foamCount: number;
  dirtCount: number;
  dirtOpacity: number;
  bubbleCount: number;
  poppedCount: number;
  tubVisible: boolean;
  soapAt: { x: number; y: number };
  holder: string | null;
  dirty: boolean;
  happened: string[];
  awake: boolean;
}

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=SleepingCat');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat') && (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bath?: unknown } }).features.bath !== undefined);
}

function read(page: Page): Promise<BathReading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      features: { bath: Omit<BathReading, 'holder' | 'dirty' | 'happened' | 'awake'> };
      room: { holder: string | null; state: { dirty: boolean }; awake(): boolean };
      happened: string[];
    };
    const b = scene.features.bath;
    return {
      phase: b.phase,
      rubbedPx: b.rubbedPx,
      foamCount: b.foamCount,
      dirtCount: b.dirtCount,
      dirtOpacity: b.dirtOpacity,
      bubbleCount: b.bubbleCount,
      poppedCount: b.poppedCount,
      tubVisible: b.tubVisible,
      soapAt: b.soapAt,
      holder: scene.room.holder,
      dirty: scene.room.state.dirty,
      happened: [...scene.happened],
      awake: scene.room.awake(),
    };
  });
}

async function wakeUp(page: Page): Promise<void> {
  await tap(page, CAT.x, CAT.y);
  await expect.poll(async () => (await read(page)).awake).toBe(true);
  // Wait for him to land.
  await page.waitForFunction(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { cat: { altitude: number } }).cat.altitude === 0, undefined, { timeout: 15_000 });
}

/** Tells the room that things happened (the others do it in the game). */
function did(page: Page, what: string, times = 1): Promise<void> {
  return page.evaluate(
    ([w, n]) => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { did(what: string): void } };
      for (let i = 0; i < (n as number); i++) scene.room.did(w as string);
    },
    [what, times] as const,
  );
}

function shot(page: Page, name: string): Promise<unknown> {
  return page.screenshot({ path: `${SHOTS}/bath-${name}.png` });
}

/** Rubs over Tato with a finger: up and down strokes. */
async function rub(page: Page, strokes: number, until?: () => Promise<boolean>): Promise<void> {
  const top = await toPage(page, 640, 560);
  const bottom = await toPage(page, 760, 900);
  await page.mouse.move(top.x, top.y);
  await page.mouse.down();
  for (let i = 0; i < strokes; i++) {
    const to = i % 2 === 0 ? bottom : top;
    await page.mouse.move(to.x, to.y, { steps: 14 });
    if (until && (await until())) break;
  }
  await page.mouse.up();
}

async function startBath(page: Page): Promise<void> {
  const { soapAt } = await read(page);
  await tap(page, soapAt.x, soapAt.y);
  await expect.poll(async () => (await read(page)).phase, { timeout: 20_000 }).toBe('rubbing');
}

test.describe('the bath', () => {
  test.describe.configure({ timeout: 90_000 });

  test('after a few meals and toys dirt shows on him, and the room knows', async ({ page }) => {
    await enter(page);
    await wakeUp(page);
    expect(await read(page)).toMatchObject({ dirty: false, dirtCount: 0 });
    // Three things are never enough (it takes 4 to 6).
    await did(page, 'fed', 3);
    expect(await read(page)).toMatchObject({ dirty: false, dirtCount: 0 });
    await did(page, 'fed', 3);
    await expect.poll(async () => (await read(page)).dirty).toBe(true);
    await expect.poll(async () => (await read(page)).dirtOpacity, { timeout: 10_000 }).toBeGreaterThan(0.9);
    const now = await read(page);
    expect(now.dirtCount).toBeGreaterThanOrEqual(3);
    expect(now.dirtCount).toBeLessThanOrEqual(4);
    await shot(page, 'dirty');
  });

  test('the soap starts a bath: tub, foam where he is rubbed, bubbles, and he comes out clean', async ({ page }) => {
    await enter(page);
    await wakeUp(page);
    await did(page, 'fed', 6);
    await expect.poll(async () => (await read(page)).dirtOpacity, { timeout: 10_000 }).toBeGreaterThan(0.9);
    await shot(page, '1-soap-and-dirt');

    await startBath(page);
    const bathing = await read(page);
    expect(bathing).toMatchObject({ holder: 'bath', tubVisible: true, foamCount: 0 });
    await shot(page, '2-tub');

    // Rub him, a few strokes: the foam grows, the dirt fades.
    await rub(page, 2);
    const half = await read(page);
    expect(half.foamCount).toBeGreaterThan(5);
    expect(half.rubbedPx).toBeGreaterThan(500);
    expect(half.dirtOpacity).toBeLessThan(bathing.dirtOpacity);
    await shot(page, '3-foam');

    // A few more strokes end the bath by themselves. The scene is paused for a moment at each step
    // of the end, to take its picture (the machine can be too slow to catch it otherwise).
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        features: { bath: { phase: string } };
        events: { on(e: string, f: () => void): void };
        scene: { pause(): void };
      };
      const done = new Set<string>();
      scene.events.on('update', () => {
        const phase = scene.features.bath.phase;
        if (['rinsing', 'leaving', 'shaking'].includes(phase) && !done.has(phase)) {
          done.add(phase);
          (window as unknown as { paused: string }).paused = phase;
          scene.scene.pause();
        }
      });
    });
    await rub(page, 8, async () => (await read(page)).phase !== 'rubbing');
    for (const phase of ['rinsing', 'leaving', 'shaking']) {
      await page.waitForFunction((p) => (window as unknown as { paused: string }).paused === p, phase, { timeout: 30_000 });
      await shot(page, `4-${phase}`);
      await page.evaluate(() => {
        (window as unknown as { paused: string | null }).paused = null;
        (window.__game.game.scene.getScene('SleepingCat') as unknown as { scene: { resume(): void } }).scene.resume();
      });
    }
    await expect.poll(async () => (await read(page)).happened, { timeout: 30_000 }).toContain('bathed');
    const done = await read(page);
    expect(done).toMatchObject({ dirty: false, holder: null, phase: 'idle', tubVisible: false, foamCount: 0, dirtCount: 0 });
    await shot(page, '5-clean');
  });

  test('with the voice more bubbles come, never more than the cap, and a touch pops them', async ({ page }) => {
    await enter(page);
    await wakeUp(page);
    await startBath(page);
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bath: { voice(on: boolean): void } } }).features.bath.voice(true));
    // The most bubbles at any frame.
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bath: { bubbleCount: number } }; events: { on(e: string, f: () => void): void } };
      const seen = { most: 0 };
      (window as unknown as { seen: typeof seen }).seen = seen;
      scene.events.on('update', () => {
        seen.most = Math.max(seen.most, scene.features.bath.bubbleCount);
      });
    });
    await expect.poll(async () => (await read(page)).bubbleCount, { timeout: 20_000 }).toBeGreaterThanOrEqual(5);
    await shot(page, 'bubbles');
    // Touch one: it pops (it moves a little, so read where it is just before).
    for (let attempt = 0; attempt < 4 && (await read(page)).poppedCount === 0; attempt++) {
      const where = await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bath: { bubbleAt(i: number): { x: number; y: number } | null } } }).features.bath.bubbleAt(0));
      if (where) await tap(page, where.x, where.y);
    }
    expect((await read(page)).poppedCount).toBeGreaterThanOrEqual(1);
    const most = await page.evaluate(() => (window as unknown as { seen: { most: number } }).seen.most);
    expect(most).toBeLessThanOrEqual(10);
    expect(most).toBeGreaterThanOrEqual(5);
  });

  test('with nobody rubbing the bath ends gently by itself and he is never trapped', async ({ page }) => {
    test.setTimeout(120_000);
    await enter(page);
    await wakeUp(page);
    await startBath(page);
    expect((await read(page)).holder).toBe('bath');
    await expect.poll(async () => (await read(page)).happened, { timeout: 60_000, intervals: [500] }).toContain('bathed');
    expect(await read(page)).toMatchObject({ holder: null, phase: 'idle', dirty: false, tubVisible: false });
  });

  test('asleep, he wakes up first and then the tub comes', async ({ page }) => {
    await enter(page);
    expect((await read(page)).awake).toBe(false);
    await startBath(page);
    const now = await read(page);
    expect(now).toMatchObject({ awake: true, holder: 'bath', tubVisible: true });
    expect(now.happened).toContain('woke');
  });

  test('while another feature has Tato the soap only wobbles', async ({ page }) => {
    await enter(page);
    await wakeUp(page);
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { hold(n: string): boolean } }).room.hold('party'));
    const { soapAt } = await read(page);
    await tap(page, soapAt.x, soapAt.y);
    await page.waitForTimeout(600);
    expect(await read(page)).toMatchObject({ phase: 'idle', holder: 'party', tubVisible: false });
  });

  test('during the bath nothing else is thrown: taps in the air bring no toys, and he is not tickled', async ({ page }) => {
    await enter(page);
    await wakeUp(page);
    await startBath(page);
    await tap(page, 1300, 300);
    await tap(page, 1500, 700);
    const toys = await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { toys: unknown[] }).toys.length);
    expect(toys).toBe(0);
    // A tap on his belly: no tickle while he is in the bath.
    await tap(page, CAT.x, 850);
    expect((await read(page)).happened).not.toContain('tickled');
  });
});
