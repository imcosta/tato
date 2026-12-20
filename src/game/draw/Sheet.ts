// The sheet the child draws on, and every control of the drawing screen. CONTRACT (the scene in ../Draw.ts depends on it):
//
//   const sheet = new Sheet(scene, { base?, onHang? })
//                    base: a saved drawing to go on with; onHang: the child touched the sheet's own
//                    "hang it on the wall" button (the sheet draws every control of the drawing screen)
//   sheet.canvas     the HTMLCanvasElement with the whole picture, SHEET_WIDTH × SHEET_HEIGHT, paper included
//   sheet.changed    true once the child has drawn or stuck anything since it was made (or since markSaved())
//   sheet.markSaved()
//   sheet.settle()   bakes whatever is still loose (a sticker being placed, a mischief playing) into the canvas, before saving
//   sheet.tick(delta)
//   sheet.destroy()
//
// How it works. The canvas always holds the whole picture. Behind it there is a `base` canvas and a
// short list of the last operations (strokes, stuck stickers, mischiefs: UNDO_STEPS of them). Undo
// removes the last operation and paints the base and the rest of the list again; an operation that no
// longer fits the list is painted into the base for good. Every operation paints the same pixels
// whenever it is painted (strokes and mischiefs carry the seed of their randomness), so the sheet is
// never left in a state the child did not make.
//
// Every touch is handled here, by position (no Phaser interactive objects): the buttons, the tray,
// the loose sticker (one finger drags it, two fingers pinch it bigger, smaller and round) and the
// paper (one stroke for each finger that goes down on it).

import * as Phaser from 'phaser';
import { DRAW_SHEET, TOOL_HEIGHT, TOOL_WIDTH, TILE_HEIGHT, TILE_WIDTH } from '../../art/draw';
import { sounds } from '../../audio/sounds';
import { say } from '../../audio/words';
import { voice } from '../../audio/voice';
import {
  BOARD_PAD,
  BRUSHES,
  DEFAULT_BRUSH,
  DEFAULT_COLOR,
  DRAW_COLORS,
  MISCHIEFS,
  PAPER,
  PAPER_BOX,
  PAPER_CENTER,
  PAPER_SCALE,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  STICKERS,
  STICKER_MAX_SCALE,
  STICKER_MIN_SCALE,
  STICKER_START,
  UndoLog,
  brushByKind,
  catAt,
  clampStickerScale,
  colorByKey,
  looseControls,
  markAmount,
  planMischief,
  staticControls,
  stepStickerScale,
  toScreen,
  toSheet,
  trayControls,
  type BrushKind,
  type Control,
  type DrawColor,
  type Mischief,
  type MischiefKind,
} from '../../content/draw';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, lighter, outlineOf, toNumber } from '../colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE } from '../common';
import { Cat } from '../Cat';
import { vibrate } from '../screen';
import { StrokePainter, drawMark } from './brushes';
import { SheetPeek, type Point } from './sheet-show';
import { drawSounds } from './sounds';

export interface SheetOptions {
  base?: CanvasImageSource;
  onHang?: () => void;
}

/** What the sheet remembers to be able to paint it again. */
type Op =
  | { type: 'stroke'; brush: BrushKind; color: string; seed: number; /** x, y, voice (0 or 1) for every sample */ points: number[] }
  | { type: 'sticker'; texture: string; x: number; y: number; scale: number; rotation: number }
  | { type: 'mischief'; kind: MischiefKind; seed: number; color: string; big: boolean };

export interface LooseSticker {
  index: number;
  texture: string;
  /** Centre, in sheet pixels. */
  x: number;
  y: number;
  scale: number;
  /** Radians. */
  rotation: number;
}

interface ActiveStroke {
  op: Extract<Op, { type: 'stroke' }>;
  painter: StrokePainter;
  lastX: number;
  lastY: number;
}

interface Pinch {
  a: number;
  b: number;
  distance: number;
  angle: number;
  scale: number;
  rotation: number;
  /** From the middle of the fingers to the sticker's centre, in sheet pixels, when the pinch began. */
  vx: number;
  vy: number;
}

interface Playing {
  op: Extract<Op, { type: 'mischief' }>;
  plan: Mischief;
  /** Milliseconds played. */
  t: number;
  amounts: number[];
  cat: Cat;
  can: Phaser.GameObjects.Graphics | null;
  phase: number;
  last: { x: number; y: number };
  tipped: boolean;
  /** The sets of claw marks that have already sounded. */
  heard: Set<number>;
}

interface Tile {
  box: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  tip: Phaser.GameObjects.Image | null;
  sample: HTMLCanvasElement | null;
  texture: Phaser.Textures.CanvasTexture | null;
}

const DEPTH = { board: 2, paper: 3, ui: 20, loose: 30, looseButtons: 32, cat: 34, tray: 40 };
/** Moving a pointer less than this (sheet pixels) adds nothing to a line. */
const MIN_STEP = 1.6;
/** Screen pixels a finger has to move, after touching a tray sticker, before it drags it out. */
const DRAG_OUT = 26;
let serial = 0;

const inRect = (zone: Phaser.Geom.Rectangle, x: number, y: number): boolean => x >= zone.x && x < zone.right && y >= zone.y && y < zone.bottom;
const hits = (c: Control, x: number, y: number): boolean => Math.abs(x - c.x) <= c.w / 2 && Math.abs(y - c.y) <= c.h / 2;
const ease = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
const back = (t: number): number => {
  const c = 1.9;
  const u = clamp01(t) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
};

export class Sheet {
  readonly canvas: HTMLCanvasElement;
  changed = false;

  /** For the tests: what the child has picked and what is going on. */
  color: DrawColor = colorByKey(DEFAULT_COLOR)!;
  brush: BrushKind = DEFAULT_BRUSH;
  /** How many mischiefs have been played, and the one that comes next. */
  mischiefs = 0;
  nextMischief = 0;
  /** The sticker being placed, or null. */
  loose: LooseSticker | null = null;
  trayOpen = false;

  private readonly options: SheetOptions;
  private readonly base: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly baseCtx: CanvasRenderingContext2D;
  private readonly log = new UndoLog<Op>();
  private readonly id = ++serial;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly keys: string[] = [];
  private dirty = true;
  private dead = false;
  private clock = 0;

  private readonly strokes = new Map<number, ActiveStroke>();
  private readonly grabs = new Map<number, { x: number; y: number }>();
  private dragOffset = { x: 0, y: 0 };
  private pinch: Pinch | null = null;
  private pendingDrag: { id: number; x: number; y: number } | null = null;
  private playing: Playing | null = null;

  // What is on the screen.
  private readonly statics: Control[] = staticControls();
  private readonly blobs = new Map<string, Phaser.GameObjects.Image>();
  private ringImage!: Phaser.GameObjects.Image;
  private readonly tiles = new Map<BrushKind, Tile>();
  private readonly buttons = new Map<string, Phaser.GameObjects.Image>();
  private tray: Phaser.GameObjects.Container | null = null;
  private trayCells: Control[] = [];
  private looseBox!: Phaser.GameObjects.Container;
  private looseHalo!: Phaser.GameObjects.Image;
  private looseShadow!: Phaser.GameObjects.Image;
  private looseImage!: Phaser.GameObjects.Image;
  private looseButtons: Phaser.GameObjects.Image[] = [];
  private looseIntro: { x: number; y: number; t: number } | null = null;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** Tato's peek and the line he draws on an overlay when he shows what the voice does (D-57). Never touches the paper. */
  readonly peek: SheetPeek;

  constructor(
    readonly scene: Phaser.Scene,
    options: SheetOptions = {},
  ) {
    this.options = options;
    this.base = document.createElement('canvas');
    this.base.width = SHEET_WIDTH;
    this.base.height = SHEET_HEIGHT;
    this.baseCtx = this.base.getContext('2d')!;
    this.baseCtx.fillStyle = PAPER;
    this.baseCtx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
    if (options.base) this.baseCtx.drawImage(options.base, 0, 0, SHEET_WIDTH, SHEET_HEIGHT);
    this.canvas = document.createElement('canvas');
    this.canvas.width = SHEET_WIDTH;
    this.canvas.height = SHEET_HEIGHT;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.drawImage(this.base, 0, 0);

    // Every finger draws at once: the game asks for four pointers besides the mouse; make sure.
    const wanted = 5;
    if (scene.input.manager.pointersTotal < wanted) scene.input.addPointer(wanted - scene.input.manager.pointersTotal);

    const key = `draw-sheet-${this.id}`;
    this.keys.push(key);
    this.texture = scene.textures.addCanvas(key, this.canvas)!;
    this.build(key);
    this.peek = new SheetPeek(scene, () => this.ctx);
    this.select(this.color.key, false);
    this.chooseBrush(this.brush, false);
    this.syncLoose();

    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
  }

  // --- The contract ------------------------------------------------------------------

  markSaved(): void {
    this.changed = false;
  }

  /** Bakes what is loose: the sticker being placed and a mischief that is still playing. */
  settle(): void {
    this.finishMischief(true);
    this.stickLoose(false);
    this.flush();
  }

  tick(delta: number): void {
    if (this.dead) return;
    this.clock += delta;
    this.updateMischief(delta);
    if (this.loose) this.syncLoose();
    if (this.dirty) this.flush();
  }

  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    const input = this.scene.input;
    if (input) {
      input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown);
      input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove);
      input.off(Phaser.Input.Events.POINTER_UP, this.onUp);
      input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp);
    }
    this.peek.destroy();
    this.strokes.clear();
    this.grabs.clear();
    if (this.playing) {
      this.playing.cat.destroy();
      this.playing.can?.destroy();
      this.playing = null;
    }
    for (const object of this.objects) {
      this.scene.tweens?.killTweensOf(object);
      object.destroy();
    }
    this.objects.length = 0;
    for (const key of this.keys) this.scene.textures?.remove(key);
  }

  // --- What the tests read -----------------------------------------------------------

  get colorKey(): string {
    return this.color.key;
  }

  get undoSteps(): number {
    return this.log.steps;
  }

  get mischiefPlaying(): boolean {
    return this.playing !== null;
  }

  /** The colour (r, g, b, a) of one pixel of the sheet. */
  pixelAt(x: number, y: number): [number, number, number, number] {
    const d = this.ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
    return [d[0]!, d[1]!, d[2]!, d[3]!];
  }

  /** Whether there is anything but paper at a point of the sheet. */
  hasPaintAt(x: number, y: number): boolean {
    const [r, g, b] = this.pixelAt(x, y);
    const paper = parseInt(PAPER.slice(1), 16);
    return Math.abs(r - ((paper >> 16) & 255)) + Math.abs(g - ((paper >> 8) & 255)) + Math.abs(b - (paper & 255)) > 12;
  }

  /** The centre of a control on the canvas (the tray's and the loose sticker's buttons only while they are there). */
  centerOf(id: string): { x: number; y: number } | undefined {
    const c = this.allControls().find((control) => control.id === id);
    return c ? { x: c.x, y: c.y } : undefined;
  }

  // --- Building what is on the screen ------------------------------------------------

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.objects.push(object);
    return object;
  }

  /** An image of the sheet of drawings, at its logical size. */
  private pic(key: string, x: number, y: number, depth = DEPTH.ui): Phaser.GameObjects.Image {
    const d = DRAW_SHEET[key];
    const image = this.add(this.scene.add.image(x, y, key)).setDepth(depth);
    if (d) image.setDisplaySize(d.width, d.height);
    image.setData('base', image.scaleX);
    return image;
  }

  private build(paperKey: string): void {
    const scene = this.scene;
    const board = this.add(scene.add.graphics()).setDepth(DEPTH.board);
    const bx = PAPER_BOX.left - BOARD_PAD;
    const by = PAPER_BOX.top - BOARD_PAD;
    const bw = PAPER_BOX.width + BOARD_PAD * 2;
    const bh = PAPER_BOX.height + BOARD_PAD * 2;
    board.fillStyle(COLOR.shadow, SHADOW_ALPHA);
    board.fillRoundedRect(bx + 6, by + 14, bw, bh, 34);
    const wood = lighter(P.wood, 0.2);
    board.fillStyle(toNumber(wood));
    board.fillRoundedRect(bx, by, bw, bh, 34);
    board.fillStyle(0xffffff, 0.3);
    board.fillRoundedRect(bx + 20, by + 5, bw - 40, 8, 4);
    board.lineStyle(7, toNumber(outlineOf(wood)));
    board.strokeRoundedRect(bx, by, bw, bh, 34);
    board.lineStyle(4, toNumber(darker(wood, 0.12)));
    board.strokeRect(PAPER_BOX.left - 2, PAPER_BOX.top - 2, PAPER_BOX.width + 4, PAPER_BOX.height + 4);

    this.add(scene.add.image(PAPER_CENTER.x, PAPER_CENTER.y, paperKey)).setScale(PAPER_SCALE).setDepth(DEPTH.paper);

    // Colours.
    this.ringImage = this.pic('draw-ring', 0, 0, DEPTH.ui - 1).setDisplaySize(186, 186).setVisible(false);
    for (const color of DRAW_COLORS) {
      const c = this.statics.find((s) => s.id === `color-${color.key}`)!;
      this.blobs.set(color.key, this.pic(`draw-blob-${color.key}`, c.x, c.y));
    }

    // Brushes: a tile each, with the tool, the part of it that takes the colour, and a sample of its line.
    for (const brush of BRUSHES) {
      const c = this.statics.find((s) => s.id === `brush-${brush.kind}`)!;
      const box = this.add(scene.add.container(c.x, c.y)).setDepth(DEPTH.ui);
      const bg = scene.add.image(0, 0, 'draw-tile').setDisplaySize(TILE_WIDTH, TILE_HEIGHT);
      box.add(bg);
      let tip: Phaser.GameObjects.Image | null = null;
      if (DRAW_SHEET[`draw-tip-${brush.kind}`]) {
        tip = scene.add.image(0, -24, `draw-tip-${brush.kind}`).setDisplaySize(TOOL_WIDTH, TOOL_HEIGHT);
        box.add(tip);
      }
      box.add(scene.add.image(0, -24, `draw-tool-${brush.kind}`).setDisplaySize(TOOL_WIDTH, TOOL_HEIGHT));
      let sample: HTMLCanvasElement | null = null;
      let texture: Phaser.Textures.CanvasTexture | null = null;
      if (brush.kind !== 'eraser') {
        sample = document.createElement('canvas');
        sample.width = 300;
        sample.height = 88;
        const key = `draw-sample-${this.id}-${brush.kind}`;
        this.keys.push(key);
        texture = scene.textures.addCanvas(key, sample)!;
        box.add(scene.add.image(0, 44, key).setScale(0.5));
      }
      this.tiles.set(brush.kind, { box, bg, tip, sample, texture });
    }

    // The buttons.
    const button = (id: string, key: string): void => {
      const c = this.statics.find((s) => s.id === id)!;
      this.buttons.set(id, this.pic(key, c.x, c.y));
    };
    button('undo', 'draw-undo');
    button('stickers', 'draw-stickers');
    button('mischief', 'draw-mischief');
    button('hang', 'draw-hang');

    // The loose sticker, and the buttons that come with it.
    this.looseBox = this.add(scene.add.container(0, 0)).setDepth(DEPTH.loose).setVisible(false);
    this.looseHalo = scene.add.image(0, 0, 'draw-ring').setAlpha(0.6);
    this.looseShadow = scene.add.image(8, 12, 'cat-head-happy').setTintMode(Phaser.TintModes.FILL).setTint(COLOR.shadow).setAlpha(0.22);
    this.looseImage = scene.add.image(0, 0, 'cat-head-happy');
    this.looseBox.add([this.looseHalo, this.looseShadow, this.looseImage]);
    for (const key of ['draw-smaller', 'draw-stick', 'draw-bigger']) {
      this.looseButtons.push(this.pic(key, 0, 0, DEPTH.looseButtons).setVisible(false));
    }
  }

  // --- Picking colours and brushes ---------------------------------------------------

  private select(key: string, sound = true): void {
    const color = colorByKey(key)!;
    const index = DRAW_COLORS.indexOf(color);
    this.color = color;
    for (const [k, blob] of this.blobs) {
      const on = k === key;
      const c = this.statics.find((s) => s.id === `color-${k}`)!;
      const base = DRAW_SHEET[`draw-blob-${k}`]!.width / blob.frame.width;
      this.scene.tweens.killTweensOf(blob);
      this.scene.tweens.add({ targets: blob, scale: base * (on ? 1.08 : 0.9), y: c.y - (on ? 14 : 0), duration: 160, ease: 'Back.out' });
      if (on) this.ringImage.setPosition(c.x, c.y - 12).setVisible(true);
    }
    for (const tile of this.tiles.values()) tile.tip?.setTint(toNumber(color.hex));
    this.paintSamples();
    if (sound) {
      drawSounds.color(index);
      if (color.word) say(color.word);
    }
  }

  private chooseBrush(kind: BrushKind, sound = true): void {
    this.brush = kind;
    for (const [k, tile] of this.tiles) {
      const on = k === kind;
      tile.bg.setTexture(on ? 'draw-tile-on' : 'draw-tile');
      this.scene.tweens.killTweensOf(tile.box);
      const c = this.statics.find((s) => s.id === `brush-${k}`)!;
      this.scene.tweens.add({ targets: tile.box, y: c.y - (on ? 12 : 0), scale: on ? 1.07 : 1, duration: 160, ease: 'Back.out' });
    }
    if (sound) {
      if (kind === 'eraser') drawSounds.rub();
      else drawSounds.brush();
    }
  }

  /** The sample line on each tile, painted with the real brush in the colour picked. */
  private paintSamples(): void {
    for (const [kind, tile] of this.tiles) {
      if (!tile.sample || !tile.texture) continue;
      const ctx = tile.sample.getContext('2d')!;
      ctx.clearRect(0, 0, 300, 88);
      const painter = new StrokePainter(ctx, brushByKind(kind), this.color.hex, 7);
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        painter.add(36 + f * 228, 44 + Math.sin(f * Math.PI * 2) * 14);
      }
      painter.end();
      tile.texture.refresh();
    }
  }

  // --- Input -------------------------------------------------------------------------

  private world(pointer: Phaser.Input.Pointer): { x: number; y: number } {
    const camera = this.scene.cameras.main;
    return { x: pointer.x + camera.scrollX, y: pointer.y + camera.scrollY };
  }

  private inPaper(x: number, y: number): boolean {
    return x >= PAPER_BOX.left && x < PAPER_BOX.left + PAPER_BOX.width && y >= PAPER_BOX.top && y < PAPER_BOX.top + PAPER_BOX.height;
  }

  private allControls(): Control[] {
    const list = [...this.statics];
    if (this.trayOpen) list.push(...this.trayCells);
    if (this.loose) list.push(...this.looseControlsNow());
    return list;
  }

  private looseGeometry(): { x: number; y: number; w: number; h: number } {
    const l = this.loose!;
    const frame = this.scene.textures.getFrame(l.texture);
    const side = STICKER_START * l.scale * PAPER_SCALE;
    const k = side / Math.max(frame.width, frame.height);
    const at = toScreen(l.x, l.y);
    return { x: at.x, y: at.y, w: frame.width * k, h: frame.height * k };
  }

  private looseControlsNow(): Control[] {
    const g = this.looseGeometry();
    return looseControls(g.x, g.y + Math.max(g.w, g.h) / 2);
  }

  private hitLoose(x: number, y: number): boolean {
    const g = this.looseGeometry();
    const r = -this.loose!.rotation;
    const dx = x - g.x;
    const dy = y - g.y;
    const lx = dx * Math.cos(r) - dy * Math.sin(r);
    const ly = dx * Math.sin(r) + dy * Math.cos(r);
    return Math.abs(lx) <= Math.max(g.w / 2, 80) + 8 && Math.abs(ly) <= Math.max(g.h / 2, 80) + 8;
  }

  private readonly onDown = (pointer: Phaser.Input.Pointer): void => {
    if (this.dead) return;
    // A show is only a model: a finger on the sheet ends it at once.
    this.peek.cancel();
    const { x, y } = this.world(pointer);
    if (inRect(HOME_BUTTON_ZONE, x, y) || inRect(CLOCK_ZONE, x, y)) return;

    if (this.trayOpen) {
      const cell = this.trayCells.find((c) => hits(c, x, y));
      if (cell) {
        this.pickSticker(Number(cell.id.slice(5)), pointer);
        return;
      }
      const control = this.statics.find((c) => hits(c, x, y));
      if (control && control.id !== 'stickers') {
        this.closeTray();
        this.press(control.id);
      } else {
        this.closeTray();
      }
      return;
    }

    const control = this.statics.find((c) => hits(c, x, y));
    if (control) {
      this.press(control.id);
      return;
    }

    if (this.loose) {
      const button = this.looseControlsNow().find((c) => hits(c, x, y));
      if (button) {
        this.pressLoose(button.id);
        return;
      }
      const at = toSheet(x, y);
      if (this.grabs.size === 0 && this.hitLoose(x, y)) {
        this.grab(pointer.id, at.x, at.y);
        return;
      }
      if (this.grabs.size === 1 && !this.pinch && this.inPaper(x, y)) {
        this.startPinch(pointer.id, at.x, at.y);
        return;
      }
    }

    if (this.inPaper(x, y)) this.beginStroke(pointer.id, x, y);
  };

  private readonly onMove = (pointer: Phaser.Input.Pointer): void => {
    if (this.dead || !pointer.isDown) return;
    const { x, y } = this.world(pointer);
    const stroke = this.strokes.get(pointer.id);
    if (stroke) {
      const at = toSheet(x, y);
      this.extendStroke(stroke, at.x, at.y);
      return;
    }
    if (this.pendingDrag?.id === pointer.id && this.loose && Math.hypot(x - this.pendingDrag.x, y - this.pendingDrag.y) > DRAG_OUT) {
      // The sticker is pulled out of the tray: it goes to the finger.
      this.pendingDrag = null;
      const at = toSheet(x, y);
      this.looseIntro = null;
      this.grab(pointer.id, at.x, at.y);
      this.dragOffset = { x: 0, y: 0 };
      this.moveLoose();
      return;
    }
    if (this.grabs.has(pointer.id) && this.loose) {
      this.grabs.set(pointer.id, toSheet(x, y));
      this.moveLoose();
    }
  };

  private readonly onUp = (pointer: Phaser.Input.Pointer): void => {
    if (this.dead) return;
    if (this.strokes.has(pointer.id)) this.endStroke(pointer.id);
    if (this.pendingDrag?.id === pointer.id) this.pendingDrag = null;
    if (this.grabs.delete(pointer.id) && this.pinch && (this.pinch.a === pointer.id || this.pinch.b === pointer.id)) {
      this.pinch = null;
      // The finger that stays goes on dragging, from where the sticker is now.
      const rest = [...this.grabs.values()][0];
      if (rest && this.loose) this.dragOffset = { x: this.loose.x - rest.x, y: this.loose.y - rest.y };
    }
  };

  /** A touch on a control that is always there. */
  private press(id: string): void {
    if (id !== 'undo' && id !== 'stickers') this.stickLoose(true);
    if (id.startsWith('color-')) {
      this.select(id.slice(6));
    } else if (id.startsWith('brush-')) {
      this.chooseBrush(id.slice(6) as BrushKind);
    } else if (id === 'undo') {
      this.undo();
    } else if (id === 'stickers') {
      this.toggleTray();
    } else if (id === 'mischief') {
      this.startMischief();
    } else if (id === 'hang') {
      this.settle();
      drawSounds.hang();
      vibrate(20);
      this.options.onHang?.();
    }
    const button = this.buttons.get(id);
    if (button) this.bump(button);
  }

  private bump(object: Phaser.GameObjects.Image): void {
    // Always back to its own size, however many times it is pressed.
    const base = Number(object.getData('base')) || object.scaleX;
    this.scene.tweens.killTweensOf(object);
    object.setScale(base);
    this.scene.tweens.add({ targets: object, scale: base * 0.86, duration: 80, yoyo: true, ease: 'Sine.out' });
  }

  // --- Drawing -----------------------------------------------------------------------

  private beginStroke(id: number, screenX: number, screenY: number): void {
    // Tato is busy on the paper: the touch is ignored for a moment, nothing is lost.
    if (this.playing) return;
    this.stickLoose(true);
    const at = toSheet(screenX, screenY);
    const spoken = voice.speaking;
    const op: Extract<Op, { type: 'stroke' }> = {
      type: 'stroke',
      brush: this.brush,
      color: this.color.hex,
      seed: Math.floor(Math.random() * 0x7fffffff),
      points: [at.x, at.y, spoken ? 1 : 0],
    };
    const painter = new StrokePainter(this.ctx, brushByKind(this.brush), this.color.hex, op.seed);
    painter.add(at.x, at.y, spoken);
    this.strokes.set(id, { op, painter, lastX: at.x, lastY: at.y });
    this.changed = true;
    this.dirty = true;
    if (this.brush === 'sparkle') drawSounds.chime();
    else if (this.brush !== 'eraser') drawSounds.stroke();
  }

  private extendStroke(stroke: ActiveStroke, x: number, y: number): void {
    if (Math.hypot(x - stroke.lastX, y - stroke.lastY) < MIN_STEP) return;
    const spoken = voice.speaking;
    stroke.op.points.push(x, y, spoken ? 1 : 0);
    stroke.painter.add(x, y, spoken);
    stroke.lastX = x;
    stroke.lastY = y;
    this.dirty = true;
  }

  private endStroke(id: number): void {
    const stroke = this.strokes.get(id);
    if (!stroke) return;
    this.strokes.delete(id);
    stroke.painter.end();
    this.dirty = true;
    this.commit(stroke.op);
  }

  // --- Showing what the voice does (D-57) -------------------------------------------
  //
  // The scene (../Draw.ts) owns the VoiceShow and asks these. Nothing here paints on the canvas,
  // adds an undo step or sets `changed`: Tato's line lives on an overlay (sheet-show.ts).

  /** Whether a show may start now: nobody is painting, dragging, pinching or placing, nothing is playing. */
  showCalm(): boolean {
    return !this.dead && !this.playing && !this.trayOpen && this.strokes.size === 0 && this.grabs.size === 0 && !this.pendingDrag && !this.looseIntro;
  }

  /** Where the voice's waves of the show start: Tato's mouth. */
  showMouth(): Point {
    return this.peek.mouth();
  }

  /** Where "I hear you" shows: at the finger that paints, else at the loose sticker, else nowhere. */
  showEffectAt(): Point | null {
    if (this.dead) return null;
    const stroke = [...this.strokes.values()].pop();
    if (stroke) return toScreen(stroke.lastX, stroke.lastY);
    if (this.loose) return toScreen(this.loose.x, this.loose.y);
    return null;
  }

  showDemo(): void {
    this.peek.start(this.brush, this.color.hex);
  }

  showDemoEnd(): void {
    this.peek.end();
  }

  // --- Undo --------------------------------------------------------------------------

  /** Adds an operation that is already painted on the canvas to the list. */
  private commit(op: Op): void {
    for (const old of this.log.push(op)) this.paintOp(this.baseCtx, old);
  }

  private paintOp(ctx: CanvasRenderingContext2D, op: Op): void {
    if (op.type === 'stroke') {
      const painter = new StrokePainter(ctx, brushByKind(op.brush), op.color, op.seed);
      for (let i = 0; i < op.points.length; i += 3) painter.add(op.points[i]!, op.points[i + 1]!, op.points[i + 2] === 1);
      painter.end();
    } else if (op.type === 'sticker') {
      this.paintSticker(ctx, op);
    } else {
      for (const mark of planMischief(op.kind, op.seed, op.big).marks) drawMark(ctx, mark, op.color, 1);
    }
  }

  private paintSticker(ctx: CanvasRenderingContext2D, op: Extract<Op, { type: 'sticker' }>): void {
    const source = this.scene.textures.get(op.texture).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
    const k = (STICKER_START * op.scale) / Math.max(source.width, source.height);
    ctx.save();
    ctx.translate(op.x, op.y);
    ctx.rotate(op.rotation);
    ctx.drawImage(source, (-source.width * k) / 2, (-source.height * k) / 2, source.width * k, source.height * k);
    ctx.restore();
  }

  /** Paints the whole sheet again: the base, then every operation on the list, then the lines being drawn. */
  private rebuild(): void {
    this.ctx.globalAlpha = 1;
    this.ctx.clearRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);
    this.ctx.drawImage(this.base, 0, 0);
    for (const op of this.log.items) this.paintOp(this.ctx, op);
    for (const stroke of this.strokes.values()) {
      const op = stroke.op;
      stroke.painter = new StrokePainter(this.ctx, brushByKind(op.brush), op.color, op.seed);
      for (let i = 0; i < op.points.length; i += 3) stroke.painter.add(op.points[i]!, op.points[i + 1]!, op.points[i + 2] === 1);
    }
    this.dirty = true;
  }

  private undo(): void {
    // Tato's mischief plays to the end first.
    if (this.playing) return;
    if (this.loose) {
      this.dropLoose();
      drawSounds.undo();
      return;
    }
    if (!this.log.pop()) return;
    this.rebuild();
    drawSounds.undo();
    vibrate(10);
  }

  private flush(): void {
    this.dirty = false;
    this.texture.refresh();
  }

  // --- Stickers ----------------------------------------------------------------------

  private toggleTray(): void {
    if (this.trayOpen) {
      this.closeTray();
      return;
    }
    this.stickLoose(true);
    if (!this.tray) this.buildTray();
    this.trayOpen = true;
    this.tray!.setVisible(true).setAlpha(0).setScale(0.94);
    this.scene.tweens.add({ targets: this.tray, alpha: 1, scale: 1, duration: 180, ease: 'Back.out' });
    this.buttons.get('stickers')!.setTexture('draw-tray-close');
    drawSounds.tray();
  }

  private closeTray(): void {
    if (!this.trayOpen) return;
    this.trayOpen = false;
    this.tray?.setVisible(false);
    this.buttons.get('stickers')!.setTexture('draw-stickers');
    drawSounds.tray();
  }

  private buildTray(): void {
    const scene = this.scene;
    this.trayCells = trayControls(STICKERS.length);
    const tray = this.add(scene.add.container(PAPER_CENTER.x, PAPER_CENTER.y)).setDepth(DEPTH.tray).setVisible(false);
    const w = PAPER_BOX.width + BOARD_PAD * 2;
    const h = PAPER_BOX.height + BOARD_PAD * 2;
    const panel = scene.add.graphics();
    const fill = lighter(P.lilac, 0.62);
    panel.fillStyle(COLOR.shadow, SHADOW_ALPHA);
    panel.fillRoundedRect(-w / 2 + 6, -h / 2 + 14, w, h, 34);
    panel.fillStyle(toNumber(fill));
    panel.fillRoundedRect(-w / 2, -h / 2, w, h, 34);
    panel.fillStyle(0xffffff, 0.35);
    panel.fillRoundedRect(-w / 2 + 24, -h / 2 + 6, w - 48, 9, 4);
    panel.lineStyle(7, toNumber(outlineOf(fill)));
    panel.strokeRoundedRect(-w / 2, -h / 2, w, h, 34);
    tray.add(panel);
    STICKERS.forEach((sticker, i) => {
      const c = this.trayCells[i]!;
      const x = c.x - PAPER_CENTER.x;
      const y = c.y - PAPER_CENTER.y;
      tray.add(scene.add.image(x, y, 'draw-cell').setDisplaySize(160, 160));
      const image = scene.add.image(x, y - 2, sticker.texture);
      const frame = scene.textures.getFrame(sticker.texture);
      image.setScale(116 / Math.max(frame.width, frame.height));
      tray.add(image);
    });
    this.tray = tray;
  }

  private pickSticker(index: number, pointer: Phaser.Input.Pointer): void {
    const sticker = STICKERS[index]!;
    const cell = this.trayCells[index]!;
    this.closeTray();
    this.loose = { index, texture: sticker.texture, x: SHEET_WIDTH / 2, y: SHEET_HEIGHT / 2, scale: 1, rotation: 0 };
    this.looseIntro = { x: cell.x, y: cell.y, t: 0 };
    this.looseImage.setTexture(sticker.texture);
    this.looseShadow.setTexture(sticker.texture);
    this.changed = true;
    drawSounds.place();
    // A finger that keeps going drags the sticker out of the tray.
    const { x, y } = this.world(pointer);
    this.pendingDrag = { id: pointer.id, x, y };
    this.syncLoose();
  }

  private grab(id: number, x: number, y: number): void {
    const l = this.loose!;
    this.grabs.set(id, { x, y });
    this.dragOffset = { x: l.x - x, y: l.y - y };
    this.looseIntro = null;
  }

  private moveLoose(): void {
    const l = this.loose;
    if (!l) return;
    if (this.pinch) {
      const a = this.grabs.get(this.pinch.a);
      const b = this.grabs.get(this.pinch.b);
      if (!a || !b) return;
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const turn = Math.atan2(b.y - a.y, b.x - a.x) - this.pinch.angle;
      const scale = clampStickerScale((this.pinch.scale * distance) / this.pinch.distance);
      const ratio = scale / this.pinch.scale;
      l.scale = scale;
      l.rotation = this.pinch.rotation + turn;
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const vx = (this.pinch.vx * Math.cos(turn) - this.pinch.vy * Math.sin(turn)) * ratio;
      const vy = (this.pinch.vx * Math.sin(turn) + this.pinch.vy * Math.cos(turn)) * ratio;
      l.x = Math.min(SHEET_WIDTH, Math.max(0, mx + vx));
      l.y = Math.min(SHEET_HEIGHT, Math.max(0, my + vy));
    } else {
      const first = [...this.grabs.values()][0];
      if (!first) return;
      l.x = Math.min(SHEET_WIDTH, Math.max(0, first.x + this.dragOffset.x));
      l.y = Math.min(SHEET_HEIGHT, Math.max(0, first.y + this.dragOffset.y));
    }
    this.syncLoose();
  }

  private startPinch(id: number, x: number, y: number): void {
    const l = this.loose!;
    const entry = [...this.grabs][0];
    if (!entry) return;
    const [firstId, first] = entry;
    this.grabs.set(id, { x, y });
    this.pinch = {
      a: firstId,
      b: id,
      distance: Math.max(40, Math.hypot(x - first.x, y - first.y)),
      angle: Math.atan2(y - first.y, x - first.x),
      scale: l.scale,
      rotation: l.rotation,
      vx: l.x - (first.x + x) / 2,
      vy: l.y - (first.y + y) / 2,
    };
  }

  /** The two buttons and the tick next to the loose sticker. */
  private pressLoose(id: string): void {
    const l = this.loose;
    if (!l) return;
    if (id === 'sticker-stick') {
      this.stickLoose(true);
      return;
    }
    const bigger = id === 'sticker-bigger';
    const before = l.scale;
    l.scale = stepStickerScale(l.scale, bigger ? 1 : -1);
    if (l.scale !== before) {
      if (bigger) drawSounds.bigger();
      else drawSounds.smaller();
    }
    const button = this.looseButtons[bigger ? 2 : 0];
    if (button) this.bump(button);
    this.syncLoose();
  }

  /** Puts the loose sticker on the sheet for good, as one step of the undo list. */
  private stickLoose(withPop: boolean): void {
    const l = this.loose;
    if (!l) return;
    const op: Extract<Op, { type: 'sticker' }> = { type: 'sticker', texture: l.texture, x: l.x, y: l.y, scale: l.scale, rotation: l.rotation };
    const ghost = withPop ? this.ghost() : null;
    this.paintSticker(this.ctx, op);
    this.commit(op);
    this.changed = true;
    this.dirty = true;
    this.forgetLoose();
    if (withPop) {
      drawSounds.stick();
      vibrate(15);
      const word = STICKERS[l.index]?.word;
      if (word) say(word);
      if (ghost) {
        this.scene.tweens.add({ targets: ghost, scale: ghost.scaleX * 1.14, alpha: 0, duration: 200, ease: 'Sine.out', onComplete: () => ghost.destroy() });
      }
    }
  }

  /** A copy of the loose sticker that fades away, for the pop. */
  private ghost(): Phaser.GameObjects.Image {
    const image = this.scene.add.image(this.looseBox.x, this.looseBox.y, this.looseImage.texture.key).setDepth(DEPTH.loose + 1);
    image.setScale(this.looseImage.scaleX).setRotation(this.looseBox.rotation);
    return image;
  }

  /** The child takes the loose sticker back: it is not stuck, it goes away. */
  private dropLoose(): void {
    const ghost = this.ghost();
    this.forgetLoose();
    this.scene.tweens.add({ targets: ghost, scale: 0, alpha: 0, duration: 180, ease: 'Sine.in', onComplete: () => ghost.destroy() });
  }

  private forgetLoose(): void {
    this.loose = null;
    this.grabs.clear();
    this.pinch = null;
    this.pendingDrag = null;
    this.looseIntro = null;
    this.looseBox.setVisible(false);
    for (const b of this.looseButtons) b.setVisible(false);
  }

  /** Puts the loose sticker's pictures where the model says. */
  private syncLoose(): void {
    const l = this.loose;
    if (!l) {
      this.looseBox.setVisible(false);
      for (const b of this.looseButtons) b.setVisible(false);
      return;
    }
    const g = this.looseGeometry();
    let { x, y } = g;
    let pop = 1;
    if (this.looseIntro) {
      this.looseIntro.t = Math.min(1, this.looseIntro.t + 0.075);
      const f = ease(this.looseIntro.t);
      x = this.looseIntro.x + (x - this.looseIntro.x) * f;
      y = this.looseIntro.y + (y - this.looseIntro.y) * f;
      pop = 0.45 + 0.55 * back(this.looseIntro.t);
      if (this.looseIntro.t >= 1) this.looseIntro = null;
    }
    const frame = this.scene.textures.getFrame(l.texture);
    const k = (STICKER_START * l.scale * PAPER_SCALE * pop * (this.grabs.size > 0 ? 1.04 : 1)) / Math.max(frame.width, frame.height);
    // While the voice is heard (or Tato pretends it) and nobody holds it, the sticker wiggles.
    const wiggle = (voice.speaking || this.peek.pretending) && this.grabs.size === 0 ? Math.sin(this.clock * 0.025) * 0.1 : 0;
    this.looseBox.setPosition(x, y).setRotation(l.rotation + wiggle).setVisible(true);
    this.looseImage.setScale(k);
    this.looseShadow.setScale(k).setPosition(8, 12);
    this.looseHalo.setScale((Math.max(g.w, g.h) * 1.22 * pop * (196 / 168)) / this.looseHalo.frame.width);
    const controls = this.looseControlsNow();
    this.looseButtons.forEach((image, i) => {
      const c = controls[i]!;
      const atLimit = (i === 0 && l.scale <= STICKER_MIN_SCALE + 1e-6) || (i === 2 && l.scale >= STICKER_MAX_SCALE - 1e-6);
      image.setPosition(c.x, c.y).setVisible(true).setAlpha(atLimit ? 0.45 : 1);
    });
  }

  // --- Tato's mischief ---------------------------------------------------------------

  private startMischief(): void {
    if (this.playing) return;
    this.closeTray();
    const kind = MISCHIEFS[this.nextMischief % MISCHIEFS.length]!;
    this.nextMischief++;
    const op: Extract<Op, { type: 'mischief' }> = {
      type: 'mischief',
      kind,
      seed: Math.floor(Math.random() * 0x7fffffff),
      color: this.color.hex,
      big: voice.speaking,
    };
    const plan = planMischief(op.kind, op.seed, op.big);
    const start = toScreen(plan.cat[0]!.x, plan.cat[0]!.y);
    const cat = new Cat(this.scene, start.x, start.y);
    cat.setDepth(DEPTH.cat).setScale(0);
    cat.wakeUp();
    let can: Phaser.GameObjects.Graphics | null = null;
    if (plan.can) {
      can = this.scene.add.graphics().setDepth(DEPTH.cat - 1).setScale(0);
      this.paintCan(can, op.color);
      const at = toScreen(plan.can.x, plan.can.y);
      can.setPosition(at.x, at.y);
    }
    this.playing = { op, plan, t: 0, amounts: plan.marks.map(() => 0), cat, can, phase: 0, last: start, tipped: false, heard: new Set() };
    this.changed = true;
    drawSounds.sneak();
    sounds.meow();
  }

  /** The can of paint: a rounded tin in the colour that is going to be spilt. */
  private paintCan(g: Phaser.GameObjects.Graphics, hex: string): void {
    const tin = lighter(hex, 0.15);
    const edge = toNumber(outlineOf(tin));
    g.fillStyle(COLOR.shadow, SHADOW_ALPHA);
    g.fillEllipse(6, 66, 120, 24);
    g.fillStyle(toNumber(tin));
    g.fillRoundedRect(-46, -56, 92, 118, 18);
    g.fillStyle(0xffffff, 0.45);
    g.fillRoundedRect(-34, -40, 14, 84, 7);
    g.fillStyle(toNumber(P.cream));
    g.fillRoundedRect(-46, -14, 92, 40, 4);
    g.fillStyle(toNumber(hex));
    g.fillCircle(0, 6, 12);
    g.lineStyle(6, edge);
    g.strokeRoundedRect(-46, -56, 92, 118, 18);
    g.fillStyle(toNumber(hex));
    g.fillEllipse(0, -56, 92, 26);
    g.lineStyle(5, edge);
    g.strokeEllipse(0, -56, 92, 26);
  }

  private updateMischief(delta: number): void {
    const m = this.playing;
    if (!m) return;
    m.t += delta;
    const u = Math.min(1, m.t / m.plan.duration);

    // Tato walks, with a little bob; he pops in at the start and out at the end.
    const feet = catAt(m.plan.cat, u);
    const at = toScreen(feet.x, feet.y);
    const moved = Math.hypot(at.x - m.last.x, at.y - m.last.y);
    m.last = at;
    m.phase += moved * 0.045;
    const walking = moved > 0.3;
    const scratching = m.plan.kind === 'scratch' && m.plan.marks.some((k) => markAmount(k, u) > 0 && markAmount(k, u) < 1);
    const size = (m.op.big ? 0.58 : 0.5) * back(u / 0.07) * clamp01((1 - u) / 0.05);
    const angle = scratching ? Math.sin(m.t * 0.05) * 5 : walking ? Math.sin(m.phase) * 3 : 0;
    m.cat.setPosition(at.x, at.y - (walking ? Math.abs(Math.sin(m.phase)) * 12 : 0)).setScale(Math.max(0, size)).setAngle(angle);
    m.cat.tick(delta);

    if (m.can && m.plan.can) {
      const tip = m.plan.can.tip;
      const fall = ease(clamp01((u - tip) / 0.09));
      const appear = back(u / 0.06) * clamp01((1 - u) / 0.05);
      const home = toScreen(m.plan.can.x, m.plan.can.y);
      m.can.setScale(Math.max(0, appear)).setRotation(fall * 1.75).setPosition(home.x + fall * 46, home.y + fall * 52);
      if (!m.tipped && u >= tip) {
        m.tipped = true;
        m.cat.pet();
        drawSounds.splash();
        vibrate(25);
      }
    }

    // The marks appear as he goes.
    let painted = false;
    m.plan.marks.forEach((mark, i) => {
      const amount = markAmount(mark, u);
      if (amount === m.amounts[i]) return;
      if (mark.kind === 'drip' || mark.kind === 'scratch') {
        if (mark.kind === 'scratch' && !m.heard.has(mark.t1)) {
          m.heard.add(mark.t1);
          drawSounds.scratch();
        }
        drawMark(this.ctx, mark, m.op.color, amount);
        m.amounts[i] = amount;
        painted = true;
      } else if (amount >= 1) {
        drawMark(this.ctx, mark, m.op.color, 1);
        m.amounts[i] = 1;
        painted = true;
        if (mark.kind === 'paw') drawSounds.pat();
      }
    });
    if (painted) this.dirty = true;
    if (u >= 1) this.finishMischief(false);
  }

  /** The mischief is over (or is cut short by settle): everything is painted and it becomes one undo step. */
  private finishMischief(early: boolean): void {
    const m = this.playing;
    if (!m) return;
    this.playing = null;
    this.commit(m.op);
    this.mischiefs++;
    // Paint it all again from the list: what a repaint will paint is then exactly what is on the sheet.
    this.rebuild();
    const targets = [m.cat, m.can].filter((t): t is Cat | Phaser.GameObjects.Graphics => !!t);
    if (early) {
      for (const t of targets) t.destroy();
      return;
    }
    for (const t of targets) {
      this.scene.tweens.add({ targets: t, scale: 0, duration: 140, ease: 'Sine.in', onComplete: () => t.destroy() });
    }
  }
}
