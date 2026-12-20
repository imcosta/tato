import { expect, test, type Page } from '@playwright/test';
import { tap, waitForGame } from './helpers';

interface Spot {
  index: number;
  x: number;
  y: number;
}

interface PlatformInfo extends Spot {
  reachable: boolean;
  glideOnly: boolean;
  sink: boolean;
  critter: boolean;
  depth: number;
  hidden: boolean;
  safe: boolean;
}

interface LavaState {
  levelIndex: number;
  completed: number;
  current: number;
  lastFirm: number;
  busy: string;
  falls: number;
  starsTaken: number;
  crumbsTaken: number;
  gliding: boolean;
  setbacks: string;
  settled: boolean;
  platforms: PlatformInfo[];
  solution: Spot[];
}

type Setbacks = 'none' | 'gentle' | 'normal';

/** Enters the lava scene, with the slips setting chosen beforehand as the adult would in the panel. */
async function enter(page: Page, url: string, setbacks?: Setbacks): Promise<void> {
  if (setbacks) await page.addInitScript((s) => localStorage.setItem('cat.settings', JSON.stringify({ setbacks: s })), setbacks);
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Lava'));
  await settled(page);
}

function state(page: Page): Promise<LavaState> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('Lava') as unknown as Omit<LavaState, 'platforms' | 'solution'> & {
      platformsOnScreen(): PlatformInfo[];
      solution(): Spot[];
    };
    return {
      levelIndex: scene.levelIndex,
      completed: scene.completed,
      current: scene.current,
      lastFirm: scene.lastFirm,
      busy: scene.busy,
      falls: scene.falls,
      starsTaken: scene.starsTaken,
      crumbsTaken: scene.crumbsTaken,
      gliding: scene.gliding,
      setbacks: scene.setbacks,
      settled: scene.settled,
      platforms: scene.platformsOnScreen(),
      solution: scene.solution(),
    };
  });
}

/** Waits until the cat stands still and the camera has caught up. */
async function settled(page: Page): Promise<LavaState> {
  await expect.poll(async () => (await state(page)).settled, { timeout: 10_000 }).toBe(true);
  return state(page);
}

async function goToLevel(page: Page, n: number): Promise<void> {
  await page.evaluate((level) => {
    const scene = window.__game.game.scene.getScene('Lava') as unknown as { goToLevel(n: number): void };
    scene.goToLevel(level);
  }, n);
  await expect.poll(async () => (await state(page)).levelIndex).toBe(n);
  await settled(page);
}

/** Touches the platforms of solution() one by one until the level is done. */
async function playLevel(page: Page, screenshot?: (step: number) => Promise<void>): Promise<void> {
  const before = (await state(page)).completed;
  for (let step = 0; step < 30; step++) {
    const s = await settled(page);
    if (s.completed > before) return;
    // A child waits too: for a drifting stone to come near and for a jet to go down. Meanwhile
    // a raft may sink under the cat, so the way is read again each time.
    let next: PlatformInfo | undefined;
    await expect
      .poll(async () => {
        const now = await state(page);
        const first = now.busy === 'idle' ? now.solution[0] : undefined;
        next = first && now.platforms[first.index]!.safe ? now.platforms[first.index] : undefined;
        return !!next;
      }, { timeout: 20_000, intervals: [50] })
      .toBe(true);
    if (!next) throw new Error('unreachable');
    expect(next.x, 'the next platform is on the screen').toBeGreaterThan(0);
    expect(next.x).toBeLessThan(1920);
    await tap(page, next.x, next.y);
    await expect
      .poll(async () => {
        const now = await state(page);
        return now.completed > before || now.busy === 'idle';
      }, { timeout: 8000 })
      .toBe(true);
    await screenshot?.(step);
    if ((await state(page)).completed > before) return;
  }
  throw new Error('The flag was never reached');
}

test.describe('without a microphone: everything is played with the finger', () => {
  test('touching the platforms of the solution reaches the flag and the next level starts', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Lava');
    // Let the fade-in finish before looking.
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'test-results/lava-1.png' });
    const start = await state(page);
    expect(start.levelIndex).toBe(0);
    expect(start.solution.length).toBeGreaterThanOrEqual(3);
    await playLevel(page, async (step) => {
      if (step === 2) await page.screenshot({ path: 'test-results/lava-flag.png' });
    });
    await expect.poll(async () => (await state(page)).completed, { timeout: 5000 }).toBe(1);
    expect((await state(page)).crumbsTaken).toBeGreaterThan(0);
    // After the prize, the second level starts by itself.
    await expect.poll(async () => (await state(page)).levelIndex, { timeout: 25_000 }).toBe(1);
    const second = await settled(page);
    expect(second.completed).toBe(1);
    expect(second.current).toBe(0);
  });

  test('touching the lava or a platform out of reach changes nothing', async ({ page }) => {
    await enter(page, '/?nomic&scene=Lava');
    const before = await state(page);
    // The lava, in a few places.
    await tap(page, 960, 1120);
    await tap(page, 500, 1080);
    // A platform out of reach, on the screen.
    const far = before.platforms.find((p) => !p.reachable && p.index !== before.current && p.x > 300 && p.x < 1650)!;
    expect(far).toBeDefined();
    await tap(page, far.x, far.y);
    // A high stone only the voice reaches: the cat hints at singing, and stays where it is.
    await goToLevel(page, 1);
    const high = (await state(page)).platforms.find((p) => p.y < 500 && p.x > 300 && p.x < 1650)!;
    // (The far stone touched above may have been one a glide reaches too: only this touch is counted.)
    const hints = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as { voiceHints: number }).voiceHints);
    const hintsBefore = await hints();
    await tap(page, high.x, high.y);
    expect(await hints()).toBe(hintsBefore + 1);
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/lava-hint.png' });
    await goToLevel(page, 0);
    await page.waitForTimeout(1200);
    const after = await settled(page);
    expect(after.current).toBe(before.current);
    expect(after.completed).toBe(0);
    expect(after.falls).toBe(0);
    expect(after.levelIndex).toBe(0);
    // The home button and the clock corners never move the cat either.
    await tap(page, 110, 110 + 0);
    expect((await state(page)).current).toBe(before.current);
  });

  test("with setbacks 'normal', staying on a raft drops the cat and it comes back to the last firm platform", async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&scene=Lava', 'normal');
    expect((await state(page)).setbacks).toBe('normal');
    // The third level starts next to two rafts.
    await goToLevel(page, 2);
    const s = await state(page);
    const raft = s.platforms.find((p) => p.sink && p.reachable)!;
    expect(raft).toBeDefined();
    await tap(page, raft.x, raft.y);
    await expect.poll(async () => (await state(page)).current, { timeout: 5000 }).toBe(raft.index);
    // It wobbles, sinks and the cat ends up in the lava...
    await expect.poll(async () => (await state(page)).falls, { timeout: 8000 }).toBe(1);
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'test-results/lava-fall.png' });
    // ...and pops out back on the stone it came from. The level goes on.
    const back = await settled(page);
    expect(back.current).toBe(s.current);
    expect(back.lastFirm).toBe(s.current);
    expect(back.levelIndex).toBe(2);
    expect(back.completed).toBe(0);
    // And the raft comes back up, ready to be used again.
    await expect.poll(async () => (await state(page)).platforms[raft.index]!.depth, { timeout: 5000 }).toBe(0);
  });

  test("with setbacks 'none' nothing sinks", async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&scene=Lava', 'none');
    await goToLevel(page, 2);
    const s = await state(page);
    const raft = s.platforms.find((p) => p.sink && p.reachable)!;
    await tap(page, raft.x, raft.y);
    await expect.poll(async () => (await state(page)).current, { timeout: 5000 }).toBe(raft.index);
    await page.waitForTimeout(5000);
    const after = await state(page);
    expect(after.current).toBe(raft.index);
    expect(after.falls).toBe(0);
    expect(after.platforms[raft.index]!.depth).toBe(0);
  });

  test('a later level, with rafts and a slug, can be finished too', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Lava');
    await goToLevel(page, 4);
    await playLevel(page, async (step) => {
      if (step === 1) await page.screenshot({ path: 'test-results/lava-2.png' });
    });
    await expect.poll(async () => (await state(page)).completed, { timeout: 5000 }).toBe(1);
  });

  test('jumping through a jet that is up drops the cat in the lava, and it comes back', async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&scene=Lava', 'normal');
    // The second level: a stone, then a jet in the gap to the next one.
    await goToLevel(page, 1);
    const first = (await state(page)).solution[0]!;
    await tap(page, first.x, first.y);
    const s = await settled(page);
    expect(s.current).toBe(first.index);
    const next = s.solution[0]!;
    const jets = (): Promise<string[]> =>
      page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as { jetStates(): string[] }).jetStates());
    await expect.poll(async () => (await jets())[0], { timeout: 10_000, intervals: [30] }).toBe('up');
    await page.screenshot({ path: 'test-results/lava-jet.png' });
    await tap(page, next.x, next.y);
    await expect.poll(async () => (await state(page)).falls, { timeout: 5000 }).toBe(1);
    // Back at the start of the level, not on the stone it jumped from.
    const back = await settled(page);
    expect(back.current).not.toBe(first.index);
    expect(back.platforms[back.current]!.x).toBeLessThan(s.platforms[first.index]!.x);
    expect(back.completed).toBe(0);
  });

  test('jumping at a drifting stone that is too far falls short, into the lava', async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&scene=Lava');
    // The first level: a stone, then a ferry.
    const first = (await state(page)).solution[0]!;
    await tap(page, first.x, first.y);
    await settled(page);
    const ferry = (await state(page)).solution[0]!.index;
    let far: PlatformInfo | undefined;
    await expect.poll(async () => { const p = (await state(page)).platforms[ferry]!; far = p.reachable ? undefined : p; return !!far; }, { timeout: 10_000, intervals: [40] }).toBe(true);
    await tap(page, far!.x, far!.y);
    await expect.poll(async () => (await state(page)).falls, { timeout: 5000 }).toBe(1);
    await page.screenshot({ path: 'test-results/lava-miss.png' });
    // With gentle setbacks he comes back to the last firm stone, not to the start.
    const back = await settled(page);
    expect(back.current).toBe(first.index);
    // And with the stone near, the same touch gets there.
    await expect.poll(async () => (await state(page)).platforms[ferry]!.safe, { timeout: 10_000, intervals: [40] }).toBe(true);
    const near = (await state(page)).platforms[ferry]!;
    await tap(page, near.x, near.y);
    await expect.poll(async () => (await state(page)).current, { timeout: 5000 }).toBe(ferry);
    expect((await state(page)).falls).toBe(1);
  });

  test('jumping on a slug squashes it and it drops a star', async ({ page }) => {
    test.setTimeout(60_000);
    await enter(page, '/?nomic&scene=Lava');
    await goToLevel(page, 3);
    const s = await state(page);
    // Walk to the first dotted stone, from where the slug's stone is within reach.
    await tap(page, s.solution[0]!.x, s.solution[0]!.y);
    const near = await settled(page);
    const slugStone = near.platforms.find((p) => p.critter && p.reachable)!;
    expect(slugStone).toBeDefined();
    const slug = await page.evaluate((i) => {
      const scene = window.__game.game.scene.getScene('Lava') as unknown as {
        critters: Array<{ platform: number; x: number }>;
        scroll: number;
        level: { platforms: Array<{ y: number }> };
      };
      const c = scene.critters.find((k) => k.platform === i)!;
      return { x: c.x - scene.scroll, y: scene.level.platforms[i]!.y - 40 };
    }, slugStone.index);
    const stars = near.starsTaken;
    await tap(page, slug.x, slug.y);
    await expect.poll(async () => (await state(page)).current, { timeout: 5000 }).toBe(slugStone.index);
    // The stone's own star plus the one the slug drops.
    await expect.poll(async () => (await state(page)).starsTaken, { timeout: 5000 }).toBe(stars + 2);
    expect((await state(page)).falls).toBe(0);
  });
});

test('with a microphone: while the voice lasts, a far platform becomes reachable', async ({ page }) => {
  test.setTimeout(60_000);
  await enter(page, '/?scene=Lava');
  // The second level has a high stone with a star that only a glide reaches from the start.
  await goToLevel(page, 1);
  const s = await state(page);
  const far = s.platforms.find((p) => p.y < 500 && p.x > 300 && p.x < 1650)!;
  expect(far).toBeDefined();
  // Without the voice it is out of reach (it may already be reachable if the voice has started: then only by gliding).
  expect(!far.reachable || far.glideOnly).toBe(true);
  // Each time the simulated voice comes, the far stone glows; touch it then. Software
  // rendering is slow, so if a touch comes too late the glide is over: try with the next one.
  for (let attempt = 0; attempt < 3 && (await state(page)).current !== far.index; attempt++) {
    await expect
      .poll(async () => (await state(page)).platforms[far.index]!.glideOnly, { timeout: 12_000, intervals: [50] })
      .toBe(true);
    await tap(page, far.x, far.y);
    if (attempt === 0) await page.screenshot({ path: 'test-results/lava-glide.png' });
    await expect.poll(async () => (await state(page)).busy, { timeout: 8000 }).toBe('idle');
  }
  expect((await state(page)).current).toBe(far.index);
  // Some time after the voice, the glide is over; the cat can still come back down with the finger.
  await expect.poll(async () => (await state(page)).gliding, { timeout: 12_000 }).toBe(false);
  const after = await settled(page);
  expect(after.solution.length).toBeGreaterThan(0);
});

for (const [name, viewport] of [
  ['phone', { width: 2400, height: 1080 }],
  ['4:3', { width: 1600, height: 1200 }],
] as const) {
  test.describe(`on a ${name} screen`, () => {
    test.use({ viewport });

    test('the background covers the screen and the level can be played', async ({ page }) => {
      await enter(page, '/?nomic&scene=Lava');
      await goToLevel(page, 5);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: `test-results/lava-${name.replace(':', 'x')}.png` });
      const s = await state(page);
      await tap(page, s.solution[0]!.x, s.solution[0]!.y);
      await expect.poll(async () => (await state(page)).current, { timeout: 5000 }).toBe(s.solution[0]!.index);
    });
  });
}

interface ShowScene {
  show: { shows: number; heard: number; pretending: boolean; showNow(): void };
  voiceHints: number;
}

test.describe('Tato shows what the voice does (D-57)', () => {
  test('on a firm stone the cat sings, the far stones glow, and nothing moves, falls or counts', async ({ page }) => {
    test.setTimeout(240_000);
    await enter(page, '/?nomic&voiceshow&scene=Lava', 'normal');
    // The second level starts with stones that only a glide reaches.
    await goToLevel(page, 1);
    const before = await state(page);
    const shows = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as ShowScene).show.shows);
    // A sampler sees the cat while the show pretends (it lasts about a second).
    await page.evaluate(() => {
      const w = window as unknown as { seen: { samples: number; gliding: boolean; glow: number; moved: boolean } };
      w.seen = { samples: 0, gliding: false, glow: 0, moved: false };
      const scene = window.__game.game.scene.getScene('Lava') as unknown as ShowScene & { platformsOnScreen(): Array<{ glideOnly: boolean }>; current: number; busy: string };
      const start = scene.current;
      setInterval(() => {
        if (!scene.show.pretending) return;
        w.seen.samples++;
        w.seen.gliding ||= (scene as unknown as { gliding: boolean }).gliding;
        w.seen.glow = Math.max(w.seen.glow, scene.platformsOnScreen().filter((p) => p.glideOnly).length);
        if (scene.current !== start || scene.busy !== 'idle') w.seen.moved = true;
      }, 16);
    });
    await expect.poll(shows, { timeout: 180_000, intervals: [100] }).toBe(1);
    await expect.poll(async () => page.evaluate(() => (window as unknown as { seen: { samples: number } }).seen.samples), { timeout: 20_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/lava-show.png' });
    await expect.poll(async () => page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as ShowScene).show.pretending), { timeout: 30_000 }).toBe(false);
    const seen = await page.evaluate(() => (window as unknown as { seen: { gliding: boolean; glow: number; moved: boolean } }).seen);
    // As a real voice looks: the cat glides and the far stones glow yellow. It never moved by itself.
    expect(seen.gliding).toBe(true);
    expect(seen.glow).toBeGreaterThan(0);
    expect(seen.moved).toBe(false);
    const after = await state(page);
    expect(after.current).toBe(before.current);
    expect(after.falls).toBe(0);
    expect(after.starsTaken).toBe(before.starsTaken);
    expect(await page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as ShowScene).voiceHints)).toBe(0);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
    // When it ends the glow is gone.
    await expect.poll(async () => (await state(page)).gliding, { timeout: 10_000 }).toBe(false);
    expect((await state(page)).platforms.some((p) => p.glideOnly)).toBe(false);
  });

  test('a real voice start draws the waves at the cat, and a touch at a far stone still only hints', async ({ page }) => {
    test.setTimeout(120_000);
    await enter(page, '/?nomic&voiceshow&scene=Lava', 'normal');
    await goToLevel(page, 1);
    const heard = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as ShowScene).show.heard);
    expect(await heard()).toBe(0);
    await page.evaluate(() => {
      const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners;
      listeners.voiceStart.forEach((l) => l());
    });
    await expect.poll(heard).toBe(1);
    // The hint of D-47 still works, now with the shared waves.
    await page.waitForTimeout(3500);
    const high = (await state(page)).platforms.find((p) => p.y < 500 && p.x > 300 && p.x < 1650)!;
    await tap(page, high.x, high.y);
    await expect.poll(() => page.evaluate(() => (window.__game.game.scene.getScene('Lava') as unknown as ShowScene).voiceHints)).toBeGreaterThanOrEqual(1);
  });
});
