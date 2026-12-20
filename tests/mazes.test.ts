import { describe, expect, it } from 'vitest';
import { MAZE_SHEET } from '../src/art/maze';
import { toSvg } from '../src/art/svg';
import {
  DIFFICULTIES,
  EASY_MAZES,
  GOALS,
  MEDIUM_MAZES,
  Rails,
  deadEnds,
  findPath,
  generateMaze,
  isOpen,
  layoutFor,
  mazeEdges,
  minTurns,
  openCells,
  parseMaze,
  pickMaze,
  seededRandom,
  type Difficulty,
  type Maze,
  type MazeDefinition,
  type Point,
} from '../src/content/mazes';

const handmade: Array<[string, MazeDefinition, Difficulty]> = [
  ...EASY_MAZES.map((def, i) => [`easy ${i + 1}`, def, 1] as [string, MazeDefinition, Difficulty]),
  ...MEDIUM_MAZES.map((def, i) => [`medium ${i + 1}`, def, 2] as [string, MazeDefinition, Difficulty]),
];

function solutionLength(maze: Maze): number {
  return findPath(maze, maze.start, maze.goal).length;
}

function expectSolvable(maze: Maze): void {
  const path = findPath(maze, maze.start, maze.goal);
  expect(path.length).toBeGreaterThan(1);
  expect(path[0]).toEqual(maze.start);
  expect(path.at(-1)).toEqual(maze.goal);
}

function expectNoOpenSquares(maze: Maze): void {
  for (let row = 0; row < maze.rows - 1; row++) {
    for (let col = 0; col < maze.columns - 1; col++) {
      const square = isOpen(maze, col, row) && isOpen(maze, col + 1, row) && isOpen(maze, col, row + 1) && isOpen(maze, col + 1, row + 1);
      expect(square, `cell ${col},${row}`).toBe(false);
    }
  }
}

describe('hand-written mazes', () => {
  it('there are about ten easy ones', () => {
    expect(EASY_MAZES.length).toBeGreaterThanOrEqual(10);
  });

  it.each(handmade)('%s has one G, one M and rectangular lines', (_name, def) => {
    const text = def.map.join('');
    expect(text.split('G').length - 1).toBe(1);
    expect(text.split('M').length - 1).toBe(1);
    for (const line of def.map) expect(line.length).toBe(def.map[0]!.length);
    if (def.thinWalls) {
      // Rooms sit on even positions, so thin-walled grids have odd sides.
      expect(def.map.length % 2).toBe(1);
      expect(def.map[0]!.length % 2).toBe(1);
    }
  });

  it.each(handmade)('%s fits on screen with finger-sized cells', (_name, def, difficulty) => {
    expect(layoutFor(parseMaze(def), DIFFICULTIES[difficulty]).cell).toBeGreaterThanOrEqual(DIFFICULTIES[difficulty].minCell);
  });

  it.each(handmade)('%s is solvable, also mirrored and reversed', (_name, def) => {
    for (const mirrorX of [false, true]) {
      for (const mirrorY of [false, true]) {
        for (const reversed of [false, true]) expectSolvable(parseMaze(def, { mirrorX, mirrorY, reversed }));
      }
    }
  });

  it.each(handmade)('every path cell of %s is reachable', (_name, def) => {
    const maze = parseMaze(def);
    for (const cell of openCells(maze)) expect(findPath(maze, maze.start, cell).length, JSON.stringify(cell)).toBeGreaterThan(0);
  });

  it.each(handmade)('%s has no open squares: corridors stay corridors', (_name, def) => {
    expectNoOpenSquares(parseMaze(def));
  });

  it('the first easy ones have no dead ends; the last easy ones and all medium ones do', () => {
    for (const def of EASY_MAZES.slice(0, 4)) expect(deadEnds(parseMaze(def))).toHaveLength(0);
    for (const def of [...EASY_MAZES.slice(-3), ...MEDIUM_MAZES]) expect(deadEnds(parseMaze(def)).length).toBeGreaterThan(0);
  });

  it('easy mazes get longer', () => {
    const length = (i: number): number => solutionLength(parseMaze(EASY_MAZES[i]!));
    expect(length(EASY_MAZES.length - 1)).toBeGreaterThan(length(0) * 2);
    for (let i = 1; i < 4; i++) expect(length(i)).toBeGreaterThanOrEqual(length(i - 1));
  });
});

describe('generated mazes', () => {
  const sizes = [...DIFFICULTIES[2].generated, ...DIFFICULTIES[3].generated];

  it.each(sizes)('$columns×$rows rooms: always solvable, every room reachable, no open squares', (size) => {
    for (let seed = 1; seed <= 40; seed++) {
      const maze = parseMaze(generateMaze(size, seed, (seed % 5) / 4));
      expect(maze.columns).toBe(size.columns * 2 - 1);
      expect(maze.rows).toBe(size.rows * 2 - 1);
      expectSolvable(maze);
      for (const cell of openCells(maze)) expect(findPath(maze, maze.start, cell).length).toBeGreaterThan(0);
      expectNoOpenSquares(maze);
    }
  });

  it('the goal is the room farthest from the start', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const maze = parseMaze(generateMaze({ columns: 8, rows: 4 }, seed));
      const toGoal = solutionLength(maze);
      for (const cell of openCells(maze)) expect(findPath(maze, maze.start, cell).length).toBeLessThanOrEqual(toGoal);
    }
  });

  it('the same seed gives the same maze, and different seeds give different ones', () => {
    const size = { columns: 10, rows: 5 };
    expect(generateMaze(size, 1234, 0.4)).toEqual(generateMaze(size, 1234, 0.4));
    const maps = new Set(Array.from({ length: 10 }, (_, seed) => generateMaze(size, seed).map.join('\n')));
    expect(maps.size).toBe(10);
  });

  it('they are perfect mazes, so hard ones have plenty of real dead ends', () => {
    const hard = DIFFICULTIES[3];
    for (let seed = 1; seed <= 20; seed++) {
      const maze = parseMaze(generateMaze(hard.generated.at(-1)!, seed, hard.branching));
      expect(deadEnds(maze).length).toBeGreaterThanOrEqual(8);
    }
  });

  it.each([2, 3] as Difficulty[])('generated cells fit on screen in difficulty %i', (difficulty) => {
    const settings = DIFFICULTIES[difficulty];
    for (const size of settings.generated) {
      expect(layoutFor(parseMaze(generateMaze(size, 1)), settings).cell).toBeGreaterThanOrEqual(settings.minCell);
    }
  });
});

describe('order', () => {
  const sizeAt = (difficulty: Difficulty, step: number): number => {
    const maze = parseMaze(pickMaze(difficulty, step, seededRandom(step + 1)).def);
    return maze.columns * maze.rows;
  };

  it('each difficulty starts with its hand-written mazes, in order', () => {
    EASY_MAZES.forEach((def, i) => expect(pickMaze(1, i).def).toBe(def));
    MEDIUM_MAZES.forEach((def, i) => expect(pickMaze(2, i).def).toBe(def));
  });

  it('easy never ends: it starts over with its own mazes', () => {
    for (let step = 0; step < 40; step++) expect(EASY_MAZES).toContain(pickMaze(1, step).def);
  });

  it('medium and hard grow a little at a time and then keep going', () => {
    for (const difficulty of [2, 3] as Difficulty[]) {
      for (let step = 1; step < 30; step++) expect(sizeAt(difficulty, step)).toBeGreaterThanOrEqual(sizeAt(difficulty, step - 1) * 0.6);
      expect(sizeAt(difficulty, 29)).toBeGreaterThan(sizeAt(difficulty, 0));
    }
  });

  it('each difficulty is bigger than the one before', () => {
    expect(sizeAt(2, 0)).toBeGreaterThan(sizeAt(1, 0));
    expect(sizeAt(3, 0)).toBeGreaterThan(sizeAt(2, 5));
  });

  it('generated mazes are different every time', () => {
    const a = pickMaze(3, 10).def.map.join('\n');
    const b = pickMaze(3, 10).def.map.join('\n');
    expect(a).not.toBe(b);
  });
});

describe('drawings', () => {
  it('every goal has a drawing, and drawings repeat no attributes', () => {
    for (const goal of GOALS) expect(MAZE_SHEET[`goal-${goal}`]).toBeDefined();
    expect(MAZE_SHEET['icon-maze']).toMatchObject({ width: 300, height: 300 });
    for (const drawing of Object.values(MAZE_SHEET)) {
      for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
        expect(new Set(names).size, tag).toBe(names.length);
      }
    }
  });
});

// --- Moving the cat: the puzzle has to be the child's -----------------------------

/** Cat speed (px/s) and a slow tablet's frame time, as in the scene. */
const SPEED = 900;
const FRAME = 1 / 15;

function railsFor(maze: Maze, difficulty: Difficulty): { rails: Rails; cell: number } {
  const layout = layoutFor(maze, DIFFICULTIES[difficulty]);
  return { rails: Rails.fromEdges(maze, mazeEdges(maze, layout)), cell: layout.cell };
}

function atGoal(rails: Rails, cell: number, p: Point): boolean {
  const goal = rails.center(rails.maze.goal);
  return Math.hypot(p.x - goal.x, p.y - goal.y) < cell * 0.35;
}

/**
 * A finger held on the goal for a minute. A tap-hold (mayTurn false) starts
 * fresh like a tap; a drag may start on either run through the start.
 */
function parkingReachesGoal(maze: Maze, difficulty: Difficulty, mayTurn: boolean): boolean {
  const { rails, cell } = railsFor(maze, difficulty);
  const goal = rails.center(maze.goal);
  const first = rails.startWalker();
  for (const run of rails.runsThrough(first)) {
    const walker = { ...first, run };
    if (!mayTurn) rails.begin(walker, goal);
    for (let t = 0; t < 60; t += FRAME) {
      rails.step(walker, goal, mayTurn, SPEED * FRAME);
      if (atGoal(rails, cell, walker)) return true;
    }
  }
  return false;
}

/** The corners of the solution: where a child's finger has to change direction. */
function corners(points: Point[]): Point[] {
  return points.filter((p, i) => {
    if (i === 0 || i === points.length - 1) return true;
    const a = points[i - 1]!;
    const b = points[i + 1]!;
    return Math.sign(p.x - a.x) !== Math.sign(b.x - p.x) || Math.sign(p.y - a.y) !== Math.sign(b.y - p.y);
  });
}

/**
 * A small child's drag: the finger goes along the solution at a calm pace,
 * cutting corners and wobbling up to `jitter` px off the corridor center (into
 * the hedges too); it waits when it gets too far ahead of the cat.
 */
function sloppyDrag(maze: Maze, difficulty: Difficulty, seed: number, jitter = 40): boolean {
  const { rails, cell } = railsFor(maze, difficulty);
  const random = seededRandom(seed);
  const path = corners(findPath(maze, maze.start, maze.goal).map((c) => rails.center(c)));
  const walker = rails.startWalker();
  const finger = { ...path[0]! };
  let leg = 1;
  for (let t = 0; t < 120; t += FRAME) {
    const next = path[Math.min(leg, path.length - 1)]!;
    const ahead = Math.hypot(finger.x - walker.x, finger.y - walker.y);
    if (ahead < cell * 2) {
      // About 500 px/s, cutting the corner a little.
      const dx = next.x - finger.x;
      const dy = next.y - finger.y;
      const d = Math.hypot(dx, dy);
      const s = Math.min(d, 500 * FRAME);
      if (d > 0) {
        finger.x += (dx / d) * s;
        finger.y += (dy / d) * s;
      }
      if (d - s < cell * 0.3) leg++;
    }
    const shaky = { x: finger.x + (random() * 2 - 1) * jitter, y: finger.y + (random() * 2 - 1) * jitter };
    rails.step(walker, shaky, true, SPEED * FRAME);
    if (atGoal(rails, cell, walker)) return true;
  }
  return false;
}

describe('moving the cat', () => {
  const generated = (difficulty: Difficulty): Maze[] =>
    Array.from({ length: 12 }, (_, i) => parseMaze(pickMaze(difficulty, 3 + i * 2, seededRandom(i + 1)).def));

  it('the cat never leaves the corridors', () => {
    const maze = parseMaze(EASY_MAZES[9]!);
    const { rails } = railsFor(maze, 1);
    const walker = rails.startWalker();
    const random = seededRandom(7);
    for (let i = 0; i < 2000; i++) {
      const finger = { x: 60 + random() * 1800, y: 250 + random() * 920 };
      rails.step(walker, finger, random() < 0.7, SPEED * FRAME);
      expect(rails.runsThrough(walker).length, JSON.stringify(walker)).toBeGreaterThan(0);
    }
  });

  it('a tap goes straight and stops at the corner: it never turns by itself', () => {
    const maze = parseMaze(EASY_MAZES[0]!);
    const { rails } = railsFor(maze, 1);
    const walker = rails.startWalker();
    const goal = rails.center(maze.goal);
    rails.begin(walker, goal);
    for (let i = 0; i < 100; i++) rails.step(walker, goal, false, SPEED * FRAME);
    expect(walker).toMatchObject(rails.center({ col: 4, row: 0 }));
  });

  it('dragging into a side corridor turns into it; a finger beyond two turns leaves the cat at the hedge', () => {
    const maze = parseMaze(EASY_MAZES[2]!); // G..####, ##.####, ##....M
    const { rails } = railsFor(maze, 1);
    const walker = rails.startWalker();
    const down = rails.center({ col: 2, row: 1 });
    for (let i = 0; i < 100; i++) rails.step(walker, { x: down.x + 40, y: down.y - 30 }, true, SPEED * FRAME);
    expect(walker).toMatchObject({ x: down.x });
    const back = rails.startWalker();
    for (let i = 0; i < 100; i++) rails.step(back, rails.center(maze.goal), true, SPEED * FRAME);
    expect(atGoal(rails, 200, back)).toBe(false);
  });

  it('every hand-written maze has turns; from medium up, at least two', () => {
    for (const [name, def, difficulty] of handmade) expect(minTurns(parseMaze(def)), name).toBeGreaterThanOrEqual(difficulty === 1 ? 1 : 2);
    for (const difficulty of [2, 3] as Difficulty[]) for (const maze of generated(difficulty)) expect(minTurns(maze)).toBeGreaterThanOrEqual(2);
  });

  it.each(handmade)('%s: a finger held on the goal (not on the cat) never gets the cat there', (_name, def, difficulty) => {
    for (const reversed of [false, true]) expect(parkingReachesGoal(parseMaze(def, { ...NO_MIRROR, reversed }), difficulty, false)).toBe(false);
  });

  it.each(handmade.filter(([, def]) => minTurns(parseMaze(def)) >= 2))(
    '%s: dragging the cat and then holding the finger on the goal does not get it there',
    (_name, def, difficulty) => {
      for (const reversed of [false, true]) expect(parkingReachesGoal(parseMaze(def, { ...NO_MIRROR, reversed }), difficulty, true)).toBe(false);
    },
  );

  it.each([2, 3] as Difficulty[])('generated mazes of difficulty %i: a parked finger never solves them', (difficulty) => {
    for (const maze of generated(difficulty)) {
      expect(parkingReachesGoal(maze, difficulty, false)).toBe(false);
      expect(parkingReachesGoal(maze, difficulty, true)).toBe(false);
    }
  });

  it('only the one-turn easy mazes can be done by dragging once toward the goal and holding', () => {
    const solvable = handmade.filter(([, def, d]) => parkingReachesGoal(parseMaze(def), d, true)).map(([name]) => name);
    expect(solvable).toEqual(['easy 1', 'easy 2']);
  });

  it.each(handmade)('%s can be finished with a sloppy drag (±40 px)', (_name, def, difficulty) => {
    for (let seed = 1; seed <= 5; seed++) expect(sloppyDrag(parseMaze(def), difficulty, seed), `seed ${seed}`).toBe(true);
  });

  it.each([2, 3] as Difficulty[])('generated mazes of difficulty %i can be finished with a sloppy drag (±40 px)', (difficulty) => {
    generated(difficulty).forEach((maze, i) => expect(sloppyDrag(maze, difficulty, i + 1), `maze ${i}`).toBe(true));
  });
});

const NO_MIRROR = { mirrorX: false, mirrorY: false };
