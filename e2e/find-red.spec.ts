import { expect, test, type Page } from '@playwright/test';
import { SCENES } from '../src/content/find-red';
import { activeScenes, waitForGame, tap } from './helpers';

interface State {
  index: number;
  remaining: number;
  hints: number;
  voiceHops: number;
  finished: boolean;
  chosenSpots: number[];
  reds: Array<{ key: string; x: number; y: number; found: boolean; moving: boolean }>;
  decoys: Array<{ key: string; x: number; y: number }>;
  mode: 'choose' | 'play';
  color: string;
  colorChoices: Array<{ color: string; x: number; y: number }>;
}

/** On the way in the child picks the colour to find: touch that blob and wait for the scene. */
async function pickColor(page: Page, color: string): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window.__game.game.scene.getScene('FindRed') as unknown as State).colorChoices.length), { timeout: 10_000 })
    .toBe(6);
  // The blobs pop in one after the other.
  await page.waitForTimeout(900);
  const at = await page.evaluate((c) => (window.__game.game.scene.getScene('FindRed') as unknown as State).colorChoices.find((b) => b.color === c)!, color);
  await tap(page, at.x, at.y);
  await expect
    .poll(() => page.evaluate(() => { const f = window.__game.game.scene.getScene('FindRed') as unknown as State; return f.mode === 'play' && f.reds.length > 0; }), { timeout: 15_000 })
    .toBe(true);
}

async function enter(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('FindRed'));
  await pickColor(page, 'red');
}

function state(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('FindRed') as unknown as State;
    return {
      index: s.index,
      remaining: s.remaining,
      hints: s.hints,
      voiceHops: s.voiceHops,
      finished: s.finished,
      chosenSpots: s.chosenSpots,
      reds: s.reds,
      decoys: s.decoys,
      mode: s.mode,
      color: s.color,
      colorChoices: s.colorChoices,
    };
  });
}

/**
 * Touches the i-th red thing where it is right now: some of them move, so the
 * place is read and turned into page coordinates in the same step, just before the touch.
 */
async function tapRed(page: Page, i: number): Promise<void> {
  const at = await page.evaluate((n) => {
    const game = window.__game.game;
    const red = (game.scene.getScene('FindRed') as unknown as State).reds[n]!;
    const box = game.canvas.getBoundingClientRect();
    const { width, height } = game.scale.gameSize;
    return { x: box.left + ((red.x + (width - 1920) / 2) * box.width) / width, y: box.top + ((red.y + (height - 1200) / 2) * box.height) / height };
  }, i);
  await page.mouse.click(at.x, at.y);
}

/** Starts a scene again, to see another play of it. */
async function restart(page: Page, index: number): Promise<void> {
  // Nothing is returned: the scene plugin is a huge object graph to send back.
  await page.evaluate((i) => {
    window.__game.game.scene.getScene('FindRed').scene.start('FindRed', { index: i, color: 'red' });
  }, index);
  // The restart happens on the next frame: wait for the scene that was built again.
  await page.waitForTimeout(800);
  await expect.poll(async () => (await state(page)).reds.length, { timeout: 10_000 }).toBeGreaterThan(0);
}

test.describe('without microphone: it is all played with a finger', () => {
  test('touching every red thing finishes the scene and moves on to the next one', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=FindRed');
    const first = await state(page);
    expect(first.index).toBe(0);
    expect(first.remaining).toBe(SCENES[0]!.reds.length);

    for (let i = 0; i < first.reds.length; i++) {
      await tapRed(page, i);
      await page.waitForTimeout(150);
    }
    await expect.poll(async () => (await state(page)).remaining).toBe(0);
    expect((await state(page)).reds.every((r) => r.found)).toBe(true);

    // What the scene has before the prize starts (the prize comes more than a second later).
    await page.evaluate(() => {
      const w = window as unknown as { beforePrize: Set<unknown> };
      w.beforePrize = new Set(window.__game.game.scene.getScene('FindRed')!.children.list);
    });
    // While the prize plays, everything it brings is above everything else in the scene.
    const depths = await page.waitForFunction(
      () => {
        const before = (window as unknown as { beforePrize: Set<unknown> }).beforePrize;
        const list = window.__game.game.scene.getScene('FindRed')!.children.list as unknown as Array<{ depth: number; visible: boolean }>;
        const prize = list.filter((o) => !before.has(o));
        if (prize.length < 3) return null;
        return { prize: Math.min(...prize.map((o) => o.depth)), others: Math.max(...list.filter((o) => before.has(o)).map((o) => o.depth)) };
      },
      undefined,
      { timeout: 15_000, polling: 50 },
    );
    const { prize, others } = (await depths.jsonValue())!;
    expect(prize).toBeGreaterThan(others);
    if (process.env.SHOT_PRIZE) await page.screenshot({ path: process.env.SHOT_PRIZE });

    // The prize, and then the next scene, with nothing more to touch.
    await expect.poll(async () => (await state(page)).index, { timeout: 30_000 }).toBe(1);
    const second = await state(page);
    expect(second.remaining).toBe(SCENES[1]!.reds.length);
    expect(second.reds.every((r) => !r.found)).toBe(true);
    expect(await activeScenes(page)).toContain('FindRed');
  });

  test('after the last scene it goes back to the first one', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=FindRed');
    await restart(page, SCENES.length - 1);
    const reds = (await state(page)).reds.length;
    for (let i = 0; i < reds; i++) {
      await tapRed(page, i);
      await page.waitForTimeout(150);
    }
    await expect.poll(async () => (await state(page)).index, { timeout: 30_000 }).toBe(0);
    expect((await state(page)).remaining).toBe(SCENES[0]!.reds.length);
  });

  test('touching something that is not red is not a mistake: nothing is lost or found', async ({ page }) => {
    await enter(page, '/?nomic&scene=FindRed');
    const before = await state(page);
    const sun = before.decoys.find((d) => d.key === 'sun')!;
    expect(sun).toBeDefined();
    await tap(page, sun.x, sun.y);
    // An empty piece of sky: nothing at all.
    await tap(page, 700, 150);
    await page.waitForTimeout(400);
    const after = await state(page);
    expect(after.remaining).toBe(before.remaining);
    expect(after.reds.some((r) => r.found)).toBe(false);
    expect(after.finished).toBe(false);
    // And a red one still counts afterwards.
    await tapRed(page, 0);
    await expect.poll(async () => (await state(page)).remaining).toBe(before.remaining - 1);
  });

  test('after a while without finding anything, a red thing gives a soft hint', async ({ page }) => {
    await enter(page, '/?nomic&scene=FindRed');
    expect((await state(page)).hints).toBe(0);
    await page.evaluate(() => {
      (window.__game.game.scene.getScene('FindRed') as unknown as { msUntilHint: number }).msUntilHint = 1500;
    });
    await expect.poll(async () => (await state(page)).hints, { timeout: 15_000 }).toBeGreaterThan(0);
    // A hint finds nothing by itself.
    expect((await state(page)).remaining).toBe(SCENES[0]!.reds.length);
  });

  test('every time a scene is played the red things are somewhere else', async ({ page }) => {
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=FindRed');
    const plays = new Set<string>();
    let previous = '';
    for (let i = 0; i < 3; i++) {
      await restart(page, 2);
      const now = (await state(page)).chosenSpots.join();
      expect(now).not.toBe(previous);
      plays.add(now);
      previous = now;
    }
    expect(plays.size).toBeGreaterThan(1);
  });
});

test('a moving red thing is found by touching it while it moves', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page, '/?nomic&scene=FindRed');
  // In the street the red car always drives along a lane.
  const car = (await state(page)).reds.findIndex((r) => r.key === 'red-car');
  expect(car).toBeGreaterThanOrEqual(0);
  expect((await state(page)).reds[car]!.moving).toBe(true);
  const xs: number[] = [];
  for (let k = 0; k < 3; k++) {
    xs.push((await state(page)).reds[car]!.x);
    await page.waitForTimeout(700);
  }
  expect(new Set(xs.map((x) => Math.round(x))).size, `it moves: ${xs.join(', ')}`).toBeGreaterThan(1);
  // When it is well inside the screen (not fading at the end of its lane), one touch where it is now counts.
  await expect
    .poll(
      async () => {
        const x = (await state(page)).reds[car]!.x;
        return x > 600 && x < 1500;
      },
      { timeout: 60_000, intervals: [250] },
    )
    .toBe(true);
  await tapRed(page, car);
  await expect.poll(async () => (await state(page)).reds[car]!.found).toBe(true);
  expect((await state(page)).remaining).toBe(SCENES[0]!.reds.length - 1);
});

test('with microphone: when the child makes a sound everything hops at once', async ({ page }) => {
  await enter(page, '/?scene=FindRed');
  expect((await state(page)).voiceHops).toBe(0);
  await expect.poll(async () => (await state(page)).voiceHops, { timeout: 12_000 }).toBeGreaterThan(0);
  // The voice neither finds nor loses anything.
  expect((await state(page)).remaining).toBe(SCENES[0]!.reds.length);
});

test('the child picks the colour to find on the way in, and the door remembers it', async ({ page }) => {
  await page.goto('/?nomic&scene=FindRed');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('FindRed'));
  // Nothing to find yet: six blobs to choose from.
  const before = await page.evaluate(() => {
    const f = window.__game.game.scene.getScene('FindRed') as unknown as State;
    return { mode: f.mode, reds: f.reds.length };
  });
  expect(before).toEqual({ mode: 'choose', reds: 0 });
  await pickColor(page, 'blue');
  const after = await page.evaluate(() => {
    const f = window.__game.game.scene.getScene('FindRed') as unknown as State;
    return { color: f.color, index: f.index, stored: (JSON.parse(localStorage.getItem('cat.settings') ?? '{}') as { findColor?: string }).findColor };
  });
  expect(after).toEqual({ color: 'blue', index: 0, stored: 'blue' });
  if (process.env.SHOT_FIND) await page.screenshot({ path: process.env.SHOT_FIND });
});

// --- What the voice does, shown and never asked for (D-57) ------------------------

interface ShowReading {
  shows: number;
  heard: number;
  pretending: boolean;
  /** Voices the session counted (a show must never add to it). */
  voices: number;
  voiceHops: number;
  remaining: number;
  hints: number;
  mode: string;
  /** How far up the highest thing (a colour blob or a red thing) is above its resting place. */
  lift: number;
  /** The yellow arcs of the waves that exist right now. */
  arcs: number;
}

function reading(page: Page): Promise<ShowReading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('FindRed') as unknown as {
      show: { shows: number; heard: number; pretending: boolean };
      voiceHops: number;
      remaining: number;
      hints: number;
      mode: string;
      blobs: Array<{ y: number; root: { y: number } }>;
      items: Array<{ posed: { y: number } }>;
      children: { list: Array<{ type: string }> };
    };
    const lifts = scene.mode === 'choose' ? scene.blobs.map((b) => b.y - b.root.y) : scene.items.map((i) => -i.posed.y);
    return {
      shows: scene.show.shows,
      heard: scene.show.heard,
      pretending: scene.show.pretending,
      voices: window.__game.voice.count,
      voiceHops: scene.voiceHops,
      remaining: scene.remaining,
      hints: scene.hints,
      mode: scene.mode,
      lift: Math.max(0, ...lifts),
      arcs: scene.children.list.filter((c) => c.type === 'Arc').length,
    };
  });
}

/** Waits for the moment a show is going on (checked on every frame). */
async function untilPretending(page: Page): Promise<void> {
  await page.waitForFunction(() => (window.__game.game.scene.getScene('FindRed') as unknown as { show: { pretending: boolean } }).show.pretending, undefined, {
    polling: 'raf',
    timeout: 45_000,
  });
}

/**
 * Records, on every frame while a show lasts, the most any blob or thing was lifted (a poll from the test
 * could miss a short hop on a busy machine). Read it with `highest`.
 */
async function watchHops(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('FindRed') as unknown as {
      show: { pretending: boolean };
      mode: string;
      blobs: Array<{ y: number; root: { y: number } }>;
      items: Array<{ posed: { y: number } }>;
      events: { on(event: string, fn: () => void): void };
    };
    const seen = { lift: 0 };
    (window as unknown as { seen: typeof seen }).seen = seen;
    scene.events.on('update', () => {
      if (!scene.show.pretending) return;
      const lifts = scene.mode === 'choose' ? scene.blobs.map((b) => b.y - b.root.y) : scene.items.map((i) => -i.posed.y);
      seen.lift = Math.max(seen.lift, ...lifts);
    });
  });
}

function highest(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { seen: { lift: number } }).seen.lift);
}

test.describe('Tato shows what the voice does', () => {
  // A show comes after a few calm seconds of the game's own clock, which runs slow on a busy machine.
  test.describe.configure({ timeout: 90_000 });

  test('choosing the colour: the blobs hop by themselves and Tato sings, and nothing is picked', async ({ page }) => {
    await page.goto('/?nomic&voiceshow&scene=FindRed');
    await waitForGame(page);
    await tap(page, 960, 600);
    await page.waitForFunction(() => window.__game.game.scene.isActive('FindRed'));
    await watchHops(page);
    const before = await reading(page);
    expect(before).toMatchObject({ mode: 'choose', shows: 0, voices: 0 });
    await untilPretending(page);
    const during = await reading(page);
    expect(during).toMatchObject({ mode: 'choose', shows: 1, voices: 0, voiceHops: 0 });
    expect(during.arcs).toBeGreaterThanOrEqual(before.arcs + 3);
    await page.screenshot({ path: 'test-results/voice-show-find-red-choose.png' });
    await expect.poll(async () => (await reading(page)).pretending, { timeout: 30_000 }).toBe(false);
    // The blobs hopped in the show.
    expect(await highest(page)).toBeGreaterThan(20);
    expect(await reading(page)).toMatchObject({ mode: 'choose', heard: 0, voices: 0 });
  });

  test('searching: everything hops by itself, and nothing is found, lost or counted as a voice', async ({ page }) => {
    await enter(page, '/?nomic&voiceshow&scene=FindRed');
    await watchHops(page);
    const before = await reading(page);
    expect(before).toMatchObject({ mode: 'play', shows: 0, voices: 0, voiceHops: 0, remaining: SCENES[0]!.reds.length });
    await untilPretending(page);
    const during = await reading(page);
    expect(during).toMatchObject({ shows: 1, voices: 0, voiceHops: 0 });
    expect(during.arcs).toBeGreaterThanOrEqual(before.arcs + 3);
    await page.screenshot({ path: 'test-results/voice-show-find-red-play.png' });
    await expect.poll(async () => (await reading(page)).pretending, { timeout: 30_000 }).toBe(false);
    // Everything hopped in the show, and nothing was found, lost or counted as a voice.
    expect(await highest(page)).toBeGreaterThan(20);
    expect(await reading(page)).toMatchObject({ heard: 0, voices: 0, voiceHops: 0, remaining: SCENES[0]!.reds.length });
  });

  test('a real voice draws its waves, in the search too', async ({ page }) => {
    await enter(page, '/?scene=FindRed');
    await expect.poll(async () => (await reading(page)).heard, { timeout: 12_000 }).toBeGreaterThan(0);
    expect((await reading(page)).shows).toBe(0);
  });
});
