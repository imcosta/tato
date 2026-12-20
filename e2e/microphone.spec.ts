import { expect, test } from '@playwright/test';
import { activeScenes, waitForGame, tap } from './helpers';

test('the simulated microphone triggers voice detection', async ({ page }) => {
  await page.goto('/?diag');
  await waitForGame(page);
  expect(await activeScenes(page)).toEqual(['Boot']);

  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.voice.state === 'listening');
  await expect.poll(() => activeScenes(page)).toEqual(['Diagnostics']);

  // The audio lasts 5 s and carries a single 0.8 s "voice".
  await page.waitForFunction(() => window.__game.voice.count >= 1, undefined, { timeout: 12_000 });
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__game.voice.speaking)).toBe(false);

  const count = await page.evaluate(() => window.__game.voice.count);
  await page.waitForTimeout(5200);
  const after = await page.evaluate(() => window.__game.voice.count);
  // One vocalization per loop of the audio: none lost and none counted twice.
  expect(after - count).toBe(1);
});
