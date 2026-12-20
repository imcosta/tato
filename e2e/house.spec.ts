import { expect as baseExpect, test, type Page } from '@playwright/test';
import { RECORDS, SPOTS } from '../src/panel/layout';
import { activeScenes, waitForGame, tap, toPage } from './helpers';

// Software rendering is slow and the machine is often busy: give every wait and every test more room.
const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 120_000 });

const KEY: Record<string, [number, number]> = {
  '1': [670, 420], '2': [960, 420], '3': [1250, 420],
  '4': [670, 610], '5': [960, 610], '6': [1250, 610],
  '7': [670, 800], '8': [960, 800], '9': [1250, 800],
  '0': [960, 990],
};
const ADULTS: [number, number] = [1860, 1140];
/** The − and + buttons of the maze difficulty row in the adult panel. */

/** Every game of the registry, as the adult's doors: the house shows (and has already unwrapped) all of them. */
const ALL_DOORS = ['SleepingCat', 'Maze', 'FindRed', 'Nonsense', 'Memory', 'Balloon', 'Lava'];

/**
 * Opens the app and starts playing. Settings are written only if none exist
 * yet (so a reload keeps them); `extra` adds fields to them. By default the
 * house shows the four first doors (D-39); `{ doors: ALL_DOORS, openedDoors: ALL_DOORS }` shows all.
 */
async function enter(page: Page, minutes = 10, query = '', extra: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(
    ([m, more]) => {
      if (!localStorage.getItem('cat.settings')) localStorage.setItem('cat.settings', JSON.stringify({ minutes: m, ...(more as object) }));
    },
    [minutes, extra] as const,
  );
  await page.goto(`/?nomic${query}`);
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
}

/** What the tests read from the house scene. */
interface HouseView {
  stretch: number;
  walking: boolean;
  scrolls: boolean;
  layout: { doors: number[]; stretches: number; spots: number[] };
  games: Array<{ key: string }>;
  cat: { x: number; y: number };
  doorOnScreen(door: number): number;
  doorIcon(key: string): { getData(key: string): unknown } | undefined;
}

const ARROW_LEFT: [number, number] = [300, 1010];
const ARROW_RIGHT: [number, number] = [1620, 1010];

/** Reads something from the house scene; `read` runs in the page, so it can only use `h` and `arg`. */
function house<T, A = undefined>(page: Page, read: (h: HouseView, arg: A) => T, arg?: A): Promise<T> {
  return page.evaluate(
    ([source, a]) => {
      const h = window.__game.game.scene.getScene('House') as unknown as HouseView;
      return new Function('h', 'arg', `return (${source})(h, arg)`)(h, a) as T;
    },
    [read.toString(), arg] as const,
  );
}

function arrowsShown(page: Page): Promise<{ left: boolean; right: boolean }> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('House');
    const shown = (name: string): boolean => {
      const a = scene.children.getByName(name) as unknown as { visible: boolean; alpha: number } | null;
      return !!a && a.visible && a.alpha > 0.5;
    };
    return { left: shown('arrow-left'), right: shown('arrow-right') };
  });
}

/** Waits until the cat has stopped walking at a stretch. */
async function settled(page: Page, stretch: number): Promise<void> {
  await expect.poll(() => house(page, (h) => [h.stretch, h.walking]), { timeout: 10_000 }).toEqual([stretch, false]);
  await page.waitForTimeout(300);
}

async function swipe(page: Page, from: [number, number], to: [number, number]): Promise<void> {
  const a = await toPage(page, ...from);
  const b = await toPage(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
}

async function type(page: Page, passcode: string): Promise<void> {
  for (const digit of passcode) {
    await tap(page, ...KEY[digit]!);
    await page.waitForTimeout(120);
  }
}

function storedSettings(page: Page): Promise<{ passcode?: string; difficulty?: number; findColor?: string; memoryLevel?: number; setbacks?: string; minutes?: number; sensitivity?: number; microphone?: string; voicePhrase?: boolean }> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('cat.settings') ?? '{}'));
}

test('the doors lead to each game and the house button comes back', async ({ page }) => {
  // The first four games, on the one screen the house had before the hallway.
  await enter(page, 10, '&doors=4');
  const doors: Array<[number, string]> = [[230, 'SleepingCat'], [590, 'Maze'], [1330, 'FindRed'], [1690, 'Nonsense']];
  for (const [x, scene] of doors) {
    await tap(page, x, 700);
    await expect.poll(() => activeScenes(page)).toEqual([scene]);
    await page.waitForTimeout(400);
    await tap(page, 110, 110);
    await expect.poll(() => activeScenes(page)).toEqual(['House']);
    await page.waitForTimeout(400);
  }
});

test('when time runs out the farewell comes and the session is logged', async ({ page }) => {
  await enter(page);
  await tap(page, 230, 700);
  await expect.poll(() => activeScenes(page)).toEqual(['SleepingCat']);
  await page.evaluate(() => window.__game.session.shorten(300));
  await expect.poll(() => activeScenes(page)).toEqual(['Farewell']);
  const log = await page.evaluate(() => JSON.parse(localStorage.getItem('cat.log') ?? '[]'));
  expect(log).toHaveLength(1);
  expect(Object.keys(log[0].doors)).toEqual(['House', 'SleepingCat']);

  // From the farewell, touching the screen does not start playing again.
  await tap(page, 960, 600);
  await tap(page, 230, 700);
  await page.waitForTimeout(500);
  expect(await activeScenes(page)).toEqual(['Farewell']);
});

test('the adult panel asks to choose a passcode, then requires it, and changes its settings', async ({ page }) => {
  await enter(page);
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await type(page, '2580');
  // The keypad takes a moment to switch to "repeat the code"; slow machines need more than a blink.
  await page.waitForTimeout(1200);
  await type(page, '2580');
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  expect((await storedSettings(page)).passcode).toBe('2580');

  // The level of the maze and the memory game is shown, not set: it follows the child.
  // The choices and the steppers of the panel.
  await tap(page, SPOTS.setbacks[2]!.x, SPOTS.setbacks[2]!.y);
  await expect.poll(async () => (await storedSettings(page)).setbacks).toBe('normal');
  const minutes = (await storedSettings(page)).minutes as number;
  await tap(page, SPOTS.minutes.plus.x, SPOTS.minutes.plus.y);
  await expect.poll(async () => (await storedSettings(page)).minutes).toBe(minutes + 5);
  await tap(page, SPOTS.minutes.minus.x, SPOTS.minutes.minus.y);
  await expect.poll(async () => (await storedSettings(page)).minutes).toBe(minutes);
  await tap(page, SPOTS.sensitivity.plus.x, SPOTS.sensitivity.plus.y);
  await expect.poll(async () => (await storedSettings(page)).sensitivity).toBe(0.6);
  // The microphone switch: off, and on again.
  const before = (await storedSettings(page)).microphone;
  await tap(page, SPOTS.microphone.x, SPOTS.microphone.y);
  await expect.poll(async () => (await storedSettings(page)).microphone).not.toBe(before);

  // The switch "Contar qué hace la voz" (D-57) is on by default; off and on again.
  expect((await storedSettings(page)).voicePhrase).toBe(true);
  await tap(page, SPOTS.voicePhrase.x, SPOTS.voicePhrase.y);
  await expect.poll(async () => (await storedSettings(page)).voicePhrase).toBe(false);
  await tap(page, SPOTS.voicePhrase.x, SPOTS.voicePhrase.y);
  await expect.poll(async () => (await storedSettings(page)).voicePhrase).toBe(true);
  await tap(page, SPOTS.voicePhrase.x, SPOTS.voicePhrase.y);
  await expect.poll(async () => (await storedSettings(page)).voicePhrase).toBe(false);

  // The version is shown, and looking for a new one says the game is up to date (the test server has none).
  const version = (): Promise<string> =>
    page.evaluate(() => (window.__game.game.scene.getScene('Panel').children.getByName('version') as unknown as { text: string }).text);
  expect(await version()).toMatch(/^Versión \d/);
  await tap(page, SPOTS.update.x, SPOTS.update.y);
  await expect.poll(version).toMatch(/^Al día/);

  if (process.env.SHOT_PANEL) await page.screenshot({ path: process.env.SHOT_PANEL });

  // Back to the house and try a wrong passcode: it closes without a message.
  await tap(page, SPOTS.back.x, SPOTS.back.y);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await type(page, '1111');
  await expect.poll(() => activeScenes(page)).toEqual(['House']);

  // With the right passcode it gets in. On a computer it can be typed, also on the numeric keypad.
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await page.keyboard.press('9');
  await page.keyboard.press('Backspace');
  for (const key of ['Numpad2', '5', 'Numpad8', '0']) await page.keyboard.press(key);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
});

test('without a time limit there is no clock and no farewell, and the adult can say goodbye at any time', async ({ page }) => {
  await enter(page, 0);
  expect(await page.evaluate(() => window.__game.session.unlimited)).toBe(true);
  await page.evaluate(() => window.__game.session.shorten(0));
  await page.waitForTimeout(800);
  expect(await activeScenes(page)).toEqual(['House']);

  await tap(page, ...ADULTS);
  await type(page, '2580');
  // The keypad takes a moment to switch to "repeat the code"; slow machines need more than a blink.
  await page.waitForTimeout(1200);
  await type(page, '2580');
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await tap(page, SPOTS.farewell.x, SPOTS.farewell.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Farewell']);
});

test('with four doors the house fits on one screen and there are no arrows', async ({ page }) => {
  await enter(page, 10, '&doors=4');
  expect(await house(page, (h) => [h.scrolls, h.stretch, h.cat.x])).toEqual([false, 0, 960]);
  expect(await arrowsShown(page)).toEqual({ left: false, right: false });
  // A swipe does nothing.
  await swipe(page, [1400, 600], [500, 600]);
  await page.waitForTimeout(400);
  expect(await house(page, (h) => [h.stretch, h.cat.x])).toEqual([0, 960]);
});

test('with more doors the arrows and a swipe walk the cat along the hallway, and the way back lands on the same stretch', async ({ page }) => {
  await enter(page, 10, '&doors=7');
  expect(await house(page, (h) => [h.scrolls, h.layout.stretches, h.stretch])).toEqual([true, 3, 0]);
  expect(await arrowsShown(page)).toEqual({ left: false, right: true });
  // Door 4 is off the screen at first.
  expect(await house(page, (h) => h.doorOnScreen(4))).toBeGreaterThan(1920);

  await tap(page, ...ARROW_RIGHT);
  // The cat walks: it leaves its rug before the hallway has finished moving.
  await expect.poll(() => house(page, (h) => h.cat.x)).toBeGreaterThan(1000);
  await settled(page, 1);
  expect(await house(page, (h) => h.cat.x)).toBe(2060);
  expect(await arrowsShown(page)).toEqual({ left: true, right: true });
  // Doors 4 and 5 came into view, doors 2 and 3 are still there as an anchor.
  const onScreen = await house(page, (h) => h.layout.doors.map((_, i) => h.doorOnScreen(i)));
  for (const d of [2, 3, 4, 5]) expect(onScreen[d]).toBeGreaterThan(160);
  for (const d of [2, 3, 4, 5]) expect(onScreen[d]).toBeLessThan(1760);

  // A swipe to the left goes on to the end; there the right arrow goes away.
  await swipe(page, [1400, 600], [500, 600]);
  await settled(page, 2);
  expect(await arrowsShown(page)).toEqual({ left: true, right: false });
  // At the end, the arrow is gone and a swipe further does nothing.
  await swipe(page, [1400, 600], [500, 600]);
  await page.waitForTimeout(500);
  expect(await house(page, (h) => h.stretch)).toBe(2);

  // The last door opens its game.
  const [x, game] = await house(page, (h) => [h.doorOnScreen(6), h.games[6]!.key] as const);
  await tap(page, x, 700);
  await expect.poll(() => activeScenes(page)).toEqual([game]);
  await page.waitForTimeout(400);
  await tap(page, 110, 110);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  // Back on the same stretch, with that door in view and the cat on its rug.
  expect(await house(page, (h) => [h.stretch, h.cat.x, h.doorOnScreen(6)])).toEqual([2, 3160, x]);
  expect(await arrowsShown(page)).toEqual({ left: true, right: false });

  await tap(page, ...ARROW_LEFT);
  await settled(page, 1);
  expect(await house(page, (h) => h.cat.x)).toBe(2060);
});

test('every mini game of the registry has its door, reachable along the hallway', async ({ page }) => {
  test.setTimeout(120_000);
  // The adult enabled them all (and the child already opened them, so none is a gift).
  await enter(page, 10, '', { doors: ALL_DOORS, openedDoors: ALL_DOORS });
  const games = await house(page, (h) => h.games.map((g) => g.key));
  expect(games).toEqual(ALL_DOORS);
  for (let i = 0; i < games.length; i++) {
    // Walk right until the door is wholly on the screen.
    while ((await house(page, (h, d) => h.doorOnScreen(d), i)) > 1920 - 170) {
      const stretch = await house(page, (h) => h.stretch);
      await tap(page, ...ARROW_RIGHT);
      await settled(page, stretch + 1);
    }
    const x = await house(page, (h, d) => h.doorOnScreen(d), i);
    await tap(page, x, 700);
    await expect.poll(() => activeScenes(page)).toEqual([games[i]]);
    await page.waitForTimeout(400);
    await tap(page, 110, 110);
    await expect.poll(() => activeScenes(page)).toEqual(['House']);
    await page.waitForTimeout(400);
  }
});

// Screenshots of the hallway for a person to look at: SHOT_HALL=<folder>.
const shots = process.env.SHOT_HALL;
for (const count of [5, 6, 9]) {
  test(`screenshots of the hallway with ${count} doors`, async ({ page }) => {
    test.skip(!shots, 'only with SHOT_HALL');
    test.setTimeout(120_000);
    await enter(page, 10, `&doors=${count}`);
    await page.waitForTimeout(600);
    const stretches = await house(page, (h) => h.layout.stretches);
    for (let k = 0; k < stretches; k++) {
      if (k > 0) {
        await tap(page, ...ARROW_RIGHT);
        if (count === 9 && k === 1) {
          await page.waitForTimeout(450);
          await page.screenshot({ path: `${shots}/walk-${count}.png` });
        }
        await settled(page, k);
      }
      await page.screenshot({ path: `${shots}/hall-${count}-${k}.png` });
    }
    if (count === 5) {
      for (const [w, h] of [[2400, 1080], [1600, 1200]] as const) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${shots}/hall-${count}-last-${w}x${h}.png` });
        await tap(page, ...ARROW_LEFT);
        await settled(page, 0);
        await page.screenshot({ path: `${shots}/hall-${count}-0-${w}x${h}.png` });
        await tap(page, ...ARROW_RIGHT);
        await settled(page, 1);
      }
    }
  });
}

test('the game opens on the stretch of the hallway where the cat was left', async ({ page }) => {
  test.setTimeout(60_000);
  await enter(page, 10, '', { doors: ALL_DOORS, openedDoors: ALL_DOORS });
  expect(await house(page, (h) => h.stretch)).toBe(0);
  // The entrance (the light comes on) ends with the first touch; then the cat walks one stretch.
  await page.waitForTimeout(3500);
  await tap(page, ...ARROW_RIGHT);
  await settled(page, 1);
  // The game is closed and opened again: another day.
  await page.reload();
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  expect(await house(page, (h) => [h.stretch, h.cat.x])).toEqual([1, await house(page, (h) => h.layout.spots[1])]);
});

test('the records screen adds up what happened behind each door', async ({ page }) => {
  const today = new Date().toISOString();
  const old = new Date(Date.now() - 20 * 86_400_000).toISOString();
  await page.addInitScript(
    ([a, b]) => {
      const door = (ms: number, visits: number, rounds: number, slips: number) => ({ ms, vocalizations: 2, visits, rounds, slips });
      localStorage.setItem(
        'cat.log',
        JSON.stringify([
          { start: b, durationMs: 600_000, vocalizations: 4, doors: { House: door(60_000, 3, 0, 0), Maze: door(300_000, 2, 5, 0) } },
          { start: a, durationMs: 480_000, vocalizations: 6, doors: { Lava: door(240_000, 3, 1, 9), Maze: door(120_000, 1, 2, 0), SleepingCat: { ms: 30_000, vocalizations: 1 } } },
        ]),
      );
    },
    [today, old] as const,
  );
  await enter(page, 10, '', { passcode: '2580' });
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  for (const key of ['2', '5', '8', '0']) await page.keyboard.press(key);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await tap(page, SPOTS.records.x, SPOTS.records.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Records']);
  const rows = (): Promise<string[][]> => page.evaluate(() => (window.__game.game.scene.getScene('Records') as unknown as { rows: string[][] }).rows);
  // The last 7 days: only today's session; a record from before the new counts shows zeros.
  expect(await rows()).toEqual([
    ['El gato duerme', '0', '<1 min', '1', '0', '0'],
    ['Laberintos', '1', '2 min', '2', '2', '0'],
    ['Piso es lava', '3', '4 min', '2', '1', '9'],
  ]);
  await page.screenshot({ path: 'test-results/records.png' });
  await tap(page, RECORDS.period[1]!.x, RECORDS.period[1]!.y);
  expect((await rows())[1]).toEqual(['Laberintos', '3', '7 min', '4', '7', '0']);
  await tap(page, RECORDS.back.x, RECORDS.back.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
});

test('the voice-sentence switch of the panel survives a reload', async ({ page }) => {
  await enter(page, 10, '', { passcode: '2580', voicePhrase: false });
  expect((await storedSettings(page)).voicePhrase).toBe(false);
  await page.reload();
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  expect((await storedSettings(page)).voicePhrase).toBe(false);
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await type(page, '2580');
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  // The panel read the saved value: one touch turns it on, and that is saved too.
  await tap(page, SPOTS.voicePhrase.x, SPOTS.voicePhrase.y);
  await expect.poll(async () => (await storedSettings(page)).voicePhrase).toBe(true);
  await page.reload();
  await waitForGame(page);
  expect((await storedSettings(page)).voicePhrase).toBe(true);
});
