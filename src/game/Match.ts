// Match ("Unir"): two columns of pictures, on the left something and on the
// right what goes with it (a rabbit and its carrot). The child puts a finger on
// one picture and drags: a thick rope with an arrow follows the finger, and
// letting go on a picture of the other column joins them. Touching one picture
// and then one of the other column does the same. Letting go on nothing makes
// the rope spring back; nothing happens.
//
// A right pair keeps its rope, hops and sparkles (the rabbit hops to the carrot
// and takes a bite), and the game says ONE word (D-38). A wrong pair is never a
// buzzer or a cross (D-02): something ridiculous happens to the join for a
// moment (the rope turns into a wobbly noodle and the pictures spin, one wears
// the other as a hat, they bounce off each other, they swap places), the cat
// makes a doubtful face for two seconds and then everything is free again.
// Nothing is lost. When every pair of the round is joined there is a prize and
// the next round, with other pairs and a few more of them (3, 4, 5...).
//
// The voice is an extra: the free pictures of the other column wiggle. Tato shows
// it first (D-57): at a calm moment he sings, waves leave his mouth and the right
// column wiggles by itself (`show`), without counting as the child's voice.
//
// The voice is an extra (D-24): while the child makes a sound the pictures of
// the other column wiggle and the cat joins in. After two wrong joins on the
// same picture its mate glows softly, unless the adult chose normal setbacks.
//
// The rules and the pairs live in src/content/match.ts (pure and tested).

import { session } from './session';
import * as Phaser from 'phaser';
import { MATCH_SHEET, PICTURE_BOX, TILE_TEXTURE, matchPictureKey } from '../art/match';
import { DAY_SKY, gardenLayers, type BackgroundSpec } from '../art/paint';
import { loadSheets } from '../art/svg';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { say } from '../audio/words';
import {
  TILE,
  gagFor,
  glowsAfter,
  layRows,
  pairsInRound,
  pickPairs,
  rowStep,
  tileCentre,
  type GagName,
  type MatchPair,
} from '../content/match';
import { readSettings, type Setbacks } from '../data/settings';
import { paintedBackground } from './backdrop';
import { Cat } from './Cat';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, lighter, toNumber } from './colors';
import { mountCommon } from './common';
import { givePrize } from './prize';
import { plainBackground } from './screen';
import { VoiceShow } from './voiceShow';

/** How long the cat doubts after a wrong join. */
const DOUBT_MS = 2000;
/** How far from a tile's centre a rope starts (it comes out of the tile's edge). */
const REACH = 80;
/** A touch that moves less than this is a tap (to choose a picture), not a drag. */
const TAP_DISTANCE = 30;
const ITEM_DEPTH = 10;
const LIFTED_DEPTH = 40;
const ROPE_UNDER_DEPTH = 5;
const ROPE_OVER_DEPTH = 60;

/** The tones of the ropes of the joined pairs, one after another. */
const ROPE_TONES = [P.blue, P.yellow, P.lilac, P.teal, P.slate].map((c) => ({ main: toNumber(c), edge: toNumber(darker(c, 0.3)), light: toNumber(lighter(c, 0.5)) }));
const DRAG_ROPE = { main: toNumber(P.star), edge: toNumber(P.starLine), light: toNumber(lighter(P.star, 0.5)) };

const MEADOW: BackgroundSpec = {
  key: 'bg-match-meadow',
  sky: DAY_SKY,
  skyEnd: 760,
  glows: [{ x: 1500, y: 150, r: 420, color: P.sunGlow, alpha: 0.85 }],
  layers: gardenLayers(700),
  washes: [{ seed: 8, count: 14, area: [-600, 780, 3120, 700], color: P.grassShade, alpha: 0.3, radius: [90, 230] }],
};

/** The pairs of the last round of the last visit, so a new visit starts with others. */
let lastRoundIds: string[] = [];

interface Point {
  x: number;
  y: number;
}

type Side = 'a' | 'b';

/** One picture on its tile. */
interface ItemView {
  side: Side;
  /** Index of its pair in the round's pairs. */
  pair: number;
  /** Drawing id of its picture. */
  picture: string;
  row: number;
  home: Point;
  root: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  /** Soft light behind the tile: the hint. */
  glowRing: Phaser.GameObjects.Image;
  /** Ring that shows the picture is chosen (the tap-then-tap way). */
  chosenRing: Phaser.GameObjects.Image;
  joined: boolean;
  /** Busy with a joining animation or a gag: it cannot be picked up. */
  locked: boolean;
  /** Wrong joins started from this picture. */
  wrongs: number;
  glow: boolean;
  glowTween: Phaser.Tweens.Tween | null;
}

/** A rope: from a picture (or a point) to a picture (or a point). */
interface Strand {
  from: ItemView | Point;
  to: ItemView | Point;
  tone: { main: number; edge: number; light: number };
  /** Constant bend, in px. */
  sag: number;
  /** Amplitude of the waves, in px (the noodle). */
  wobble: number;
  /** An arrow head at the `to` end (the rope the finger pulls). */
  arrow: boolean;
  /** Drawn above the tiles (the finger's rope) or below them (the joined ones). */
  over: boolean;
  /** 0 to 1: how much of the rope is out (it springs back to 0). */
  grow: number;
  alpha: number;
  phase: number;
}

interface Drag {
  from: ItemView;
  pointerId: number;
  start: Point;
  end: Point;
  moved: number;
  wasChosen: boolean;
  strand: Strand;
}

const isItem = (e: ItemView | Point): e is ItemView => 'root' in e;
const centreOf = (e: ItemView | Point): Point => (isItem(e) ? { x: e.root.x, y: e.root.y } : e);

/** Where a rope leaves `end` towards `other`: the edge of a tile, or the point itself. */
function anchor(end: ItemView | Point, other: ItemView | Point): Point {
  const c = centreOf(end);
  if (!isItem(end)) return c;
  const o = centreOf(other);
  const dx = o.x - c.x;
  const dy = o.y - c.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return c;
  const reach = Math.min(REACH, length / 2);
  return { x: c.x + (dx / length) * reach, y: c.y + (dy / length) * reach };
}

export class Match extends Phaser.Scene {
  /** Which round of this visit is being played (0 = the first one). */
  round = 0;
  /** Rounds completed in this visit. */
  completed = 0;
  /** Playing a round, or showing the prize. */
  phase: 'play' | 'prize' = 'play';
  /** Pairs joined in this round. */
  joins = 0;
  /** Wrong joins in this visit. */
  wrongs = 0;
  /** The gag that is happening now (null when none). */
  gag: GagName | null = null;
  /** The gags that happened in this visit, in order. */
  gagLog: GagName[] = [];
  /** Times the cat doubted in this visit. */
  catDoubts = 0;
  /** Times the pictures wiggled because of the child's voice (a show of Tato does not count). */
  wiggles = 0;
  /** Tato shows what the voice does (D-57); the tests read it. */
  show!: VoiceShow;
  /** The pairs of this round. */
  pairs: MatchPair[] = [];

  private items: ItemView[] = [];
  private strands: Strand[] = [];
  private under!: Phaser.GameObjects.Graphics;
  private over!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private cat!: Cat;
  private drag: Drag | null = null;
  private chosen: ItemView | null = null;
  private setbacks: Setbacks = 'gentle';
  private joinedTotal = 0;
  private unsubscribe: Array<() => void> = [];
  private alive = true;
  private ready = false;
  /** No show before this time: a round is still popping in. */
  private restAt = 0;

  constructor() {
    super('Match');
  }

  // --- What the tests read ----------------------------------------------------------------------

  /** Every picture of the round: where it is, whether it is joined, glowing or chosen. */
  get itemsAt(): Array<{ side: Side; pair: number; picture: string; x: number; y: number; joined: boolean; locked: boolean; glow: boolean; chosen: boolean }> {
    return this.items.map((i) => ({
      side: i.side,
      pair: i.pair,
      picture: i.picture,
      x: i.home.x,
      y: i.home.y,
      joined: i.joined,
      locked: i.locked,
      glow: i.glow,
      chosen: this.chosen === i,
    }));
  }

  /** Is a finger dragging a rope now? */
  get dragging(): boolean {
    return this.drag !== null;
  }

  /** Ropes on the board (the joined ones, and the one a finger pulls). */
  get ropes(): number {
    return this.strands.length;
  }

  // --- Building the scene -----------------------------------------------------------------------

  create(): void {
    // The drawings are loaded by Boot through the registry; if they are not
    // there yet (a scene opened directly), load them and start again.
    this.ready = Object.keys(MATCH_SHEET).every((k) => this.textures.exists(k));
    if (!this.ready) {
      plainBackground(this, COLOR.grass);
      void loadSheets(this.textures, MATCH_SHEET).then(() => this.scene.restart());
      return;
    }

    mountCommon(this);
    this.alive = true;
    this.round = 0;
    this.completed = 0;
    this.phase = 'play';
    this.joins = 0;
    this.wrongs = 0;
    this.gag = null;
    this.gagLog = [];
    this.catDoubts = 0;
    this.wiggles = 0;
    this.joinedTotal = 0;
    this.items = [];
    this.strands = [];
    this.drag = null;
    this.chosen = null;
    this.setbacks = readSettings().setbacks;

    paintedBackground(this, MEADOW);
    this.under = this.add.graphics().setDepth(ROPE_UNDER_DEPTH);
    this.over = this.add.graphics().setDepth(ROPE_OVER_DEPTH);
    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 160, max: 460 },
        lifespan: 800,
        gravityY: 380,
        scale: { start: 0.8, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(ROPE_OVER_DEPTH + 10);

    this.add.ellipse(170, 1160, 240, 38, COLOR.shadow, SHADOW_ALPHA + 0.04).setDepth(1205);
    this.cat = new Cat(this, 170, 1148).setScale(0.42).setDepth(1210);
    this.cat.wakeUp();

    this.buildRound();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.show = new VoiceShow(this, {
      game: 'Match',
      calm: () => this.calm(),
      mouth: () => this.mouthAt(),
      effectAt: () => this.effectAt(),
      // The same as a real voice, with nothing held: the right column wiggles.
      demo: () => this.wiggleColumn(false),
      openMouth: (ms) => this.cat.mouth(ms),
      waves: { depth: ROPE_OVER_DEPTH + 20, scale: 1.4 },
    });
    this.unsubscribe = [
      voice.on('voiceStart', () => {
        this.wiggleColumn(true);
        this.cat.talk(true);
      }),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.alive = false;
      this.unsubscribe.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    });
  }

  /** Picks the pairs of the round, lays them in two shuffled columns and pops them in. */
  private buildRound(): void {
    const count = pairsInRound(this.round);
    this.pairs = pickPairs(count, Math.random, lastRoundIds);
    const rows = layRows(this.pairs.length, Math.random);
    this.joins = 0;
    this.items = [];
    this.pairs.forEach((_, pair) => {
      this.items.push(this.makeItem('a', pair, rows.left.indexOf(pair)));
      this.items.push(this.makeItem('b', pair, rows.right.indexOf(pair)));
    });
    this.items.forEach((item, n) => {
      item.root.setScale(0.01);
      this.tweens.add({ targets: item.root, scale: 1, duration: 320, delay: 60 * Math.floor(n / 2), ease: 'Back.out' });
    });
    this.restAt = this.time.now + 700 + 60 * this.pairs.length;
  }

  private makeItem(side: Side, pair: number, row: number): ItemView {
    const home = tileCentre(side, row, this.pairs.length);
    const picture = side === 'a' ? this.pairs[pair]!.a : this.pairs[pair]!.b;
    const shadow = this.add.ellipse(0, TILE / 2 - 6, TILE * 0.8, 30, COLOR.shadow, SHADOW_ALPHA);
    const glowRing = this.add.image(0, 0, 'match-ring').setScale((TILE + 36) / TILE_TEXTURE).setVisible(false);
    const chosenRing = this.add
      .image(0, 0, 'match-ring')
      .setScale((TILE + 28) / TILE_TEXTURE)
      .setTint(side === 'a' ? toNumber(P.lilac) : toNumber(P.sage))
      .setAlpha(0.85)
      .setVisible(false);
    const tile = this.add.image(0, 0, `match-tile-${side === 'a' ? 0 : 1}`);
    const image = this.add.image(0, 0, matchPictureKey(picture));
    image.setScale(PICTURE_BOX / Math.max(image.width, image.height));
    const root = this.add.container(home.x, home.y, [shadow, glowRing, chosenRing, tile, image]).setDepth(ITEM_DEPTH);
    return { side, pair, picture, row, home, root, image, glowRing, chosenRing, joined: false, locked: false, wrongs: 0, glow: false, glowTween: null };
  }

  // --- Touch -----------------------------------------------------------------------------------

  private canTouch(): boolean {
    return this.ready && this.alive && this.phase === 'play' && !this.data.get('leaving');
  }

  /** The free picture under a point (at its place: the ones that are busy do not count). */
  private itemAt(x: number, y: number): ItemView | null {
    const half = TILE / 2 + 6;
    return this.items.find((i) => !i.joined && !i.locked && Math.abs(x - i.home.x) <= half && Math.abs(y - i.home.y) <= half) ?? null;
  }

  /** Where letting go joins: the nearest free picture of the other column, generously. */
  private targetFor(from: ItemView, x: number, y: number): ItemView | null {
    const reachX = TILE / 2 + 50;
    const reachY = rowStep(this.pairs.length) / 2;
    let best: ItemView | null = null;
    let bestDistance = Infinity;
    for (const item of this.items) {
      if (item.side === from.side || item.joined || item.locked) continue;
      const dx = Math.abs(x - item.home.x);
      const dy = Math.abs(y - item.home.y);
      if (dx > reachX || dy > reachY) continue;
      if (dx + dy < bestDistance) {
        best = item;
        bestDistance = dx + dy;
      }
    }
    return best;
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    if (!this.canTouch() || this.drag) return;
    const at = { x: pointer.worldX, y: pointer.worldY };
    const hit = this.itemAt(at.x, at.y);
    if (!hit) {
      this.choose(null);
      return;
    }
    if (this.chosen && this.chosen.side !== hit.side) {
      // Tap one, then tap one of the other column: the same as dragging.
      const first = this.chosen;
      this.choose(null);
      this.attempt(first, hit);
      return;
    }
    const wasChosen = this.chosen === hit;
    this.choose(null);
    sounds.pop();
    this.tweens.add({ targets: hit.root, scale: 1.07, duration: 110, ease: 'Quad.out' });
    const strand: Strand = { from: hit, to: at, tone: DRAG_ROPE, sag: 0, wobble: 0, arrow: true, over: true, grow: 1, alpha: 1, phase: 0 };
    this.strands.push(strand);
    this.drag = { from: hit, pointerId: pointer.id, start: at, end: at, moved: 0, wasChosen, strand };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.pointerId) return;
    drag.end = { x: pointer.worldX, y: pointer.worldY };
    drag.strand.to = drag.end;
    drag.moved = Math.max(drag.moved, Math.hypot(drag.end.x - drag.start.x, drag.end.y - drag.start.y));
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    const drag = this.drag;
    if (!drag || pointer.id !== drag.pointerId) return;
    this.drag = null;
    const end = { x: pointer.worldX, y: pointer.worldY };
    drag.moved = Math.max(drag.moved, Math.hypot(end.x - drag.start.x, end.y - drag.start.y));
    this.tweens.add({ targets: drag.from.root, scale: 1, duration: 120 });
    const target = drag.moved >= TAP_DISTANCE ? this.targetFor(drag.from, end.x, end.y) : null;
    if (target) {
      this.removeStrand(drag.strand);
      this.attempt(drag.from, target);
    } else if (drag.moved < TAP_DISTANCE) {
      // A tap: this picture is chosen (or not any more), and the next touch on the other column joins.
      this.removeStrand(drag.strand);
      this.choose(drag.wasChosen ? null : drag.from);
    } else {
      // Let go on nothing: the rope springs back and nothing happens.
      drag.strand.to = end;
      this.tweens.add({
        targets: drag.strand,
        grow: 0,
        duration: 260,
        ease: 'Back.in',
        onComplete: () => this.removeStrand(drag.strand),
      });
    }
  }

  /** Marks a picture as chosen (the tap-then-tap way), or none. */
  private choose(item: ItemView | null): void {
    if (this.chosen) {
      const old = this.chosen;
      old.chosenRing.setVisible(false);
      this.tweens.killTweensOf(old.chosenRing);
      this.tweens.add({ targets: old.root, scale: 1, duration: 120 });
    }
    this.chosen = item;
    if (!item) return;
    item.chosenRing.setVisible(true).setAlpha(0.85);
    this.tweens.add({ targets: item.chosenRing, alpha: 0.4, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: item.root, scale: 1.07, duration: 120, ease: 'Quad.out' });
  }

  private removeStrand(strand: Strand): void {
    this.strands = this.strands.filter((s) => s !== strand);
  }

  // --- Joining ---------------------------------------------------------------------------------

  /** Joins two pictures of different columns: right if they are a pair, a gag if they are not. */
  private attempt(from: ItemView, to: ItemView): void {
    const left = from.side === 'a' ? from : to;
    const right = from.side === 'a' ? to : from;
    if (left.pair === right.pair) void this.rightJoin(left, right);
    else void this.wrongJoin(from, left, right);
  }

  private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => this.tweens.add({ ...config, onComplete: () => resolve() }));
  }

  /** Moves a thing along an arc to a point (a hop), in `ms`. */
  private hop(thing: Phaser.GameObjects.Container | Phaser.GameObjects.Image, to: Point, ms: number, height: number, ease = 'Sine.inOut'): Promise<void> {
    const from = { x: thing.x, y: thing.y };
    return new Promise((resolve) =>
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: ms,
        ease,
        onUpdate: (tween) => {
          const t = tween.getValue() ?? 0;
          thing.setPosition(Phaser.Math.Linear(from.x, to.x, t), Phaser.Math.Linear(from.y, to.y, t) - Math.sin(Math.PI * t) * height);
        },
        onComplete: () => resolve(),
      }),
    );
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, () => resolve()));
  }

  private lift(items: ItemView[], on: boolean): void {
    for (const item of items) item.root.setDepth(on ? LIFTED_DEPTH : ITEM_DEPTH);
  }

  /** A right pair: the rope stays, a happy animation, ONE word. */
  private async rightJoin(left: ItemView, right: ItemView): Promise<void> {
    const pair = this.pairs[left.pair]!;
    left.locked = right.locked = true;
    left.joined = right.joined = true;
    this.setGlow(left, false);
    this.setGlow(right, false);
    this.joins++;
    this.joinedTotal++;
    const strand: Strand = {
      from: left,
      to: right,
      tone: ROPE_TONES[(this.joinedTotal - 1) % ROPE_TONES.length]!,
      sag: 0,
      wobble: 0,
      arrow: false,
      over: false,
      grow: 1,
      alpha: 1,
      phase: 0,
    };
    this.strands.push(strand);
    sounds.found();
    say(pair.word);
    this.cat.pet();
    this.lift([left, right], true);

    if (pair.eats) {
      // The left one hops to the right one and takes a bite; a few crumbs fly.
      const bite = { x: right.home.x - TILE * 0.62, y: right.home.y };
      await this.hop(left.root, bite, 560, 130);
      if (!this.alive) return;
      sounds.crumb(2);
      sounds.thud(0.3);
      this.sparks.explode(7, right.home.x - 40, right.home.y);
      this.tweens.add({ targets: right.image, scale: right.image.scale * 0.86, angle: -8, duration: 140, ease: 'Back.out' });
      this.tweens.add({ targets: left.root, scaleY: 0.86, scaleX: 1.08, duration: 110, yoyo: true, repeat: 2 });
      await this.wait(480);
      if (!this.alive) return;
      await this.hop(left.root, left.home, 520, 90);
    } else {
      // Both hop together and a burst of sparkles pops in the middle of the rope.
      const mid = { x: (left.home.x + right.home.x) / 2, y: (left.home.y + right.home.y) / 2 };
      this.sparks.explode(10, mid.x, mid.y);
      await Promise.all([
        this.tween({ targets: left.root, y: left.home.y - 46, duration: 200, yoyo: true, repeat: 1, ease: 'Quad.out' }),
        this.tween({ targets: right.root, y: right.home.y - 46, duration: 200, yoyo: true, repeat: 1, ease: 'Quad.out', delay: 90 }),
      ]);
    }
    if (!this.alive) return;
    left.root.setPosition(left.home.x, left.home.y).setScale(1);
    right.root.setPosition(right.home.x, right.home.y).setScale(1);
    this.lift([left, right], false);
    // Joined pictures are not picked up again (`joined`); `locked` only says an animation is running.
    left.locked = right.locked = false;
    if (this.joins === this.pairs.length) this.roundDone();
  }

  /** The whole round is joined: a prize, then the next round. */
  private roundDone(): void {
    this.phase = 'prize';
    this.completed++;
    this.choose(null);
    this.time.delayedCall(400, () => {
      if (!this.alive) return;
      this.cat.pet();
      givePrize(this, () => {
        if (this.alive) this.nextRound();
      });
    });
  }

  private nextRound(): void {
    lastRoundIds = this.pairs.map((p) => p.id);
    this.round++;
    const old = this.items;
    this.tweens.add({ targets: old.map((i) => i.root), alpha: 0, scale: 0.6, duration: 260, ease: 'Quad.in' });
    this.strands.forEach((s) => this.tweens.add({ targets: s, alpha: 0, duration: 260 }));
    this.time.delayedCall(300, () => {
      if (!this.alive) return;
      old.forEach((i) => {
        this.setGlow(i, false);
        i.root.destroy();
      });
      this.strands = [];
      this.drag = null;
      this.phase = 'play';
      this.buildRound();
    });
  }

  // --- Wrong joins: something ridiculous, then everything is free again ------------------------------

  private async wrongJoin(from: ItemView, left: ItemView, right: ItemView): Promise<void> {
    this.wrongs++;
    session.note('slips');
    const name = gagFor(left.picture, right.picture, this.gagLog.length);
    this.gag = name;
    this.gagLog.push(name);
    left.locked = right.locked = true;
    this.lift([left, right], true);

    // Two wrong joins on the same picture: its mate glows softly.
    from.wrongs++;
    if (glowsAfter(from.wrongs, this.setbacks)) {
      const mate = this.items.find((i) => i.pair === from.pair && i.side !== from.side && !i.joined);
      if (mate) this.setGlow(mate, true);
    }

    this.catDoubts++;
    this.cat.doubt(DOUBT_MS);

    const rope: Strand = { from: left, to: right, tone: DRAG_ROPE, sag: 0, wobble: 0, arrow: false, over: false, grow: 1, alpha: 1, phase: 0 };
    this.strands.push(rope);
    switch (name) {
      case 'noodle':
        await this.noodle(left, right, rope);
        break;
      case 'hat':
        await this.hat(left, right, rope);
        break;
      case 'boing':
        await this.boing(left, right, rope);
        break;
      case 'swap':
        await this.swap(left, right, rope);
        break;
    }
    if (!this.alive) return;
    // Everything back where it was, free.
    this.removeStrand(rope);
    for (const item of [left, right]) {
      this.tweens.killTweensOf([item.root, item.image]);
      item.root.setPosition(item.home.x, item.home.y).setScale(1).setAngle(0).setAlpha(1);
      item.image.setAlpha(1).setAngle(0);
      item.image.setScale(PICTURE_BOX / Math.max(item.image.width, item.image.height));
      item.locked = false;
    }
    this.lift([left, right], false);
    this.gag = null;
  }

  /** The rope turns into a wobbly noodle and both pictures spin. */
  private async noodle(left: ItemView, right: ItemView, rope: Strand): Promise<void> {
    sounds.boing();
    rope.tone = { main: toNumber(P.cream), edge: toNumber(P.yellowLine), light: 0xffffff };
    rope.wobble = 46;
    rope.sag = 0;
    this.tweens.add({ targets: rope, wobble: 4, duration: 1500, ease: 'Sine.out' });
    this.tweens.add({ targets: [left.root, right.root], angle: 720, duration: 1400, ease: 'Cubic.inOut' });
    await this.wait(1600);
    if (!this.alive) return;
    await this.tween({ targets: rope, alpha: 0, duration: 180 });
  }

  /** One wears the other as a hat: the left picture hops onto the right one's head and sits there for a moment. */
  private async hat(left: ItemView, right: ItemView, rope: Strand): Promise<void> {
    this.removeStrand(rope);
    sounds.pop();
    const worn = this.add
      .image(left.root.x, left.root.y, left.image.texture.key)
      .setScale(left.image.scale)
      .setDepth(LIFTED_DEPTH + 5);
    left.image.setAlpha(0.18);
    const top = { x: right.home.x, y: right.home.y - TILE * 0.5 - 26 };
    await this.hop(worn, top, 520, 170);
    if (!this.alive) {
      worn.destroy();
      return;
    }
    sounds.boing();
    this.tweens.add({ targets: worn, scale: worn.scale * 0.62, angle: 16, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: right.root, scaleY: 0.9, scaleX: 1.05, duration: 140, yoyo: true });
    this.tweens.add({ targets: worn, angle: { from: 8, to: 24 }, duration: 160, yoyo: true, repeat: 3 });
    await this.wait(950);
    if (this.alive) await this.hop(worn, left.home, 460, 120);
    worn.destroy();
    left.image.setAlpha(1);
  }

  /** The two pictures rush at each other, bump in the middle and bounce back. */
  private async boing(left: ItemView, right: ItemView, rope: Strand): Promise<void> {
    const mid = { x: (left.home.x + right.home.x) / 2, y: (left.home.y + right.home.y) / 2 };
    await Promise.all([
      this.tween({ targets: left.root, x: mid.x - TILE * 0.52, y: mid.y, duration: 360, ease: 'Quad.in' }),
      this.tween({ targets: right.root, x: mid.x + TILE * 0.52, y: mid.y, duration: 360, ease: 'Quad.in' }),
    ]);
    if (!this.alive) return;
    this.removeStrand(rope);
    sounds.boing();
    this.sparks.explode(8, mid.x, mid.y);
    this.tweens.add({ targets: left.root, scaleX: 0.78, scaleY: 1.14, angle: -22, duration: 120, yoyo: true });
    this.tweens.add({ targets: right.root, scaleX: 0.78, scaleY: 1.14, angle: 22, duration: 120, yoyo: true });
    await Promise.all([
      this.tween({ targets: left.root, x: left.home.x, y: left.home.y, duration: 1000, ease: 'Elastic.out' }),
      this.tween({ targets: right.root, x: right.home.x, y: right.home.y, duration: 1000, ease: 'Elastic.out' }),
    ]);
  }

  /** They trade places (one over, one under), get dizzy and trade back. */
  private async swap(left: ItemView, right: ItemView, rope: Strand): Promise<void> {
    this.removeStrand(rope);
    sounds.pop();
    await Promise.all([this.hop(left.root, right.home, 520, 110), this.hop(right.root, left.home, 520, -110)]);
    if (!this.alive) return;
    sounds.boing();
    await Promise.all([
      this.tween({ targets: [left.root, right.root], angle: { from: -14, to: 14 }, duration: 130, yoyo: true, repeat: 2 }),
      this.wait(520),
    ]);
    if (!this.alive) return;
    left.root.setAngle(0);
    right.root.setAngle(0);
    await Promise.all([this.hop(left.root, left.home, 520, 110), this.hop(right.root, right.home, 520, -110)]);
  }

  // --- Hints and the voice ----------------------------------------------------------------------

  /** Turns the soft light behind a picture on or off. */
  private setGlow(item: ItemView, on: boolean): void {
    if (item.glow === on) return;
    item.glow = on;
    item.glowTween?.remove();
    item.glowTween = null;
    item.glowRing.setVisible(on).setAlpha(0.3);
    if (on) item.glowTween = this.tweens.add({ targets: item.glowRing, alpha: 0.75, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** The side the voice moves: the other column from the held or chosen picture (the right one if nothing is held). */
  private voiceSide(): Side {
    const held = this.drag?.from ?? this.chosen;
    return held ? (held.side === 'a' ? 'b' : 'a') : 'b';
  }

  /** The free pictures the voice moves now. */
  private voiceItems(): ItemView[] {
    if (!this.ready || this.phase !== 'play') return [];
    const side = this.voiceSide();
    return this.items.filter((i) => i.side === side && !i.joined && !i.locked);
  }

  /** A restful moment for Tato to show the voice: no finger on a picture, no gag, no join, no prize. */
  private calm(): boolean {
    if (!this.canTouch() || this.time.now < this.restAt) return false;
    if (this.drag || this.chosen || this.gag !== null || this.joins >= this.pairs.length) return false;
    return this.items.length > 0 && this.items.every((i) => !i.locked);
  }

  /** Where Tato's mouth is: his head, a little to the right. */
  private mouthAt(): Point {
    const head = this.cat.headPosition;
    return { x: head.x + 60, y: head.y + 14 };
  }

  /** Where the voice moves things, for the waves of "I hear you": beside the column that wiggles. null when nothing moves. */
  private effectAt(): Point | null {
    const free = this.voiceItems();
    if (!free.length) return null;
    const y = free.reduce((sum, i) => sum + i.home.y, 0) / free.length;
    return { x: free[0]!.home.x + TILE / 2 + 24, y: y - 40 };
  }

  /** While the child makes a sound the free pictures of the other column wiggle (those of the right one if nothing is held). `real` is false for a show of Tato. */
  private wiggleColumn(real: boolean): void {
    const free = this.voiceItems();
    if (!free.length) return;
    if (real) this.wiggles++;
    free.forEach((item, n) => {
      this.tweens.add({ targets: item.root, angle: { from: -7, to: 7 }, duration: 110, yoyo: true, repeat: 3, delay: n * 40, onComplete: () => item.root.setAngle(0) });
    });
  }

  // --- Drawing the ropes -------------------------------------------------------------------------

  private drawStrands(time: number): void {
    this.under.clear();
    this.over.clear();
    for (const s of this.strands) {
      const g = s.over ? this.over : this.under;
      const a = anchor(s.from, s.to);
      const full = anchor(s.to, s.from);
      const b = { x: a.x + (full.x - a.x) * s.grow, y: a.y + (full.y - a.y) * s.grow };
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      if (length < 2) continue;
      const nx = -dy / length;
      const ny = dx / length;
      const points: Phaser.Math.Vector2[] = [];
      const steps = 30;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bend = (s.sag + s.wobble * Math.sin(t * Math.PI * 3.2 + time * 0.011 + s.phase)) * Math.sin(Math.PI * t);
        points.push(new Phaser.Math.Vector2(a.x + dx * t + nx * bend, a.y + dy * t + ny * bend));
      }
      g.lineStyle(28, s.tone.edge, s.alpha).strokePoints(points, false);
      g.lineStyle(17, s.tone.main, s.alpha).strokePoints(points, false);
      g.lineStyle(4, s.tone.light, s.alpha * 0.7).strokePoints(points.map((p) => new Phaser.Math.Vector2(p.x + nx * -4, p.y + ny * -4)), false);
      g.fillStyle(s.tone.edge, s.alpha).fillCircle(a.x, a.y, 15);
      g.fillStyle(s.tone.main, s.alpha).fillCircle(a.x, a.y, 9);
      const tip = points[steps]!;
      const before = points[steps - 3]!;
      const ex = tip.x - before.x;
      const ey = tip.y - before.y;
      const el = Math.hypot(ex, ey) || 1;
      const ux = ex / el;
      const uy = ey / el;
      if (s.arrow) {
        const triangle = (size: number): [number, number, number, number, number, number] => [
          tip.x + ux * (size + 6),
          tip.y + uy * (size + 6),
          tip.x - ux * 12 - uy * size,
          tip.y - uy * 12 + ux * size,
          tip.x - ux * 12 + uy * size,
          tip.y - uy * 12 - ux * size,
        ];
        g.fillStyle(s.tone.edge, s.alpha).fillTriangle(...triangle(38));
        g.fillStyle(s.tone.main, s.alpha).fillTriangle(...triangle(28));
      } else {
        g.fillStyle(s.tone.edge, s.alpha).fillCircle(tip.x, tip.y, 15);
        g.fillStyle(s.tone.main, s.alpha).fillCircle(tip.x, tip.y, 9);
      }
    }
  }

  // --- Every frame --------------------------------------------------------------------------------

  update(time: number, delta: number): void {
    if (!this.ready) return;
    this.cat.tick(delta);
    this.drawStrands(time);
  }
}
