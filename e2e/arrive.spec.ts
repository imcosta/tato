import { expect, test, type Page } from '@playwright/test';
import { activeScenes, tap, waitForGame } from './helpers';

test.describe.configure({ timeout: 120_000 });

const house = (page: Page): Promise<{ arriving: boolean; cat: string; details: string[] }> =>
  page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('House') as unknown as {
      arriving: boolean;
      details: string[];
      cat: { state: string };
    };
    return { arriving: scene.arriving, cat: scene.cat.state, details: scene.details };
  });

async function enter(page: Page, query = ''): Promise<void> {
  await page.goto(`/?nomic${query}`);
  await waitForGame(page);
  await tap(page, 960, 650);
  await expect.poll(() => activeScenes(page), { timeout: 30_000 }).toEqual(['House']);
}

test('the session starts in the dark with the cat asleep; the light comes on and it wakes up', async ({ page }) => {
  await enter(page);
  expect(await house(page)).toMatchObject({ arriving: true, cat: 'asleep' });
  await page.screenshot({ path: 'test-results/arrive-dark.png' });
  await expect.poll(() => house(page), { timeout: 60_000 }).toMatchObject({ arriving: false, cat: 'awake' });
  await page.screenshot({ path: 'test-results/arrive-lit.png' });
});

test('a touch ends the way in at once and still opens the door it touched', async ({ page }) => {
  await enter(page);
  expect((await house(page)).arriving).toBe(true);
  await tap(page, 230, 600);
  await expect.poll(() => activeScenes(page), { timeout: 30_000 }).toEqual(['SleepingCat']);
});

test('each day brings its own small details, the same all day', async ({ page }) => {
  await enter(page, '&day=20005');
  const first = (await house(page)).details;
  expect(first.length).toBeGreaterThan(0);
  await page.reload();
  await waitForGame(page);
  await tap(page, 960, 650);
  await expect.poll(() => activeScenes(page), { timeout: 30_000 }).toEqual(['House']);
  expect((await house(page)).details).toEqual(first);

  await enter(page, '&day=20006');
  const next = (await house(page)).details;
  for (const key of first) expect(next).not.toContain(key);
});
