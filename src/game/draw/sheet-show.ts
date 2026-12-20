// What Tato shows on the drawing sheet to say "the voice does something here" (D-57). No Phaser
// objects of the sheet itself are touched and nothing is painted on the paper:
//
//  - a small Tato head slides in at the left, between the home button and the undo arrow (outside
//    the paper, away from every tool row), opens and closes his mouth and sings;
//  - a short line is drawn with the brush and colour the child picked, on a transparent
//    OVERLAY that floats above the paper. It starts plain, and halfway the voice reaches it: it
//    gets the stars the voice really leaves on a line (the voice does not change a brush's width);
//  - then the overlay fades away and Tato leaves. The paper, the undo list and `changed` never
//    knew anything happened.
//
// The line sits on the emptiest of three bands of the paper, so it covers as little as possible of
// what the child already made, and for a moment only. A finger that touches the sheet during the
// show cancels it at once (`cancel`).

import * as Phaser from 'phaser';
import { PAPER, PAPER_SCALE, SHEET_HEIGHT, brushByKind, toScreen, type BrushKind } from '../../content/draw';
import { StrokePainter } from './brushes';

export interface Point {
  x: number;
  y: number;
}

/** The overlay's window on the sheet, in sheet pixels. */
export const OVERLAY = { width: 800, height: 340 } as const;
/** Where Tato's head rests (canvas pixels), and how big it is shown. */
export const HEAD_AT = { x: 190, y: 400 } as const;
const HEAD_SIZE = { width: 230, height: 195 } as const;
/** The sheet's own depths are 2 (board), 3 (paper), 20 (controls), 30 (loose sticker), 40 (tray). */
export const PEEK_DEPTH = { overlay: 3.5, head: 36 } as const;
/** Centres of the three bands the line may use (sheet pixels), the middle one first. */
const BANDS = [SHEET_HEIGHT * 0.5, SHEET_HEIGHT * 0.23, SHEET_HEIGHT * 0.77] as const;
const POINTS = 44;
/** The voice reaches the line at this fraction of its length. */
const VOICE_FROM = 0.42;
const LINE_DELAY = 260;
const LINE_MS = 720;

let serial = 0;

export class SheetPeek {
  /** True from the start of a show to the end of the pretended voice. */
  pretending = false;
  /** For the tests: how many shows drew their line. */
  drawn = 0;

  private readonly key = `draw-peek-${++serial}`;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly overlay: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private origin = { x: 0, y: 0 };
  private painter: StrokePainter | null = null;
  private done = 0;
  private beat: Phaser.Time.TimerEvent | null = null;
  private liner: Phaser.Tweens.Tween | null = null;
  private later: Phaser.Time.TimerEvent | null = null;
  private clock = 0;
  private stage: 'idle' | 'on' | 'leaving' = 'idle';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly paper: () => CanvasRenderingContext2D,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = OVERLAY.width;
    this.canvas.height = OVERLAY.height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.texture = scene.textures.addCanvas(this.key, this.canvas)!;
    this.overlay = scene.add.image(0, 0, this.key).setOrigin(0, 0).setScale(PAPER_SCALE).setDepth(PEEK_DEPTH.overlay).setVisible(false);
    this.head = scene.add.image(HEAD_AT.x, HEAD_AT.y, 'cat-head-awake').setDisplaySize(HEAD_SIZE.width, HEAD_SIZE.height).setDepth(PEEK_DEPTH.head).setVisible(false);
  }

  /** Where Tato's mouth is, for the waves of the show. */
  mouth(): Point {
    return { x: HEAD_AT.x + 34, y: HEAD_AT.y + 58 };
  }

  /** How many pixels of the overlay hold paint right now (for the tests). */
  overlayPixels(): number {
    const d = this.ctx.getImageData(0, 0, OVERLAY.width, OVERLAY.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i]! > 20) n++;
    return n;
  }

  /** The emptiest band of the paper for the line: the centre (in sheet pixels) with the fewest marks. */
  private emptiestBand(): number {
    const paper = parseInt(PAPER.slice(1), 16);
    const pr = (paper >> 16) & 255;
    const pg = (paper >> 8) & 255;
    const pb = paper & 255;
    let best = BANDS[0]!;
    let fewest = Infinity;
    const ctx = this.paper();
    for (const centre of BANDS) {
      const top = Math.round(centre - OVERLAY.height / 2);
      const d = ctx.getImageData(40, top, OVERLAY.width, OVERLAY.height).data;
      let marks = 0;
      for (let i = 0; i < d.length; i += 4 * 7) if (Math.abs(d[i]! - pr) + Math.abs(d[i + 1]! - pg) + Math.abs(d[i + 2]! - pb) > 12) marks++;
      if (marks < fewest) {
        fewest = marks;
        best = centre;
      }
    }
    return best;
  }

  /** Starts a show: Tato comes in, sings, and the line is drawn with `brush` in `color`. */
  start(brush: BrushKind, color: string): void {
    this.stop();
    this.stage = 'on';
    this.pretending = true;
    this.drawn++;
    // The voice does nothing to the eraser, and an eraser line on top of the paper would look like
    // paint being taken away: the show uses the marker then.
    const kind = brush === 'eraser' ? 'marker' : brush;
    const centre = this.emptiestBand();
    this.origin = { x: 40, y: Math.round(centre - OVERLAY.height / 2) };
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, OVERLAY.width, OVERLAY.height);
    this.ctx.setTransform(1, 0, 0, 1, -this.origin.x, -this.origin.y);
    this.painter = new StrokePainter(this.ctx, brushByKind(kind), color, 20260);
    this.done = 0;
    this.texture.refresh();
    const at = toScreen(this.origin.x, this.origin.y);
    this.overlay.setPosition(at.x, at.y).setAlpha(1).setVisible(true);

    // Tato slides in from the left edge and sings.
    this.scene.tweens.killTweensOf(this.head);
    this.head.setTexture('cat-head-talking').setPosition(HEAD_AT.x - 150, HEAD_AT.y).setAngle(-8).setAlpha(1).setVisible(true);
    this.scene.tweens.add({ targets: this.head, x: HEAD_AT.x, angle: -3, duration: 280, ease: 'Back.out' });
    this.clock = 0;
    this.beat = this.scene.time.addEvent({
      delay: 110,
      loop: true,
      callback: () => this.head.setTexture(++this.clock % 2 === 0 ? 'cat-head-talking' : 'cat-head-awake'),
    });

    // The line: plain at first, and the voice reaches it halfway.
    const counter = { t: 0 };
    this.liner = this.scene.tweens.add({
      targets: counter,
      t: 1,
      delay: LINE_DELAY,
      duration: LINE_MS,
      ease: 'Linear',
      onUpdate: () => this.advance(counter.t),
      onComplete: () => {
        this.advance(1);
        this.painter?.end();
        this.texture.refresh();
        this.painter = null;
      },
    });
  }

  /** Paints the line up to `t` (0 to 1). */
  private advance(t: number): void {
    const painter = this.painter;
    if (!painter) return;
    const upTo = Math.min(POINTS, Math.floor(t * POINTS));
    while (this.done <= upTo) {
      const u = this.done / POINTS;
      const x = this.origin.x + 70 + u * (OVERLAY.width - 140);
      const y = this.origin.y + OVERLAY.height / 2 + Math.sin(u * Math.PI * 2) * 52;
      painter.add(x, y, u >= VOICE_FROM);
      this.done++;
    }
    this.texture.refresh();
  }

  /** The pretended voice is over: Tato stays a moment, then the overlay fades and he leaves. */
  end(): void {
    if (this.stage !== 'on') return;
    this.pretending = false;
    this.stage = 'leaving';
    this.beat?.remove();
    this.beat = null;
    this.head.setTexture('cat-head-happy');
    this.later = this.scene.time.delayedCall(260, () => this.leave(420, 300));
  }

  /** A finger touched the sheet: everything goes away at once. */
  cancel(): void {
    if (this.stage === 'idle') return;
    this.pretending = false;
    this.beat?.remove();
    this.beat = null;
    this.liner?.stop();
    this.liner = null;
    this.later?.remove();
    this.later = null;
    this.painter = null;
    this.stage = 'leaving';
    this.leave(140, 160);
  }

  private leave(fadeMs: number, headMs: number): void {
    this.liner?.stop();
    this.liner = null;
    this.painter = null;
    this.scene.tweens.killTweensOf(this.overlay);
    this.scene.tweens.killTweensOf(this.head);
    this.scene.tweens.add({
      targets: this.overlay,
      alpha: 0,
      duration: fadeMs,
      ease: 'Sine.in',
      onComplete: () => {
        this.overlay.setVisible(false);
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, OVERLAY.width, OVERLAY.height);
        this.texture.refresh();
      },
    });
    this.scene.tweens.add({
      targets: this.head,
      x: HEAD_AT.x - 150,
      angle: -8,
      duration: headMs,
      ease: 'Sine.in',
      onComplete: () => {
        this.head.setVisible(false);
        this.stage = 'idle';
      },
    });
  }

  /** Stops everything without any animation (the sheet is going away). */
  private stop(): void {
    this.beat?.remove();
    this.beat = null;
    this.liner?.stop();
    this.liner = null;
    this.later?.remove();
    this.later = null;
    this.painter = null;
    this.scene.tweens.killTweensOf(this.overlay);
    this.scene.tweens.killTweensOf(this.head);
  }

  destroy(): void {
    this.stop();
    this.pretending = false;
    this.stage = 'idle';
    this.overlay.destroy();
    this.head.destroy();
    this.scene.textures?.remove(this.key);
  }
}
