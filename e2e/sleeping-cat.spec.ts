import { expect, test, type Page } from '@playwright/test';
import { toPage, waitForGame, tap } from './helpers';

const CAT = { x: 700, y: 820 };
const BASKET = { x: 1560, y: 950 };

async function enter(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat'));
}

function snapshot(page: Page): Promise<{ cat: string; toys: number; altitude: number; headY: number }> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      cat: { state: string; altitude: number; headPosition: { y: number } };
      toys: unknown[];
    };
    return {
      cat: scene.cat.state,
      toys: scene.toys.length,
      altitude: scene.cat.altitude,
      headY: scene.cat.headPosition.y,
    };
  });
}

/** Waits for the cat to stop moving and returns the height of its head. */
async function still(page: Page): Promise<number> {
  let previous = Number.NaN;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(300);
    const { headY, altitude } = await snapshot(page);
    if (altitude === 0 && Math.abs(headY - previous) < 3) return headY;
    previous = headY;
  }
  throw new Error('The cat did not keep still');
}

test.describe('without a microphone: everything is played with a finger', () => {
  test('the cat sleeps and wakes up when touched', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    expect((await snapshot(page)).cat).toBe('asleep');
    await tap(page, CAT.x, CAT.y);
    await expect.poll(async () => (await snapshot(page)).cat).toBe('awake');
  });

  test('the basket and taps in the air bring out toys', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    await tap(page, BASKET.x, BASKET.y);
    await tap(page, BASKET.x, BASKET.y);
    await tap(page, 1200, 300);
    expect((await snapshot(page)).toys).toBe(3);
  });

  test('the plate gives food, and the basket and the air only toys', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    const foods = (): Promise<boolean[]> =>
      page.evaluate(() => {
        const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { toys: Array<{ getData(k: string): boolean }> };
        return scene.toys.map((t) => t.getData('food'));
      });
    for (let i = 0; i < 4; i++) await tap(page, BASKET.x, BASKET.y);
    for (let i = 0; i < 3; i++) await tap(page, 1250 + i * 60, 300);
    // A tap in the air that lands on a toy already there brings out nothing, so the count can vary.
    const before = await foods();
    expect(before.length).toBeGreaterThanOrEqual(5);
    expect(before).not.toContain(true);
    await tap(page, 1220, 980);
    await tap(page, 1220, 980);
    expect((await foods()).filter(Boolean)).toHaveLength(2);
    await page.screenshot({ path: 'test-results/sleeping-cat-plate.png' });
  });

  test('a toy falling on it wakes it up', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    await tap(page, CAT.x, 150);
    await expect.poll(async () => (await snapshot(page)).cat, { timeout: 15_000 }).toBe('awake');
  });

  test('awake, the cat eats the food that reaches it; asleep, it does not', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    const giveFish = (): Promise<void> =>
      page.evaluate(() => {
        const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
          cat: { headPosition: { x: number; y: number } };
          spawnToy(x: number, y: number, vx: number, vy: number, kind: object): void;
        };
        const head = scene.cat.headPosition;
        scene.spawnToy(head.x + 320, head.y, 0, 0, { key: 'food-fish', shape: 'box', width: 200, height: 120, bounce: 0.2, food: true });
      });
    const read = (): Promise<{ eaten: number; toys: number; cat: string }> =>
      page.evaluate(() => {
        const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { eaten: number; toys: unknown[]; cat: { state: string } };
        return { eaten: scene.eaten, toys: scene.toys.length, cat: scene.cat.state };
      });
    // Asleep: a fish next to it stays there.
    await giveFish();
    await page.waitForTimeout(1500);
    expect(await read()).toEqual({ eaten: 0, toys: 1, cat: 'asleep' });
    // Awake: a fish dropped on its head is eaten.
    await tap(page, CAT.x, CAT.y);
    await expect.poll(async () => (await read()).cat).toBe('awake');
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        cat: { headPosition: { x: number; y: number } };
        spawnToy(x: number, y: number, vx: number, vy: number, kind: object): void;
      };
      const head = scene.cat.headPosition;
      scene.spawnToy(head.x, head.y - 320, 0, 0, { key: 'food-fish', shape: 'box', width: 200, height: 120, bounce: 0.2, food: true });
    });
    await expect.poll(async () => (await read()).eaten, { timeout: 8000 }).toBe(1);
    expect((await read()).toys).toBe(1);
    if (process.env.SHOT_CAT) await page.screenshot({ path: process.env.SHOT_CAT });
  });

  test('it stretches when dragged and springs back when released', async ({ page }) => {
    await enter(page, '/?nomic&scene=SleepingCat');
    await tap(page, CAT.x, CAT.y);
    const rest = await still(page);

    const from = await toPage(page, CAT.x, 600);
    const to = await toPage(page, CAT.x + 150, 180);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.waitForTimeout(400);
    expect((await snapshot(page)).headY).toBeLessThan(rest - 200);

    await page.mouse.up();
    expect(Math.abs((await still(page)) - rest)).toBeLessThan(25);
  });
});

test('with a microphone: the voice wakes it up and then makes it fly', async ({ page }) => {
  await enter(page, '/?scene=SleepingCat');
  expect((await snapshot(page)).cat).toBe('asleep');
  // First "voice" of the simulated audio: it wakes up.
  await expect.poll(async () => (await snapshot(page)).cat, { timeout: 8000 }).toBe('awake');
  // Second loop of the audio: it flies while the voice lasts.
  await page.waitForFunction(() => window.__game.voice.count >= 1);
  await expect
    .poll(async () => (await snapshot(page)).altitude, { timeout: 9000, intervals: [50] })
    .toBeGreaterThan(120);
  // And it comes back to the floor.
  await expect.poll(async () => (await snapshot(page)).altitude, { timeout: 4000 }).toBe(0);
});

// --- What the voice does, shown and never asked for (D-57) ------------------------

interface ShowReading {
  shows: number;
  heard: number;
  pretending: boolean;
  /** Voices the session counted (a show must never add to it). */
  voices: number;
  cat: string;
  altitude: number;
  toys: number;
  eaten: number;
  /** The yellow arcs of the waves that exist right now. */
  arcs: number;
}

function reading(page: Page): Promise<ShowReading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      show: { shows: number; heard: number; pretending: boolean };
      cat: { state: string; altitude: number };
      toys: unknown[];
      eaten: number;
      children: { list: Array<{ type: string }> };
    };
    return {
      shows: scene.show.shows,
      heard: scene.show.heard,
      pretending: scene.show.pretending,
      voices: window.__game.voice.count,
      cat: scene.cat.state,
      altitude: scene.cat.altitude,
      toys: scene.toys.length,
      eaten: scene.eaten,
      arcs: scene.children.list.filter((c) => c.type === 'Arc').length,
    };
  });
}

/** Waits for the moment a show is going on (checked on every frame). */
async function untilPretending(page: Page, timeout = 45_000): Promise<void> {
  await page.waitForFunction(
    () => (window.__game.game.scene.getScene('SleepingCat') as unknown as { show: { pretending: boolean } }).show.pretending,
    undefined,
    { polling: 'raf', timeout },
  );
}

/**
 * Records, on every frame, the highest the cat flew while a show lasted and whether it ever woke up
 * (a poll from the test could miss a short moment on a busy machine).
 */
async function watchShow(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      show: { pretending: boolean };
      cat: { state: string; altitude: number };
      events: { on(event: string, fn: () => void): void };
    };
    const seen = { altitude: 0, awake: false };
    (window as unknown as { seen: typeof seen }).seen = seen;
    scene.events.on('update', () => {
      if (scene.cat.state === 'awake') seen.awake = true;
      if (scene.show.pretending) seen.altitude = Math.max(seen.altitude, scene.cat.altitude);
    });
  });
}

function seen(page: Page): Promise<{ altitude: number; awake: boolean }> {
  return page.evaluate(() => (window as unknown as { seen: { altitude: number; awake: boolean } }).seen);
}

/** Waits for the show to end. */
async function untilCalm(page: Page): Promise<void> {
  await page.waitForFunction(
    () => !(window.__game.game.scene.getScene('SleepingCat') as unknown as { show: { pretending: boolean } }).show.pretending,
    undefined,
    { timeout: 30_000 },
  );
}

test.describe('Tato shows what the voice does', () => {
  // A show comes after a few calm seconds of the game's own clock, which runs slow on a busy machine.
  test.describe.configure({ timeout: 90_000 });

  test('asleep, he sings in his sleep and stirs, but does not wake up and nothing counts as a voice', async ({ page }) => {
    await enter(page, '/?nomic&voiceshow&scene=SleepingCat');
    await watchShow(page);
    const before = await reading(page);
    expect(before).toMatchObject({ shows: 0, cat: 'asleep', voices: 0 });
    // By itself, after the first calm seconds.
    await untilPretending(page);
    const during = await reading(page);
    expect(during.shows).toBe(1);
    // The waves are there, in front of the night, and he is still asleep.
    expect(during.arcs).toBeGreaterThanOrEqual(before.arcs + 3);
    expect(during.cat).toBe('asleep');
    await page.screenshot({ path: 'test-results/voice-show-sleeping-cat-asleep.png' });
    await untilCalm(page);
    // Nothing changed for the child: it never woke up, no voice noted, no toy, no food eaten, nothing "heard".
    expect((await seen(page)).awake).toBe(false);
    expect(await reading(page)).toMatchObject({ shows: 1, heard: 0, voices: 0, cat: 'asleep', toys: 0, eaten: 0, altitude: 0 });
  });

  test('awake, he talks and flies for a moment, like a real voice, and then comes down', async ({ page }) => {
    await enter(page, '/?nomic&voiceshow&scene=SleepingCat');
    await tap(page, CAT.x, CAT.y);
    await expect.poll(async () => (await snapshot(page)).cat).toBe('awake');
    await watchShow(page);
    // The first show comes by itself after a few calm seconds; on a busy machine the cat could fall asleep before it, so ask for it now.
    await page.evaluate(() => (window.__game.game.scene.getScene('SleepingCat') as unknown as { show: { showNow(): void } }).show.showNow());
    await untilPretending(page);
    const during = await reading(page);
    expect(during).toMatchObject({ shows: 1, voices: 0, cat: 'awake' });
    await page.screenshot({ path: 'test-results/voice-show-sleeping-cat-awake.png' });
    await untilCalm(page);
    // It flew while the show lasted (the waking-up jump does not count: it is recorded only during the show), and it comes down.
    expect((await seen(page)).altitude).toBeGreaterThan(60);
    await expect.poll(async () => (await reading(page)).altitude, { timeout: 30_000 }).toBe(0);
    expect(await reading(page)).toMatchObject({ heard: 0, voices: 0, toys: 0, eaten: 0, cat: 'awake' });
  });

  test('without ?voiceshow there is no show under an automated browser, but a real voice still draws its waves', async ({ page }) => {
    await enter(page, '/?scene=SleepingCat');
    await expect.poll(async () => (await reading(page)).heard, { timeout: 12_000 }).toBeGreaterThan(0);
    expect((await reading(page)).shows).toBe(0);
  });
});
