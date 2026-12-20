// The adult decides which doors the house shows and in which order (D-39):
// the "Puertas" screen of the panel, and the gift a newly enabled door is.

import { expect as baseExpect, test, type Page } from '@playwright/test';
import { SPOTS } from '../src/panel/layout';
import { activeScenes, tap, waitForGame } from './helpers';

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
/** The "Puertas" button of the panel, and the "Volver" buttons of the panel and of the doors screen. */
const PANEL_DOORS: [number, number] = [SPOTS.doors.x, SPOTS.doors.y];
const PANEL_BACK: [number, number] = [SPOTS.back.x, SPOTS.back.y];
const DOORS_BACK: [number, number] = [960, 1108];
const HOUSE_BUTTON: [number, number] = [110, 110];
const DEFAULT_DOORS = ['SleepingCat', 'Maze', 'FindRed', 'Nonsense'];

/** Opens the app with a passcode already chosen (2580) and starts playing. */
async function enter(page: Page, extra: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(
    (more) => {
      if (!localStorage.getItem('cat.settings')) localStorage.setItem('cat.settings', JSON.stringify({ minutes: 10, passcode: '2580', ...(more as object) }));
    },
    extra,
  );
  await page.goto('/?nomic');
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
}

interface HouseView {
  wrapped: string[];
  stretch: number;
  games: Array<{ key: string }>;
  cat: { x: number };
  doorOnScreen(door: number): number;
  children: { getByName(name: string): { getByName(name: string): { list: Array<{ texture?: { key: string } }> } } };
}

interface DoorsView {
  rowKeys: string[];
  enabled: string[];
  noteText: string;
  switchPoint(key: string): { x: number; y: number };
  upPoint(key: string): { x: number; y: number };
  downPoint(key: string): { x: number; y: number };
  voiceLine(key: string): { text: string; width: number } | null;
}

/** Reads something from a scene; `read` runs in the page, so it can only use `v` and `arg`. */
function view<V, T, A = undefined>(page: Page, scene: string, read: (v: V, arg: A) => T, arg?: A): Promise<T> {
  return page.evaluate(
    ([key, source, a]) => {
      const v = window.__game.game.scene.getScene(key as string);
      return new Function('v', 'arg', `return (${source})(v, arg)`)(v, a) as T;
    },
    [scene, read.toString(), arg] as const,
  );
}
const house = <T, A = undefined>(page: Page, read: (v: HouseView, arg: A) => T, arg?: A): Promise<T> => view(page, 'House', read, arg);
const doors = <T, A = undefined>(page: Page, read: (v: DoorsView, arg: A) => T, arg?: A): Promise<T> => view(page, 'Doors', read, arg);

function stored(page: Page): Promise<{ doors: string[]; openedDoors: string[] }> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('cat.settings') ?? '{}'));
}

async function type(page: Page, passcode: string): Promise<void> {
  for (const digit of passcode) {
    await tap(page, ...KEY[digit]!);
    await page.waitForTimeout(120);
  }
}

/** House -> passcode -> panel -> "Puertas". */
async function openDoorsScreen(page: Page): Promise<void> {
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await type(page, '2580');
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await tap(page, ...PANEL_DOORS);
  await expect.poll(() => activeScenes(page)).toEqual(['Doors']);
  await page.waitForTimeout(300);
}

/** Doors screen -> panel -> house. */
async function backToHouse(page: Page): Promise<void> {
  await tap(page, ...DOORS_BACK);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await tap(page, ...PANEL_BACK);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  await page.waitForTimeout(500);
}

async function tapSwitch(page: Page, key: string): Promise<void> {
  const p = await doors(page, (d, k) => d.switchPoint(k), key);
  await tap(page, p.x, p.y);
  await page.waitForTimeout(150);
}

test('by default the house shows four doors and none is wrapped', async ({ page }) => {
  await enter(page);
  expect(await house(page, (h) => h.games.map((g) => g.key))).toEqual(DEFAULT_DOORS);
  expect(await house(page, (h) => h.wrapped)).toEqual([]);
  expect(await house(page, (h) => h.stretch)).toBe(0);
});

test('enabling a door in the panel puts a wrapped gift at the end of the house, which unwraps and then opens', async ({ page }) => {
  await enter(page);
  await openDoorsScreen(page);
  expect(await doors(page, (d) => d.rowKeys)).toEqual([...DEFAULT_DOORS, 'Memory', 'Balloon', 'Lava', 'Match', 'Seek', 'Fly', 'Draw']);
  expect(await doors(page, (d) => d.enabled)).toEqual(DEFAULT_DOORS);
  await page.screenshot({ path: 'test-results/doors-panel-default.png' });

  // Enabling Memotest puts it at the end; the others stay and the opened list does not change.
  await tapSwitch(page, 'Memory');
  expect(await doors(page, (d) => d.enabled)).toEqual([...DEFAULT_DOORS, 'Memory']);
  expect((await stored(page)).doors).toEqual([...DEFAULT_DOORS, 'Memory']);
  expect((await stored(page)).openedDoors).toEqual(DEFAULT_DOORS);
  // A second one, so the screenshot shows two gifts and a hidden door below.
  await tapSwitch(page, 'Lava');
  await page.screenshot({ path: 'test-results/doors-panel.png' });
  await tapSwitch(page, 'Lava');
  expect((await stored(page)).doors).toEqual([...DEFAULT_DOORS, 'Memory']);

  await backToHouse(page);
  expect(await house(page, (h) => h.games.map((g) => g.key))).toEqual([...DEFAULT_DOORS, 'Memory']);
  expect(await house(page, (h) => h.wrapped)).toEqual(['Memory']);
  // The house starts on the stretch that shows the gift, with the cat on that stretch's rug.
  expect(await house(page, (h) => [h.stretch, h.cat.x])).toEqual([1, 2060]);
  const x = await house(page, (h) => h.doorOnScreen(4));
  expect(x).toBeGreaterThan(160);
  expect(x).toBeLessThan(1760);
  await page.screenshot({ path: 'test-results/doors-gift.png' });

  // Touching the gift unwraps it: the game does not start.
  await tap(page, x, 700);
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'test-results/doors-unwrap.png' });
  await expect.poll(() => house(page, (h) => h.wrapped)).toEqual([]);
  expect(await activeScenes(page)).toEqual(['House']);
  expect((await stored(page)).openedDoors).toEqual([...DEFAULT_DOORS, 'Memory']);
  // A touch right after the unwrapping does not open the game: the child sees it first.
  await tap(page, x, 700);
  await page.waitForTimeout(100);
  expect(await activeScenes(page)).toEqual(['House']);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'test-results/doors-opened.png' });

  // The next touch opens the game.
  await tap(page, x, 700);
  await expect.poll(() => activeScenes(page)).toEqual(['Memory']);
  await page.waitForTimeout(400);
  await tap(page, ...HOUSE_BUTTON);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  expect(await house(page, (h) => h.wrapped)).toEqual([]);

  // Hiding it and enabling it again is not a gift again.
  await page.waitForTimeout(400);
  await openDoorsScreen(page);
  await tapSwitch(page, 'Memory');
  await tapSwitch(page, 'Memory');
  expect((await stored(page)).doors).toEqual([...DEFAULT_DOORS, 'Memory']);
  await backToHouse(page);
  expect(await house(page, (h) => h.wrapped)).toEqual([]);
});

test('the last enabled door cannot be hidden', async ({ page }) => {
  await enter(page);
  await openDoorsScreen(page);
  for (const key of ['SleepingCat', 'Maze', 'FindRed']) await tapSwitch(page, key);
  expect((await stored(page)).doors).toEqual(['Nonsense']);
  expect(await doors(page, (d) => d.noteText)).toBe('');
  // The hidden doors went below, in registry order.
  expect(await doors(page, (d) => d.rowKeys)).toEqual(['Nonsense', 'SleepingCat', 'Maze', 'FindRed', 'Memory', 'Balloon', 'Lava', 'Match', 'Seek', 'Fly', 'Draw']);

  await tapSwitch(page, 'Nonsense');
  expect((await stored(page)).doors).toEqual(['Nonsense']);
  expect(await doors(page, (d) => d.noteText)).not.toBe('');
  await page.screenshot({ path: 'test-results/doors-last.png' });

  // The house still has its door.
  await backToHouse(page);
  expect(await house(page, (h) => h.games.map((g) => g.key))).toEqual(['Nonsense']);
});

test('moving a door up in the screen changes the order of the hallway, and the door keeps its colour', async ({ page }) => {
  await enter(page);
  /** The texture of the leaf of the door standing in a place. */
  const leaf = (place: number): Promise<string> =>
    house(page, (h, i) => h.children.getByName('hallway').getByName(`door-${i}`).list[0]!.texture!.key, place);
  expect(await leaf(1)).toBe('door-blue');
  expect(await leaf(2)).toBe('door-sage');

  await openDoorsScreen(page);
  // The first can not go up and the last can not go down: nothing changes.
  const first = await doors(page, (d) => d.upPoint('SleepingCat'));
  await tap(page, first.x, first.y);
  await page.waitForTimeout(150);
  expect(await doors(page, (d) => d.enabled)).toEqual(DEFAULT_DOORS);

  const up = await doors(page, (d) => d.upPoint('FindRed'));
  await tap(page, up.x, up.y);
  await page.waitForTimeout(150);
  expect((await stored(page)).doors).toEqual(['SleepingCat', 'FindRed', 'Maze', 'Nonsense']);
  expect(await doors(page, (d) => d.rowKeys.slice(0, 4))).toEqual(['SleepingCat', 'FindRed', 'Maze', 'Nonsense']);
  // And one down: Maze goes after Nonsense.
  const down = await doors(page, (d) => d.downPoint('Maze'));
  await tap(page, down.x, down.y);
  await page.waitForTimeout(150);
  expect((await stored(page)).doors).toEqual(['SleepingCat', 'FindRed', 'Nonsense', 'Maze']);

  await backToHouse(page);
  expect(await house(page, (h) => h.games.map((g) => g.key))).toEqual(['SleepingCat', 'FindRed', 'Nonsense', 'Maze']);
  // Each door has its own colour wherever it stands.
  expect(await leaf(1)).toBe('door-sage');
  expect(await leaf(2)).toBe('door-yellow');
  expect(await leaf(3)).toBe('door-blue');
  // And the second door opens FindRed.
  await tap(page, await house(page, (h) => h.doorOnScreen(1)), 700);
  await expect.poll(() => activeScenes(page)).toEqual(['FindRed']);
});

test('under each game the screen says what the voice does there, in one short line (D-57)', async ({ page }) => {
  await enter(page);
  await openDoorsScreen(page);
  const line = (key: string): Promise<{ text: string; width: number } | null> => doors(page, (d, k) => d.voiceLine(k), key);
  expect((await line('Balloon'))?.text).toBe('Con la voz: sopla viento');
  expect((await line('Maze'))?.text).toBe('Con la voz: Tato vuela más rápido');
  // Every game of the registry has its line, and none runs into the usage column (x 790) next to it.
  for (const key of await doors(page, (d) => d.rowKeys)) {
    const shown = await line(key);
    expect(shown, key).not.toBeNull();
    expect(shown!.width, key).toBeLessThanOrEqual(471);
  }
  await page.screenshot({ path: 'test-results/doors-voice-es.png' });
});
