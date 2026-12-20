// The mazes. Each one is a text grid:
//   G  where the cat starts
//   M  the goal
//   .  path (crumbs appear there)
//   #  wall (any other character is a wall too)
//
// There are two kinds of grid:
// - Thick walls: every character is a square of the same size. Walls look
//   like rows of bushes. Used for the easy, hand-written mazes.
// - Thin walls (`thinWalls: true`): characters at even positions (row and
//   column) are rooms; odd positions are wall strips or the gap between two
//   rooms, drawn much thinner. This fits large mazes on screen. Used for
//   medium and hard, and by the generator.
//
// Each difficulty plays its hand-written mazes in order and then (medium and
// hard) goes on with generated mazes that grow a little at a time and are
// different every time. Adding a maze is adding an entry; unit tests check
// that every maze is solvable and that its cells stay finger-sized.

export type Difficulty = 1 | 2 | 3;

export type Goal = 'fish' | 'yarn' | 'ball' | 'star' | 'mouse' | 'gift';
export const GOALS: Goal[] = ['fish', 'yarn', 'ball', 'star', 'mouse', 'gift'];

export interface MazeDefinition {
  map: string[];
  goal: Goal;
  thinWalls?: boolean;
}

/** Room count of a generated maze. */
export interface MazeSize {
  columns: number;
  rows: number;
}

/** Where the maze is drawn on the 1920×1200 canvas: below the home button and the clock. */
export const MAZE_AREA = { x: 60, y: 250, width: 1800, height: 920 } as const;

export interface DifficultySettings {
  handmade: MazeDefinition[];
  /** Sizes of the generated mazes that follow, in order; the last one repeats forever. */
  generated: MazeSize[];
  /** Smallest allowed room side, in canvas px. */
  minCell: number;
  /** Largest room side, in canvas px. */
  maxCell: number;
  /** Thin wall width relative to the room side. */
  wallRatio: number;
  /** How often the generator branches (see generateMaze): more forks and dead ends. */
  branching: number;
}

/** Easy: thick walls, from a straight path with one turn to a few short dead ends. */
export const EASY_MAZES: MazeDefinition[] = [
  // 1. Straight with one turn.
  {
    goal: 'fish',
    map: [
      'G....',
      '####.',
      '####M',
    ],
  },
  // 2. One turn, the other way.
  {
    goal: 'yarn',
    map: [
      'G######',
      '.######',
      '......M',
    ],
  },
  // 3. An S.
  {
    goal: 'ball',
    map: [
      'G..####',
      '##.####',
      '##....M',
    ],
  },
  // 4. A staircase with three turns.
  {
    goal: 'star',
    map: [
      'G...####',
      '###.####',
      '###.....',
      '#######M',
    ],
  },
  // 5. First fork, with a short dead end.
  {
    goal: 'mouse',
    map: [
      'G....###',
      '#.##.###',
      '#.##...M',
      '#...####',
    ],
  },
  // 6. A long winding path, no tricks.
  {
    goal: 'gift',
    map: [
      'G...#....',
      '###.#.##.',
      '#...#.##.',
      '#.###.##.',
      '#.....##M',
    ],
  },
  // 7. Two short dead ends.
  {
    goal: 'ball',
    map: [
      'G.....###',
      '#.###.###',
      '#.#.....#',
      '###.###.#',
      '#######.M',
    ],
  },
  // 8. Up or down: both get there.
  {
    goal: 'fish',
    map: [
      '.....#...',
      '.###.#.##',
      'G###....#',
      '.###.##.#',
      '.....##.M',
    ],
  },
  // 9. A long snail, with a shortcut and a dead end.
  {
    goal: 'yarn',
    map: [
      'G...#.....',
      '###.#.#.#.',
      '....#...#.',
      '#.#####.#.',
      '#.......#M',
    ],
  },
  // 10. The longest: forks and dead ends.
  {
    goal: 'star',
    map: [
      'G.#.....#.',
      '#.#.###...',
      '#...#.#.#.',
      '#.###.#.#.',
      '#.....#.#M',
    ],
  },
];

/** Medium: thin walls, real forks and dead ends. */
export const MEDIUM_MAZES: MazeDefinition[] = [
  {
    goal: 'gift',
    thinWalls: true,
    map: [
      'G..#M......',
      '##.#######.',
      '.#.#.....#.',
      '.#.#.###.#.',
      '.....#.....',
    ],
  },
  {
    goal: 'mouse',
    thinWalls: true,
    map: [
      'G#.........',
      '.###.#####.',
      '.#...#.....',
      '.#.###.####',
      '...#.#...#.',
      '####.###.#.',
      'M..........',
    ],
  },
  {
    goal: 'yarn',
    thinWalls: true,
    map: [
      'G....#.....#.',
      '####.#.###.#.',
      '...#.#.#.#...',
      '.###.#.#.###.',
      '.#...#.#..M#.',
      '.#.###.#.###.',
      '.......#.....',
    ],
  },
];

export const DIFFICULTIES: Record<Difficulty, DifficultySettings> = {
  1: { handmade: EASY_MAZES, generated: [], minCell: 180, maxCell: 240, wallRatio: 1, branching: 0 },
  2: {
    handmade: MEDIUM_MAZES,
    generated: [
      { columns: 7, rows: 3 },
      { columns: 7, rows: 4 },
      { columns: 8, rows: 4 },
    ],
    minCell: 175,
    maxCell: 240,
    wallRatio: 0.22,
    branching: 0.25,
  },
  3: {
    handmade: [],
    generated: [
      { columns: 10, rows: 5 },
      { columns: 11, rows: 5 },
      { columns: 11, rows: 6 },
      { columns: 12, rows: 6 },
    ],
    minCell: 110,
    maxCell: 240,
    wallRatio: 0.25,
    branching: 0.4,
  },
};

// --- Parsing and path finding (no Phaser, so it can be unit tested) ----------

export interface Cell {
  col: number;
  row: number;
}

export interface Variant {
  mirrorX: boolean;
  mirrorY: boolean;
  /** The cat starts where the goal was. */
  reversed: boolean;
}

export const NO_VARIANT: Variant = { mirrorX: false, mirrorY: false, reversed: false };

export interface Maze {
  columns: number;
  rows: number;
  /** open[row][col]: whether that cell can be walked on. */
  open: boolean[][];
  start: Cell;
  goal: Cell;
  thinWalls: boolean;
}

export function parseMaze(def: MazeDefinition, variant: Variant = NO_VARIANT): Maze {
  let lines = def.map.map((line) => [...line]);
  if (variant.mirrorX) lines = lines.map((line) => [...line].reverse());
  if (variant.mirrorY) lines = [...lines].reverse();
  const columns = Math.max(...lines.map((line) => line.length));
  let start: Cell | null = null;
  let goal: Cell | null = null;
  const open = lines.map((line, row) =>
    Array.from({ length: columns }, (_, col) => {
      const char = line[col] ?? '#';
      if (char === 'G') start = { col, row };
      if (char === 'M') goal = { col, row };
      return char === '.' || char === 'G' || char === 'M';
    }),
  );
  if (!start || !goal) throw new Error('A maze needs one G and one M');
  const thinWalls = def.thinWalls ?? false;
  return variant.reversed
    ? { columns, rows: lines.length, open, start: goal, goal: start, thinWalls }
    : { columns, rows: lines.length, open, start, goal, thinWalls };
}

export function isOpen(maze: Maze, col: number, row: number): boolean {
  return maze.open[row]?.[col] ?? false;
}

/** In a thin-walled maze, whether that cell is a room (and not a gap between rooms). */
export function isRoom(maze: Maze, cell: Cell): boolean {
  return !maze.thinWalls || (cell.col % 2 === 0 && cell.row % 2 === 0);
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Shortest path from cell to cell, both ends included. Empty if there is none. */
export function findPath(maze: Maze, from: Cell, to: Cell): Cell[] {
  if (!isOpen(maze, from.col, from.row) || !isOpen(maze, to.col, to.row)) return [];
  const key = (col: number, row: number): number => row * maze.columns + col;
  const cameFrom = new Map<number, number>([[key(from.col, from.row), -1]]);
  const queue: Cell[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]!;
    if (current.col === to.col && current.row === to.row) break;
    for (const [dc, dr] of NEIGHBORS) {
      const col = current.col + dc;
      const row = current.row + dr;
      if (!isOpen(maze, col, row) || cameFrom.has(key(col, row))) continue;
      cameFrom.set(key(col, row), key(current.col, current.row));
      queue.push({ col, row });
    }
  }
  if (!cameFrom.has(key(to.col, to.row))) return [];
  const path: Cell[] = [];
  for (let k = key(to.col, to.row); k !== -1; k = cameFrom.get(k)!) {
    path.push({ col: k % maze.columns, row: Math.floor(k / maze.columns) });
  }
  return path.reverse();
}

/**
 * The fewest turns (changes of direction) needed to walk from start to goal.
 * A turn is what the child has to steer by hand: see Rails.
 */
export function minTurns(maze: Maze): number {
  const { start, goal } = maze;
  if (start.col === goal.col && start.row === goal.row) return 0;
  // 0-1 BFS over (cell, direction): going on costs nothing, turning costs one.
  const key = (col: number, row: number, dir: number): number => (row * maze.columns + col) * 4 + dir;
  const best = new Map<number, number>();
  const deque: Array<[number, number, number, number]> = [];
  NEIGHBORS.forEach((_, dir) => {
    best.set(key(start.col, start.row, dir), 0);
    deque.push([start.col, start.row, dir, 0]);
  });
  while (deque.length > 0) {
    const [col, row, dir, turns] = deque.shift()!;
    if (turns > best.get(key(col, row, dir))!) continue;
    if (col === goal.col && row === goal.row) return turns;
    NEIGHBORS.forEach(([dc, dr], next) => {
      const c = col + dc;
      const r = row + dr;
      if (!isOpen(maze, c, r)) return;
      const cost = turns + (next === dir ? 0 : 1);
      const k = key(c, r, next);
      if (cost >= (best.get(k) ?? Infinity)) return;
      best.set(k, cost);
      if (next === dir) deque.unshift([c, r, next, cost]);
      else deque.push([c, r, next, cost]);
    });
  }
  return Infinity;
}

/** Every path cell. */
export function openCells(maze: Maze): Cell[] {
  const cells: Cell[] = [];
  maze.open.forEach((line, row) => line.forEach((yes, col) => yes && cells.push({ col, row })));
  return cells;
}

/** Path cells with a single neighbor that are neither the start nor the goal. */
export function deadEnds(maze: Maze): Cell[] {
  return openCells(maze).filter(({ col, row }) => {
    const isEnd = (col === maze.start.col && row === maze.start.row) || (col === maze.goal.col && row === maze.goal.row);
    return !isEnd && NEIGHBORS.filter(([dc, dr]) => isOpen(maze, col + dc, row + dr)).length === 1;
  });
}

// --- Generator ----------------------------------------------------------------

/** Small seeded random number generator (mulberry32): same seed, same maze. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A perfect maze (exactly one way between any two rooms, so every side
 * branch is a real dead end) made with a depth-first search with
 * backtracking. With `branching` above 0 it sometimes resumes digging from
 * an older room instead of the newest one ("growing tree"), which makes more
 * forks and more short dead ends. The cat starts in a random corner and the
 * goal goes in the room farthest from it.
 */
export function generateMaze(size: MazeSize, seed: number, branching = 0): MazeDefinition {
  const random = seededRandom(seed);
  const width = size.columns * 2 - 1;
  const height = size.rows * 2 - 1;
  const grid = Array.from({ length: height }, (_, row) =>
    Array.from({ length: width }, (_, col) => (row % 2 === 0 && col % 2 === 0 ? '.' : '#') as string),
  );
  const startRoom = { col: random() < 0.5 ? 0 : size.columns - 1, row: random() < 0.5 ? 0 : size.rows - 1 };
  const visited = new Set<number>([startRoom.row * size.columns + startRoom.col]);
  const stack: Cell[] = [startRoom];
  while (stack.length > 0) {
    const index = random() < branching ? Math.floor(random() * stack.length) : stack.length - 1;
    const current = stack[index]!;
    const options = NEIGHBORS.map(([dc, dr]) => ({ col: current.col + dc, row: current.row + dr })).filter(
      (n) => n.col >= 0 && n.row >= 0 && n.col < size.columns && n.row < size.rows && !visited.has(n.row * size.columns + n.col),
    );
    if (options.length === 0) {
      stack.splice(index, 1);
      continue;
    }
    const next = options[Math.floor(random() * options.length)]!;
    grid[current.row + next.row]![current.col + next.col] = '.';
    visited.add(next.row * size.columns + next.col);
    stack.push(next);
  }

  const start = { col: startRoom.col * 2, row: startRoom.row * 2 };
  grid[start.row]![start.col] = 'G';
  const goal = farthestRoom(grid.map((line) => line.map((char) => char !== '#')), start);
  grid[goal.row]![goal.col] = 'M';
  return { map: grid.map((line) => line.join('')), goal: GOALS[Math.floor(random() * GOALS.length)]!, thinWalls: true };
}

/** The room (even row and column) farthest from a cell, walking. */
function farthestRoom(open: boolean[][], from: Cell): Cell {
  const columns = open[0]?.length ?? 0;
  const distance = new Map<number, number>([[from.row * columns + from.col, 0]]);
  const queue: Cell[] = [from];
  let farthest = from;
  let best = 0;
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i]!;
    const d = distance.get(current.row * columns + current.col)!;
    if (d > best && current.col % 2 === 0 && current.row % 2 === 0) {
      best = d;
      farthest = current;
    }
    for (const [dc, dr] of NEIGHBORS) {
      const col = current.col + dc;
      const row = current.row + dr;
      if (!(open[row]?.[col] ?? false) || distance.has(row * columns + col)) continue;
      distance.set(row * columns + col, d + 1);
      queue.push({ col, row });
    }
  }
  return farthest;
}

// --- Order and layout -----------------------------------------------------------

export interface MazeChoice {
  def: MazeDefinition;
  variant: Variant;
}

/**
 * The maze to play at a given step (0, 1, 2…) of a difficulty. Hand-written
 * ones go first, in order. Then medium and hard go on with generated mazes,
 * growing; easy starts over with its own mazes shuffled within each third (so
 * difficulty keeps rising) and mirrored.
 */
export function pickMaze(difficulty: Difficulty, step: number, random: () => number = Math.random): MazeChoice {
  const settings = DIFFICULTIES[difficulty];
  const { handmade, generated } = settings;
  if (step < handmade.length) return { def: handmade[step]!, variant: NO_VARIANT };
  if (generated.length > 0) {
    const size = generated[Math.min(step - handmade.length, generated.length - 1)]!;
    // The goal must need at least two turns: with fewer, holding a finger on
    // it would be enough (see Rails), and there would be nothing to solve.
    let seed = Math.floor(random() * 2 ** 31);
    let def = generateMaze(size, seed, settings.branching);
    for (let i = 0; i < 50 && minTurns(parseMaze(def)) < 2; i++) def = generateMaze(size, ++seed, settings.branching);
    return { def, variant: NO_VARIANT };
  }
  const round = Math.floor(step / handmade.length);
  const inRound = step % handmade.length;
  const shuffle = seededRandom(round * 7919);
  const third = Math.ceil(handmade.length / 3);
  const order = [0, 1, 2].flatMap((t) => {
    const part = handmade.map((_, i) => i).slice(t * third, (t + 1) * third);
    for (let i = part.length - 1; i > 0; i--) {
      const j = Math.floor(shuffle() * (i + 1));
      [part[i], part[j]] = [part[j]!, part[i]!];
    }
    return part;
  });
  return {
    def: handmade[order[inRound]!]!,
    variant: { mirrorX: random() < 0.5, mirrorY: random() < 0.5, reversed: random() < 0.3 },
  };
}

export interface MazeLayout {
  /** Side of a room (or of every cell, with thick walls). */
  cell: number;
  /** Width of a thin wall strip (equal to `cell` with thick walls). */
  wall: number;
}

/** How big the cells are for a maze to fit in MAZE_AREA. */
export function layoutFor(maze: Maze, settings: Pick<DifficultySettings, 'maxCell' | 'wallRatio'>): MazeLayout {
  if (!maze.thinWalls) {
    const cell = Math.floor(Math.min(settings.maxCell, MAZE_AREA.width / maze.columns, MAZE_AREA.height / maze.rows));
    return { cell, wall: cell };
  }
  // Rooms and wall strips across, plus a wall strip on each border.
  const roomsX = (maze.columns + 1) / 2;
  const roomsY = (maze.rows + 1) / 2;
  const k = settings.wallRatio;
  const cell = Math.floor(
    Math.min(settings.maxCell, MAZE_AREA.width / (roomsX + (roomsX + 1) * k), MAZE_AREA.height / (roomsY + (roomsY + 1) * k)),
  );
  return { cell, wall: Math.round(cell * k) };
}

/** Left edge of every column plus the right edge of the last one (and the same for rows), centered in MAZE_AREA. */
export function mazeEdges(maze: Maze, layout: MazeLayout): { columns: number[]; rows: number[] } {
  const size = (i: number): number => (maze.thinWalls && i % 2 === 1 ? layout.wall : layout.cell);
  const edges = (count: number, from: number, space: number): number[] => {
    const sizes = Array.from({ length: count }, (_, i) => size(i));
    const total = sizes.reduce((a, b) => a + b, 0);
    const result = [Math.round(from + (space - total) / 2)];
    for (const s of sizes) result.push(result.at(-1)! + s);
    return result;
  };
  return { columns: edges(maze.columns, MAZE_AREA.x, MAZE_AREA.width), rows: edges(maze.rows, MAZE_AREA.y, MAZE_AREA.height) };
}

// --- Moving the cat ---------------------------------------------------------------
//
// The cat walks on rails: the center lines of the corridors. A "run" is a
// straight stretch of path, as long as it goes (it crosses side openings). The
// cat is always on one run, and it goes along it toward the finger, as close
// as the run lets it: if the finger is behind a hedge, the cat stays pressed
// against it (the closest it can get). Nothing ever finds a path for it.
//
// Turning onto another run is what the child has to do, so it only happens:
// - When a touch begins and the cat stands where two runs cross: it takes the
//   one that brings it closer to the finger (each tap is a fresh decision).
// - While dragging the cat (mayTurn), when the finger is on a run that crosses
//   the cat's run: the cat goes to the crossing and turns into it. That is the
//   corner forgiveness: the finger can cut corners, wander into the hedges or
//   be off the corridor axis, since it is matched with the nearest rail.
// So with the finger held still, the cat turns at most once: a goal that
// needs two turns can never be reached without steering (see minTurns).

export interface Point {
  x: number;
  y: number;
}

export interface Walker extends Point {
  /** Index of the run (in Rails.runs) the cat is on. */
  run: number;
}

export interface Run {
  horizontal: boolean;
  /** The fixed coordinate: y of a horizontal run, x of a vertical one. */
  line: number;
  /** Extent along the run, from <= to. */
  from: number;
  to: number;
}

/** Positions closer than this (canvas px) are the same spot. */
const SAME_SPOT = 0.5;

export class Rails {
  readonly runs: Run[] = [];
  /** runAt[horizontal ? 0 : 1][row][col]: the run through each open cell. */
  private readonly runAt: [number[][], number[][]];

  constructor(
    readonly maze: Maze,
    readonly columnCenters: number[],
    readonly rowCenters: number[],
  ) {
    const empty = (): number[][] => Array.from({ length: maze.rows }, () => Array<number>(maze.columns).fill(-1));
    this.runAt = [empty(), empty()];
    for (const horizontal of [true, false]) {
      const table = this.runAt[horizontal ? 0 : 1];
      const lines = horizontal ? maze.rows : maze.columns;
      const length = horizontal ? maze.columns : maze.rows;
      for (let line = 0; line < lines; line++) {
        let i = 0;
        while (i < length) {
          const open = (k: number): boolean => (horizontal ? isOpen(maze, k, line) : isOpen(maze, line, k));
          if (!open(i)) {
            i++;
            continue;
          }
          let j = i;
          while (j + 1 < length && open(j + 1)) j++;
          const centers = horizontal ? columnCenters : rowCenters;
          const index = this.runs.length;
          this.runs.push({ horizontal, line: (horizontal ? rowCenters : columnCenters)[line]!, from: centers[i]!, to: centers[j]! });
          for (let k = i; k <= j; k++) {
            if (horizontal) table[line]![k] = index;
            else table[k]![line] = index;
          }
          i = j + 1;
        }
      }
    }
  }

  static fromEdges(maze: Maze, edges: { columns: number[]; rows: number[] }): Rails {
    const centers = (e: number[]): number[] => e.slice(0, -1).map((v, i) => (v + e[i + 1]!) / 2);
    return new Rails(maze, centers(edges.columns), centers(edges.rows));
  }

  center(cell: Cell): Point {
    return { x: this.columnCenters[cell.col]!, y: this.rowCenters[cell.row]! };
  }

  /** The cat at the start, on the longer run through it. */
  startWalker(): Walker {
    const { start } = this.maze;
    const h = this.runAt[0][start.row]![start.col]!;
    const v = this.runAt[1][start.row]![start.col]!;
    const length = (r: number): number => this.runs[r]!.to - this.runs[r]!.from;
    return { ...this.center(start), run: length(v) > length(h) ? v : h };
  }

  /** The point of a run closest to p. */
  static project(p: Point, run: Run): Point {
    const along = Math.min(Math.max(run.horizontal ? p.x : p.y, run.from), run.to);
    return run.horizontal ? { x: along, y: run.line } : { x: run.line, y: along };
  }

  static contains(run: Run, p: Point): boolean {
    const q = Rails.project(p, run);
    return Math.hypot(p.x - q.x, p.y - q.y) < SAME_SPOT;
  }

  /** Where two runs cross, or null. */
  static crossing(a: Run, b: Run): Point | null {
    if (a.horizontal === b.horizontal) return null;
    const h = a.horizontal ? a : b;
    const v = a.horizontal ? b : a;
    const SLACK = SAME_SPOT;
    if (v.line < h.from - SLACK || v.line > h.to + SLACK || h.line < v.from - SLACK || h.line > v.to + SLACK) return null;
    return { x: v.line, y: h.line };
  }

  /** The point on the rails closest to p, and how far it is. */
  snap(p: Point): Point & { distance: number } {
    let best: Point = this.center(this.maze.start);
    let distance = Infinity;
    for (const run of this.runs) {
      const q = Rails.project(p, run);
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < distance) {
        distance = d;
        best = q;
      }
    }
    return { ...best, distance };
  }

  /** Indexes of the runs a point of the rails lies on (two where runs cross). */
  runsThrough(p: Point): number[] {
    const result: number[] = [];
    this.runs.forEach((run, i) => Rails.contains(run, p) && result.push(i));
    return result;
  }

  /** A touch begins: where two runs cross, the cat takes the one that brings it closer to the finger. */
  begin(walker: Walker, finger: Point): void {
    const target = this.snap(finger);
    const options = this.runsThrough(walker);
    if (options.length < 2) return;
    const onTarget = options.find((r) => Rails.contains(this.runs[r]!, target));
    if (onTarget !== undefined) {
      walker.run = onTarget;
      return;
    }
    const gain = (r: number): number => {
      const q = Rails.project(finger, this.runs[r]!);
      return Math.hypot(finger.x - walker.x, finger.y - walker.y) - Math.hypot(finger.x - q.x, finger.y - q.y);
    };
    walker.run = options.reduce((a, b) => (gain(b) > gain(a) + SAME_SPOT ? b : a), walker.run);
  }

  /**
   * Moves the cat up to `budget` px toward the finger (see the comment above
   * the class). Returns how far it went: 0 when it is already as close as it can get.
   */
  step(walker: Walker, finger: Point, mayTurn: boolean, budget: number): number {
    const target = this.snap(finger);
    let moved = 0;
    for (let i = 0; i < 4 && budget - moved > 1e-6; i++) {
      const run = this.runs[walker.run]!;
      let goal: Point;
      let turning = false;
      if (Rails.contains(run, target)) {
        goal = { x: target.x, y: target.y };
      } else {
        const turn = mayTurn
          ? this.runsThrough(target)
              .map((r) => ({ r, at: Rails.crossing(run, this.runs[r]!) }))
              .find((t) => t.at !== null)
          : undefined;
        if (turn?.at) {
          if (Math.hypot(turn.at.x - walker.x, turn.at.y - walker.y) < SAME_SPOT) {
            walker.run = turn.r;
            continue;
          }
          goal = turn.at;
          turning = true;
        } else {
          goal = Rails.project(finger, run);
        }
      }
      const dx = goal.x - walker.x;
      const dy = goal.y - walker.y;
      const length = Math.hypot(dx, dy);
      const step = Math.min(length, budget - moved);
      if (step < length) {
        walker.x += (dx / length) * step;
        walker.y += (dy / length) * step;
        moved += step;
        break;
      }
      walker.x = goal.x;
      walker.y = goal.y;
      moved += step;
      if (!turning) break;
    }
    return moved;
  }
}
