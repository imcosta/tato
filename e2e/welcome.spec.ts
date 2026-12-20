import { expect, test, type Page } from '@playwright/test';
import { SPOTS, WELCOME } from '../src/panel/layout';
import { activeScenes, tap, waitForGame } from './helpers';

interface Welcome {
  step: number;
  microphone: string;
  doors: string[];
  code: string;
  minutes: number;
}

const wizard = (page: Page): Promise<Welcome> =>
  page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Welcome') as unknown as Welcome;
    return { step: s.step, microphone: s.microphone, doors: s.doors, code: s.code, minutes: s.minutes };
  });

const stored = (page: Page): Promise<Record<string, unknown>> => page.evaluate(() => JSON.parse(localStorage.getItem('cat.settings') ?? '{}'));

/** Opens the game for the first time and waits for the first step (a touch ends the title's entrance). */
async function open(page: Page): Promise<void> {
  await page.goto('/');
  await waitForGame(page);
  await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toEqual(['Welcome']);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/welcome-0-title.png' });
  await tap(page, 960, 60);
  await expect.poll(async () => (await wizard(page)).step).toBe(0);
  await page.waitForTimeout(500);
}

test('the first time, an adult goes through the four steps and the game is left ready', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  expect(await wizard(page)).toMatchObject({ microphone: 'on', doors: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory'], minutes: 0 });
  await page.screenshot({ path: 'test-results/welcome-1-microphone.png' });

  // Step 1: with the microphone. Going on asks the browser right then.
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await page.waitForFunction(() => window.__game.voice.state === 'listening');
  expect((await stored(page)).microphone).toBe('on');
  expect((await wizard(page)).step).toBe(1);

  // Step 2: one more game; a game can be taken out, but never the last one.
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-2-games-top.png' });
  const balloon = WELCOME.game('Balloon');
  const scroll = await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Welcome') as unknown as { scrollGamesTo(y: number): void; gamesScroll: number };
    s.scrollGamesTo(9999);
    return s.gamesScroll;
  });
  expect(scroll).toBeGreaterThan(100);
  await tap(page, balloon.x, balloon.y - scroll);
  expect((await wizard(page)).doors).toEqual(['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory', 'Balloon']);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-2-games.png' });
  // A double touch on the button is one step, not two.
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  expect((await wizard(page)).step).toBe(2);

  // Step 3: a code. Back and forward keep what was chosen.
  for (const digit of [2, 5, 8, 0]) {
    const at = WELCOME.key(digit === 0 ? 10 : digit - 1);
    await tap(page, at.x, at.y);
  }
  expect((await wizard(page)).code).toBe('2580');
  // On a computer the code can be typed too.
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Backspace');
  expect((await wizard(page)).code).toBe('25');
  await page.keyboard.press('Numpad8');
  await page.keyboard.press('0');
  expect((await wizard(page)).code).toBe('2580');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-3-code.png' });
  await page.waitForTimeout(500);
  await tap(page, WELCOME.back.x, WELCOME.back.y);
  expect((await wizard(page)).step).toBe(1);
  await page.waitForTimeout(500);
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await page.waitForTimeout(500);
  await tap(page, WELCOME.next.x, WELCOME.next.y);

  // Step 4: the summary, with the session length.
  expect((await wizard(page)).step).toBe(3);
  await tap(page, WELCOME.minutes.plus.x, WELCOME.minutes.plus.y);
  expect((await wizard(page)).minutes).toBe(5);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-4-done.png' });
  await page.waitForTimeout(300);
  await tap(page, WELCOME.next.x, WELCOME.next.y);

  await expect.poll(() => activeScenes(page)).toEqual(['Boot']);
  expect(await stored(page)).toMatchObject({
    microphone: 'on',
    doors: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory', 'Balloon'],
    openedDoors: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory', 'Balloon'],
    passcode: '2580',
    minutes: 5,
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/welcome-5-play.png' });
  await tap(page, 960, 650);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);

  // The next time there are no steps: straight to the play button, and the game listens.
  await page.reload();
  await waitForGame(page);
  await page.waitForTimeout(800);
  expect(await activeScenes(page)).toEqual(['Boot']);
  await tap(page, 960, 650);
  await page.waitForFunction(() => window.__game.voice.state === 'listening');
});

test('skipping at once leaves the suggested games and never turns the microphone on', async ({ page }) => {
  await open(page);
  await tap(page, WELCOME.skip.x, WELCOME.skip.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Boot']);
  expect(await stored(page)).toMatchObject({ microphone: 'off', doors: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory'], passcode: null });
  await tap(page, 960, 650);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  expect(await page.evaluate(() => window.__game.voice.state)).toBe('off');
});

test('without the microphone the game never asks for it', async ({ page }) => {
  await open(page);
  await tap(page, WELCOME.micOff.x, WELCOME.micOff.y);
  expect((await wizard(page)).microphone).toBe('off');
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  expect((await stored(page)).microphone).toBe('off');
  expect(await page.evaluate(() => window.__game.voice.state)).toBe('off');
});

/** The language options of the wizard's first step, as the scene drew them: where they are and which one is dark. */
const languageOptions = (page: Page): Promise<Array<{ name: string; fill: number }>> =>
  page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Welcome');
    return ['es-AR', 'en'].map((code) => {
      const box = s.children.list
        .flatMap((child) => ('list' in child ? (child as unknown as { list: unknown[] }).list : [child]))
        .find((child) => (child as { name?: string }).name === `language:${code}`) as { fillColor: number } | undefined;
      return { name: code, fill: box?.fillColor ?? -1 };
    });
  });

test('the wizard can be switched to English: it saves the choice, keeps the step and the answers, and is drawn in English', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  // The browser of the test is Argentine, so the wizard starts in the Spanish of Argentina.
  expect((await stored(page)).language).toBeUndefined();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es-AR');
  const dark = (await languageOptions(page)).map((o) => o.fill);
  expect(dark[0]).not.toBe(dark[1]);

  // An answer given before switching must survive the restart of the scene.
  await tap(page, WELCOME.micOff.x, WELCOME.micOff.y);
  expect((await wizard(page)).microphone).toBe('off');
  const english = WELCOME.language[3]!;
  await tap(page, english.x, english.y);
  await expect.poll(async () => (await stored(page)).language).toBe('en');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  await expect.poll(async () => (await wizard(page)).step).toBe(0);
  expect(await wizard(page)).toMatchObject({ microphone: 'off', doors: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory'], minutes: 0 });
  expect(await activeScenes(page)).toEqual(['Welcome']);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'test-results/welcome-en-1-microphone.png' });

  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await expect.poll(async () => (await wizard(page)).step).toBe(1);
  expect((await stored(page)).microphone).toBe('off');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/welcome-en-2-games-top.png' });
  const scroll = await page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Welcome') as unknown as { scrollGamesTo(y: number): void; gamesScroll: number };
    s.scrollGamesTo(9999);
    return s.gamesScroll;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-en-2-games-bottom.png' });
  expect(scroll).toBeGreaterThan(100);
  await page.waitForTimeout(500);
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await expect.poll(async () => (await wizard(page)).step).toBe(2);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/welcome-en-3-code-empty.png' });
  for (const digit of [2, 5, 8, 0]) {
    const at = WELCOME.key(digit === 0 ? 10 : digit - 1);
    await tap(page, at.x, at.y);
  }
  expect((await wizard(page)).code).toBe('2580');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/welcome-en-3-code.png' });
  await page.waitForTimeout(400);
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await expect.poll(async () => (await wizard(page)).step).toBe(3);
  await tap(page, WELCOME.minutes.plus.x, WELCOME.minutes.plus.y);
  expect((await wizard(page)).minutes).toBe(5);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/welcome-en-4-done.png' });
  await page.waitForTimeout(300);
  await tap(page, WELCOME.next.x, WELCOME.next.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Boot']);
  expect(await stored(page)).toMatchObject({ language: 'en', microphone: 'off', passcode: '2580', minutes: 5 });
});

test('the wizard can go back to Spanish from English', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cat.settings', JSON.stringify({ language: 'en' })));
  await open(page);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  const spanish = WELCOME.language[0]!;
  await tap(page, spanish.x, spanish.y);
  await expect.poll(async () => (await stored(page)).language).toBe('es');
  await expect.poll(async () => (await wizard(page)).step).toBe(0);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es');
});

const KEYPAD: Record<string, [number, number]> = {
  '1': [670, 420], '2': [960, 420], '3': [1250, 420],
  '4': [670, 610], '5': [960, 610], '6': [1250, 610],
  '7': [670, 800], '8': [960, 800], '9': [1250, 800],
  '0': [960, 990],
};

test('the panel and the screens of the adults are in English, and the panel can switch the language', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    if (localStorage.getItem('cat.settings')) return;
    localStorage.setItem('cat.settings', JSON.stringify({ language: 'en', passcode: '2580', microphone: 'off', minutes: 10 }));
    const day = new Date().toISOString().slice(0, 10);
    localStorage.setItem(
      'cat.log',
      JSON.stringify([
        { start: `${day}T10:00:00`, durationMs: 600_000, vocalizations: 3, doors: { Maze: { ms: 300_000, vocalizations: 2, visits: 3, rounds: 2, slips: 1 }, Lava: { ms: 120_000, vocalizations: 1, visits: 1, rounds: 0, slips: 4 } } },
        { start: `${day}T11:30:00`, durationMs: 300_000, vocalizations: 1, doors: { SleepingCat: { ms: 200_000, vocalizations: 1, visits: 1, rounds: 1, slips: 0 } } },
      ]),
    );
  });
  const scene = (name: string, read: (s: { children: { getByName(n: string): unknown } }) => string): Promise<string> =>
    page.evaluate(
      ([key, source]) => {
        const s = window.__game.game.scene.getScene(key as string);
        return new Function('s', `return (${source})(s)`)(s) as string;
      },
      [name, read.toString()] as const,
    );
  await page.goto('/?nomic');
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  await tap(page, 1860, 1140);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/panel-en-0-passcode.png' });
  for (const digit of '2580') {
    await tap(page, ...KEYPAD[digit]!);
    await page.waitForTimeout(120);
  }
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/panel-en-1-panel.png' });
  const version = (): Promise<string> => scene('Panel', (s) => (s.children.getByName('version') as { text: string }).text);
  expect(await version()).toMatch(/^Version \d/);

  // The doors screen, then the records, then back.
  await tap(page, SPOTS.doors.x, SPOTS.doors.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Doors']);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/panel-en-2-doors.png' });
  await tap(page, 960, 1108);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await page.waitForTimeout(300);
  await tap(page, SPOTS.records.x, SPOTS.records.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Records']);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/panel-en-3-records.png' });
  await tap(page, 1570, 100);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await page.waitForTimeout(300);
  await tap(page, SPOTS.diagnostics.x, SPOTS.diagnostics.y);
  await expect.poll(() => activeScenes(page)).toEqual(['Diagnostics']);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/panel-en-4-diagnostics.png' });
  await tap(page, 960 + 560, 1085);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  await page.waitForTimeout(400);

  // The language is chosen in the panel itself: the panel is drawn again in Spanish.
  const spanish = SPOTS.language[0]!;
  await tap(page, spanish.x, spanish.y);
  await expect.poll(async () => (await stored(page)).language).toBe('es');
  await expect.poll(version).toMatch(/^Versión \d/);
  expect(await activeScenes(page)).toEqual(['Panel']);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/panel-es-1-panel.png' });
  const english = SPOTS.language[3]!;
  await tap(page, english.x, english.y);
  await expect.poll(version).toMatch(/^Version \d/);
  expect((await stored(page)).language).toBe('en');
});
