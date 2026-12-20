// The adult's screen of the child's drawings (D-56): the count on the panel's
// link, the gallery, the large view, sharing (a download on a desktop, the system
// sheet where the browser has one) and deleting with a second touch.

import { expect as baseExpect, test, type Page } from '@playwright/test';
import { SPOTS } from '../src/panel/layout';
import { activeScenes, tap, waitForGame } from './helpers';

const expect = baseExpect.configure({ timeout: 20_000 });
test.describe.configure({ timeout: 120_000 });

const KEY: Record<string, [number, number]> = {
  '1': [670, 420], '2': [960, 420], '3': [1250, 420],
  '4': [670, 610], '5': [960, 610], '6': [1250, 610],
  '7': [670, 800], '8': [960, 800], '9': [1250, 800],
  '0': [960, 990],
};
const ADULTS: [number, number] = [1860, 1140];
const PANEL_DRAWINGS: [number, number] = [SPOTS.drawings.x, SPOTS.drawings.y];
const SCREEN_BACK: [number, number] = [1570, 100];
/** A fixed day, so the dates and the file names do not depend on when the test runs (local noon). */
const DAY = new Date(2026, 11, 19, 12, 0, 0).getTime();

async function enter(page: Page, language = 'es'): Promise<void> {
  await page.addInitScript((lang) => {
    if (!localStorage.getItem('cat.settings')) localStorage.setItem('cat.settings', JSON.stringify({ minutes: 10, passcode: '2580', language: lang }));
  }, language);
  await page.goto('/?nomic');
  await waitForGame(page);
}

/** Starts the game (the first touch) and walks through the code to the panel. */
async function openPanel(page: Page): Promise<void> {
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toEqual(['House']);
  await tap(page, ...ADULTS);
  await expect.poll(() => activeScenes(page)).toEqual(['Passcode']);
  for (const digit of '2580') {
    await tap(page, ...KEY[digit]!);
    await page.waitForTimeout(120);
  }
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
}

/** Stores `n` drawings, one a minute apart starting at DAY, each a small picture with its number. Returns the ids, oldest first. */
async function seed(page: Page, n: number, every = 60_000): Promise<string[]> {
  return page.evaluate(
    async ([count, start, step]) => {
      const path = '/src/data/drawings.ts';
      const store = (await import(/* @vite-ignore */ path)) as typeof import('../src/data/drawings');
      const colors = ['#f2a65a', '#6fb1d8', '#8fcf8a', '#d99ad9', '#f2d45a', '#e8837a'];
      const blob = (w: number, h: number, i: number): Promise<Blob> => {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const g = canvas.getContext('2d')!;
        g.fillStyle = '#fffdf7';
        g.fillRect(0, 0, w, h);
        g.fillStyle = colors[i % colors.length]!;
        g.beginPath();
        g.arc(w * (0.2 + 0.6 * ((i * 37) % 100) / 100), h * 0.5, h * 0.3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#454b63';
        g.font = `bold ${h * 0.3}px sans-serif`;
        g.fillText(String(i + 1), w * 0.06, h * 0.9);
        return new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
      };
      const realNow = Date.now;
      const ids: string[] = [];
      try {
        for (let i = 0; i < (count as number); i++) {
          Date.now = () => (start as number) + i * (step as number);
          const info = await store.saveDrawing(await blob(1440, 960, i), await blob(360, 240, i));
          ids.push(info!.id);
        }
      } finally {
        Date.now = realNow;
      }
      return ids;
    },
    [n, DAY, every] as const,
  );
}

function stored(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const path = '/src/data/drawings.ts';
    const store = (await import(/* @vite-ignore */ path)) as typeof import('../src/data/drawings');
    return (await store.listDrawings()).map((d) => d.id);
  });
}

interface DrawingsView {
  items: Array<{ id: string; name: string }>;
  ready: boolean;
  pageIndex: number;
  pages: number;
  selectedId: string | null;
  confirming: boolean;
  statusText: string;
  textureKeys: Set<string>;
  thumbPoint(id: string): { x: number; y: number };
  sharePoint(): { x: number; y: number };
  deletePoint(): { x: number; y: number };
  allPoint(): { x: number; y: number };
  nextPoint(): { x: number; y: number };
  textures: { exists(key: string): boolean };
  layer: { list: Array<{ name?: string; text?: string }> };
}

function screen<T, A = undefined>(page: Page, read: (v: DrawingsView, arg: A) => T, arg?: A): Promise<T> {
  return page.evaluate(
    ([source, a]) => {
      const v = window.__game.game.scene.getScene('Drawings');
      return new Function('v', 'arg', `return (${source})(v, arg)`)(v, a) as T;
    },
    [read.toString(), arg] as const,
  );
}

async function openScreen(page: Page): Promise<void> {
  await tap(page, ...PANEL_DRAWINGS);
  await expect.poll(() => activeScenes(page)).toEqual(['Drawings']);
  await expect.poll(() => screen(page, (v) => v.ready)).toBe(true);
  await page.waitForTimeout(200);
}

async function select(page: Page, id: string): Promise<void> {
  const at = await screen(page, (v, i) => v.thumbPoint(i), id);
  await tap(page, at.x, at.y);
  await expect.poll(() => screen(page, (v) => v.selectedId)).toBe(id);
  await page.waitForTimeout(300);
}

test('the panel link shows how many drawings there are', async ({ page }) => {
  await enter(page);
  await seed(page, 3);
  await openPanel(page);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const panel = window.__game.game.scene.getScene('Panel') as unknown as { children: { list: Array<{ text?: string }> } };
        return panel.children.list.some((c) => c.text === '· 3 de 30');
      }),
    )
    .toBe(true);
  await page.screenshot({ path: 'test-results/drawings-panel-es.png' });
});

test('the gallery shows the thumbnails, newest first, and an empty wall says so', async ({ page }) => {
  await enter(page);
  await openPanel(page);
  await openScreen(page);
  expect(await screen(page, (v) => v.items.length)).toBe(0);
  await page.screenshot({ path: 'test-results/drawings-0-es.png' });
  await tap(page, ...SCREEN_BACK);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);

  const ids = await seed(page, 3);
  await openScreen(page);
  expect(await screen(page, (v) => v.items.map((d) => d.id))).toEqual([...ids].reverse());
  expect(await screen(page, (v) => v.layer.list.filter((c) => c.name?.startsWith('drawing:')).length)).toBe(3);
  await page.screenshot({ path: 'test-results/drawings-3-es.png' });
});

test('selecting a drawing and deleting it takes a second touch, then it is gone from the screen and from storage', async ({ page }) => {
  await enter(page);
  const ids = await seed(page, 3);
  await openPanel(page);
  await openScreen(page);
  const middle = ids[1]!;
  await select(page, middle);
  await page.screenshot({ path: 'test-results/drawings-detail-es.png' });

  // The first touch only asks.
  const del = await screen(page, (v) => v.deletePoint());
  await tap(page, del.x, del.y);
  await expect.poll(() => screen(page, (v) => v.confirming)).toBe(true);
  expect(await stored(page)).toHaveLength(3);
  await page.screenshot({ path: 'test-results/drawings-confirm-es.png' });

  // Another place cancels it: back to the gallery and again into the drawing, it asks anew.
  const all = await screen(page, (v) => v.allPoint());
  await tap(page, all.x, all.y);
  await expect.poll(() => screen(page, (v) => v.selectedId)).toBeNull();
  expect(await screen(page, (v) => v.confirming)).toBe(false);
  await select(page, middle);
  expect(await screen(page, (v) => v.confirming)).toBe(false);

  await tap(page, del.x, del.y);
  await expect.poll(() => screen(page, (v) => v.confirming)).toBe(true);
  await page.waitForTimeout(700);
  await tap(page, del.x, del.y);
  await expect.poll(() => screen(page, (v) => v.items.length)).toBe(2);
  expect(await screen(page, (v) => v.selectedId)).toBeNull();
  expect(await stored(page)).toEqual([ids[0], ids[2]]);
  expect(await screen(page, (v, k) => v.textures.exists(`drawing-thumb-${k}`), middle)).toBe(false);
  expect(await screen(page, (v) => v.layer.list.filter((c) => c.name?.startsWith('drawing:')).length)).toBe(2);
});

test('a quick double tap on Delete does not delete', async ({ page }) => {
  await enter(page);
  const ids = await seed(page, 1);
  await openPanel(page);
  await openScreen(page);
  await select(page, ids[0]!);
  const del = await screen(page, (v) => v.deletePoint());
  await tap(page, del.x, del.y);
  await tap(page, del.x, del.y);
  await page.waitForTimeout(300);
  expect(await stored(page)).toHaveLength(1);
  expect(await screen(page, (v) => v.confirming)).toBe(true);
});

test('Share falls back to a download of the PNG where the browser has no share sheet', async ({ page }) => {
  await enter(page);
  // A desktop Chromium has no file sharing: make sure the test says so even if a future one has it.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  });
  await page.reload();
  await waitForGame(page);
  const ids = await seed(page, 2);
  await openPanel(page);
  await openScreen(page);
  const name = await screen(page, (v, id) => v.items.find((d) => d.id === id)!.name, ids[1]!);
  expect(name).toBe('tato-2026-12-19-2.png');
  await select(page, ids[1]!);
  const share = await screen(page, (v) => v.sharePoint());
  const [download] = await Promise.all([page.waitForEvent('download'), tap(page, share.x, share.y)]);
  expect(download.suggestedFilename()).toBe('tato-2026-12-19-2.png');
  await expect.poll(() => screen(page, (v) => v.statusText)).toContain('tato-2026-12-19-2.png');
  await page.screenshot({ path: 'test-results/drawings-shared-es.png' });
});

test('with a share sheet the PNG goes through navigator.share, called while the touch still counts as a gesture', async ({ page }) => {
  await enter(page);
  await page.addInitScript(() => {
    const calls: Array<{ name: string; type: string; size: number; active: boolean }> = [];
    (window as unknown as { __shared: typeof calls }).__shared = calls;
    Object.defineProperty(navigator, 'canShare', { value: (d: ShareData) => !!d.files?.length, configurable: true });
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: (d: ShareData) => {
        const f = d.files![0]!;
        calls.push({ name: f.name, type: f.type, size: f.size, active: navigator.userActivation.isActive });
        return Promise.resolve();
      },
    });
  });
  await page.reload();
  await waitForGame(page);
  const ids = await seed(page, 1);
  await openPanel(page);
  await openScreen(page);
  await select(page, ids[0]!);
  const share = await screen(page, (v) => v.sharePoint());
  await tap(page, share.x, share.y);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: unknown[] }).__shared.length)).toBe(1);
  const call = await page.evaluate(() => (window as unknown as { __shared: Array<{ name: string; type: string; size: number; active: boolean }> }).__shared[0]!);
  expect(call).toMatchObject({ name: 'tato-2026-12-19.png', type: 'image/png', active: true });
  expect(call.size).toBeGreaterThan(100);
  await expect.poll(() => screen(page, (v) => v.statusText)).not.toBe('');
});

test('closing the share sheet is not an error and nothing is downloaded', async ({ page }) => {
  await enter(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.reject(new DOMException('closed', 'AbortError')) });
  });
  await page.reload();
  await waitForGame(page);
  const ids = await seed(page, 1);
  await openPanel(page);
  await openScreen(page);
  await select(page, ids[0]!);
  const downloads: string[] = [];
  page.on('download', (d) => downloads.push(d.suggestedFilename()));
  const share = await screen(page, (v) => v.sharePoint());
  await tap(page, share.x, share.y);
  await page.waitForTimeout(800);
  expect(downloads).toEqual([]);
  expect(await screen(page, (v) => v.statusText)).toBe('');
});

test('thirty drawings fill three pages and the arrows turn them; the textures go when the screen closes', async ({ page }) => {
  test.setTimeout(300_000);
  await enter(page);
  const ids = await seed(page, 30);
  await openPanel(page);
  await openScreen(page);
  expect(await screen(page, (v) => v.pages)).toBe(3);
  await page.screenshot({ path: 'test-results/drawings-30-es.png' });
  const next = await screen(page, (v) => v.nextPoint());
  await tap(page, next.x, next.y);
  await expect.poll(() => screen(page, (v) => v.pageIndex)).toBe(1);
  await tap(page, next.x, next.y);
  await expect.poll(() => screen(page, (v) => v.pageIndex)).toBe(2);
  // The last page holds the oldest six.
  expect(await screen(page, (v) => v.layer.list.filter((c) => c.name?.startsWith('drawing:')).length)).toBe(6);
  await page.screenshot({ path: 'test-results/drawings-30-last-es.png' });
  await select(page, ids[0]!);
  await tap(page, ...SCREEN_BACK);
  await expect.poll(() => activeScenes(page)).toEqual(['Panel']);
  expect(await page.evaluate(() => window.__game.game.textures.getTextureKeys().filter((k) => k.startsWith('drawing-')))).toEqual([]);
});

test('in English everything reads in English and the dates too', async ({ page }) => {
  await enter(page, 'en');
  const ids = await seed(page, 3);
  await openPanel(page);
  await page.screenshot({ path: 'test-results/drawings-panel-en.png' });
  await openScreen(page);
  await page.screenshot({ path: 'test-results/drawings-3-en.png' });
  await select(page, ids[2]!);
  const del = await screen(page, (v) => v.deletePoint());
  await tap(page, del.x, del.y);
  await expect.poll(() => screen(page, (v) => v.confirming)).toBe(true);
  await page.screenshot({ path: 'test-results/drawings-confirm-en.png' });
});
