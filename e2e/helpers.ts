import type { Page } from '@playwright/test';

/** Converts a point of the design canvas (1920×1200) into a point of the page. */
export async function toPage(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([px, py]) => {
      const game = window.__game.game;
      const box = game.canvas.getBoundingClientRect();
      const { width, height } = game.scale.gameSize;
      return {
        x: box.left + ((px! + (width - 1920) / 2) * box.width) / width,
        y: box.top + ((py! + (height - 1200) / 2) * box.height) / height,
      };
    },
    [x, y],
  );
}

export async function tap(page: Page, x: number, y: number): Promise<void> {
  const p = await toPage(page, x, y);
  await page.mouse.click(p.x, p.y);
}

export async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => window.__game.game.scene.getScenes(true).map((s) => s.scene.key));
}

export async function waitForGame(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__game?.game.scene.getScenes(true).length > 0);
}
