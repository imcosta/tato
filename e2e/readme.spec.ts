// The pictures of the README (docs/media). Not part of the suite: run it with
//   README_SHOTS=1 npx playwright test e2e/readme.spec.ts
// It writes PNG files; the README uses a smaller hallway.jpg and nine games joined
// into games.jpg (ImageMagick), and the PNG files of the games are not kept:
//   magick hallway.png -resize 1640x -quality 88 hallway.jpg
//   montage game-SleepingCat.png game-Maze.png game-FindRed.png game-Memory.png game-Balloon.png game-Lava.png \
//     game-Seek.png game-Fly.png game-Draw.png -tile 3x3 -geometry 640x400+8+8 -background '#fbf3e4' games.jpg

import { expect, test, type Page } from '@playwright/test';
import { activeScenes, tap, waitForGame } from './helpers';

test.skip(!process.env.README_SHOTS, 'only on request');

const DOORS = ['SleepingCat', 'Nonsense', 'FindRed', 'Memory'];

async function seed(page: Page, language: string, extra: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(
    ([lang, more]) => {
      if (!localStorage.getItem('cat.settings')) localStorage.setItem('cat.settings', JSON.stringify({ language: lang, ...(more as object) }));
    },
    [language, extra] as const,
  );
}

for (const language of ['en', 'es']) {
  const suffix = language === 'en' ? '' : `.${language}`;

  test(`the hallway (${language})`, async ({ page }) => {
    await seed(page, language, { microphone: 'off', doors: DOORS, openedDoors: DOORS });
    await page.goto('/?nomic');
    await waitForGame(page);
    await page.waitForTimeout(1200);
    await tap(page, 960, 650);
    await expect.poll(() => activeScenes(page)).toEqual(['House']);
    await expect.poll(() => page.evaluate(() => (window.__game.game.scene.getScene('House') as unknown as { arriving: boolean }).arriving), { timeout: 30_000 }).toBe(false);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/media/hallway${suffix}.png` });
  });

  test(`the first run (${language})`, async ({ page }) => {
    await seed(page, language);
    await page.goto('/');
    await waitForGame(page);
    await expect.poll(() => activeScenes(page), { timeout: 15_000 }).toEqual(['Welcome']);
    await page.waitForTimeout(700);
    await tap(page, 960, 60);
    await page.waitForTimeout(900);
    await tap(page, 1453, 880);
    await page.waitForTimeout(300);
    await tap(page, 1580, 1100);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `docs/media/welcome${suffix}.png` });
  });
}

for (const game of ['SleepingCat', 'Maze', 'FindRed', 'Memory', 'Balloon', 'Lava', 'Match', 'Seek', 'Fly', 'Nonsense', 'Draw']) {
  test(`a game: ${game}`, async ({ page }) => {
    await seed(page, 'en', { microphone: 'off' });
    await page.goto(`/?nomic&scene=${game}${game === 'Draw' ? '&sheet=new' : ''}`);
    await waitForGame(page);
    await tap(page, 960, 600);
    await page.waitForFunction((key) => window.__game.game.scene.isActive(key), game);
    await page.waitForTimeout(2500);
    if (game === 'Fly') {
      await page.evaluate(() => {
        const s = window.__game.game.scene.getScene('Fly') as unknown as { startLevel(i: number): void; level: { hazards: Array<{ kind: string; x: number; y: number }> }; skipTo(d: number, y?: number): void };
        s.startLevel(1);
        const h = s.level.hazards.find((hazard) => hazard.kind === 'party')!;
        s.skipTo(h.x - 1500, h.y);
      });
      await page.waitForTimeout(250);
    }
    if (game === 'SleepingCat') {
      // Three touches of the speaker: the third song is the party, with the mirror ball and the lights.
      for (let i = 0; i < 3; i++) {
        await tap(page, 180, 900);
        await page.waitForTimeout(1200);
      }
      await page.waitForTimeout(2500);
    }
    if (game === 'Draw') {
      // A child's picture, painted straight on the sheet: grass, a sun, a house and a flower.
      await page.evaluate(() => {
        const scene = window.__game.game.scene.getScene('Draw') as unknown as { sheet: { canvas: HTMLCanvasElement; texture: { refresh(): void } } };
        const c = scene.sheet.canvas;
        const ctx = c.getContext('2d')!;
        const W = c.width;
        const H = c.height;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const line = (color: string, width: number, points: Array<[number, number]>): void => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.beginPath();
          points.forEach(([x, y], i) => (i ? ctx.lineTo(x * W, y * H) : ctx.moveTo(x * W, y * H)));
          ctx.stroke();
        };
        const wobble = (i: number): number => Math.sin(i * 2.3) * 0.012;
        for (let i = 0; i < 5; i++) line('#5db46c', 34, Array.from({ length: 12 }, (_, k) => [0.04 + k * 0.084, 0.86 + i * 0.03 + wobble(k + i)] as [number, number]));
        line('#f6cd3f', 30, Array.from({ length: 40 }, (_, k) => [0.82 + Math.cos(k / 3) * (0.02 + k * 0.0015), 0.2 + Math.sin(k / 3) * (0.035 + k * 0.0026)] as [number, number]));
        for (let k = 0; k < 8; k++) line('#f4963a', 12, [[0.82 + Math.cos(k * 0.785) * 0.1, 0.2 + Math.sin(k * 0.785) * 0.17], [0.82 + Math.cos(k * 0.785) * 0.135, 0.2 + Math.sin(k * 0.785) * 0.23]]);
        line('#4f93d6', 22, [[0.26, 0.84], [0.255, 0.5], [0.52, 0.49], [0.525, 0.84], [0.26, 0.84]]);
        line('#e0362f', 26, [[0.22, 0.51], [0.39, 0.26], [0.56, 0.5]]);
        line('#9a6a44', 18, [[0.36, 0.84], [0.36, 0.66], [0.43, 0.66], [0.43, 0.84]]);
        line('#5db46c', 12, [[0.68, 0.86], [0.685, 0.64]]);
        for (let k = 0; k < 6; k++) line('#f48fb8', 30, [[0.685 + Math.cos(k * 1.047) * 0.035, 0.6 + Math.sin(k * 1.047) * 0.06], [0.685 + Math.cos(k * 1.047) * 0.036, 0.6 + Math.sin(k * 1.047) * 0.061]]);
        line('#f6cd3f', 24, [[0.685, 0.6], [0.686, 0.601]]);
        scene.sheet.texture.refresh();
      });
      await page.waitForTimeout(600);
    }
    await page.screenshot({ path: `docs/media/game-${game}.png` });
  });
}
