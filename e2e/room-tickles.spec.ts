import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

// Tickles: where Tato is tapped matters. The belly makes him laugh, the top of the head makes him
// purr, the face keeps the usual hop and meow.

const CAT = { x: 700, y: 820 };
const SHOTS = process.env.SHOT_DIR ?? 'test-results';

interface Reading {
  awake: boolean;
  happened: string[];
  laughing: boolean;
  purring: boolean;
  laughMs: number;
  /** Whether he is shaking now (the cat's own clock against its shiver time). */
  shivering: boolean;
  /** Whether his body is swaying to a rhythm (the little kicks). */
  swaying: boolean;
  rotation: number;
  head: { x: number; y: number };
}

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=SleepingCat');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat') && (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { tickles?: unknown } }).features.tickles !== undefined);
}

function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      features: { tickles: { laughing: boolean; purring: boolean; laughMs: number } };
      room: { awake(): boolean; head(): { x: number; y: number } };
      cat: { rotation: number; clock: number; shiverUntil: number; swayLean: number };
      happened: string[];
    };
    const head = scene.room.head();
    return {
      awake: scene.room.awake(),
      happened: [...scene.happened],
      laughing: scene.features.tickles.laughing,
      purring: scene.features.tickles.purring,
      laughMs: scene.features.tickles.laughMs,
      shivering: scene.cat.clock < scene.cat.shiverUntil,
      swaying: scene.cat.swayLean !== 0,
      rotation: scene.cat.rotation,
      head: { x: head.x, y: head.y },
    };
  });
}

async function awake(page: Page): Promise<void> {
  await tap(page, CAT.x, CAT.y);
  await expect.poll(async () => (await read(page)).awake).toBe(true);
  // Wait for him to land and settle.
  await page.waitForFunction(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { cat: { altitude: number } }).cat.altitude === 0, undefined, { timeout: 15_000 });
  await page.waitForTimeout(600);
}

test.describe('tickles', () => {
  test.describe.configure({ timeout: 60_000 });

  test('a tap on the belly: he laughs, shakes, kicks, and it is told as tickled', async ({ page }) => {
    await enter(page);
    await awake(page);
    const { head } = await read(page);
    await tap(page, head.x, head.y + 350);
    const now = await read(page);
    expect(now.happened).toContain('tickled');
    expect(now.happened).not.toContain('petted');
    expect(now).toMatchObject({ laughing: true, shivering: true, swaying: true, purring: false });
    await page.screenshot({ path: `${SHOTS}/tickles-belly.png` });
    // The fit ends by itself and he stands still again.
    await expect.poll(async () => (await read(page)).laughing, { timeout: 15_000 }).toBe(false);
    expect((await read(page)).swaying).toBe(false);
  });

  test('more taps on the belly make the laugh longer, but not forever', async ({ page }) => {
    await enter(page);
    await awake(page);
    const { head } = await read(page);
    await tap(page, head.x, head.y + 350);
    const one = (await read(page)).laughMs;
    for (let i = 0; i < 8; i++) await tap(page, head.x, head.y + 350);
    const many = await read(page);
    expect(many.laughMs).toBeGreaterThan(one);
    expect(many.laughMs).toBeLessThanOrEqual(3200);
    expect(many.happened.filter((w) => w === 'tickled').length).toBeGreaterThanOrEqual(5);
  });

  test('a tap on the top of the head: he purrs, eyes closed, leaning into the finger', async ({ page }) => {
    await enter(page);
    await awake(page);
    const { head } = await read(page);
    // The right ear: he leans to the right (a positive turn); the left ear, to the left.
    await tap(page, head.x + 110, head.y - 110);
    await expect.poll(async () => (await read(page)).rotation, { timeout: 5000 }).toBeGreaterThan(0.01);
    const now = await read(page);
    expect(now.happened).toContain('tickled');
    expect(now.happened).not.toContain('petted');
    expect(now).toMatchObject({ purring: true, laughing: false });
    await page.screenshot({ path: `${SHOTS}/tickles-ears.png` });
    await expect.poll(async () => (await read(page)).purring, { timeout: 15_000 }).toBe(false);
    await expect.poll(async () => Math.abs((await read(page)).rotation), { timeout: 5000 }).toBeLessThan(0.001);
  });

  test('the left ear: he leans to the left', async ({ page }) => {
    await enter(page);
    await awake(page);
    const { head } = await read(page);
    await tap(page, head.x - 110, head.y - 110);
    await expect.poll(async () => (await read(page)).rotation, { timeout: 5000 }).toBeLessThan(-0.01);
    expect((await read(page)).happened).toContain('tickled');
  });

  test('a tap on the face keeps the usual hop and meow: petted, not tickled', async ({ page }) => {
    await enter(page);
    await awake(page);
    const { head } = await read(page);
    await tap(page, head.x, head.y + 30);
    const now = await read(page);
    expect(now.happened).toContain('petted');
    expect(now.happened).not.toContain('tickled');
    expect(now).toMatchObject({ laughing: false, purring: false });
  });

  test('while another feature has Tato he is not tickled', async ({ page }) => {
    await enter(page);
    await awake(page);
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { hold(n: string): boolean } }).room.hold('party'));
    const { head } = await read(page);
    await tap(page, head.x, head.y + 350);
    expect((await read(page)).happened).not.toContain('tickled');
  });
});
