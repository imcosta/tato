import { expect, test } from '@playwright/test';
import { tap, waitForGame } from './helpers';

// Run with E2E_PORT=5244 npx playwright test e2e/words.spec.ts
test('say() plays a word, tells the detector to ignore the speaker and never piles words up', async ({ page }) => {
  await page.goto('/?nomic');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('House'));

  const result = await page.evaluate(async () => {
    // The module the game itself uses, served by the dev server (a variable path keeps the type checker out).
    const path = '/src/audio/words.ts';
    const { say } = (await import(/* @vite-ignore */ path)) as { say: (key: string) => number };
    const { voice } = window.__game;
    const ignored: number[] = [];
    const original = voice.ignoreFor.bind(voice);
    voice.ignoreFor = (ms: number) => {
      ignored.push(ms);
      original(ms);
    };
    let voiceEvents = 0;
    voice.on('voiceStart', () => voiceEvents++);
    const first = say('color-red');
    const second = say('thing-car'); // stops the first one
    const missing = say('no-such-word');
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { first, second, missing, ignored, voiceEvents, speaking: voice.speaking };
  });

  expect(result.first).toBeGreaterThan(200);
  expect(result.first).toBeLessThan(2000);
  expect(result.second).toBeGreaterThan(200);
  expect(result.missing).toBe(0);
  // The speaker is ignored for the duration of each word plus a margin.
  expect(result.ignored).toEqual([result.first + 250, result.second + 250]);
  expect(result.voiceEvents).toBe(0);
  expect(result.speaking).toBe(false);
});

test('the words of the current language are loaded from its own folder, and changing the language loads the other one', async ({ page }) => {
  const folders: string[] = [];
  page.on('request', (request) => {
    const folder = /\/sound\/words\/(\w+)\//.exec(request.url())?.[1];
    if (folder) folders.push(folder);
  });
  await page.addInitScript(() => localStorage.setItem('cat.settings', JSON.stringify({ language: 'en' })));
  await page.goto('/?nomic');
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('House'));
  // English: only its folder is asked for (its files may not all exist: a missing word is simply not said).
  await expect.poll(() => folders.length).toBeGreaterThan(0);
  expect(new Set(folders)).toEqual(new Set(['en']));

  // Changing the language at run time loads the Spanish words, which exist.
  const ms = await page.evaluate(async () => {
    const i18n = '/src/i18n/index.ts';
    const words = '/src/audio/words.ts';
    const { setLanguage } = (await import(/* @vite-ignore */ i18n)) as { setLanguage: (language: string) => void };
    const { say } = (await import(/* @vite-ignore */ words)) as { say: (key: string) => number };
    setLanguage('es');
    for (let i = 0; i < 60; i++) {
      const length = say('color-red');
      if (length > 0) return length;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return 0;
  });
  expect(ms).toBeGreaterThan(200);
  expect(folders).toContain('es');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('es');
});
