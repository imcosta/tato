// Maze: the child leads the cat with a finger to a prize. The cat
// only moves while it is dragged: it follows the finger along the corridors,
// turning where the finger turns, and when the finger lifts it waits where it
// is. Touching the maze anywhere else does not move it (the ring under the cat
// comes back, to show where to grab): finding the way is the child's puzzle,
// see Rails in content/mazes.ts. Hitting a hedge is silent. Along the way it picks up crumbs. If the child
// vocalizes, the cat flies: it goes faster toward the finger, leaves sparkles
// and then echoes the voice. On arrival: celebration and the next maze, which
// never runs out (see pickMaze). The adult picks the difficulty in the panel.

import { mazeOutcome } from '../content/progress';
import { noteOutcome } from '../data/progress';
import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import {
  DIFFICULTIES,
  Rails,
  findPath,
  isOpen,
  isRoom,
  layoutFor,
  mazeEdges,
  parseMaze,
  pickMaze,
  type Cell,
  type Difficulty,
  type Goal,
  type Maze as MazeGrid,
  type Walker,
} from '../content/mazes';
import { readSettings } from '../data/settings';
import { MAZE_COLORS } from '../art/maze';
import { DAY_SKY } from '../art/paint';
import { paintedBackground } from './backdrop';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, lighter, toNumber } from './colors';
import { HOME_BUTTON_ZONE, CLOCK_ZONE, mountCommon } from './common';
import { Cat } from './Cat';
import { CENTER_X, vibrate } from './screen';
import { givePrize } from './prize';
import { VoiceShow, voiceWaves } from './voiceShow';

/** Cat speed in canvas px per second, walking and flying. */
const SPEED = 900;
const FLYING_SPEED = 1600;
/** How far (in canvas px) a finger must move before it counts as a drag. */
const DRAG_THRESHOLD = 20;
/** A touch this close to the cat (in canvas px, at least) grabs it. */
const GRAB_DISTANCE = 130;

/**
 * Smallest on-screen cat. Below 0.2 its mouth disappears; the big hard mazes
 * (rooms of ~118 px) would otherwise draw it at 0.16. The bigger cat overlaps
 * the hedge edges a little, which is fine: walking is on the corridor centre lines.
 */
const MIN_CAT_SCALE = 0.2;

// Garden-maze colours (docs/style.md): no dark line. The hedges are a
// mid green with a border in their own darker tone; the path is a light warm
// sand. The gap in value between them is what makes the walls read, also in
// greyscale and in the narrow hedges of the hard mazes.
const HEDGE = toNumber(MAZE_COLORS.hedge);
const HEDGE_LIGHT = toNumber(MAZE_COLORS.hedgeLight);
const HEDGE_EDGE = toNumber(darker(MAZE_COLORS.hedge, 0.22));
const PATH = toNumber(MAZE_COLORS.sand);
const START_SPOT = toNumber(lighter(MAZE_COLORS.sand, 0.45));

interface Point {
  x: number;
  y: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Crumb {
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  taken: boolean;
}

export class Maze extends Phaser.Scene {
  cat!: Cat;
  difficulty: Difficulty = 2;
  private mazeSince = 0;
  /** How many mazes were played since entering the scene (the current one included). */
  step = 0;
  /** How many mazes were completed since entering the scene. */
  completed = 0;
  /** The maze being played, already parsed. */
  maze!: MazeGrid;
  goal: Goal = 'fish';
  /** Side of a room (or of every cell, with thick walls), in canvas px. */
  cell = 180;
  /** Width of a wall strip, in canvas px. */
  wall = 180;
  /** Center of the cat on the maze floor, and the corridor (run) it is on. */
  walker: Walker = { x: 0, y: 0, run: 0 };
  /** The corridors the cat walks along. */
  rails!: Rails;
  /** Where the finger dragging the cat is, or null if the cat waits. */
  target: Point | null = null;
  crumbsTaken = 0;
  flying = false;
  celebrating = false;
  /** What the voice does, shown by Tato himself (D-57). Public so a test can read it. */
  show!: VoiceShow;

  /** Left edge of every column, plus the right edge of the last one. */
  private columnEdges: number[] = [];
  private rowEdges: number[] = [];
  private layer!: Phaser.GameObjects.Container;
  private goalImage!: Phaser.GameObjects.Image;
  private crumbs: Crumb[] = [];
  private ring!: Phaser.GameObjects.Arc;
  private sparkles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dragging = false;
  private fingerDown = false;
  private touchStart = new Phaser.Math.Vector2();
  private movedSinceTouch = 0;
  private facing = 1;
  private walkTime = 0;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super('Maze');
  }

  /** Center of the cat on the maze floor. */
  get pos(): Point {
    return this.walker;
  }

  get catScale(): number {
    return Math.max(this.cell * 0.00135, MIN_CAT_SCALE);
  }

  /** Collision radius of the cat. */
  get radius(): number {
    return this.cell * 0.3;
  }

  create(): void {
    mountCommon(this);
    this.difficulty = Phaser.Math.Clamp(Math.round(readSettings().difficulty), 1, 3) as Difficulty;
    this.step = 0;
    this.completed = 0;
    this.crumbsTaken = 0;
    this.flying = false;
    this.celebrating = false;
    this.dragging = false;
    this.fingerDown = false;
    this.target = null;
    this.crumbs = [];
    this.drawBackground();

    this.sparkles = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 30, max: 140 },
        lifespan: 750,
        scale: { start: 0.55, end: 0 },
        alpha: { start: 1, end: 0.2 },
        rotate: { min: 0, max: 360 },
        frequency: 35,
        emitting: false,
      })
      .setDepth(9);

    this.ring = this.add.circle(0, 0, 10, COLOR.white, 0.35).setStrokeStyle(8, COLOR.white, 0.9).setDepth(4);
    this.cat = new Cat(this, 0, 0).setDepth(10);
    this.cat.state = 'awake';
    this.cat.onTakeoff = () => sounds.takeoff();

    this.startMaze();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);

    this.unsubscribers = [
      voice.on('voiceStart', () => {
        this.flying = true;
        this.cat.talk(true);
      }),
      voice.on('voiceEnd', (v) => {
        this.flying = false;
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribers.forEach((off) => off()));

    // The voice makes the cat fly faster with sparkles: a show does the same for a moment.
    const scene = this;
    this.show = new VoiceShow(this, {
      game: 'Maze',
      // At rest: the maze is on (no prize, no change of maze), the finger is not on the cat, the cat is still.
      calm: () => !this.celebrating && !this.dragging && !this.target && this.cat.altitude < 5,
      mouth: () => this.mouth(),
      effectAt: () => this.mouth(),
      demo: () => {
        this.flying = true;
        this.cat.talk(true);
        // More waves while he flies: the first ones stay behind when he rises.
        for (const ms of [380, 760]) {
          this.time.delayedCall(ms, () => {
            if (!this.show.pretending) return;
            const at = this.mouth();
            voiceWaves(this, at.x, at.y, { ...this.waveOptions(), dir: this.facing });
          });
        }
      },
      demoEnd: () => {
        // A real voice that started in the meantime is not cut short.
        if (voice.speaking) return;
        this.flying = false;
        this.cat.talk(false);
      },
      dir: () => this.facing,
      // Read again at every show: the cat is smaller in the bigger mazes.
      get waves() {
        return scene.waveOptions();
      },
    });
  }

  /** The yellow waves are smaller with a smaller cat, but never tiny. */
  private waveOptions(): { depth: number; scale: number } {
    return { depth: 30, scale: Phaser.Math.Clamp(this.catScale * 4, 0.8, 1.6) };
  }

  /** Where the cat's mouth is now, for the waves of the voice. */
  private mouth(): Point {
    const head = this.cat.headPosition;
    return { x: head.x, y: head.y + this.catScale * 100 };
  }

  // --- Setting up a maze ----------------------------------------------------

  private startMaze(): void {
    this.mazeSince = this.time.now;
    const settings = DIFFICULTIES[this.difficulty];
    const { def, variant } = pickMaze(this.difficulty, this.step);
    this.maze = parseMaze(def, variant);
    this.goal = def.goal;
    const layout = layoutFor(this.maze, settings);
    this.cell = layout.cell;
    this.wall = layout.wall;

    const edges = mazeEdges(this.maze, layout);
    this.columnEdges = edges.columns;
    this.rowEdges = edges.rows;
    this.rails = Rails.fromEdges(this.maze, edges);

    this.layer?.destroy();
    this.layer = this.add.container(0, 0).setDepth(0);
    this.drawMaze();
    this.placeCrumbs();

    const goal = this.center(this.maze.goal);
    const goalScale = (this.cell * 0.8) / 220;
    this.goalImage = this.add.image(goal.x, goal.y, `goal-${this.goal}`).setDepth(6).setScale(0);
    this.tweens.add({ targets: this.goalImage, scale: goalScale, duration: 380, delay: 250, ease: 'Back.out' });
    this.tweens.add({ targets: this.goalImage, angle: { from: -8, to: 8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.layer.setAlpha(0);
    this.tweens.add({ targets: this.layer, alpha: 1, duration: 300 });

    const start = this.center(this.maze.start);
    this.walker = this.rails.startWalker();
    this.target = null;
    this.dragging = false;
    this.facing = start.x > CENTER_X ? -1 : 1;
    this.cat.pet();
    this.placeCat();

    this.showRing();
    this.celebrating = false;
  }

  /** A ring pulses under the cat until the child moves it: that is where to grab. */
  private showRing(): void {
    this.ring.setRadius(this.cell * 0.42).setVisible(true).setAlpha(1).setData('hiding', false);
    this.tweens.killTweensOf(this.ring);
    this.tweens.add({ targets: this.ring, scale: { from: 0.85, to: 1.12 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private nextMaze(): void {
    this.step++;
    this.tweens.add({
      targets: [this.layer, this.goalImage, ...this.crumbs.map((c) => c.image)],
      alpha: 0,
      duration: 260,
      onComplete: () => {
        this.goalImage.destroy();
        this.crumbs.forEach((c) => c.image.destroy());
        this.startMaze();
      },
    });
  }

  // --- Drawing --------------------------------------------------------------

  private drawBackground(): void {
    // A sunny garden: a strip of sky and hills above the maze, grass below.
    paintedBackground(this, {
      key: 'bg-maze',
      sky: DAY_SKY,
      skyEnd: 230,
      glows: [{ x: 1640, y: 60, r: 300, color: P.sunGlow, alpha: 0.8 }],
      layers: [
        { y: 150, color: P.farHill, wave: 30, length: 1100, seed: 3 },
        { y: 205, color: P.hill, wave: 18, length: 800, seed: 5 },
        { y: 250, color: [P.grass, '#93c283'], wave: 6, length: 1500, seed: 9 },
      ],
      washes: [{ seed: 11, count: 14, area: [-300, 300, 2520, 1000], color: P.grassShade, alpha: 0.3, radius: [120, 260] }],
    });
  }

  /**
   * Draws the maze once into a texture: a Graphics with hundreds of shapes
   * would be redrawn every frame, which is too slow on modest tablets.
   */
  private drawMaze(): void {
    const { cell, maze } = this;
    const g = this.make.graphics({}, false);
    const shadow = this.make.graphics({}, false);

    /** A hedge is wider than its wall strip, so it overlaps the path a little. */
    const overlap = Math.round(cell * (maze.thinWalls ? 0.08 : 0.11));
    const hedgeWidth = (maze.thinWalls ? this.wall : cell) + overlap * 2;
    /** Border of a hedge, in its own darker tone. */
    const edge = Math.max(6, Math.round(cell * 0.045));
    /** Lit band on top of each hedge block. */
    const lit = Math.max(6, Math.round(cell * 0.07));
    /** How far below a hedge its shadow falls. */
    const drop = Math.max(8, Math.round(cell * 0.08));

    // Joins cells with round-ended strokes: a circle on each cell and a bar to
    // the next one to the right and below, when `joined` says so.
    const strokes = (
      target: Phaser.GameObjects.Graphics,
      color: number,
      width: number,
      dy: number,
      cells: (col: number, row: number) => boolean,
      from: number,
    ): void => {
      target.fillStyle(color);
      for (let row = from; row < maze.rows - from; row++) {
        for (let col = from; col < maze.columns - from; col++) {
          if (!cells(col, row)) continue;
          const here = this.center({ col, row });
          target.fillCircle(here.x, here.y + dy, width / 2);
          if (cells(col + 1, row)) target.fillRect(here.x, here.y + dy - width / 2, this.center({ col: col + 1, row }).x - here.x, width);
          if (cells(col, row + 1)) target.fillRect(here.x - width / 2, here.y + dy, width, this.center({ col, row: row + 1 }).y - here.y);
        }
      }
    };

    // The sandy floor: every path cell, edge to edge; its borders hide under the hedges.
    const floor = this.make.graphics({}, false).fillStyle(PATH);
    for (let row = 0; row < maze.rows; row++) {
      for (let col = 0; col < maze.columns; col++) {
        if (!isOpen(maze, col, row)) continue;
        const r = this.rect({ col, row });
        // A little wider, so neighbouring cells leave no seam and the edge hides under the hedges.
        const grow = maze.thinWalls ? 1 : Math.round(cell * 0.04);
        floor.fillRect(r.left - grow, r.top - grow, r.right - r.left + grow * 2, r.bottom - r.top + grow * 2);
      }
    }
    // A soft spot marks the start.
    const start = this.center(maze.start);
    floor.fillStyle(START_SPOT).fillCircle(start.x, start.y, cell * 0.32);

    // The hedges: every wall cell next to a path, the border included. Each
    // one casts a tinted shadow on the sand, has a border in its own darker
    // tone and a lit band on top.
    const hedge = (col: number, row: number): boolean => !isOpen(maze, col, row) && this.touchesPath(col, row);
    const layers: Array<[Phaser.GameObjects.Graphics, number, number, number]> = [
      [shadow, toNumber(P.shadow), 0, drop],
      [g, HEDGE_EDGE, 0, 0],
      [g, HEDGE_LIGHT, edge, 0],
      [g, HEDGE, edge + lit / 2, lit / 2],
    ];
    if (maze.thinWalls) {
      // Thin walls: long strips with round ends, joined where they meet.
      for (const [target, color, inset, dy] of layers) strokes(target, color, hedgeWidth - inset * 2, dy, hedge, -1);
    } else {
      // Thick walls: one chunky rounded block per cell, like a row of trimmed bushes.
      const size = cell * 0.94;
      const round = cell * 0.24;
      for (const [target, color, inset, dy] of layers) {
        target.fillStyle(color);
        // The lit band: the fill starts lower than the light under it, the bottom stays put.
        const top = dy > 0 && target === g ? lit : 0;
        const side = size - (target === g ? (inset > 0 ? edge : 0) : 0) * 2;
        for (let row = -1; row <= maze.rows; row++) {
          for (let col = -1; col <= maze.columns; col++) {
            if (!hedge(col, row)) continue;
            const c = this.center({ col, row });
            const y = c.y - side / 2 + (target === shadow ? dy : top);
            target.fillRoundedRect(c.x - side / 2, y, side, side - top, Math.max(8, round - (size - side) / 2));
          }
        }
      }
    }

    // Everything drawn reaches at most one wall cell (plus the overlap and shadow) past the maze edges.
    const margin = (maze.thinWalls ? this.wall : cell) + overlap + drop + 8;
    const x0 = Math.floor(this.columnEdges[0]! - margin);
    const y0 = Math.floor(this.rowEdges[0]! - margin);
    const textureW = Math.ceil(this.columnEdges.at(-1)! + margin) - x0;
    const textureH = Math.ceil(this.rowEdges.at(-1)! + margin) - y0;
    // The shadow is drawn opaque on its own and then laid on at one opacity, so overlapping parts do not add up.
    const shade = this.make.renderTexture({ x: 0, y: 0, width: textureW, height: textureH }, false).setOrigin(0, 0);
    shade.draw(shadow, -x0, -y0).render();
    shade.setAlpha(SHADOW_ALPHA + 0.04);
    const texture = this.add.renderTexture(x0, y0, textureW, textureH).setOrigin(0, 0);
    texture.draw(floor, -x0, -y0).draw(shade, 0, 0).draw(g, -x0, -y0).render();
    [g, shadow, floor, shade].forEach((o) => o.destroy());
    this.layer.add(texture);
  }

  private touchesPath(col: number, row: number): boolean {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (isOpen(this.maze, col + dc, row + dr)) return true;
    return false;
  }

  private placeCrumbs(): void {
    this.crumbs = [];
    const { start, goal } = this.maze;
    for (let row = 0; row < this.maze.rows; row++) {
      for (let col = 0; col < this.maze.columns; col++) {
        if (!isOpen(this.maze, col, row) || !isRoom(this.maze, { col, row })) continue;
        if ((col === start.col && row === start.row) || (col === goal.col && row === goal.row)) continue;
        const { x, y } = this.center({ col, row });
        const image = this.add
          .image(x, y, 'crumb')
          .setDepth(5)
          .setScale(this.cell / 200)
          .setAngle(((col * 37 + row * 53) % 60) - 30);
        this.crumbs.push({ image, x, y, taken: false });
      }
    }
  }

  // --- Geometry -------------------------------------------------------------

  /** Edge of a column or row, extrapolated with wall-sized cells outside the maze. */
  private edge(edges: number[], i: number): number {
    if (i < 0) return edges[0]! + i * this.wall;
    if (i >= edges.length) return edges.at(-1)! + (i - edges.length + 1) * this.wall;
    return edges[i]!;
  }

  private rect(c: Cell): Rect {
    return {
      left: this.edge(this.columnEdges, c.col),
      right: this.edge(this.columnEdges, c.col + 1),
      top: this.edge(this.rowEdges, c.row),
      bottom: this.edge(this.rowEdges, c.row + 1),
    };
  }

  center(c: Cell): Point {
    const r = this.rect(c);
    return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 };
  }

  /** For tests: the cell centers along the path to the goal. */
  solution(): Point[] {
    return findPath(this.maze, this.maze.start, this.maze.goal).map((c) => this.center(c));
  }

  // --- Input ----------------------------------------------------------------

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y) || this.celebrating) return;
    // Only a finger on (or near) the cat moves it. Anywhere else: the cat
    // stays and the ring shows where to grab it.
    const grab = Math.max(GRAB_DISTANCE, this.cell * 0.85);
    this.target = null;
    if (Phaser.Math.Distance.Between(x, y, this.pos.x, this.pos.y - this.cell * 0.1) >= grab) {
      this.showRing();
      return;
    }
    this.fingerDown = true;
    this.dragging = true;
    this.touchStart.set(x, y);
    this.movedSinceTouch = 0;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !pointer.isDown || this.celebrating) return;
    const { worldX: x, worldY: y } = pointer;
    this.movedSinceTouch = Math.max(this.movedSinceTouch, Phaser.Math.Distance.Between(x, y, this.touchStart.x, this.touchStart.y));
    if (this.movedSinceTouch < DRAG_THRESHOLD) return;
    this.target = { x, y };
  }

  private onPointerUp(): void {
    if (!this.fingerDown) return;
    this.fingerDown = false;
    if (!this.dragging || this.celebrating) return;
    this.dragging = false;
    if (this.movedSinceTouch < DRAG_THRESHOLD) {
      // A tap on the cat: a cuddle.
      this.cat.pet();
      sounds.meow();
      vibrate(20);
    }
    // Let go of the cat: it waits where it is.
    this.target = null;
  }

  // --- Every frame ----------------------------------------------------------

  update(_time: number, delta: number): void {
    this.cat.tick(delta);
    // Phaser smooths `delta`; walking uses the real time so the cat keeps its speed on slow devices.
    if (!this.celebrating) this.walk(Math.min(this.game.loop.rawDelta || delta, 100) / 1000);
    this.placeCat();

    this.sparkles.emitting = this.flying;
    this.sparkles.setPosition(this.cat.x, this.cat.y - this.cat.altitude * this.catScale - this.cell * 0.25);

    if (this.celebrating) return;
    this.pickUpCrumbs();
    const goal = this.center(this.maze.goal);
    if (Phaser.Math.Distance.Between(this.pos.x, this.pos.y, goal.x, goal.y) < this.cell * 0.35) this.arrive();
  }

  private walk(dt: number): void {
    if (!this.target) {
      this.walkTime = 0;
      return;
    }
    const fromX = this.walker.x;
    const moved = this.rails.step(this.walker, this.target, true, (this.flying ? FLYING_SPEED : SPEED) * dt) > 0;
    const dx = this.walker.x - fromX;
    if (Math.abs(dx) > 0.5) this.facing = dx > 0 ? 1 : -1;
    if (moved) {
      this.walkTime += dt;
      if (this.ring.visible && !this.ring.getData('hiding')) {
        this.ring.setData('hiding', true);
        this.tweens.killTweensOf(this.ring);
        this.tweens.add({ targets: this.ring, alpha: 0, duration: 200, onComplete: () => this.ring.setVisible(false) });
      }
    } else {
      this.walkTime = 0;
      // Arrived. While dragging, keep the target: the finger may move again.
      if (!this.dragging) this.target = null;
    }
  }

  private placeCat(): void {
    // Little hops while walking.
    const hop = this.walkTime > 0 ? Math.abs(Math.sin(this.walkTime * 14)) * this.cell * 0.06 : 0;
    // Feet a little below the corridor's centre line, scaled with the cat.
    const feet = Math.min((this.catScale / 0.00135) * 0.36, this.cell * 0.44);
    this.cat.setPosition(this.pos.x, this.pos.y + feet - hop);
    this.cat.setScale(this.catScale * this.facing, this.catScale);
    this.ring.setPosition(this.pos.x, this.pos.y + this.cell * 0.1);
  }

  private pickUpCrumbs(): void {
    for (const crumb of this.crumbs) {
      if (crumb.taken || Phaser.Math.Distance.Between(this.pos.x, this.pos.y, crumb.x, crumb.y) > this.cell * 0.42) continue;
      crumb.taken = true;
      sounds.crumb(this.crumbsTaken);
      this.crumbsTaken++;
      this.tweens.add({
        targets: crumb.image,
        y: crumb.y - this.cell * 0.6,
        scale: crumb.image.scale * 1.5,
        alpha: 0,
        duration: 320,
        ease: 'Sine.out',
        onComplete: () => crumb.image.setVisible(false),
      });
    }
  }

  private arrive(): void {
    this.celebrating = true;
    this.target = null;
    this.dragging = false;
    this.walkTime = 0;
    this.completed++;
    const goal = this.center(this.maze.goal);
    this.walker.x = goal.x;
    this.walker.y = goal.y;
    this.cat.pet();
    sounds.meow();
    vibrate(30);
    this.tweens.killTweensOf(this.goalImage);
    this.tweens.add({
      targets: this.goalImage,
      y: goal.y - this.cell * 0.9,
      scale: this.goalImage.scale * 1.5,
      angle: 360,
      duration: 650,
      ease: 'Back.out',
    });
    this.time.delayedCall(450, () => {
      this.cat.pet();
      // The level follows how long the maze took.
      this.difficulty = noteOutcome('Maze', mazeOutcome(this.difficulty, (this.time.now - this.mazeSince) / 1000));
      givePrize(this, () => this.nextMaze());
    });
  }
}
