import { expect, test, type Page } from '@playwright/test';
import { tap, toPage, waitForGame } from './helpers';

interface Point {
  x: number;
  y: number;
}

interface SeekScene {
  ready: boolean;
  level: number;
  theme: string;
  seed: number;
  zoom: number;
  minZoom: number;
  maxZoom: number;
  viewX: number;
  viewY: number;
  found: boolean;
  extrasFound: string[];
  hints: number;
  lastHint: string | null;
  msUntilHint: number;
  decoyPresses: number;
  atlasBytes: number;
  spriteCount: number;
  lod: string;
  tatoWorld: Point;
  layout: { width: number; height: number };
  tatoOnScreen(): Point & { onScreen: boolean };
  extrasOnScreen(): Array<Point & { key: string; found: boolean; wx: number; wy: number }>;
  decoyOnScreen(): Point | null;
  lookAt(x: number, y: number, zoom: number): void;
  play(level: number, theme: string, seed: number): void;
}

type State = Omit<SeekScene, 'tatoOnScreen' | 'extrasOnScreen' | 'decoyOnScreen' | 'lookAt' | 'play' | 'layout'>;

function state(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Seek') as unknown as SeekScene;
    return {
      ready: s.ready,
      level: s.level,
      theme: s.theme,
      seed: s.seed,
      zoom: s.zoom,
      minZoom: s.minZoom,
      maxZoom: s.maxZoom,
      viewX: s.viewX,
      viewY: s.viewY,
      found: s.found,
      extrasFound: [...s.extrasFound],
      hints: s.hints,
      lastHint: s.lastHint,
      msUntilHint: s.msUntilHint,
      decoyPresses: s.decoyPresses,
      atlasBytes: s.atlasBytes,
      spriteCount: s.spriteCount,
      lod: s.lod,
      tatoWorld: s.tatoWorld,
    };
  });
}

async function ready(page: Page): Promise<State> {
  await expect
    .poll(() => page.evaluate(() => window.__game.game.scene.isActive('Seek') && (window.__game.game.scene.getScene('Seek') as unknown as SeekScene).ready), {
      timeout: 60_000,
    })
    .toBe(true);
  return state(page);
}

async function enter(page: Page, setbacks?: 'none' | 'gentle' | 'normal', query = ''): Promise<State> {
  if (setbacks) await page.addInitScript((s) => localStorage.setItem('cat.settings', JSON.stringify({ setbacks: s })), setbacks);
  await page.goto(`/?nomic&scene=Seek${query}`);
  await waitForGame(page);
  await tap(page, 960, 600);
  return ready(page);
}

/** Starts a chosen scene and waits for it. */
async function play(page: Page, level: number, theme: string, seed: number): Promise<State> {
  await page.evaluate(([l, t, s]) => (window.__game.game.scene.getScene('Seek') as unknown as SeekScene).play(l as number, t as string, s as number), [level, theme, seed] as const);
  await page.waitForTimeout(300);
  return ready(page);
}

const call = <T>(page: Page, fn: string, ...args: number[]): Promise<T> =>
  page.evaluate(
    ([name, a]) => {
      const s = window.__game.game.scene.getScene('Seek') as unknown as Record<string, (...x: number[]) => unknown>;
      return s[name as string]!(...(a as number[])) as T;
    },
    [fn, args] as const,
  );

async function lookAt(page: Page, x: number, y: number, zoom: number): Promise<void> {
  await call(page, 'lookAt', x, y, zoom);
  await page.waitForTimeout(150);
}

async function lookWhole(page: Page): Promise<void> {
  await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Seek') as unknown as SeekScene;
    s.lookAt(s.layout.width / 2, s.layout.height / 2, 0.01);
  });
  await page.waitForTimeout(250);
}

/** A drag with the mouse, in design px. */
async function drag(page: Page, from: Point, to: Point): Promise<void> {
  const a = await toPage(page, from.x, from.y);
  const b = await toPage(page, to.x, to.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
}

test('pressing Tato finds him and the next place starts, another theme and a little harder', async ({ page }) => {
  test.setTimeout(120_000);
  const s = await enter(page);
  expect(s.level).toBe(0);
  expect(s.theme).toBe('park');
  await lookAt(page, s.tatoWorld.x, s.tatoWorld.y, 1.2);
  const at = await call<Point & { onScreen: boolean }>(page, 'tatoOnScreen');
  expect(at.onScreen).toBe(true);
  await tap(page, at.x, at.y);
  await expect.poll(async () => (await state(page)).found).toBe(true);
  // The prize, then the next scene.
  await expect.poll(async () => (await state(page)).theme, { timeout: 30_000 }).toBe('beach');
  const next = await ready(page);
  expect(next.level).toBe(1);
  expect(next.found).toBe(false);
});

test('pressing someone else is never a mistake, and a drag pans without pressing', async ({ page }) => {
  test.setTimeout(90_000);
  const s = await enter(page);
  await lookAt(page, s.tatoWorld.x, s.tatoWorld.y, 1.0);
  // Somewhere else on the map, so the decoy is far from Tato.
  await lookAt(page, s.tatoWorld.x < 1400 ? 2200 : 700, s.tatoWorld.y < 900 ? 1300 : 500, 1.0);
  const decoy = await call<Point | null>(page, 'decoyOnScreen');
  expect(decoy).not.toBeNull();
  await tap(page, decoy!.x, decoy!.y);
  await expect.poll(async () => (await state(page)).decoyPresses).toBe(1);
  const after = await state(page);
  expect(after.found).toBe(false);
  expect(after.level).toBe(0);

  // A drag that starts on someone moves the map and presses nobody.
  const before = await state(page);
  await drag(page, decoy!, { x: decoy!.x - 300, y: decoy!.y - 160 });
  await page.waitForTimeout(400);
  const moved = await state(page);
  expect(Math.abs(moved.viewX - before.viewX) + Math.abs(moved.viewY - before.viewY)).toBeGreaterThan(150);
  expect(moved.decoyPresses).toBe(1);
  expect(moved.found).toBe(false);
});

test('plus and minus zoom in steps and stay within the limits', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  await lookWhole(page);
  const whole = await state(page);
  expect(whole.zoom).toBeCloseTo(whole.minZoom, 3);
  // Minus at the widest view does nothing.
  await tap(page, 1816, 1080);
  await page.waitForTimeout(500);
  expect((await state(page)).zoom).toBeCloseTo(whole.minZoom, 3);
  await tap(page, 1816, 860);
  await expect.poll(async () => (await state(page)).zoom).toBeGreaterThan(whole.minZoom * 1.4);
  for (let i = 0; i < 6; i++) {
    await tap(page, 1816, 860);
    await page.waitForTimeout(450);
  }
  expect((await state(page)).zoom).toBeCloseTo(whole.maxZoom, 3);
  for (let i = 0; i < 8; i++) {
    await tap(page, 1816, 1080);
    await page.waitForTimeout(450);
  }
  const back = await state(page);
  expect(back.zoom).toBeCloseTo(back.minZoom, 3);
  expect(back.found).toBe(false);
  expect(back.decoyPresses).toBe(0);
});

test('two fingers pinch to zoom', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  await lookWhole(page);
  const before = await state(page);
  const client = await page.context().newCDPSession(page);
  const a0 = await toPage(page, 860, 600);
  const b0 = await toPage(page, 1060, 600);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<{ x: number; y: number; id: number }>) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [{ ...a0, id: 1 }, { ...b0, id: 2 }]);
  for (let i = 1; i <= 10; i++) {
    const a = await toPage(page, 860 - i * 30, 600);
    const b = await toPage(page, 1060 + i * 30, 600);
    await touch('touchMove', [{ ...a, id: 1 }, { ...b, id: 2 }]);
    await page.waitForTimeout(40);
  }
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const after = await state(page);
  expect(after.zoom).toBeGreaterThan(before.zoom * 1.8);
  // A pinch is never a press.
  expect(after.decoyPresses).toBe(0);
  expect(after.found).toBe(false);
});

test('the extras fly to the tray', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page);
  const extras = await call<Array<{ key: string; wx: number; wy: number }>>(page, 'extrasOnScreen');
  expect(extras).toHaveLength(3);
  for (const [i, e] of extras.entries()) {
    await lookAt(page, e.wx, e.wy, 1.2);
    const now = (await call<Array<Point & { key: string }>>(page, 'extrasOnScreen'))[i]!;
    await tap(page, now.x, now.y);
    await expect.poll(async () => (await state(page)).extrasFound.length).toBe(i + 1);
    await page.waitForTimeout(1000);
  }
  await page.screenshot({ path: 'test-results/seek-extras-in-tray.png' });
  expect((await state(page)).found).toBe(false);
});

test('a hint comes after a while without finding anything', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page, 'none');
  expect((await state(page)).msUntilHint).toBe(30_000);
  await page.evaluate(() => ((window.__game.game.scene.getScene('Seek') as unknown as SeekScene).msUntilHint = 1500));
  await expect.poll(async () => (await state(page)).hints, { timeout: 10_000 }).toBeGreaterThanOrEqual(1);
  expect((await state(page)).lastHint).toBe('nudge');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/seek-hint-nudge.png' });
});

test('the hint follows the adult setting, and Tato\'s picture never points at him', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page, 'normal');
  const s = await state(page);
  expect(s.msUntilHint).toBe(120_000);
  await tap(page, 135, 1060);
  await page.waitForTimeout(600);
  expect((await state(page)).hints).toBe(0);
  await page.evaluate(() => ((window.__game.game.scene.getScene('Seek') as unknown as SeekScene).msUntilHint = 1000));
  await expect.poll(async () => (await state(page)).lastHint, { timeout: 10_000 }).toBe('nudge');
});

test('with microphone: only a long voice makes Tato shiver, and the voice finds nothing by itself', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?scene=Seek');
  await waitForGame(page);
  await tap(page, 960, 600);
  await ready(page);
  type Voiced = { voiceAnswers: number; voiceStart(): void; voiceEnd(): void; time: { now: number }; nextShiver: number };
  const answers = (): Promise<number> => page.evaluate(() => (window.__game.game.scene.getScene('Seek') as unknown as Voiced).voiceAnswers);
  // The short bursts of the simulated microphone are not enough: Tato stays as he is.
  await page.waitForTimeout(6000);
  expect(await answers()).toBe(0);
  // A voice that lasts makes him shiver, and only after a good while.
  expect(await page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('Seek') as unknown as Voiced;
    scene.voiceEnd();
    scene.voiceStart();
    return scene.nextShiver - scene.time.now;
  })).toBeGreaterThan(2000);
  const s = await state(page);
  expect(s.found).toBe(false);
  expect(s.extrasFound).toEqual([]);
});

test('with ?voiceshow: the show is made on the wanted picture, never on the hidden Tato, and nothing is counted', async ({ page }) => {
  test.setTimeout(90_000);
  await enter(page, undefined, '&voiceshow');
  type Probe = {
    show: { shows: number; heard: number; pretending: boolean };
    wanted: { angle: number };
    tato: { dy: number; angle: number; sx: number; sy: number; busy: boolean };
    voiceAnswers: number;
  };
  await page.evaluate(() => {
    const w = window as unknown as { __saw: boolean; __tatoMoved: boolean };
    w.__saw = false;
    w.__tatoMoved = false;
    const s = window.__game.game.scene.getScene('Seek') as unknown as Probe & { events: { on(e: string, f: () => void): void } };
    // Looked at in every frame, so a slow machine misses nothing.
    s.events.on('update', () => {
      if (!s.show) return;
      // The poster shivers while the show pretends; the hidden Tato never moves.
      if (s.show.pretending && Math.abs(s.wanted.angle) > 1) w.__saw = true;
      if (s.tato.busy || s.tato.dy !== 0 || s.tato.angle !== 0) w.__tatoMoved = true;
    });
  });
  const read = (): Promise<{ shows: number; heard: number; saw: boolean; moved: boolean; voice: number; answers: number }> =>
    page.evaluate(() => {
      const s = window.__game.game.scene.getScene('Seek') as unknown as Probe;
      const w = window as unknown as { __saw: boolean; __tatoMoved: boolean };
      return { shows: s.show.shows, heard: s.show.heard, saw: w.__saw, moved: w.__tatoMoved, voice: window.__game.voice.count, answers: s.voiceAnswers };
    });
  await expect.poll(async () => (await read()).shows, { timeout: 40_000 }).toBe(1);
  await expect.poll(async () => (await read()).saw, { timeout: 5_000 }).toBe(true);
  await page.screenshot({ path: 'test-results/seek-voice-show.png' });
  const s = await read();
  expect(s.moved).toBe(false);
  expect(s.voice).toBe(0);
  expect(s.answers).toBe(0);
  const after = await state(page);
  expect(after.found).toBe(false);
  expect(after.hints).toBe(0);
  expect(after.extrasFound).toEqual([]);
  expect(after.decoyPresses).toBe(0);
  // A short real voice only draws the waves of "I hear you" on the picture: Tato does not answer it.
  await page.evaluate(() => {
    const listeners = (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void>; voiceEnd: Set<() => void> } }).listeners;
    listeners.voiceStart.forEach((l) => l());
    listeners.voiceEnd.forEach((l) => l());
  });
  const heard = await read();
  expect(heard.heard).toBe(1);
  expect(heard.answers).toBe(0);
  expect(heard.moved).toBe(false);
  await page.screenshot({ path: 'test-results/seek-voice-heard.png' });
});

test('screenshots of every theme, easy and hard, and the frame rate of the densest scene', async ({ page }) => {
  test.setTimeout(240_000);
  await enter(page);
  for (const theme of ['park', 'beach', 'fair']) {
    for (const level of [0, 4]) {
      const s = await play(page, level, theme, 1000 + level);
      await lookWhole(page);
      await page.screenshot({ path: `test-results/seek-${theme}-${level}-whole.png` });
      await lookAt(page, s.tatoWorld.x, s.tatoWorld.y, 1.1);
      await page.screenshot({ path: `test-results/seek-${theme}-${level}-tato.png` });
    }
  }
  // Other screens: a wide phone and a 4:3 tablet.
  for (const [w, h] of [[2400, 1080], [1600, 1200]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(400);
    await lookWhole(page);
    await page.screenshot({ path: `test-results/seek-screen-${w}x${h}.png` });
  }
  await page.setViewportSize({ width: 1920, height: 1200 });
  await page.waitForTimeout(400);
  // The densest: the hardest park (the most sprites).
  const dense = await play(page, 4, 'park', 1004);
  const fps = async (): Promise<number> => {
    await page.waitForTimeout(1500);
    const samples: number[] = [];
    for (let i = 0; i < 6; i++) {
      samples.push(await page.evaluate(() => window.__game.game.loop.actualFps));
      await page.waitForTimeout(500);
    }
    return samples.reduce((a, b) => a + b, 0) / samples.length;
  };
  await lookWhole(page);
  const whole = await fps();
  await lookAt(page, dense.tatoWorld.x, dense.tatoWorld.y, 1.1);
  const close = await fps();
  const s = await state(page);
  const shown = await page.evaluate(() => (window.__game.game.scene.getScene('Seek') as unknown as { shownItems: number }).shownItems);
  await play(page, 0, 'park', 1000);
  await lookWhole(page);
  const easy = await fps();
  const atlasMs = await page.evaluate(() => (window.__game.game.scene.getScene('Seek') as unknown as { atlasMs: number }).atlasMs);
  console.log(`seek atlas drawn in ${atlasMs.toFixed(0)} ms`);
  console.log(`seek fps of the easiest scene (whole map): ${easy.toFixed(1)}; items drawn when zoomed in on the densest: ${shown}`);
  console.log(`seek fps (software rendering): whole map ${whole.toFixed(1)}, zoomed in ${close.toFixed(1)}; sprites ${s.spriteCount}; atlas ${(s.atlasBytes / 1048576).toFixed(1)} MiB`);
  expect(whole).toBeGreaterThan(1);
});
