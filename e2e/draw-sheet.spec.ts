// The drawing sheet (D-56), against the placeholder scene that opens a new sheet at once
// (`?sheet=new`): lines, colours, the eraser, undo, stickers and their size, two fingers, and
// Tato's mischief.

import { expect, test, type Page } from '@playwright/test';
import { DRAW_COLORS, PAPER_BOX, PAPER_SCALE, STICKER_MAX_SCALE, STICKER_MIN_SCALE, STICKERS, toScreen } from '../src/content/draw';
import { activeScenes, tap, waitForGame } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */

async function enter(page: Page): Promise<void> {
  await page.goto('/?nomic&scene=Draw&sheet=new');
  await waitForGame(page);
  await tap(page, 960, 600);
  await expect.poll(() => activeScenes(page)).toContain('Draw');
  await expect.poll(() => onSheet(page, (s) => !!s)).toBe(true);
  // The scene fades in; touches work at once, but the pictures take a moment to come in.
  await page.waitForTimeout(500);
}

/** Runs a function in the page with the Draw scene's sheet. */
async function onSheet<T, A = undefined>(page: Page, fn: (sheet: any, arg: A) => T, arg?: A): Promise<T> {
  return page.evaluate(
    ([source, a]) => {
      const sheet = (window.__game.game.scene.getScene('Draw') as any).sheet;
      return new Function('sheet', 'arg', `return (${source})(sheet, arg)`)(sheet, a);
    },
    [fn.toString(), arg] as [string, A],
  );
}

/** A sheet point on the canvas (design pixels). */
const at = (sx: number, sy: number): { x: number; y: number } => toScreen(sx, sy);

/** Converts canvas points into page points; the screen is slow here, so the conversion is asked for once. */
async function mapper(page: Page): Promise<(x: number, y: number) => { x: number; y: number }> {
  const m = await page.evaluate(() => {
    const game = window.__game.game;
    const box = game.canvas.getBoundingClientRect();
    return { left: box.left, top: box.top, w: box.width, h: box.height, gw: game.scale.gameSize.width, gh: game.scale.gameSize.height };
  });
  return (x, y) => ({ x: m.left + ((x + (m.gw - 1920) / 2) * m.w) / m.gw, y: m.top + ((y + (m.gh - 1200) / 2) * m.h) / m.gh });
}

async function stroke(page: Page, points: Array<{ x: number; y: number }>): Promise<void> {
  const map = await mapper(page);
  const first = map(points[0]!.x, points[0]!.y);
  await page.mouse.move(first.x, first.y);
  await page.mouse.down();
  for (const p of points.slice(1)) {
    const q = map(p.x, p.y);
    await page.mouse.move(q.x, q.y, { steps: 2 });
  }
  await page.mouse.up();
}

/** Lets time pass in the sheet without waiting for the (slow, software drawn) screen. */
const advance = (page: Page, ms: number): Promise<void> =>
  onSheet(page, (s, total) => {
    for (let left = total as number; left > 0; left -= 100) s.tick(100);
  }, ms);

const line = (x0: number, y0: number, x1: number, y1: number, n = 8): Array<{ x: number; y: number }> =>
  Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n }));

async function press(page: Page, id: string): Promise<void> {
  const c = await onSheet(page, (s, i) => s.centerOf(i), id);
  expect(c, id).toBeTruthy();
  await tap(page, c.x, c.y);
}

/** A number that changes when any pixel of the sheet changes. */
const fingerprint = (page: Page): Promise<number> =>
  onSheet(page, (s) => {
    const data = s.canvas.getContext('2d').getImageData(0, 0, s.canvas.width, s.canvas.height).data as Uint8ClampedArray;
    let h = 2166136261;
    for (let i = 0; i < data.length; i += 3) h = Math.imul(h ^ data[i]!, 16777619);
    return h >>> 0;
  });

const hex = (page: Page, sx: number, sy: number): Promise<number[]> => onSheet(page, (s, p) => s.pixelAt(p[0], p[1]).slice(0, 3), [sx, sy]);

test.describe('the drawing sheet', () => {
  test.beforeEach(async ({ page }) => {
    // The screen is drawn by software here and is slow: the tests are generous.
    test.setTimeout(150_000);
    await enter(page);
  });

  test('a line leaves paint on the sheet, and a tap leaves a dot', async ({ page }) => {
    expect(await onSheet(page, (s) => s.changed)).toBe(false);
    expect(await onSheet(page, (s) => s.hasPaintAt(720, 480))).toBe(false);
    const a = at(300, 480);
    const b = at(900, 480);
    await stroke(page, line(a.x, a.y, b.x, b.y));
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 480))).toBe(true);
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 700))).toBe(false);
    expect(await onSheet(page, (s) => [s.changed, s.undoSteps])).toEqual([true, 1]);
    const dot = at(1100, 700);
    await tap(page, dot.x, dot.y);
    expect(await onSheet(page, (s) => s.hasPaintAt(1100, 700))).toBe(true);
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(2);
  });

  test('another colour gives another colour of paint', async ({ page }) => {
    const seen: number[][] = [];
    for (const [i, key] of ['green', 'red', 'purple'].entries()) {
      await press(page, `color-${key}`);
      expect(await onSheet(page, (s) => s.colorKey)).toBe(key);
      const y = 300 + i * 160;
      const a = at(300, y);
      const b = at(800, y);
      await stroke(page, line(a.x, a.y, b.x, b.y));
      const [r, g, bl] = await hex(page, 550, y);
      seen.push([r!, g!, bl!]);
      const want = DRAW_COLORS.find((c) => c.key === key)!.hex;
      const n = parseInt(want.slice(1), 16);
      expect(Math.abs(r! - ((n >> 16) & 255)) + Math.abs(g! - ((n >> 8) & 255)) + Math.abs(bl! - (n & 255))).toBeLessThan(12);
    }
    expect(new Set(seen.map((c) => c.join())).size).toBe(3);
  });

  test('every brush leaves its own kind of line, and the eraser gives the paper back', async ({ page }) => {
    const prints: Record<string, number> = {};
    for (const [i, kind] of ['marker', 'crayon', 'fat', 'rainbow', 'sparkle'].entries()) {
      await press(page, `brush-${kind}`);
      expect(await onSheet(page, (s) => s.brush)).toBe(kind);
      const y = 220 + i * 130;
      const a = at(200, y);
      const b = at(1000, y);
      await stroke(page, line(a.x, a.y, b.x, b.y, 12));
      prints[kind] = await onSheet(page, (s, row) => {
        // How much of the row has paint.
        let n = 0;
        for (let x = 150; x < 1050; x += 3) for (let dy = -30; dy <= 30; dy += 3) if (s.hasPaintAt(x, row + dy)) n++;
        return n;
      }, y);
      expect(prints[kind], kind).toBeGreaterThan(20);
    }
    // The fat brush paints more than the marker.
    expect(prints.fat!).toBeGreaterThan(prints.marker!);
    // The rainbow changes colour along the line.
    const first = await hex(page, 220, 220 + 3 * 130);
    const last = await hex(page, 980, 220 + 3 * 130);
    expect(first.join()).not.toBe(last.join());

    await press(page, 'brush-eraser');
    const a = at(300, 220);
    const b = at(900, 220);
    await stroke(page, line(a.x, a.y, b.x, b.y));
    const c = await hex(page, 600, 220);
    expect(c).toEqual([0xff, 0xfd, 0xf7]);
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 220))).toBe(false);
    // Only where the eraser went.
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 480))).toBe(true);
  });

  test('undo takes the last thing back, ten steps at most, and never breaks the rest', async ({ page }) => {
    const rows = [300, 420];
    for (const y of rows) {
      const a = at(300, y);
      const b = at(900, y);
      await stroke(page, line(a.x, a.y, b.x, b.y));
    }
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(2);
    await press(page, 'undo');
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 420))).toBe(false);
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 300))).toBe(true);
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(1);
    await press(page, 'undo');
    expect(await onSheet(page, (s) => s.hasPaintAt(600, 300))).toBe(false);
    // Nothing more to take back: nothing happens.
    const before = await fingerprint(page);
    await press(page, 'undo');
    expect(await fingerprint(page)).toBe(before);

    // Twelve lines: only the last ten can be taken back, the first two stay for good.
    for (let i = 0; i < 12; i++) {
      const y = 100 + i * 60;
      const a = at(300, y);
      const b = at(700, y);
      await stroke(page, line(a.x, a.y, b.x, b.y, 4));
    }
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(10);
    for (let i = 0; i < 12; i++) await press(page, 'undo');
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(0);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 100))).toBe(true);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 160))).toBe(true);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 220))).toBe(false);
  });

  test('a sticker from the tray lands loose; the size buttons stay inside the limits; drawing elsewhere sticks it', async ({ page }) => {
    await press(page, 'stickers');
    expect(await onSheet(page, (s) => s.trayOpen)).toBe(true);
    await page.screenshot({ path: 'test-results/draw-tray.png' });
    // Every tray cell is on the screen and big enough to touch.
    for (let i = 0; i < STICKERS.length; i++) expect(await onSheet(page, (s, id) => s.centerOf(id), `tray-${i}`)).toBeTruthy();
    await press(page, 'tray-3');
    await expect.poll(() => onSheet(page, (s) => s.loose?.scale)).toBe(1);
    expect(await onSheet(page, (s) => s.trayOpen)).toBe(false);
    const texture = await onSheet(page, (s) => s.loose.texture);
    expect(texture).toBe(STICKERS[3]!.texture);

    await press(page, 'sticker-bigger');
    expect(await onSheet(page, (s) => s.loose.scale)).toBeCloseTo(1.3, 5);
    for (let i = 0; i < 8; i++) await press(page, 'sticker-bigger');
    expect(await onSheet(page, (s) => s.loose.scale)).toBe(STICKER_MAX_SCALE);
    await page.screenshot({ path: 'test-results/draw-sticker-big.png' });
    for (let i = 0; i < 14; i++) await press(page, 'sticker-smaller');
    expect(await onSheet(page, (s) => s.loose.scale)).toBe(STICKER_MIN_SCALE);
    await press(page, 'sticker-bigger');
    await press(page, 'sticker-bigger');
    await page.screenshot({ path: 'test-results/draw-sticker-loose.png' });
    // Nothing is stuck yet.
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(0);
    expect(await onSheet(page, (s) => s.hasPaintAt(720, 480))).toBe(false);

    // The child draws elsewhere: the sticker sticks, and so does the line.
    const a = at(150, 150);
    const b = at(400, 150);
    await stroke(page, line(a.x, a.y, b.x, b.y, 4));
    expect(await onSheet(page, (s) => s.loose)).toBeNull();
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(2);
    expect(await onSheet(page, (s) => s.hasPaintAt(720, 480))).toBe(true);
    // Undo takes the line back, then the sticker.
    await press(page, 'undo');
    expect(await onSheet(page, (s) => s.hasPaintAt(720, 480))).toBe(true);
    await press(page, 'undo');
    expect(await onSheet(page, (s) => s.hasPaintAt(720, 480))).toBe(false);
  });

  test('a sticker is dragged with one finger, and the stick button and settle() stick it', async ({ page }) => {
    await press(page, 'stickers');
    await press(page, 'tray-0');
    await expect.poll(() => onSheet(page, (s) => !!s.loose)).toBe(true);
    await page.waitForTimeout(400);
    const from = at(720, 480);
    const to = at(1000, 300);
    await stroke(page, line(from.x, from.y, to.x, to.y, 6));
    const moved = await onSheet(page, (s) => ({ x: s.loose.x, y: s.loose.y }));
    expect(moved.x).toBeGreaterThan(900);
    expect(moved.y).toBeLessThan(380);
    // Dragging it painted nothing.
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(0);
    await press(page, 'sticker-stick');
    expect(await onSheet(page, (s) => [s.loose, s.undoSteps])).toEqual([null, 1]);
    expect(await onSheet(page, (s) => s.hasPaintAt(1000, 300))).toBe(true);

    // settle() sticks one that is still loose, and drawing still works afterwards.
    await press(page, 'stickers');
    await press(page, 'tray-5');
    await expect.poll(() => onSheet(page, (s) => !!s.loose)).toBe(true);
    await onSheet(page, (s) => s.settle());
    expect(await onSheet(page, (s) => [s.loose, s.undoSteps])).toEqual([null, 2]);
  });

  test('a sticker can be pulled straight out of the tray with one finger', async ({ page }) => {
    await press(page, 'stickers');
    const cell = await onSheet(page, (s) => s.centerOf('tray-4'));
    const map = await mapper(page);
    const from = map(cell.x, cell.y);
    const to = map(1100, 420);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    const loose = await onSheet(page, (s) => s.loose);
    expect(loose.texture).toBe(STICKERS[4]!.texture);
    expect(Math.abs(loose.x - (1100 - PAPER_BOX.left) / PAPER_SCALE)).toBeLessThan(25);
    expect(Math.abs(loose.y - (420 - PAPER_BOX.top) / PAPER_SCALE)).toBeLessThan(25);
    // Taking it back with the undo arrow: nothing was stuck, nothing is left.
    await press(page, 'undo');
    expect(await onSheet(page, (s, at) => [s.loose, s.undoSteps, s.hasPaintAt(at.x, at.y)], { x: loose.x, y: loose.y })).toEqual([null, 0, false]);
  });

  test('with the voice, the line leaves sparkles and a loose sticker wiggles; without it, neither', async ({ page }) => {
    const setVoice = (on: boolean): Promise<void> =>
      page.evaluate((v) => {
        (window.__game.voice.detector as any).active = v;
      }, on);
    const stray = (y: number): Promise<number> =>
      onSheet(page, (s, row) => {
        // Paint far from the line (the marker is 14 px wide): the sparkles of the voice.
        let n = 0;
        for (let x = 150; x < 900; x += 2) for (const dy of [-26, -20, -14, 14, 20, 26]) if (s.hasPaintAt(x, row + dy)) n++;
        return n;
      }, y);
    await stroke(page, line(at(150, 300).x, at(150, 300).y, at(900, 300).x, at(900, 300).y, 14));
    expect(await stray(300)).toBe(0);
    await setVoice(true);
    await stroke(page, line(at(150, 600).x, at(150, 600).y, at(900, 600).x, at(900, 600).y, 14));
    await setVoice(false);
    expect(await stray(600)).toBeGreaterThan(5);

    await press(page, 'stickers');
    await press(page, 'tray-0');
    await page.waitForTimeout(500);
    await advance(page, 300);
    expect(await onSheet(page, (s) => Math.abs(s.looseBox.rotation))).toBe(0);
    await setVoice(true);
    await advance(page, 100);
    const wiggle = await onSheet(page, (s) => Math.abs(s.looseBox.rotation));
    await setVoice(false);
    expect(wiggle).toBeGreaterThan(0.01);
  });

  test('two fingers pinch a loose sticker bigger and smaller', async ({ page }) => {
    await press(page, 'stickers');
    await press(page, 'tray-2');
    await expect.poll(() => onSheet(page, (s) => !!s.loose)).toBe(true);
    await page.waitForTimeout(500);
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<{ x: number; y: number; id: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const centre = at(720, 480);
    const map = await mapper(page);
    const pinch = async (from: number, to: number): Promise<void> => {
      const a0 = map(centre.x - from, centre.y);
      const b0 = map(centre.x + from, centre.y);
      await touch('touchStart', [{ ...a0, id: 1 }, { ...b0, id: 2 }]);
      for (let i = 1; i <= 8; i++) {
        const d = from + ((to - from) * i) / 8;
        const a = map(centre.x - d, centre.y);
        const b = map(centre.x + d, centre.y);
        await touch('touchMove', [{ ...a, id: 1 }, { ...b, id: 2 }]);
        await page.waitForTimeout(30);
      }
      await touch('touchEnd', []);
    };
    await pinch(60, 140);
    const bigger = await onSheet(page, (s) => s.loose.scale);
    expect(bigger).toBeGreaterThan(1.5);
    expect(bigger).toBeLessThanOrEqual(STICKER_MAX_SCALE);
    await pinch(140, 50);
    const smaller = await onSheet(page, (s) => s.loose.scale);
    expect(smaller).toBeLessThan(bigger * 0.6);
    expect(smaller).toBeGreaterThanOrEqual(STICKER_MIN_SCALE);
    // A pinch is never a line.
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(0);
    expect(await onSheet(page, (s) => !!s.loose)).toBe(true);
  });

  test('two fingers draw at once', async ({ page }) => {
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Array<{ x: number; y: number; id: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const map = await mapper(page);
    const a0 = map(at(200, 250).x, at(200, 250).y);
    const b0 = map(at(200, 600).x, at(200, 600).y);
    await touch('touchStart', [{ ...a0, id: 1 }, { ...b0, id: 2 }]);
    for (let i = 1; i <= 10; i++) {
      const a = map(at(200 + i * 70, 250).x, at(200, 250).y);
      const b = map(at(200 + i * 70, 600).x, at(200, 600).y);
      await touch('touchMove', [{ ...a, id: 1 }, { ...b, id: 2 }]);
      await page.waitForTimeout(30);
    }
    await touch('touchEnd', []);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 250))).toBe(true);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 600))).toBe(true);
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(2);
  });

  test('Tato makes a mess, each time something else, and the undo arrow takes it back', async ({ page }) => {
    await press(page, 'color-purple');
    for (const [i, kind] of ['paws', 'splash', 'scratch'].entries()) {
      const before = await fingerprint(page);
      const steps = await onSheet(page, (s) => s.undoSteps);
      await press(page, 'mischief');
      expect(await onSheet(page, (s) => s.mischiefPlaying)).toBe(true);
      // Another touch on the button while it plays is ignored.
      await press(page, 'mischief');
      await advance(page, 1700);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `test-results/draw-mischief-${kind}-playing.png` });
      expect(await onSheet(page, (s) => s.mischiefPlaying)).toBe(true);
      await advance(page, 3000);
      expect(await onSheet(page, (s) => s.mischiefPlaying)).toBe(false);
      expect(await onSheet(page, (s) => s.mischiefs)).toBe(i + 1);
      expect(await onSheet(page, (s) => s.undoSteps)).toBe(steps + 1);
      const after = await fingerprint(page);
      expect(after, kind).not.toBe(before);
      await page.waitForTimeout(300);
      await page.screenshot({ path: `test-results/draw-mischief-${kind}.png` });
      await press(page, 'undo');
      expect(await fingerprint(page), kind).toBe(before);
      // Do it again, so there is something to look at in the next one too.
    }
  });

  test('how it looks: empty, drawn on, with a loose sticker and with the tray open, at three framings', async ({ page }) => {
    const sizes = [
      { width: 1920, height: 1200, name: '1920x1200' },
      { width: 2400, height: 1080, name: '2400x1080' },
      { width: 1600, height: 1200, name: '1600x1200' },
    ];
    const shoot = async (state: string): Promise<void> => {
      for (const size of sizes) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await page.waitForTimeout(1200);
        await page.screenshot({ path: `test-results/draw-look-${state}-${size.name}.png` });
        // Every control is inside the design canvas, which is always on the screen.
        const ids: string[] = await onSheet(page, (s) => ['undo', 'stickers', 'mischief', 'hang', 'brush-marker', 'brush-eraser', 'color-red', 'color-ink'].filter((id) => !!s.centerOf(id)));
        expect(ids).toHaveLength(8);
      }
      await page.setViewportSize({ width: 1920, height: 1200 });
      await page.waitForTimeout(800);
    };
    await shoot('empty');

    const waves = [
      { brush: 'marker', color: 'red' },
      { brush: 'crayon', color: 'green' },
      { brush: 'fat', color: 'blue' },
      { brush: 'rainbow', color: 'orange' },
      { brush: 'sparkle', color: 'purple' },
    ];
    for (const [i, w] of waves.entries()) {
      await press(page, `color-${w.color}`);
      await press(page, `brush-${w.brush}`);
      const y = 300 + i * 120;
      const pts = Array.from({ length: 16 }, (_, k) => at(120 + k * 56, y + Math.sin(k * 0.8) * 34));
      await stroke(page, pts);
    }
    await press(page, 'stickers');
    await press(page, 'tray-1');
    await page.waitForTimeout(500);
    const drag = [at(720, 480), at(1100, 330)];
    await stroke(page, line(drag[0]!.x, drag[0]!.y, drag[1]!.x, drag[1]!.y, 5));
    await press(page, 'sticker-stick');
    await shoot('drawn');

    await press(page, 'stickers');
    await press(page, 'tray-9');
    await page.waitForTimeout(700);
    await press(page, 'sticker-bigger');
    await shoot('loose');

    await press(page, 'sticker-stick');
    await press(page, 'stickers');
    await page.waitForTimeout(500);
    await shoot('tray');
  });

  test('hanging the picture calls the scene, and nothing sits under the home button or the clock', async ({ page }) => {
    await page.evaluate(() => {
      const draw = window.__game.game.scene.getScene('Draw') as any;
      draw.sheet.options.onHang = () => ((window as any).__hung = ((window as any).__hung ?? 0) + 1);
    });
    await press(page, 'hang');
    expect(await page.evaluate(() => (window as any).__hung)).toBe(1);
    // A touch where the home button is does nothing to the sheet.
    const before = await onSheet(page, (s) => s.undoSteps);
    await page.evaluate(() => {
      const scene = window.__game.game.scene.getScene('Draw') as any;
      scene.sheet.onDown({ id: 0, x: 120 + scene.cameras.main.scrollX * -1, y: 120 });
    });
    expect(await onSheet(page, (s) => s.undoSteps)).toBe(before);
    expect(PAPER_BOX.left).toBeGreaterThan(230);
  });
});

// What the voice does is shown, never asked for (D-57): Tato's head, waves and a line on an overlay above the paper.
test.describe('the show of the voice on the sheet', () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/?nomic&scene=Draw&sheet=new&voiceshow');
    await waitForGame(page);
    await tap(page, 960, 600);
    await expect.poll(() => activeScenes(page)).toContain('Draw');
    await expect.poll(() => onSheet(page, (s) => !!s)).toBe(true);
    await page.waitForTimeout(500);
  });

  const scene = <T, A = undefined>(page: Page, fn: (draw: any, arg: A) => T, arg?: A): Promise<T> =>
    page.evaluate(
      ([source, a]) => new Function('draw', 'arg', `return (${source})(draw, arg)`)(window.__game.game.scene.getScene('Draw'), a),
      [fn.toString(), arg] as [string, A],
    );

  const show = (page: Page): Promise<{ shows: number; pretending: boolean; heard: number; peek: boolean; overlay: number }> =>
    scene(page, (d) => ({ shows: d.sheetShow.shows, pretending: d.sheetShow.pretending, heard: d.sheetShow.heard, peek: d.sheet.peek.pretending, overlay: d.sheet.peek.overlayPixels() }));

  /**
   * The browser here draws by software, a few frames a second, and the scene's timers count frames: they run about
   * twenty times slower than the tweens, which follow the wall clock. So a show stays on screen for a good while
   * (time to look at it), and `rush` makes the timers catch up when the test wants it to end.
   */
  const rush = (page: Page): Promise<void> =>
    scene(page, (d) => {
      d.time.timeScale = 40;
    });

  /** Lets the show's own clock count calm time: the same ticks the frames give it, without the wait. */
  const calmFor = (page: Page, ms: number): Promise<void> =>
    scene(page, (d, total) => {
      for (let left = total as number; left > 0 && !d.sheetShow.pretending; left -= 100) d.sheetShow.tick(0, 100);
    }, ms);

  /** Everything a show must leave alone. */
  const untouched = (page: Page): Promise<{ changed: boolean; undo: number; saves: number; saving: boolean; id: string | null; print: number }> =>
    scene(page, (d) => {
      const data = d.sheet.canvas.getContext('2d').getImageData(0, 0, d.sheet.canvas.width, d.sheet.canvas.height).data as Uint8ClampedArray;
      let h = 2166136261;
      for (let i = 0; i < data.length; i += 3) h = Math.imul(h ^ data[i]!, 16777619);
      return { changed: d.sheet.changed, undo: d.sheet.undoSteps, saves: d.saves, saving: d.saving !== null, id: d.drawingId, print: h >>> 0 };
    });

  test('a show happens by itself after the calm seconds, and the paper, the undo list and the saves never know', async ({ page }) => {
    const before = await untouched(page);
    expect(before).toMatchObject({ changed: false, undo: 0, saves: 0, saving: false, id: null });
    // The first show comes after a few calm seconds, by itself.
    await calmFor(page, 2500);
    expect((await show(page)).shows).toBe(0);
    await calmFor(page, 1500);
    expect((await show(page)).peek).toBe(true);
    // Tato sings and the line is drawn on the overlay, not on the paper.
    await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBeGreaterThan(500);
    expect((await show(page)).pretending).toBe(true);
    expect(await untouched(page)).toEqual(before);
    await page.screenshot({ path: 'test-results/draw-show-sheet-1920x1200.png' });
    await page.setViewportSize({ width: 1600, height: 1200 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/draw-show-sheet-1600x1200.png' });
    await page.setViewportSize({ width: 2400, height: 1080 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/draw-show-sheet-2400x1080.png' });
    await page.setViewportSize({ width: 1920, height: 1200 });
    await rush(page);
    // It ends: Tato leaves and the overlay is empty again; still nothing on the paper.
    await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBe(0);
    const after = await show(page);
    expect(after.shows).toBe(1);
    expect(after.pretending).toBe(false);
    expect(await untouched(page)).toEqual(before);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
    // Long enough for an autosave to have fired if anything had changed.
    await page.waitForTimeout(2500);
    expect(await untouched(page)).toEqual(before);
  });

  test('on a drawing the show leaves every pixel, the undo list and the saves as they were, with every brush', async ({ page }) => {
    await press(page, 'color-purple');
    await stroke(page, line(at(200, 500).x, at(200, 500).y, at(1100, 500).x, at(1100, 500).y, 12));
    await scene(page, (d) => d.save());
    const before = await untouched(page);
    expect(before).toMatchObject({ changed: false, undo: 1, saves: 1 });
    for (const brush of ['marker', 'crayon', 'fat', 'rainbow', 'sparkle', 'eraser']) {
      await press(page, `brush-${brush}`);
      await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBe(0);
      await scene(page, (d) => {
        d.time.timeScale = 1;
        d.sheetShow.showNow();
      });
      await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBeGreaterThan(300);
      expect(await untouched(page), brush).toEqual(before);
      await rush(page);
      await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBe(0);
      expect(await untouched(page), brush).toEqual(before);
    }
  });

  test('a finger down during a show cancels it, and paints as always: the pretended voice adds no stars', async ({ page }) => {
    await scene(page, (d) => d.sheetShow.showNow());
    await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBeGreaterThan(300);
    expect((await show(page)).peek).toBe(true);
    const a = at(150, 300);
    const b = at(900, 300);
    await stroke(page, line(a.x, a.y, b.x, b.y, 14));
    expect((await show(page)).peek).toBe(false);
    expect(await onSheet(page, (s) => [s.changed, s.undoSteps])).toEqual([true, 1]);
    expect(await onSheet(page, (s) => s.hasPaintAt(500, 300))).toBe(true);
    // The plain marker line: no sparkles of the voice beside it.
    const stray = await onSheet(page, (s) => {
      let n = 0;
      for (let x = 150; x < 900; x += 2) for (const dy of [-26, -20, -14, 14, 20, 26]) if (s.hasPaintAt(x, 300 + dy)) n++;
      return n;
    });
    expect(stray).toBe(0);
    await rush(page);
    await expect.poll(async () => (await show(page)).overlay, { timeout: 20_000 }).toBe(0);
  });

  test('no show starts while a finger paints, a sticker is held or Tato plays his mischief', async ({ page }) => {
    const calm = (): Promise<boolean> => onSheet(page, (s) => s.showCalm());
    expect(await calm()).toBe(true);
    const map = await mapper(page);
    const a = map(at(300, 400).x, at(300, 400).y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    expect(await calm()).toBe(false);
    await page.mouse.up();
    expect(await calm()).toBe(true);
    await press(page, 'stickers');
    expect(await calm()).toBe(false);
    await press(page, 'tray-0');
    await advance(page, 2000);
    await onSheet(page, (s) => s.pendingDrag && (s.pendingDrag = null));
    expect(await calm()).toBe(true);
    await press(page, 'sticker-stick');
    await press(page, 'mischief');
    expect(await onSheet(page, (s) => s.mischiefPlaying)).toBe(true);
    expect(await calm()).toBe(false);
  });

  test('"I hear you": the waves come at the finger that paints and at a loose sticker, and nowhere else', async ({ page }) => {
    const voiceStart = (): Promise<void> =>
      page.evaluate(() => {
        for (const l of (window.__game.voice as unknown as { listeners: { voiceStart: Set<() => void> } }).listeners.voiceStart) l();
      });
    // Nothing is being painted: no waves.
    await voiceStart();
    expect((await show(page)).heard).toBe(0);
    // A finger on the paper: the waves are at it.
    const map = await mapper(page);
    const a = map(at(300, 400).x, at(300, 400).y);
    const b = map(at(500, 400).x, at(500, 400).y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 3 });
    await voiceStart();
    expect((await show(page)).heard).toBe(1);
    await page.mouse.up();
    // A loose sticker: the waves are at it.
    await press(page, 'stickers');
    await press(page, 'tray-0');
    await expect.poll(() => onSheet(page, (s) => !!s.loose)).toBe(true);
    await voiceStart();
    expect((await show(page)).heard).toBe(2);
    expect((await show(page)).pretending).toBe(false);
    expect(await page.evaluate(() => window.__game.voice.count)).toBe(0);
  });
});
