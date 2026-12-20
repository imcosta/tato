import { expect, test, type Page } from '@playwright/test';
import { waitForGame, tap } from './helpers';

// Toys that each do their own thing with Tato (src/game/room/toys.ts).

const CAT = { x: 700, y: 820 };
const BASKET = { x: 1560, y: 950 };

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=SleepingCat');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('SleepingCat'));
}

async function wake(page: Page): Promise<void> {
  await tap(page, CAT.x, CAT.y);
  await expect.poll(async () => (await read(page)).cat, { timeout: 10_000 }).toBe('awake');
  // Let the wake-up jump settle.
  await expect.poll(async () => (await read(page)).altitude, { timeout: 10_000 }).toBe(0);
}

interface Reading {
  cat: string;
  altitude: number;
  happened: string[];
  toys: number;
  holder: string | null;
  tangled: boolean;
  inBox: boolean;
  mice: Array<{ x: number; y: number; mode: string }>;
  thrown: string[];
}

function read(page: Page): Promise<Reading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      cat: { state: string; altitude: number };
      happened: string[];
      toys: unknown[];
      room: { holder: string | null };
      features: { toys: { tangled: boolean; inBox: boolean; mice(): Array<{ x: number; y: number; mode: string }>; thrown: string[] } };
    };
    const toys = scene.features.toys;
    return {
      cat: scene.cat.state,
      altitude: scene.cat.altitude,
      happened: [...scene.happened],
      toys: scene.toys.length,
      holder: scene.room.holder,
      tangled: toys.tangled,
      inBox: toys.inBox,
      mice: toys.mice(),
      thrown: [...toys.thrown],
    };
  });
}

/** Puts a toy of that kind in the room (through the toys feature), at a place relative to Tato's head. */
function spawn(page: Page, kind: string, dx: number, dy: number, vx = 0, vy = 0): Promise<void> {
  return page.evaluate(
    ([k, x, y, sx, sy]) => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        cat: { headPosition: { x: number; y: number } };
        features: { toys: { spawn(kind: string, x: number, y: number, vx: number, vy: number): void } };
      };
      const head = scene.cat.headPosition;
      scene.features.toys.spawn(k as string, head.x + (x as number), head.y + (y as number), sx as number, sy as number);
    },
    [kind, dx, dy, vx, vy] as const,
  );
}

/** Every frame of a window: where the toy of that kind is (for the arc of the header). */
function toyAt(page: Page, kind: string): Promise<{ x: number; y: number } | null> {
  return page.evaluate((k) => {
    const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
      toys: Array<{ x: number; y: number; getData(key: string): string; active: boolean }>;
    };
    const toy = scene.toys.find((t) => t.active && t.getData('kind') === k);
    return toy ? { x: toy.x, y: toy.y } : null;
  }, kind);
}

const did = async (page: Page, what: string): Promise<boolean> => (await read(page)).happened.includes(what);

test.describe('toys that do their own thing', () => {
  // The machine can be slow: everything is driven by polling the state, never by sleeping.
  test.beforeEach(() => test.setTimeout(240_000));

  test('the ball is headed back towards the side it came from, and again', async ({ page }) => {
    await enter(page);
    await wake(page);
    // It comes from the right, above him.
    await spawn(page, 'ball', 150, -380, 0, 0);
    await expect.poll(() => did(page, 'toy:ball'), { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => (await read(page)).altitude, { timeout: 4000, intervals: [30] }).toBeGreaterThan(40);
    // It flies off towards the right, far from him.
    await expect.poll(async () => (await toyAt(page, 'ball'))?.x ?? 0, { timeout: 40_000 }).toBeGreaterThan(1250);
    // A rally: sent again from the left, it is headed back to the left.
    await expect.poll(async () => (await read(page)).altitude, { timeout: 40_000 }).toBe(0);
    await page.waitForTimeout(700);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as { toys: Array<{ x: number; y: number; setPosition(x: number, y: number): void; setVelocity(x: number, y: number): void; getData(k: string): string }> };
      const ball = scene.toys.find((t) => t.getData('kind') === 'ball')!;
      ball.setPosition(250, 520);
      ball.setVelocity(8, 0);
    });
    await expect.poll(async () => (await read(page)).happened.filter((d) => d === 'toy:ball').length, { timeout: 60_000 }).toBe(2);
    await expect.poll(async () => (await toyAt(page, 'ball'))?.x ?? 9999, { timeout: 40_000 }).toBeLessThan(200);
  });

  test('the yarn tangles him for a few seconds, he wriggles and pops out happy', async ({ page }) => {
    await enter(page);
    await wake(page);
    await spawn(page, 'yarn', 0, -420);
    await expect.poll(() => did(page, 'toy:yarn'), { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => (await read(page)).tangled, { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(900);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/toys-yarn.png` });
    await expect.poll(async () => (await read(page)).tangled, { timeout: 40_000 }).toBe(false);
    // He pops out with a jump.
    expect((await read(page)).cat).toBe('awake');
  });

  test('the wind-up mouse runs to him, he pounces; touched, it winds up and runs again', async ({ page }) => {
    await enter(page);
    await wake(page);
    await spawn(page, 'mouse', 900, 0);
    // It runs along the floor towards him: it gets closer.
    await expect.poll(async () => (await read(page)).mice[0]?.mode, { timeout: 40_000 }).toBe('run');
    // It lands, then runs along the floor towards him: it gets closer.
    await expect.poll(async () => (await read(page)).mice[0]!.y, { timeout: 60_000 }).toBeGreaterThan(930);
    const startX = (await read(page)).mice[0]!.x;
    await expect.poll(async () => (await read(page)).mice[0]!.x, { timeout: 60_000 }).toBeLessThan(startX - 80);
    await expect.poll(() => did(page, 'toy:mouse'), { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => (await read(page)).mice[0]?.mode, { timeout: 20_000 }).toBe('caught');
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/toys-mouse.png` });
    // It stays where it is until it is touched.
    await page.waitForTimeout(1200);
    const still = (await read(page)).mice[0]!;
    expect(still.mode).toBe('caught');
    await tap(page, still.x, still.y);
    await expect.poll(async () => ['winding', 'away', 'run'].includes((await read(page)).mice[0]!.mode), { timeout: 20_000 }).toBe(true);
    // It runs off, comes back and is caught again.
    await expect.poll(async () => (await read(page)).happened.filter((d) => d === 'toy:mouse').length, { timeout: 60_000 }).toBe(2);
  });

  test('a box near him: he hops in, only his eyes and ears show, and he jumps out', async ({ page }) => {
    await enter(page);
    await wake(page);
    await spawn(page, 'box', 330, -380, 0, 0);
    await expect.poll(() => did(page, 'toy:box'), { timeout: 60_000 }).toBe(true);
    expect((await read(page)).holder).toBe('box');
    await expect.poll(async () => (await read(page)).inBox, { timeout: 20_000 }).toBe(true);
    await page.waitForTimeout(1300);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/toys-box.png` });
    await expect.poll(async () => (await read(page)).holder, { timeout: 40_000 }).toBeNull();
    expect((await read(page)).inBox).toBe(false);
  });

  test('a feather on his nose: he builds up, sneezes with a hop, and the toys around jump', async ({ page }) => {
    await enter(page);
    await wake(page);
    // A cube lies on the floor to the right; the sneeze makes it jump.
    await spawn(page, 'cube-blue', 420, 380);
    await expect.poll(async () => (await toyAt(page, 'cube-blue'))?.y ?? 0, { timeout: 60_000 }).toBeGreaterThan(900);
    await page.waitForTimeout(1500);
    // Record, on every frame, the highest Tato flew and the highest the cube went (a poll could miss a short hop).
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('SleepingCat') as unknown as {
        cat: { altitude: number };
        toys: Array<{ y: number; getData(k: string): string }>;
        events: { on(name: string, fn: () => void): void };
      };
      const w = window as unknown as { __peak: { hop: number; cubeTop: number; cubeRest: number } };
      const cube = (): number => scene.toys.find((t) => t.getData('kind') === 'cube-blue')?.y ?? 9999;
      w.__peak = { hop: 0, cubeTop: 9999, cubeRest: cube() };
      scene.events.on('update', () => {
        w.__peak.hop = Math.max(w.__peak.hop, scene.cat.altitude);
        w.__peak.cubeTop = Math.min(w.__peak.cubeTop, cube());
      });
    });
    await spawn(page, 'feather', 0, 0);
    await expect.poll(() => did(page, 'toy:feather'), { timeout: 60_000 }).toBe(true);
    await expect.poll(async () => page.evaluate(() => (window as unknown as { __peak: { hop: number } }).__peak.hop), { timeout: 60_000 }).toBeGreaterThan(40);
    await expect
      .poll(async () => page.evaluate(() => { const p = (window as unknown as { __peak: { cubeTop: number; cubeRest: number } }).__peak; return p.cubeRest - p.cubeTop; }), { timeout: 60_000 })
      .toBeGreaterThan(25);
  });

  test('the cubes, the can and the brick make him boing', async ({ page }) => {
    await enter(page);
    await wake(page);
    for (const kind of ['cube-blue', 'can', 'brick']) {
      await spawn(page, kind, 0, -400);
      await expect.poll(() => did(page, `toy:${kind}`), { timeout: 60_000 }).toBe(true);
      await page.waitForTimeout(1500);
    }
  });

  test('asleep, a toy only wakes him: no reaction of its own', async ({ page }) => {
    await enter(page);
    expect((await read(page)).cat).toBe('asleep');
    await spawn(page, 'ball', 0, -420);
    await expect.poll(async () => (await read(page)).cat, { timeout: 60_000 }).toBe('awake');
    // It woke him first; nothing of the toy's own happened before that.
    const happened = (await read(page)).happened;
    const toy = happened.findIndex((d) => d.startsWith('toy:'));
    expect(happened.indexOf('woke')).toBeGreaterThanOrEqual(0);
    if (toy >= 0) expect(toy).toBeGreaterThan(happened.indexOf('woke'));
  });

  test('the basket throws every kind of toy over some touches, towards him', async ({ page }) => {
    await enter(page);
    await wake(page);
    for (let i = 0; i < 20; i++) {
      await tap(page, BASKET.x, BASKET.y);
      await page.waitForTimeout(250);
    }
    const thrown = (await read(page)).thrown;
    expect(thrown).toHaveLength(20);
    const families = new Set(thrown.map((k) => (['ball', 'yarn', 'mouse', 'box', 'feather'].includes(k) ? k : 'stack')));
    expect([...families].sort()).toEqual(['ball', 'box', 'feather', 'mouse', 'stack', 'yarn']);
    // The first six are mostly different (what was not seen comes first).
    expect(new Set(thrown.slice(0, 6)).size).toBeGreaterThanOrEqual(5);
    // Throwing them did not break the toy limit of the room.
    expect((await read(page)).toys).toBeLessThanOrEqual(13);
  });

  test('a ball thrown from the basket reaches him and is headed back', async ({ page }) => {
    await enter(page);
    await wake(page);
    // Touch the basket until a ball has come out (it comes out within a few touches).
    for (let i = 0; i < 40 && !(await read(page)).thrown.includes('ball'); i++) {
      await tap(page, BASKET.x, BASKET.y);
      await page.waitForTimeout(150);
    }
    expect((await read(page)).thrown).toContain('ball');
    await expect.poll(() => did(page, 'toy:ball'), { timeout: 60_000 }).toBe(true);
  });
});
