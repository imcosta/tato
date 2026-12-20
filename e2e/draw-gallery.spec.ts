import { expect, test, type Page } from '@playwright/test';
import { MAX_DRAWINGS } from '../src/content/draw';
import { activeScenes, tap, waitForGame } from './helpers';

/** The storage module, imported inside the page (the same module the game uses). */
const DRAWINGS_URL = '/src/data/drawings.ts';

interface State {
  mode: 'gallery' | 'sheet';
  ready: boolean;
  page: number;
  pages: number;
  roomLeft: boolean;
  saves: number;
  saving: boolean;
  drawingId: string | null;
  hanging: boolean;
  frames: Array<{ id: string; index: number; page: number; x: number; y: number; visible: boolean }>;
  easelAt: { x: number; y: number; offered: boolean };
  arrowsAt: { left: { x: number; y: number; visible: boolean }; right: { x: number; y: number; visible: boolean } };
}

function state(page: Page): Promise<State> {
  return page.evaluate(() => {
    const s = window.__game.game.scene.getScene('Draw') as unknown as Record<string, unknown>;
    return {
      mode: s.mode,
      ready: s.ready,
      page: s.page,
      pages: s.pages,
      roomLeft: s.roomLeft,
      saves: s.saves,
      saving: s.saving !== null,
      drawingId: s.drawingId,
      hanging: s.hanging,
      frames: s.frames,
      easelAt: s.easelAt,
      arrowsAt: s.arrowsAt,
    } as State;
  });
}

/** Opens the door on the gallery (no microphone): waits until the wall is built. */
async function open(page: Page, query = ''): Promise<void> {
  await page.goto(`/?nomic&scene=Draw${query}`);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Draw'));
  if (!query.includes('sheet=new')) await expect.poll(async () => (await state(page)).ready, { timeout: 20_000 }).toBe(true);
}

/** Paints a coloured disc on the sheet's canvas, as a finger would, and marks the sheet as changed. */
async function paint(page: Page, color = '#77a9cf', x = 400, y = 300): Promise<void> {
  await page.evaluate(
    ([c, px, py]) => {
      const scene = window.__game.game.scene.getScene('Draw') as unknown as { sheet: { canvas: HTMLCanvasElement; changed: boolean } };
      const ctx = scene.sheet.canvas.getContext('2d')!;
      ctx.fillStyle = c as string;
      ctx.beginPath();
      ctx.arc(px as number, py as number, 120, 0, Math.PI * 2);
      ctx.fill();
      scene.sheet.changed = true;
    },
    [color, x, y],
  );
}

/** The colour of a pixel of the sheet's canvas. */
function pixel(page: Page, x: number, y: number): Promise<string> {
  return page.evaluate(
    ([px, py]) => {
      const scene = window.__game.game.scene.getScene('Draw') as unknown as { sheet: { canvas: HTMLCanvasElement } };
      const d = scene.sheet.canvas.getContext('2d')!.getImageData(px!, py!, 1, 1).data;
      return `${d[0]},${d[1]},${d[2]}`;
    },
    [x, y],
  );
}

/** What the storage holds: ids, and whether the pictures are PNG blobs of a plausible size. */
function stored(page: Page): Promise<Array<{ id: string; picture: number; thumb: number; type: string }>> {
  return page.evaluate(async (DRAWINGS) => {
    const { listDrawings } = (await import(/* @vite-ignore */ DRAWINGS as string)) as typeof import('../src/data/drawings');
    return (await listDrawings()).map((d) => ({ id: d.id, picture: d.picture.size, thumb: d.thumb.size, type: d.picture.type }));
  }, DRAWINGS_URL);
}

/** Puts n small drawings straight into the storage (oldest first), as if the child had made them. */
async function seed(game: Page, n: number): Promise<void> {
  // From a light page of the same origin: with the game running (software rendering) every write takes seconds.
  const page = await game.context().newPage();
  await page.goto('/preview.html');
  await page.evaluate(async ([count, DRAWINGS]) => {
    const { saveDrawing } = (await import(/* @vite-ignore */ DRAWINGS as string)) as typeof import('../src/data/drawings');
    const blob = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve) => canvas.toBlob((b) => resolve(b!), 'image/png'));
    const hues = ['#77a9cf', '#f0cd62', '#b2a3d6', '#86c2bc', '#9cc7a0'];
    for (let i = 0; i < (count as number); i++) {
      // Small pictures (a full-size PNG takes seconds to encode with software rendering); the gallery only needs a thumbnail.
      const thumb = document.createElement('canvas');
      thumb.width = 360;
      thumb.height = 240;
      const ctx = thumb.getContext('2d')!;
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(0, 0, 360, 240);
      ctx.fillStyle = hues[i % hues.length]!;
      ctx.beginPath();
      ctx.arc(75 + ((i * 29) % 200), 112, 55, 0, Math.PI * 2);
      ctx.fill();
      await saveDrawing(await blob(thumb), await blob(thumb));
      await new Promise((resolve) => setTimeout(resolve, 3));
    }
  }, [n, DRAWINGS_URL] as const);
  await page.close();
}

async function touchEasel(page: Page): Promise<void> {
  const easel = (await state(page)).easelAt;
  await tap(page, easel.x, easel.y);
  await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('sheet');
}

async function hang(page: Page): Promise<void> {
  await page.evaluate(() => (window.__game.game.scene.getScene('Draw') as unknown as { hang(): Promise<void> }).hang());
  await expect.poll(async () => (await state(page)).ready, { timeout: 20_000 }).toBe(true);
}

test.describe('the gallery of the Draw door', () => {
  test('the empty wall shows an easel with a blank sheet, pale places for the drawings and no frames', async ({ page }) => {
    await open(page);
    const s = await state(page);
    expect(s.mode).toBe('gallery');
    expect(s.frames).toHaveLength(0);
    expect(s.easelAt.offered).toBe(true);
    expect(s.pages).toBe(1);
    expect(s.arrowsAt.left.visible).toBe(false);
    expect(s.arrowsAt.right.visible).toBe(false);
    expect(await stored(page)).toHaveLength(0);
  });

  test('touching the easel opens a new sheet; painting saves one drawing by itself, and it stays one', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await paint(page);
    // No save button: a moment after the change the picture is written.
    await expect.poll(async () => (await state(page)).saves, { timeout: 15_000 }).toBe(1);
    const first = await stored(page);
    expect(first).toHaveLength(1);
    expect(first[0]!.type).toBe('image/png');
    expect(first[0]!.thumb).toBeGreaterThan(100);
    expect(first[0]!.thumb).toBeLessThan(first[0]!.picture + 1);
    expect((await state(page)).drawingId).toBe(first[0]!.id);
    // Painting more saves again over the same drawing.
    await paint(page, '#f0cd62', 900, 600);
    await expect.poll(async () => (await state(page)).saves, { timeout: 15_000 }).toBe(2);
    const second = await stored(page);
    expect(second).toHaveLength(1);
    expect(second[0]!.id).toBe(first[0]!.id);
  });

  test('hanging the picture returns to the gallery with one frame, and the frame is still there after reloading', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await paint(page);
    await hang(page);
    const s = await state(page);
    expect(s.mode).toBe('gallery');
    expect(s.frames).toHaveLength(1);
    // The picture flies to its frame first; it can be touched when it lands.
    await expect.poll(async () => (await state(page)).frames[0]!.visible, { timeout: 10_000 }).toBe(true);
    expect(s.easelAt.offered).toBe(true);
    expect(await stored(page)).toHaveLength(1);

    await open(page);
    const again = await state(page);
    expect(again.frames).toHaveLength(1);
    expect(again.frames[0]!.id).toBe(s.frames[0]!.id);
  });

  test('touching a frame reopens the drawing with its content, and saving again does not make a second drawing', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await paint(page, '#77a9cf', 400, 300);
    await hang(page);
    const id = (await state(page)).frames[0]!.id;
    const frame = (await state(page)).frames[0]!;
    await expect.poll(async () => (await state(page)).frames[0]!.visible).toBe(true);
    await tap(page, frame.x, frame.y);
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('sheet');
    // Its content is the base of the sheet, and it carries on as the same drawing.
    await expect.poll(() => pixel(page, 400, 300)).toBe('119,169,207');
    expect(await pixel(page, 1300, 850)).toBe('255,253,247');
    expect((await state(page)).drawingId).toBe(id);
    // Reopened and not touched: nothing is saved.
    const before = (await state(page)).saves;
    await page.waitForTimeout(2200);
    expect((await state(page)).saves).toBe(before);
    await paint(page, '#f0cd62', 1000, 700);
    await expect.poll(async () => (await state(page)).saves, { timeout: 15_000 }).toBe(before + 1);
    const all = await stored(page);
    expect(all).toHaveLength(1);
    expect(all[0]!.id).toBe(id);
    await hang(page);
    expect((await state(page)).frames).toHaveLength(1);
  });

  test('an untouched sheet is never saved, neither by hanging it nor by leaving through the house button', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await page.waitForTimeout(2200);
    expect((await state(page)).saves).toBe(0);
    await hang(page);
    expect(await stored(page)).toHaveLength(0);
    expect((await state(page)).frames).toHaveLength(0);
    // And the house button, from a sheet that was not touched.
    await touchEasel(page);
    await tap(page, 110, 110);
    await expect.poll(() => activeScenes(page), { timeout: 10_000 }).toContain('House');
    expect(await stored(page)).toHaveLength(0);
  });

  test('leaving by the house button saves what was painted, even though the scene changes first', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await paint(page);
    // At once, before the automatic save could run.
    await tap(page, 110, 110);
    await expect.poll(() => activeScenes(page), { timeout: 10_000 }).toContain('House');
    await expect.poll(async () => (await stored(page)).length, { timeout: 10_000 }).toBe(1);
  });

  test('going to the background saves the picture', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await touchEasel(page);
    await paint(page);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => (await stored(page)).length, { timeout: 10_000 }).toBe(1);
  });

  test('?sheet=new opens a new sheet at once, skipping the gallery', async ({ page }) => {
    await open(page, '&sheet=new');
    const s = await state(page);
    expect(s.mode).toBe('sheet');
    expect(await page.evaluate(() => !!(window.__game.game.scene.getScene('Draw') as unknown as { sheet: unknown }).sheet)).toBe(true);
  });

  test('the wall scrolls with the arrows and opens on the newest drawing', async ({ page }) => {
    test.setTimeout(90_000);
    await seed(page, 14);
    await open(page);
    const s = await state(page);
    expect(s.frames).toHaveLength(14);
    expect(s.pages).toBe(3);
    // It opens on the last page: the newest drawing is there to touch.
    expect(s.page).toBe(2);
    expect(s.frames.filter((f) => f.visible).map((f) => f.index)).toEqual([12, 13]);
    expect(s.arrowsAt.left.visible).toBe(true);
    expect(s.arrowsAt.right.visible).toBe(false);
    await tap(page, s.arrowsAt.left.x, s.arrowsAt.left.y);
    await expect.poll(async () => (await state(page)).page).toBe(1);
    await expect.poll(async () => (await state(page)).frames.filter((f) => f.visible).length).toBe(6);
    const middle = await state(page);
    expect(middle.arrowsAt.left.visible).toBe(true);
    expect(middle.arrowsAt.right.visible).toBe(true);
    await tap(page, middle.arrowsAt.right.x, middle.arrowsAt.right.y);
    await expect.poll(async () => (await state(page)).page).toBe(2);
  });

  test('with a full wall the easel offers no blank sheet and nothing happens when it is touched', async ({ page }) => {
    test.setTimeout(120_000);
    await seed(page, MAX_DRAWINGS);
    await open(page);
    const s = await state(page);
    expect(s.frames).toHaveLength(MAX_DRAWINGS);
    expect(s.roomLeft).toBe(false);
    expect(s.easelAt.offered).toBe(false);
    await tap(page, s.easelAt.x, s.easelAt.y);
    await page.waitForTimeout(600);
    const after = await state(page);
    expect(after.mode).toBe('gallery');
    expect(after.ready).toBe(true);
    // Nothing was deleted, and the newest drawing can still be touched and opened.
    expect(await stored(page)).toHaveLength(MAX_DRAWINGS);
    const newest = after.frames.at(-1)!;
    expect(newest.visible).toBe(true);
    await tap(page, newest.x, newest.y);
    await expect.poll(async () => (await state(page)).mode, { timeout: 10_000 }).toBe('sheet');
    expect((await state(page)).drawingId).toBe(newest.id);
  });

  test('with ?voiceshow Tato shows the voice by himself: the frames sway while he pretends, and nothing counts as the child\'s voice', async ({ page }) => {
    test.setTimeout(120_000);
    await seed(page, 3);
    await open(page, '&voiceshow');
    const shows = (): Promise<{ shows: number; pretending: boolean; heard: number; phrases: number; sways: number; swaying: number; voices: number }> =>
      page.evaluate(() => {
        const scene = window.__game.game.scene.getScene('Draw') as unknown as {
          galleryShow: { shows: number; pretending: boolean; heard: number; phrases: number };
          sways: number;
          frameViews: Array<{ container: unknown }>;
          tweens: { getTweensOf(target: unknown): unknown[] };
        };
        const swaying = scene.frameViews.filter((v) => scene.tweens.getTweensOf(v.container).length > 0).length;
        const { shows, pretending, heard, phrases } = scene.galleryShow;
        return { shows, pretending, heard, phrases, sways: scene.sways, swaying, voices: window.__game.voice.count };
      });
    // The frames have popped in.
    await expect
      .poll(() => page.evaluate(() => (window.__game.game.scene.getScene('Draw') as unknown as { frameViews: Array<{ container: { alpha: number; scale: number } }> }).frameViews.every((v) => v.container.alpha === 1 && v.container.scale === 1)), { timeout: 20_000 })
      .toBe(true);
    // The first show comes after a few calm seconds, by itself (the browser here draws a few frames a second:
    // the show's clock gets the same ticks the frames would give it, without the wait).
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('Draw') as unknown as { galleryShow: { tick(time: number, delta: number): void; pretending: boolean } };
      for (let i = 0; i < 40 && !scene.galleryShow.pretending; i++) scene.galleryShow.tick(0, 100);
    });
    expect((await shows()).pretending).toBe(true);
    const during = await shows();
    expect(during.shows).toBe(1);
    expect(during.swaying).toBe(3);
    // Not the child's voice: the real counters did not move.
    expect(during.sways).toBe(0);
    expect(during.voices).toBe(0);
    await page.screenshot({ path: 'test-results/draw-show-gallery-1920x1200.png' });
    await page.setViewportSize({ width: 1600, height: 1200 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/draw-show-gallery-1600x1200.png' });
    await page.setViewportSize({ width: 2400, height: 1080 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/draw-show-gallery-2400x1080.png' });
    await page.setViewportSize({ width: 1920, height: 1200 });
    // The scene's timers count frames, which are few here: let them catch up so the show ends.
    await page.evaluate(() => {
      window.__game.game.scene.getScene('Draw').time.timeScale = 40;
    });
    await expect.poll(async () => (await shows()).pretending, { timeout: 20_000 }).toBe(false);
    await expect.poll(async () => (await shows()).swaying, { timeout: 10_000 }).toBe(0);
    const after = await shows();
    expect(after.sways).toBe(0);
    expect(after.voices).toBe(0);
    // The sentence is about the sheet's stars: the gallery's show stays silent.
    expect(after.phrases).toBe(0);
    // Every frame is back at its own tilt.
    const tilts = await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('Draw') as unknown as { frameViews: Array<{ index: number; container: { angle: number } }> };
      return scene.frameViews.map((v) => v.container.angle);
    });
    expect(tilts.every((a) => Math.abs(a) < 2.5)).toBe(true);
  });

  test('the child\'s voice draws the waves at Tato, and that is not a show', async ({ page }) => {
    test.setTimeout(90_000);
    await seed(page, 2);
    await open(page, '&voiceshow');
    const voiceStart = (): Promise<void> =>
      page.evaluate(() => {
        for (const l of (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners.voiceStart) l();
      });
    await voiceStart();
    const heard = await page.evaluate(() => {
      const { heard, shows } = (window.__game.game.scene.getScene('Draw') as unknown as { galleryShow: { heard: number; shows: number } }).galleryShow;
      return { heard, shows };
    });
    expect(heard.heard).toBe(1);
    expect(heard.shows).toBe(0);
  });
});
