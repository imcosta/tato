import { expect, test, type Page } from '@playwright/test';
import { waitForGame, tap } from './helpers';

// Tato's wishes: a picture in a thought bubble (src/game/room/wishes.ts).

const CAT = { x: 700, y: 820 };
const BASKET = { x: 1560, y: 950 };
const PLATE = { x: 1220, y: 980 };

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=SleepingCat');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat'));
}

interface Reading {
  cat: string;
  altitude: number;
  wish: string | null;
  shown: number;
  fulfilled: number;
  bubble: boolean;
  happened: string[];
  thrown: string[];
}

function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      cat: { state: string; altitude: number };
      happened: string[];
      features: {
        wishes: { wish: string | null; shown: number; fulfilled: number; bubble: { active: boolean } | null };
        toys: { thrown: string[] };
      };
    };
    const w = scene.features.wishes;
    return {
      cat: scene.cat.state,
      altitude: scene.cat.altitude,
      wish: w.wish,
      shown: w.shown,
      fulfilled: w.fulfilled,
      bubble: w.bubble !== null && w.bubble.active,
      happened: [...scene.happened],
      thrown: [...scene.features.toys.thrown],
    };
  });
}

/** Sets a state of the room (as its feature would), before Tato wakes. */
function setState(page: Page, state: Partial<Record<'sleepy' | 'dirty' | 'music', boolean>>): Promise<void> {
  return page.evaluate((s) => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { state: Record<string, boolean> } };
    Object.assign(scene.room.state, s);
  }, state);
}

function force(page: Page, kind: string): Promise<void> {
  return page.evaluate((k) => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { wishes: { force(kind: string): void } } };
    scene.features.wishes.force(k);
  }, kind);
}

/** Tells the room that something happened, as the feature that owns it would. */
function tell(page: Page, what: string): Promise<void> {
  return page.evaluate((w) => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { did(what: string): void } };
    scene.room.did(w);
  }, what);
}

async function wake(page: Page): Promise<void> {
  await tap(page, CAT.x, CAT.y);
  await expect.poll(async () => (await read(page)).cat, { timeout: 10_000 }).toBe('awake');
  await expect.poll(async () => (await read(page)).altitude, { timeout: 10_000 }).toBe(0);
}

test.describe('Tato wishes for things', () => {
  test.beforeEach(() => test.setTimeout(240_000));

  test('no wish while he sleeps; some 6 s after he wakes, a bubble with a picture; a pat gives it to him', async ({ page }) => {
    await enter(page);
    await page.waitForTimeout(1500);
    expect((await read(page)).wish).toBeNull();
    expect((await read(page)).bubble).toBe(false);
    await wake(page);
    const woke = Date.now();
    await expect.poll(async () => (await read(page)).wish, { timeout: 30_000 }).not.toBeNull();
    expect(Date.now() - woke).toBeGreaterThan(3000);
    expect((await read(page)).shown).toBe(1);
    expect((await read(page)).bubble).toBe(true);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/wish-first.png` });
  });

  test('the right thing fulfils the wish: he celebrates and the bubble pops', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'caress');
    expect((await read(page)).wish).toBe('caress');
    await tap(page, CAT.x, 640) /* his face: lower down is the belly, a tickle */;
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 5000 }).toBe(1);
    const after = await read(page);
    expect(after.wish).toBeNull();
    expect(after.happened).toContain('petted');
    await expect.poll(async () => (await read(page)).bubble, { timeout: 5000 }).toBe(false);
  });

  test('the food wish is fulfilled by feeding him from the plate', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'food');
    // The plate gives a piece of food; the child carries it to Tato (here it is dropped on his head).
    await tap(page, PLATE.x, PLATE.y);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        cat: { headPosition: { x: number; y: number } };
        spawnToy(x: number, y: number, vx: number, vy: number, kind: object): void;
      };
      const head = scene.cat.headPosition;
      scene.spawnToy(head.x, head.y - 200, 0, 0, { key: 'food-fish', shape: 'box', width: 200, height: 120, bounce: 0.2, food: true });
    });
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 90_000 }).toBe(1);
    expect((await read(page)).happened).toContain('fed');
  });

  test('another thing does not break the wish: it works as always and the wish stays', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'bath');
    await tap(page, CAT.x, 640) /* his face: lower down is the belly, a tickle */;
    await expect.poll(async () => (await read(page)).happened.includes('petted'), { timeout: 5000 }).toBe(true);
    const after = await read(page);
    expect(after.wish).toBe('bath');
    expect(after.fulfilled).toBe(0);
    expect(after.bubble).toBe(true);
  });

  test('a wish for a toy: the toy comes out of the basket within two touches and gives it to him', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'ball');
    await tap(page, BASKET.x, BASKET.y);
    if (!(await read(page)).thrown.includes('ball')) await tap(page, BASKET.x, BASKET.y);
    expect((await read(page)).thrown).toContain('ball');
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 30_000 }).toBe(1);
    expect((await read(page)).happened).toContain('toy:ball');
  });

  test('sleepy comes first, then dirty, then the rest', async ({ page }) => {
    await enter(page);
    await setState(page, { sleepy: true, dirty: true });
    await wake(page);
    await expect.poll(async () => (await read(page)).wish, { timeout: 30_000 }).toBe('bed');
    // Covering him with the blanket fulfils it; next, the dirty one.
    await tell(page, 'covered');
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 3000 }).toBe(1);
    await setState(page, { sleepy: false });
    await expect.poll(async () => (await read(page)).wish, { timeout: 40_000 }).toBe('bath');
    await tell(page, 'bathed');
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 3000 }).toBe(2);
    // With nothing wrong, a wish of the rest.
    await setState(page, { dirty: false });
    await expect.poll(async () => (await read(page)).wish, { timeout: 40_000 }).not.toBeNull();
    expect(['bath', 'bed']).not.toContain((await read(page)).wish);
  });

  test('the music wish is fulfilled by music starting; no wish while a party plays', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'music');
    await setState(page, { music: true });
    await tell(page, 'music');
    await expect.poll(async () => (await read(page)).fulfilled, { timeout: 3000 }).toBe(1);
    // The party goes on: no new wish for a good while.
    const shown = (await read(page)).shown;
    await page.waitForTimeout(16_000);
    expect((await read(page)).wish).toBeNull();
    expect((await read(page)).shown).toBe(shown);
  });

  test('a wish fades by itself when nothing is given, without any harm', async ({ page }) => {
    await enter(page);
    await wake(page);
    await force(page, 'yarn');
    await expect.poll(async () => (await read(page)).bubble, { timeout: 3000 }).toBe(true);
    // Falling asleep takes the bubble away; waking up starts over.
    await tell(page, 'napped');
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { fallAsleep(): void } }).room.fallAsleep());
    await expect.poll(async () => (await read(page)).wish, { timeout: 3000 }).toBeNull();
    expect((await read(page)).fulfilled).toBe(0);
  });
});
