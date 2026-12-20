import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

type Setbacks = 'none' | 'gentle' | 'normal';

interface State {
  round: number;
  reached: number;
  popped: number;
  pushes: number;
  gestures: number;
  phase: string;
  floorAlt: number;
  peak: number;
  stretches: number;
  points: Array<{ x: number; y: number }>;
  heights: number[];
  speeds: number[];
  things: Array<{ kind: string; x: number; y: number }>;
}

interface BalloonScene {
  round: number;
  reached: number;
  popped: number;
  pushes: number;
  gestures: number;
  phase: string;
  floorAlt: number;
  peak: number;
  spec: { stretches: number };
  touchPoints: Array<{ x: number; y: number }>;
  heights: number[];
  speeds: number[];
  thingPoints: Array<{ kind: string; x: number; y: number }>;
  addThing(kind: string, x: number, y: number): void;
}

/** Opens the scene from the first screen with the setbacks the test wants (set before the page loads). */
async function enter(page: Page, url: string, setbacks?: Setbacks): Promise<void> {
  if (setbacks) await page.addInitScript((value) => localStorage.setItem('cat.settings', JSON.stringify({ setbacks: value })), setbacks);
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Balloon'));
}

function read(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Balloon') as unknown as BalloonScene;
    return {
      round: s.round,
      reached: s.reached,
      popped: s.popped,
      pushes: s.pushes,
      gestures: s.gestures,
      phase: s.phase,
      floorAlt: s.floorAlt,
      peak: s.peak,
      stretches: s.spec.stretches,
      points: s.touchPoints,
      heights: s.heights,
      speeds: s.speeds,
      things: s.thingPoints,
    };
  });
}

/** A child's finger: touches the balloon whenever it is not rising fast (as a child does when it starts to fall). */
async function keepItUp(page: Page): Promise<State> {
  const state = await read(page);
  const lowest = state.points.length ? state.speeds.indexOf(Math.min(...state.speeds)) : -1;
  if (lowest >= 0 && state.speeds[lowest]! < 120 && state.phase === 'play') {
    const p = state.points[lowest]!;
    // Not at the very centre: a clumsy touch a little below it.
    await tap(page, p.x - 40, Math.min(1100, p.y + 90));
  }
  return state;
}

test.describe('without a microphone: everything is played with a finger', () => {
  test('the balloon reaches the gift with taps only, and the next round starts by itself', async ({ page }) => {
    test.setTimeout(240_000);
    await enter(page, '/?nomic&scene=Balloon');
    let seen = await read(page);
    expect(seen.round).toBe(0);
    expect(seen.phase).toBe('play');
    const clouds = new Set<number>();
    await expect
      .poll(
        async () => {
          seen = await keepItUp(page);
          clouds.add(seen.reached);
          return seen.round;
        },
        { timeout: 200_000, intervals: [220] },
      )
      .toBe(1);
    // It went through every cloud of the first round on the way.
    expect(clouds.has(1)).toBe(true);
    // The next round starts by itself and can be played.
    await expect.poll(async () => (await read(page)).phase, { timeout: 15_000 }).toBe('play');
    const next = await read(page);
    expect(next.round).toBe(1);
    expect(next.reached).toBe(0);
    await expect.poll(async () => (await read(page)).points.length, { timeout: 10_000 }).toBeGreaterThan(0);
  });

  test("with setbacks 'normal' the balloon pops on the floor and a new one comes out from the last cloud", async ({ page }) => {
    test.setTimeout(180_000);
    await enter(page, '/?nomic&scene=Balloon', 'normal');
    // Climb to the first cloud with taps.
    await expect
      .poll(
        async () => {
          const s = await keepItUp(page);
          return s.reached;
        },
        { timeout: 120_000, intervals: [220] },
      )
      .toBeGreaterThanOrEqual(1);
    const before = await read(page);
    expect(before.popped).toBe(0);
    expect(before.round).toBe(0);
    // Now let it fall: no more touches.
    await expect.poll(async () => (await read(page)).popped, { timeout: 30_000 }).toBe(1);
    // A new balloon comes out from that cloud, the round goes on and nothing was lost.
    await expect.poll(async () => (await read(page)).points.length, { timeout: 10_000 }).toBe(1);
    const after = await read(page);
    expect(after.round).toBe(0);
    expect(after.phase).toBe('play');
    expect(after.reached).toBe(before.reached);
    expect(after.floorAlt).toBe(before.floorAlt);
    expect(after.floorAlt).toBeGreaterThan(0);
    expect(after.heights[0]!).toBeLessThan(700);
    expect(after.heights[0]!).toBeGreaterThan(0);
  });

  test("with setbacks 'none' it never pops", async ({ page }) => {
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    // Left alone for as long as it takes 'gentle' to pop it twice over.
    await page.waitForTimeout(16_000);
    const state = await read(page);
    expect(state.popped).toBe(0);
    expect(state.points.length).toBe(1);
    expect(state.heights[0]!).toBeGreaterThanOrEqual(0);
    expect(state.phase).toBe('play');
  });

  test("with the default 'gentle' it bounces before it pops", async ({ page }) => {
    await enter(page, '/?nomic&scene=Balloon');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    // It is still there after the first touches of the floor...
    await expect.poll(async () => (await read(page)).heights[0]!, { timeout: 15_000 }).toBeLessThan(200);
    expect((await read(page)).popped).toBe(0);
    // ...and a new one after the third.
    await expect.poll(async () => (await read(page)).popped, { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await read(page)).points.length, { timeout: 10_000 }).toBe(1);
  });

  test('touching something that falls changes nothing in the progress', async ({ page }) => {
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    const before = await read(page);
    for (const [i, kind] of (['leaf', 'feather', 'bird'] as const).entries()) {
      await page.evaluate(([k, x]) => (window.__game.game.scene.getScene('Balloon') as unknown as BalloonScene).addThing(k!, x as number, 380), [kind, [300, 560, 1500][i]] as const);
      const thing = (await read(page)).things.find((t) => t.kind === kind)!;
      expect(thing).toBeDefined();
      await tap(page, thing.x, thing.y);
      await expect.poll(async () => (await read(page)).gestures).toBe(i + 1);
    }
    const after = await read(page);
    expect(after.pushes).toBe(before.pushes);
    expect(after.popped).toBe(before.popped);
    expect(after.reached).toBe(before.reached);
    expect(after.round).toBe(before.round);
    expect(after.phase).toBe('play');
  });

  test('touching the cat makes it jump and head the balloon up', async ({ page }) => {
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    // The cat stands on the meadow, at the left.
    await expect.poll(async () => (await read(page)).heights[0]!, { timeout: 15_000 }).toBeLessThan(260);
    const before = await read(page);
    await tap(page, 640, 800);
    await expect.poll(async () => (await read(page)).pushes, { timeout: 5000 }).toBe(before.pushes + 1);
  });

  test('a round with two balloons puts both in the air', async ({ page }) => {
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    // The third round (index 2) has two balloons.
    await page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as { buildRound(n: number): void }).buildRound(2));
    await expect.poll(async () => (await read(page)).points.length, { timeout: 30_000 }).toBe(2);
    const { points } = await read(page);
    // Apart from each other, so each can be touched.
    expect(Math.abs(points[0]!.x - points[1]!.x)).toBeGreaterThan(200);
  });

  test('with two balloons the round ends only when both are at the gift', async ({ page }) => {
    test.setTimeout(240_000);
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as { buildRound(n: number): void }).buildRound(2));
    const arrived = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as { arrived: number }).arrived);
    await expect.poll(async () => (await read(page)).points.length, { timeout: 30_000 }).toBe(2);
    // Only the balloon on the left is lifted until it is at the gift ('none': the other just bounces).
    await expect
      .poll(
        async () => {
          const seen = await read(page);
          const left = seen.points.length === 2 ? seen.points.reduce((a, b) => (a.x < b.x ? a : b)) : undefined;
          if (left) await tap(page, left.x - 30, Math.min(1100, left.y + 90));
          return arrived();
        },
        { timeout: 120_000, intervals: [450] },
      )
      .toBe(1);
    // One is up and the other is still in the air: the round goes on.
    await page.waitForTimeout(2500);
    const waiting = await read(page);
    expect(waiting.round).toBe(2);
    expect(waiting.phase).toBe('play');
    expect(waiting.points.length).toBe(1);
    await page.screenshot({ path: 'test-results/balloon-waiting.png' });
    // With the other one up too, the round ends.
    await expect.poll(async () => (await keepItUp(page)).round, { timeout: 150_000, intervals: [220] }).toBe(3);
  });

  test('a pecker pops the balloon it reaches, and a touch shoos it away first', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Balloon', 'normal');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    type Scene = { addThing(kind: string, x: number, y: number): void; popped: number; shooed: number; fallers: Array<{ kind: string; fleeing: boolean }> };
    const scene = <T>(read: (s: Scene) => T): Promise<T> =>
      page.evaluate((code) => new Function('s', `return (${code})(s)`)(window.__game.game.scene.getScene('Balloon')) as T, read.toString());
    // Shooed: it never gets there. The balloon is kept in the air meanwhile.
    let p = (await read(page)).points[0]!;
    await page.evaluate(([x, y]) => (window.__game.game.scene.getScene('Balloon') as unknown as Scene).addThing('pecker', x!, y!), [p.x + 500, p.y - 200]);
    const bird = (await read(page)).things.find((t) => t.kind === 'pecker')!;
    await tap(page, bird.x, bird.y);
    expect(await scene((s) => s.shooed)).toBe(1);
    await expect.poll(async () => { await keepItUp(page); return scene((s) => s.fallers.filter((f) => f.kind === 'pecker').length); }, { timeout: 15_000, intervals: [200] }).toBe(0);
    const poppedBefore = await scene((s) => s.popped);
    // Left alone, it reaches the balloon and pops it; a new one comes out.
    p = (await read(page)).points[0]!;
    await page.evaluate(([x, y]) => (window.__game.game.scene.getScene('Balloon') as unknown as Scene).addThing('pecker', x!, y!), [p.x + 260, p.y - 60]);
    await page.screenshot({ path: 'test-results/balloon-pecker.png' });
    await expect.poll(async () => scene((s) => s.popped), { timeout: 15_000 }).toBeGreaterThan(poppedBefore);
    await expect.poll(async () => (await read(page)).points.length, { timeout: 10_000 }).toBe(1);
  });

  test('screenshots of the scene', async ({ page }) => {
    test.setTimeout(180_000);
    await enter(page, '/?nomic&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    await page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as BalloonScene).addThing('leaf', 1500, 380));
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'test-results/balloon-1.png' });
    // A few touches take it up to the first cloud, where the cat is waiting.
    for (let i = 0; i < 150; i++) {
      const s = await keepItUp(page);
      if (s.reached >= 1) break;
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(1800);
    await page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as BalloonScene).addThing('bird', 300, 420));
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-results/balloon-2.png' });
  });
});

test('with a microphone: the voice makes the balloon rise by itself', async ({ page }) => {
  await enter(page, '/?scene=Balloon', 'none');
  await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
  const start = await read(page);
  // Without voice it only floats near the meadow.
  expect(start.peak - start.floorAlt).toBeLessThan(500);
  // The first "voice" of the simulated audio: a push and wind upwards.
  await expect.poll(async () => (await read(page)).peak, { timeout: 12_000, intervals: [50] }).toBeGreaterThan(750);
  // Never a single touch: the balloon was lifted by the voice alone.
  const after = await read(page);
  expect(after.pushes).toBe(0);
  expect(after.popped).toBe(0);
});

interface ShowScene extends BalloonScene {
  show: { shows: number; heard: number; pretending: boolean; showNow(): void };
}

/** The child's voice is faked the way the match spec does it: the listeners hear a voice start (nothing is counted as a vocalization). */
function fakeVoiceStart(page: Page): Promise<void> {
  return page.evaluate(() => {
    const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners;
    listeners.voiceStart.forEach((l) => l());
  });
}

test.describe('Tato shows what the voice does (D-57)', () => {
  test('after the first calm seconds Tato sings, the wind blows by itself, and it costs and counts nothing', async ({ page }) => {
    test.setTimeout(240_000);
    await enter(page, '/?nomic&voiceshow&scene=Balloon', 'normal');
    // A sampler in the page sees what happens while the show pretends (it lasts about a second).
    await page.evaluate(() => {
      const w = window as unknown as { seen: { fastest: number; samples: number; poppedBefore: number; poppedAfter: number; pushes: number } };
      w.seen = { fastest: 0, samples: 0, poppedBefore: -1, poppedAfter: -1, pushes: 0 };
      const scene = window.__game.game.scene.getScene('Balloon') as unknown as ShowScene;
      setInterval(() => {
        if (!scene.show.pretending) return;
        // A balloon nobody touches may pop on the floor before or after the show: only what happens during it counts.
        if (w.seen.poppedBefore < 0) w.seen.poppedBefore = scene.popped;
        w.seen.poppedAfter = scene.popped;
        w.seen.pushes = scene.pushes;
        w.seen.samples++;
        w.seen.fastest = Math.max(w.seen.fastest, ...scene.speeds);
      }, 16);
    });
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as ShowScene).show.shows), { timeout: 180_000, intervals: [100] }).toBe(1);
    await expect.poll(async () => page.evaluate(() => (window as unknown as { seen: { samples: number } }).seen.samples), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/balloon-show.png' });
    // The wind lifted the balloon fast, as a real voice does.
    const seen = await page.evaluate(() => (window as unknown as { seen: { fastest: number; poppedBefore: number; poppedAfter: number } }).seen);
    expect(seen.fastest).toBeGreaterThan(300);
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as ShowScene).show.pretending), { timeout: 30_000 }).toBe(false);
    // Not a touch, not a slip because of the show, and nothing was noted as the child's voice.
    const after = await read(page);
    expect(after.pushes).toBe(0);
    expect(seen.poppedAfter).toBe(seen.poppedBefore);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
  });

  test("a real voice start draws the waves at the balloon and the game goes on; a show can be asked for", async ({ page }) => {
    test.setTimeout(120_000);
    await enter(page, '/?nomic&voiceshow&scene=Balloon', 'none');
    await expect.poll(async () => (await read(page)).points.length, { timeout: 20_000 }).toBe(1);
    const heard = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as ShowScene).show.heard);
    expect(await heard()).toBe(0);
    await fakeVoiceStart(page);
    await expect.poll(heard).toBe(1);
    expect((await read(page)).popped).toBe(0);
    // Asking for a show works at any time and ends by itself.
    await page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as ShowScene).show.showNow());
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Balloon') as unknown as ShowScene).show.pretending), { timeout: 30_000 }).toBe(false);
  });
});
