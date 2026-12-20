import { expect, test, type Page } from '@playwright/test';
import { toPage, waitForGame, tap } from './helpers';

interface Point {
  x: number;
  y: number;
}

interface MazeState {
  completed: number;
  step: number;
  difficulty: number;
  columns: number;
  rows: number;
  crumbsTaken: number;
  celebrating: boolean;
  flying: boolean;
  pos: Point;
  cell: number;
  solution: Point[];
}

/** Enters the maze scene with a difficulty chosen beforehand, as the adult would in the panel. */
async function enter(page: Page, url: string, difficulty = 1): Promise<void> {
  await page.addInitScript((d) => localStorage.setItem('cat.settings', JSON.stringify({ difficulty: d })), difficulty);
  await page.goto(url);
  await waitForGame(page);
  await tap(page, 960, 600);
  await page.waitForFunction(() => window.__game.game.scene.isActive('Maze'));
}

function state(page: Page): Promise<MazeState> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('Maze') as unknown as MazeState & {
      maze: { columns: number; rows: number };
      solution(): Point[];
    };
    return {
      completed: scene.completed,
      step: scene.step,
      difficulty: scene.difficulty,
      columns: scene.maze.columns,
      rows: scene.maze.rows,
      crumbsTaken: scene.crumbsTaken,
      celebrating: scene.celebrating,
      flying: scene.flying,
      pos: { x: scene.pos.x, y: scene.pos.y },
      cell: scene.cell,
      solution: scene.solution(),
    };
  });
}

/** Waits until the cat stops moving and returns where it is. */
async function still(page: Page): Promise<Point> {
  let previous = { x: Number.NaN, y: Number.NaN };
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    const { pos } = await state(page);
    if (Math.hypot(pos.x - previous.x, pos.y - previous.y) < 1) return pos;
    previous = pos;
  }
  throw new Error('The cat never stopped');
}

/** The corners of a path: where the finger has to change direction. */
function corners(points: Point[]): Point[] {
  return points.filter((p, i) => {
    if (i === 0 || i === points.length - 1) return true;
    const a = points[i - 1]!;
    const b = points[i + 1]!;
    return Math.sign(p.x - a.x) !== Math.sign(b.x - p.x) || Math.sign(p.y - a.y) !== Math.sign(b.y - p.y);
  });
}

/**
 * Grabs the cat and drags it along the real solution, corner by corner,
 * waiting at each corner for the cat to catch up. `screenshot` is called once,
 * halfway, with the finger still down.
 */
async function dragAlongSolution(page: Page, screenshot?: () => Promise<void>): Promise<void> {
  const { solution } = await state(page);
  const path = corners(solution);
  const start = await toPage(page, path[0]!.x, path[0]!.y);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  for (const [i, point] of path.slice(1).entries()) {
    const p = await toPage(page, point.x, point.y);
    await page.mouse.move(p.x, p.y, { steps: 8 });
    // The cat follows behind the finger: wait for it to catch up.
    await expect
      .poll(async () => {
        const s = await state(page);
        return s.completed > 0 || Math.hypot(s.pos.x - point.x, s.pos.y - point.y) < s.cell * 0.3;
      }, { timeout: 8000 })
      .toBe(true);
    if (i === Math.floor(path.length / 2)) await screenshot?.();
  }
  await page.mouse.up();
}

/** Jumps straight to a maze of the current difficulty. */
async function goToStep(page: Page, step: number): Promise<void> {
  const snapshot = async (): Promise<{ key: string; ready: boolean }> => {
    const { solution, pos } = await state(page);
    return { key: JSON.stringify({ solution, pos }), ready: pos.x === solution[0]!.x && pos.y === solution[0]!.y };
  };
  const before = (await snapshot()).key;
  await page.evaluate((s) => {
    const scene = window.__game.game.scene.getScene('Maze') as unknown as { step: number; nextMaze(): void };
    scene.step = s - 1;
    scene.nextMaze();
  }, step);
  // The step changes at once; the new maze (even the same one again) appears after a short fade, with the cat at its start.
  await expect
    .poll(async () => {
      const now = await snapshot();
      return now.ready && now.key !== before;
    })
    .toBe(true);
}

test.describe('without a microphone: everything is played with the finger', () => {
  test('dragging the cat along the path finishes a maze and the next one starts', async ({ page }) => {
    // Dragging corner by corner at software-rendering speed takes a while.
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Maze');
    await dragAlongSolution(page);
    await expect.poll(async () => (await state(page)).completed, { timeout: 5000 }).toBe(1);
    expect((await state(page)).crumbsTaken).toBeGreaterThan(3);
    // After the prize, the second maze starts by itself.
    await expect.poll(async () => (await state(page)).step, { timeout: 8000 }).toBe(1);
    // The step counter moves first; the new maze is ready a fade later.
    await expect.poll(async () => (await state(page)).celebrating, { timeout: 5000 }).toBe(false);
  });

  test('touching the maze away from the cat does not move it', async ({ page }) => {
    await enter(page, '/?nomic&scene=Maze');
    const { solution, pos: before } = await state(page);
    // A tap further along the corridor, a tap on the goal, and a finger sliding along the corridor.
    await tap(page, solution[3]!.x, solution[3]!.y);
    await tap(page, solution.at(-1)!.x, solution.at(-1)!.y);
    const from = await toPage(page, solution[3]!.x, solution[3]!.y);
    const to = await toPage(page, solution[5]!.x, solution[5]!.y);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.waitForTimeout(800);
    await page.mouse.up();
    const after = await state(page);
    expect(after.pos).toEqual(before);
    expect(after.completed).toBe(0);
  });

  test('a long path with turns and dead ends is finished by dragging along it', async ({ page }) => {
    // Dragging corner by corner at software-rendering speed takes a while.
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Maze');
    // The last hand-written easy maze.
    await goToStep(page, 9);
    expect((await state(page)).columns).toBe(10);
    // Holding the finger on the goal does not move the cat at all.
    const { solution, pos: start } = await state(page);
    const goal = await toPage(page, solution.at(-1)!.x, solution.at(-1)!.y);
    await page.mouse.move(goal.x, goal.y);
    await page.mouse.down();
    await page.waitForTimeout(2500);
    await page.mouse.up();
    expect((await state(page)).completed).toBe(0);
    expect((await state(page)).pos).toEqual(start);
    // Now drag it properly.
    await dragAlongSolution(page);
    await expect.poll(async () => (await state(page)).completed, { timeout: 5000 }).toBe(1);
  });

  test('when the finger lifts, the cat waits where it is', async ({ page }) => {
    await enter(page, '/?nomic&scene=Maze');
    const { solution } = await state(page);
    const from = await toPage(page, solution[0]!.x, solution[0]!.y);
    const to = await toPage(page, solution[2]!.x, solution[2]!.y);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await expect.poll(async () => (await state(page)).pos.x, { timeout: 5000 }).toBeGreaterThan(solution[1]!.x);
    await page.mouse.up();
    const stopped = await still(page);
    expect(stopped.x).toBeLessThan(solution[3]!.x);
    await page.waitForTimeout(1000);
    expect((await state(page)).pos).toEqual(stopped);
    expect((await state(page)).completed).toBe(0);
  });
});

test.describe('difficulty', () => {
  test('hard mazes are much bigger than easy ones, and can be finished too', async ({ page }) => {
    // Dragging corner by corner at software-rendering speed takes a while.
    test.setTimeout(90_000);
    await enter(page, '/?nomic&scene=Maze', 1);
    const easy = await state(page);
    await enter(page, '/?nomic&scene=Maze', 3);
    const hard = await state(page);
    expect(hard.difficulty).toBe(3);
    expect(hard.columns * hard.rows).toBeGreaterThan(easy.columns * easy.rows * 3);
    expect(hard.cell).toBeLessThan(easy.cell);
    expect(hard.cell).toBeGreaterThanOrEqual(110);
    // Dragged along the real solution, the hard maze is finished too.
    await dragAlongSolution(page, () => page.screenshot({ path: 'test-results/maze-hard-drag.png' }).then(() => undefined));
    await expect.poll(async () => (await state(page)).completed, { timeout: 5000 }).toBe(1);
  });

  test('medium starts bigger than easy', async ({ page }) => {
    await enter(page, '/?nomic&scene=Maze', 2);
    const medium = await state(page);
    expect(medium.difficulty).toBe(2);
    expect(medium.columns * medium.rows).toBeGreaterThan(5 * 3);
  });
});

test('with a microphone: the voice makes the cat fly', async ({ page }) => {
  await enter(page, '/?scene=Maze');
  await expect.poll(async () => (await state(page)).flying, { timeout: 9000, intervals: [50] }).toBe(true);
  await expect.poll(async () => (await state(page)).flying, { timeout: 5000 }).toBe(false);
});

// --- What the voice does, shown and never asked for (D-57) ------------------------

interface ShowReading {
  shows: number;
  heard: number;
  pretending: boolean;
  /** Voices the session counted (a show must never add to it). */
  voices: number;
  flying: boolean;
  altitude: number;
  completed: number;
  crumbsTaken: number;
  pos: Point;
  /** The yellow arcs of the waves that exist right now. */
  arcs: number;
}

function reading(page: Page): Promise<ShowReading> {
  return page.evaluate(() => {
    const scene = window.__game.game.scene.getScene('Maze') as unknown as {
      show: { shows: number; heard: number; pretending: boolean };
      cat: { altitude: number };
      flying: boolean;
      completed: number;
      crumbsTaken: number;
      pos: Point;
      children: { list: Array<{ type: string }> };
    };
    return {
      shows: scene.show.shows,
      heard: scene.show.heard,
      pretending: scene.show.pretending,
      voices: window.__game.voice.count,
      flying: scene.flying,
      altitude: scene.cat.altitude,
      completed: scene.completed,
      crumbsTaken: scene.crumbsTaken,
      pos: { x: scene.pos.x, y: scene.pos.y },
      arcs: scene.children.list.filter((c) => c.type === 'Arc').length,
    };
  });
}

test.describe('Tato shows what the voice does', () => {
  // A show comes after a few calm seconds of the game's own clock, which runs slow on a busy machine.
  test.describe.configure({ timeout: 90_000 });

  test('by himself, he flies with sparkles for a moment, and nothing counts as a voice nor moves him', async ({ page }) => {
    await enter(page, '/?nomic&voiceshow&scene=Maze');
    const before = await reading(page);
    expect(before).toMatchObject({ shows: 0, flying: false, voices: 0 });
    await page.waitForFunction(() => (window.__game.game.scene.getScene('Maze') as unknown as { show: { pretending: boolean } }).show.pretending, undefined, {
      polling: 'raf',
      timeout: 45_000,
    });
    const during = await reading(page);
    expect(during).toMatchObject({ shows: 1, flying: true, voices: 0 });
    expect(during.arcs).toBeGreaterThanOrEqual(before.arcs + 3);
    await page.screenshot({ path: 'test-results/voice-show-maze.png' });
    await expect.poll(async () => (await reading(page)).pretending, { timeout: 30_000 }).toBe(false);
    // Back to normal, and the game went on exactly as it was.
    const after = await reading(page);
    expect(after).toMatchObject({ flying: false, voices: 0, heard: 0, completed: 0, crumbsTaken: 0, pos: before.pos });
  });

  test('a real voice draws its waves at the cat', async ({ page }) => {
    await enter(page, '/?scene=Maze');
    await expect.poll(async () => (await reading(page)).heard, { timeout: 12_000 }).toBeGreaterThan(0);
    expect((await reading(page)).shows).toBe(0);
  });
});
