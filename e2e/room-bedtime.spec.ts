// The sleeping cat's room: bedtime, the lamp and the day (src/game/room/bedtime.ts).
import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

const CAT = { x: 700, y: 820 };
const BLANKET = { x: 430, y: 990 };
const LAMP = { x: 230, y: 360 };

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=SleepingCat');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat'));
}

interface Reading {
  cat: string;
  phase: string;
  holder: string | null;
  sleepy: boolean;
  dark: boolean;
  lit: boolean;
  dreaming: string | null;
  happened: string[];
  rounds: number;
}

function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      cat: { state: string };
      room: { holder: string | null; state: { sleepy: boolean; dark: boolean } };
      features: Record<string, { phase: string; lit: boolean; dreaming: string | null }>;
      happened: string[];
    };
    const bed = scene.features.bedtime!;
    const rounds = (window as unknown as { rounds?: number }).rounds ?? 0;
    return {
      cat: scene.cat.state,
      phase: bed.phase,
      holder: scene.room.holder,
      sleepy: scene.room.state.sleepy,
      dark: scene.room.state.dark,
      lit: bed.lit,
      dreaming: bed.dreaming,
      happened: [...scene.happened],
      rounds,
    };
  });
}

/** Counts the rounds the session is told about (the prize notes one). */
function countRounds(page: Page): Promise<void> {
  return page.evaluate(() => {
    const session = window.__game.session as unknown as { note(what: string): void };
    const original = session.note.bind(session);
    (window as unknown as { rounds: number }).rounds = 0;
    session.note = (what: string): void => {
      if (what === 'rounds') (window as unknown as { rounds: number }).rounds++;
      original(what);
    };
  });
}

/** Records the pictures of the dream, in order, on every frame. */
function watchDream(page: Page): Promise<void> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      features: Record<string, { dreaming: string | null }>;
      events: { on(event: string, fn: () => void): void };
    };
    const dreamt: string[] = [];
    (window as unknown as { dreamt: string[] }).dreamt = dreamt;
    scene.events.on('update', () => {
      const now = scene.features.bedtime!.dreaming;
      if (now && dreamt[dreamt.length - 1] !== now) dreamt.push(now);
    });
  });
}

const forceSleepy = (page: Page): Promise<void> =>
  page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bedtime: { forceSleepy(): void } } }).features.bedtime.forceSleepy());

const tell = (page: Page, what: string): Promise<void> =>
  page.evaluate((w) => (window.__game.game.scene.getScene('SleepingCat') as unknown as { room: { did(w: string): void } }).room.did(w), what);

async function wakeTato(page: Page): Promise<void> {
  await tap(page, CAT.x, CAT.y);
  await expect.poll(async () => (await read(page)).cat).toBe('awake');
  // His wake-up jump has to be over before something is touched near him.
  await page.waitForFunction(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { cat: { altitude: number } }).cat.altitude === 0);
}

// The day is long (a dream, a prize and a slow light), and the machine can be busy.
test.describe.configure({ timeout: 120_000 });

test.describe('the lamp', () => {
  test('starts lit, and a touch turns the light off and on at any time, awake or asleep', async ({ page }) => {
    await enter(page);
    expect(await read(page)).toMatchObject({ phase: 'day', cat: 'asleep', dark: false, lit: true, sleepy: false });
    // Asleep.
    await tap(page, LAMP.x, LAMP.y);
    expect(await read(page)).toMatchObject({ dark: true, lit: false, cat: 'asleep' });
    expect((await read(page)).happened).toContain('lightsOut');
    await tap(page, LAMP.x, LAMP.y);
    expect(await read(page)).toMatchObject({ dark: false, lit: true });
    expect((await read(page)).happened).toContain('lightsOn');
    // Awake: a dark room, he stays awake and nothing else changes.
    await wakeTato(page);
    await tap(page, LAMP.x, LAMP.y);
    expect(await read(page)).toMatchObject({ dark: true, cat: 'awake', phase: 'day', holder: null, sleepy: false });
    await page.screenshot({ path: 'test-results/room-bedtime-dark-awake.png' });
    // He wakes in the dark without lighting the room by himself.
    await tap(page, LAMP.x, LAMP.y);
    expect(await read(page)).toMatchObject({ dark: false, lit: true, cat: 'awake' });
  });
});

test.describe('the blanket', () => {
  test('when he is not sleepy it is peekaboo: he is covered for a moment and pops out happy, never put to bed', async ({ page }) => {
    await enter(page);
    await wakeTato(page);
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).phase).toBe('peekaboo');
    expect((await read(page)).holder).toBe('bed');
    await page.screenshot({ path: 'test-results/room-bedtime-peekaboo.png' });
    await expect.poll(async () => (await read(page)).happened, { timeout: 30_000 }).toContain('toy:blanket');
    await expect.poll(async () => (await read(page)).phase).toBe('day');
    const after = await read(page);
    expect(after).toMatchObject({ cat: 'awake', holder: null, sleepy: false });
    expect(after.happened).not.toContain('covered');
    // And he can be played with again.
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).phase).toBe('peekaboo');
  });

  test('peekaboo with the sleeping Tato wakes him up happy', async ({ page }) => {
    await enter(page);
    expect((await read(page)).cat).toBe('asleep');
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).happened, { timeout: 30_000 }).toContain('toy:blanket');
    await expect.poll(async () => (await read(page)).phase).toBe('day');
    expect(await read(page)).toMatchObject({ cat: 'awake', holder: null });
  });

  test('when he is sleepy it tucks him in: covered, he lies down, the scene holds him', async ({ page }) => {
    await enter(page);
    await wakeTato(page);
    await forceSleepy(page);
    expect((await read(page)).sleepy).toBe(true);
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).phase, { timeout: 30_000 }).toBe('covered');
    const covered = await read(page);
    expect(covered).toMatchObject({ holder: 'bed', cat: 'asleep', dark: false });
    expect(covered.happened).toContain('covered');
    expect(covered.happened).not.toContain('slept');
    await page.screenshot({ path: 'test-results/room-bedtime-covered.png' });
    // Only covered, with the light on: he dozes and the day does not end.
    await page.waitForTimeout(2500);
    expect((await read(page)).phase).toBe('covered');
  });
});

test.describe('waking him before the good night', () => {
  test('a tap on Tato takes the blanket off and he is free again, still sleepy', async ({ page }) => {
    await enter(page);
    await wakeTato(page);
    await forceSleepy(page);
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).phase, { timeout: 30_000 }).toBe('covered');
    await tap(page, CAT.x, CAT.y);
    await expect.poll(async () => (await read(page)).cat).toBe('awake');
    await expect.poll(async () => (await read(page)).phase, { timeout: 30_000 }).toBe('day');
    expect(await read(page)).toMatchObject({ holder: null, sleepy: true, dark: false });
    // He can be tucked in again.
    await page.waitForFunction(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { cat: { altitude: number } }).cat.altitude === 0);
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).phase, { timeout: 30_000 }).toBe('covered');
  });
});

test.describe('the day', () => {
  /** Covered and dark in either order: the dream, the prize and a new day. */
  async function wholeDay(page: Page, lampFirst: boolean): Promise<void> {
    await enter(page);
    await countRounds(page);
    await watchDream(page);
    await wakeTato(page);
    // A day with a fish and a ball in it.
    await tell(page, 'fed');
    await tell(page, 'toy:ball');
    await forceSleepy(page);
    if (lampFirst) {
      await tap(page, LAMP.x, LAMP.y);
      expect(await read(page)).toMatchObject({ dark: true, phase: 'day' });
    }
    await tap(page, BLANKET.x, BLANKET.y);
    await expect.poll(async () => (await read(page)).happened, { timeout: 30_000 }).toContain('covered');
    if (!lampFirst) {
      expect((await read(page)).happened).not.toContain('slept');
      await tap(page, LAMP.x, LAMP.y);
    }
    await expect.poll(async () => (await read(page)).happened, { timeout: 30_000 }).toContain('slept');
    expect(await read(page)).toMatchObject({ cat: 'asleep', holder: 'bed', dark: true });
    // The dream shows the fish and then the ball (what the day had); a watcher records every picture, a poll could miss one.
    await expect.poll(async () => (await read(page)).dreaming, { timeout: 30_000 }).not.toBeNull();
    await page.screenshot({ path: 'test-results/room-bedtime-dream.png' });
    // Taps on him and a voice during the dream do not wake him (a soft "shh"; the pictures bounce) and the day goes on.
    await tap(page, CAT.x, CAT.y);
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { features: { bedtime: { voice(on: boolean): void } } }).features.bedtime.voice(true));
    expect((await read(page)).happened.filter((what) => what === 'woke')).toHaveLength(1);
    // Then the prize, then a new day.
    await expect.poll(async () => (await read(page)).phase, { timeout: 60_000 }).toBe('prize');
    expect((await read(page)).rounds).toBe(1);
    await expect.poll(async () => (await read(page)).happened, { timeout: 90_000 }).toContain('newDay');
    await expect.poll(async () => (await read(page)).phase, { timeout: 30_000 }).toBe('day');
    // The new day: Tato asleep as at the start, the light back, nothing is held, he is not sleepy.
    expect(await read(page)).toMatchObject({ cat: 'asleep', holder: null, dark: false, lit: true, sleepy: false, phase: 'day' });
    expect((await read(page)).rounds).toBe(1);
    expect(await page.evaluate(() => (window as unknown as { dreamt: string[] }).dreamt)).toEqual(['food-fish', 'toy-ball']);
    await page.screenshot({ path: 'test-results/room-bedtime-new-day.png' });
    // And the child can wake him again.
    await wakeTato(page);
    expect(await read(page)).toMatchObject({ holder: null, phase: 'day' });
  }

  test('blanket first, then the lamp: he sleeps, dreams of the day, the prize comes and a new day starts', async ({ page }) => {
    await wholeDay(page, false);
  });

  test('lamp first, then the blanket: the same', async ({ page }) => {
    await wholeDay(page, true);
  });
});
