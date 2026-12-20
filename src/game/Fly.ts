// "Tato flies" (D-50): a side-scrolling flight with the cat. The world scrolls by
// itself, Tato hangs at one place on the screen, and every tap anywhere is a flap
// that lifts him; gravity pulls him down gently. He flies through gaps between
// things that stand below (trees, a lighthouse, sunflowers, rock pillars, banks of
// cloud) and above (rain clouds, kites, vines), picks up stars and fish on the way
// and reaches a goal (a rainbow, a cloud castle, a rooftop with a flag), then a
// prize and the next level.
//
// A bump (D-34) depends on the adult's setting: 'none' passes through blinking,
// 'gentle' (the default) spins him, and the second since the last checkpoint sends
// him back to it, 'normal' sends him back at once; the ground is a bump too, so
// doing nothing does not carry him along. Sent back, he waits still for a touch.
// Nothing collected is lost, there are no lives and no score on screen.
//
// Birds, hot-air balloons and party balloons get in the way: touching one takes it
// away (a touch there is not a flap). In the later levels the wind blows up or down
// in some stretches of open air. The voice (D-35) is an extra: while it lasts
// Tato is held up and rises slowly; a short burst is a flap.
//
// The rules live in src/game/fly/run.ts (no Phaser); this file draws them and
// plays the sounds of what happened (the events the run leaves).

import * as Phaser from 'phaser';
import {
  GROUND_STRIP_HEIGHT,
  GROUND_SURFACE,
  SKY_COLORS,
  paintGroundStrip,
  paintHillStrip,
  type StripSky,
} from '../art/fly';
import { DAY_SKY, type BackgroundSpec } from '../art/paint';
import { voice } from '../audio/voice';
import {
  COLUMNS,
  CEILING_Y,
  GROUND_Y,
  HAZARDS,
  PARTY_KEYS,
  TAIL_MAX,
  TATO_X,
  buildLevel,
  gateEdges,
  hazardAt,
  hazardPos,
  type ColumnSpec,
  type Gate,
  type HazardKind,
  type Item,
  type Level,
  type SkyKind,
} from '../content/fly';
import { readSettings, type Setbacks } from '../data/settings';
import { paintedBackground } from './backdrop';
import { Flyer } from './fly/Flyer';
import { PALETTE as P, toNumber } from './colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE, mountCommon } from './common';
import { Run, type FlyEvent, type FlyPhase } from './fly/run';
import { flySounds } from './fly/sounds';
import { givePrize } from './prize';
import { CENTER_X, HEIGHT, OVERSCAN, WIDTH, vibrate } from './screen';
import { SHOW_MS, VoiceShow } from './voiceShow';

/** Tato is drawn this big; his hit circle (HIT_RADIUS in the content) is much smaller. */
const CAT_SCALE = 0.4;
/** How far past the screen a thing is made and dropped, px (wider screens show more). */
const MARGIN_RIGHT = 600;
const MARGIN_LEFT = 520;
/** Seconds without a tap before the hand hints at tapping. */
const HINT_AFTER = 4;
/** How many frames of Tato's path the tail follows, and the gap between one thing of the tail and the next. */
const TRAIL = 240;
const TAIL_GAP = 7;

/**
 * How high Tato's drawing rises in a show, px. Only the drawing: the run's body (the hit circle,
 * the flaps, the voice counters) is not touched, so a show can never bump or count as a voice.
 */
const SHOW_LIFT = 110;
/** A show starts only if no gate, bird or balloon is nearer than this many seconds of flight. */
const SHOW_CLEAR_SECONDS = 2.4;

const PARALLAX = { far: 0.06, near: 0.16, clouds: 0.1 };

const SKY_SPECS: Record<SkyKind, BackgroundSpec> = {
  day: {
    key: 'bg-fly-day',
    sky: DAY_SKY,
    skyEnd: HEIGHT,
    glows: [{ x: 1500, y: 230, r: 560, color: P.sunGlow, alpha: 0.85 }, { x: 380, y: 780, r: 620, squash: 0.55, color: '#ffffff', alpha: 0.3 }],
    washes: [{ seed: 41, count: 8, area: [-300, 0, 2500, 1200], color: '#ffffff', alpha: 0.18, radius: [200, 380] }],
    paint: (ctx) => {
      ctx.fillStyle = P.sun;
      ctx.beginPath();
      ctx.arc(1500, 230, 74, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  dusk: {
    key: 'bg-fly-dusk',
    sky: ['#8f88c6', '#c7b7dd', '#eed9d6'],
    skyEnd: HEIGHT,
    glows: [{ x: 420, y: 760, r: 700, squash: 0.6, color: '#fde9cf', alpha: 0.7 }],
    washes: [{ seed: 43, count: 8, area: [-300, 0, 2500, 1200], color: '#ffffff', alpha: 0.14, radius: [200, 380] }],
  },
  mint: {
    key: 'bg-fly-mint',
    sky: ['#8fd0c8', '#cfeae0', '#f1f0d8'],
    skyEnd: HEIGHT,
    glows: [{ x: 1380, y: 260, r: 520, color: P.sunGlow, alpha: 0.7 }],
    washes: [{ seed: 47, count: 8, area: [-300, 0, 2500, 1200], color: '#ffffff', alpha: 0.18, radius: [200, 380] }],
  },
};

/** What is drawn for a gate: its two columns (a shaft and a cap each). */
interface GateView {
  gate: Gate;
  bottomShaft: Phaser.GameObjects.TileSprite;
  bottomCap: Phaser.GameObjects.Image;
  topShaft: Phaser.GameObjects.TileSprite;
  topCap: Phaser.GameObjects.Image;
  drops: Phaser.GameObjects.Image[];
}

interface HazardView {
  index: number;
  image: Phaser.GameObjects.Image;
}

interface ItemView {
  item: Item;
  image: Phaser.GameObjects.Image;
}

interface TailThing {
  image: Phaser.GameObjects.Image;
  pop: number;
}

export class Fly extends Phaser.Scene {
  // --- For the tests -------------------------------------------------------------------
  levelIndex = 0;
  level!: Level;
  run!: Run;
  cat!: Flyer;
  /** Times the hand hinted at tapping, since entering the scene. */
  hints = 0;
  /** Levels finished since entering the scene. */
  completed = 0;
  /** The prize is showing. */
  prizing = false;
  /** Tato shows what the voice does (D-57): he sings and rises a little, as a voice would make him. */
  show!: VoiceShow;

  private setbacks: Setbacks = 'gentle';
  private time0 = 0;
  private gateViews = new Map<number, GateView>();
  private hazardViews = new Map<number, HazardView>();
  private itemViews = new Map<number, ItemView>();
  private rings: Phaser.GameObjects.Image[] = [];
  private goalImage?: Phaser.GameObjects.Image;
  private scenery: Phaser.GameObjects.GameObject[] = [];
  private skyKind: SkyKind | null = null;
  private farHills?: Phaser.GameObjects.TileSprite;
  private nearHills?: Phaser.GameObjects.TileSprite;
  private ground?: Phaser.GameObjects.TileSprite;
  private farClouds: Array<{ image: Phaser.GameObjects.Image; base: number }> = [];
  private layer!: Phaser.GameObjects.Container;
  private air!: Phaser.GameObjects.Container;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hand!: Phaser.GameObjects.Image;
  private trail: Array<{ x: number; y: number }> = [];
  private tail: TailThing[] = [];
  private spin = 0;
  private spinTween?: Phaser.Tweens.Tween;
  private hintTween?: Phaser.Tweens.Tween;
  private flapPulse = 0;
  private waitedFor = 0;
  private nextStreak = 0;
  private nextGust = 0;
  private lastVoice = false;
  /** When (time0) the pretended voice of the show began, and how high Tato's drawing is raised by it now. */
  private showFrom = 0;
  private showLift = 0;
  private ending = false;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super('Fly');
  }

  create(): void {
    mountCommon(this);
    this.setbacks = readSettings().setbacks;
    this.levelIndex = 0;
    this.completed = 0;
    this.hints = 0;
    this.prizing = false;
    this.ending = false;
    this.time0 = 0;
    this.gateViews = new Map();
    this.hazardViews = new Map();
    this.itemViews = new Map();
    this.rings = [];
    this.scenery = [];
    this.skyKind = null;
    this.farClouds = [];
    this.tail = [];
    this.trail = [];
    this.spin = 0;
    this.nextGust = 0;

    this.layer = this.add.container(0, 0).setDepth(10);
    this.air = this.add.container(0, 0).setDepth(40);
    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 140, max: 480 },
        lifespan: 700,
        gravityY: 360,
        scale: { start: 0.8, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(60);

    this.cat = new Flyer(this, TATO_X, 600).setDepth(20).setScale(CAT_SCALE);

    this.hand = this.add.image(TATO_X + 300, 760, 'fly-hand').setDepth(50).setAlpha(0).setScale(0.9);
    this.tweens.add({ targets: this.hand, y: this.hand.y - 26, scale: 1.02, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.startLevel(0);

    this.show = new VoiceShow(this, {
      game: 'Fly',
      calm: () => this.calmForShow(),
      mouth: () => this.mouthPoint(),
      effectAt: () => this.mouthPoint(),
      // The same look as a flap with the voice: the cape flutters and he rises a little. The run is not told.
      demo: () => {
        this.showFrom = this.time0;
        this.flapPulse = 1;
        this.burst(this.run.tatoX, this.cat.y, 4);
      },
      openMouth: (ms) => this.cat.mouth(ms),
      waves: { layer: this.air, scale: 1.7 },
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.unsubscribers = [
      voice.on('voiceStart', () => this.onVoiceStart()),
      voice.on('voiceEnd', () => this.cat.mouth(0)),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribers.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    });
  }

  // --- The show of the voice (D-57) -----------------------------------------------------------------

  /** Where Tato's mouth is on the screen now. */
  private mouthPoint(): { x: number; y: number } {
    return { x: this.cat.x + 112, y: this.cat.y - 2 };
  }

  /**
   * A show may start while Tato waits for the first touch (nothing moves, nothing can hurt), or in
   * open air: no gate, bird or balloon within SHOW_CLEAR_SECONDS ahead, the goal not near, Tato not
   * blinking from a bump and not too high for his drawing to rise. His drawing rises, his body does
   * not: the hit circle stays where it is, so even a mistake here could not bump him.
   */
  private calmForShow(): boolean {
    const r = this.run;
    if (this.ending || this.prizing || this.data.get('leaving')) return false;
    if (r.phase === 'ready') return true;
    if (r.phase !== 'fly' || r.immune || r.body.y < 330) return false;
    const reach = this.level.speed * SHOW_CLEAR_SECONDS;
    const wx = r.distance + r.tatoX;
    if (this.level.gates.some((g) => g.x + 230 > wx && g.x - wx < reach)) return false;
    if (this.level.stopDistance - r.distance < reach) return false;
    return this.hazardPoints.every((h) => h.gone || h.x < r.tatoX - 250 || h.x > r.tatoX + reach + 250);
  }

  // --- For the tests -----------------------------------------------------------------------------

  get phase(): FlyPhase {
    return this.run.phase;
  }

  /** Where the next gap is on the screen: the middle of the gap, how wide it is and how far ahead. */
  get nextGap(): { x: number; y: number; gap: number } | null {
    const wx = this.run.distance + this.run.tatoX;
    const gate = this.level.gates.find((g) => g.x + 230 > wx);
    if (!gate) return null;
    const e = gateEdges(gate, this.run.clock);
    return { x: gate.x - this.run.distance, y: (e.top + e.bottom) / 2, gap: e.bottom - e.top };
  }

  /** The birds and balloons in the air, where they are on the screen. */
  get hazardPoints(): Array<{ kind: string; x: number; y: number; gone: boolean }> {
    return this.level.hazards.map((h, i) => {
      const p = hazardPos(h, this.run.distance, this.run.clock);
      return { kind: h.kind, x: p.x - this.run.distance, y: p.y, gone: this.run.gone.has(i) };
    });
  }

  /** A plain copy of what the tests read. */
  get state(): Record<string, unknown> {
    const r = this.run;
    return {
      level: this.levelIndex,
      phase: r.phase,
      y: r.body.y,
      vy: r.body.vy,
      ox: r.body.ox,
      distance: r.distance,
      stop: this.level.stopDistance,
      speed: this.level.speed,
      taps: r.taps,
      voiceFlaps: r.voiceFlaps,
      showLift: this.showLift,
      bumps: r.bumps,
      totalBumps: r.totalBumps,
      rewinds: r.rewinds,
      checkpoint: r.checkpoint,
      checkpoints: this.level.checkpoints.length,
      stars: r.stars,
      fish: r.fish,
      collected: r.collected.size,
      popped: r.gone.size,
      winds: this.level.winds,
      immune: r.immune,
      completed: this.completed,
      hints: this.hints,
      prizing: this.prizing,
      gap: this.nextGap,
      hazards: this.hazardPoints,
      sky: this.level.sky,
      goal: this.level.goal,
      setbacks: this.setbacks,
    };
  }

  /** For the tests: moves the world on to a distance, as if it had been flown. */
  skipTo(distance: number, y?: number): void {
    this.run.distance = distance;
    if (y !== undefined) this.run.body.y = y;
    if (this.run.phase === 'ready') this.run.tap(0);
    this.run.body.vy = 0;
  }

  // --- Building a level ---------------------------------------------------------------------------------

  private startLevel(index: number): void {
    this.levelIndex = index;
    this.level = buildLevel(index);
    this.run = new Run(this.level, this.setbacks);
    this.ending = false;
    this.prizing = false;
    this.clearViews();
    this.buildScenery(this.level.sky);
    this.buildLevelObjects();
    this.clearTail();
    this.trail = [];
    this.waitedFor = 0;
    this.hintTween?.stop();
    this.hand.setAlpha(0);
    this.spin = 0;
    this.spinTween?.stop();
  }

  private clearViews(): void {
    for (const v of this.gateViews.values()) this.destroyGate(v);
    for (const v of this.hazardViews.values()) v.image.destroy();
    for (const v of this.itemViews.values()) v.image.destroy();
    this.gateViews.clear();
    this.hazardViews.clear();
    this.itemViews.clear();
    this.rings.forEach((r) => r.destroy());
    this.rings = [];
    this.goalImage?.destroy();
    this.goalImage = undefined;
  }

  private destroyGate(v: GateView): void {
    v.bottomShaft.destroy();
    v.bottomCap.destroy();
    v.topShaft.destroy();
    v.topCap.destroy();
    v.drops.forEach((d) => d.destroy());
  }

  private buildLevelObjects(): void {
    this.rings = this.level.checkpoints.map(() => this.add.image(-999, 0, 'fly-ring').setDepth(9));
    const key = `fly-goal-${this.level.goal}`;
    this.goalImage = this.add.image(-9999, 0, key).setOrigin(0.5, 1).setDepth(8);
  }

  /** The sky, the hills, the far clouds and the ground for a kind of sky (kept if the level has the same one). */
  private buildScenery(sky: SkyKind): void {
    if (this.skyKind === sky) return;
    this.scenery.forEach((o) => o.destroy());
    this.scenery = [];
    this.farClouds = [];
    this.skyKind = sky;
    const colors = SKY_COLORS[sky as StripSky];
    const make = (key: string, paint: () => HTMLCanvasElement): string => {
      if (!this.textures.exists(key)) this.textures.addCanvas(key, paint());
      return key;
    };
    const bg = paintedBackground(this, SKY_SPECS[sky]);
    this.scenery.push(bg);
    const wide = WIDTH + OVERSCAN * 2;
    const farKey = make(`fly-hills-far-${sky}`, () => paintHillStrip(colors.far, colors.near, 430, 120, 3));
    const nearKey = make(`fly-hills-near-${sky}`, () => paintHillStrip(colors.near, colors.grass[0], 360, 90, 8));
    const groundKey = make(`fly-ground-${sky}`, () => paintGroundStrip(sky as StripSky));
    this.farHills = this.add.tileSprite(CENTER_X, GROUND_Y + 60, wide, 430, farKey).setOrigin(0.5, 1).setDepth(-600);
    this.nearHills = this.add.tileSprite(CENTER_X, GROUND_Y + 60, wide, 360, nearKey).setOrigin(0.5, 1).setDepth(-500);
    const top = GROUND_Y - GROUND_SURFACE;
    this.ground = this.add.tileSprite(CENTER_X, top, wide, GROUND_STRIP_HEIGHT, groundKey).setOrigin(0.5, 0).setDepth(30);
    const soil = this.add.rectangle(CENTER_X, top + GROUND_STRIP_HEIGHT - 2, wide, 1400, toNumber(colors.shade)).setOrigin(0.5, 0).setDepth(30);
    this.scenery.push(this.farHills, this.nearHills, this.ground, soil);
    const spots: Array<[number, number, number]> = [[200, 190, 0.7], [900, 330, 0.55], [1500, 150, 0.8], [2300, 420, 0.6], [2900, 240, 0.75], [3300, 520, 0.5]];
    for (const [x, y, k] of spots) {
      const image = this.add.image(x, y, 'fly-farcloud').setDepth(-450).setScale(k).setAlpha(0.7);
      this.farClouds.push({ image, base: x });
      this.scenery.push(image);
    }
  }

  // --- Touches and the voice ---------------------------------------------------------------------------------

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.data.get('leaving')) return;
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    // A touch on a bird or a balloon takes it away, and is not a flap.
    const r = this.run;
    if (r.phase === 'fly' || r.phase === 'ready') {
      const touched = hazardAt(this.level, r.distance, r.clock, x, y, r.gone);
      if (touched >= 0) {
        r.pop(touched);
        return;
      }
    }
    r.tap();
  }

  private onVoiceStart(): void {
    this.run.voiceBurst();
    this.burst(this.run.tatoX, this.run.body.y, 4);
  }

  // --- Every frame ----------------------------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (!this.cat?.active) return;
    const dt = Math.min(delta, 100) / 1000;
    this.time0 += dt;
    this.cat.tick(delta);
    const speaking = voice.speaking && (this.run.phase === 'fly' || this.run.phase === 'ready');
    this.run.step(dt, speaking && this.run.phase === 'fly');
    for (const e of this.run.drain()) this.onEvent(e);
    if (speaking) this.cat.mouth(140);
    // The sparkles and wind streaks of the voice are also drawn for the pretended voice of a show.
    this.lastVoice = speaking || this.show.pretending;

    if (this.run.phase === 'ready') {
      this.waitedFor += dt;
      if (this.waitedFor > HINT_AFTER && this.hand.alpha === 0 && !this.prizing) {
        this.hints++;
        this.hintTween = this.tweens.add({ targets: this.hand, alpha: 0.95, duration: 300 });
      }
    }
    this.draw(dt);
  }

  private onEvent(e: FlyEvent): void {
    const r = this.run;
    switch (e.type) {
      case 'start':
        this.waitedFor = 0;
        this.hintTween?.stop();
        this.hand.setAlpha(0);
        break;
      case 'flap':
        this.flapPulse = 1;
        flySounds.flap();
        this.puffs(r.tatoX - 60, r.body.y + 34, 3);
        break;
      case 'bump':
        this.cat.show('surprised', 700);
        this.onBump(e.outcome, e.what);
        break;
      case 'ground':
        flySounds.spring();
        vibrate(10);
        this.puffs(r.tatoX, GROUND_Y - 10, 4, true);
        break;
      case 'ceiling':
        flySounds.spring();
        this.puffs(r.tatoX, CEILING_Y - 40, 4);
        break;
      case 'collect':
        this.onCollect(e.item);
        break;
      case 'pop':
        this.onPop(e.index, e.kind);
        break;
      case 'checkpoint':
        flySounds.bell();
        vibrate([20, 30, 20]);
        this.rings[e.index]?.setTexture('fly-ring-lit');
        this.burst(this.level.checkpoints[e.index]!.x - r.distance, this.level.checkpoints[e.index]!.y, 14);
        break;
      case 'swirl':
        flySounds.swirl();
        this.spinBy(1080, 900);
        break;
      case 'respawn':
        // He waits still; the hand comes soon, to say that a touch sets him going.
        this.waitedFor = HINT_AFTER - 1.2;
        this.burst(r.tatoX, r.body.y, 8);
        break;
      case 'goal':
        break;
      case 'won':
        this.celebrate();
        break;
    }
  }

  private onBump(outcome: 'pass' | 'spin' | 'rewind', what: 'gate' | 'hazard' | 'ground'): void {
    vibrate(outcome === 'pass' ? 15 : 30);
    if (outcome === 'pass') flySounds.pop();
    else flySounds.boing();
    if (outcome === 'spin') this.spinBy(360, 650);
    this.puffs(this.run.tatoX, this.run.body.y, 5);
    if (what !== 'ground') this.burst(this.run.tatoX + 30, this.run.body.y, 5);
  }

  /** A touched bird flies off, a hot-air balloon goes up and away, a party balloon pops. */
  private onPop(index: number, kind: HazardKind): void {
    const view = this.hazardViews.get(index);
    this.hazardViews.delete(index);
    vibrate(12);
    flySounds.pop();
    if (!view) return;
    const { image } = view;
    this.burst(image.x, image.y, kind === 'party' ? 10 : 5);
    this.puffs(image.x, image.y, 4);
    if (kind === 'party') {
      this.tweens.add({ targets: image, scale: 1.5, alpha: 0, duration: 140, ease: 'Quad.out', onComplete: () => image.destroy() });
    } else {
      const far = kind === 'bird' ? { x: image.x + 500, y: image.y - 700, angle: -25 } : { x: image.x + 120, y: image.y - 1300, angle: 8 };
      this.tweens.add({ targets: image, ...far, alpha: 0.2, duration: kind === 'bird' ? 650 : 1100, ease: 'Quad.in', onComplete: () => image.destroy() });
    }
  }

  private onCollect(item: Item): void {
    const view = this.itemViews.get(item.id);
    if (view) {
      this.itemViews.delete(item.id);
      this.tweens.add({ targets: view.image, scale: view.image.scale * 1.6, alpha: 0, duration: 220, onComplete: () => view.image.destroy() });
    }
    const count = this.run.stars + this.run.fish;
    if (item.kind === 'star') flySounds.star(this.tail.length);
    else flySounds.fish();
    vibrate(8);
    this.burst(item.x - this.run.distance, item.y, item.bonus ? 8 : 4);
    if (this.tail.length < TAIL_MAX && count > 0) {
      const image = this.add
        .image(this.run.tatoX, this.run.body.y, item.kind === 'star' ? 'fly-star' : 'fly-fish')
        .setDepth(18)
        .setScale(0.1);
      this.tail.push({ image, pop: 0 });
    }
  }

  /** Tato turns round once or more (a bump, a swirl, a celebration). */
  private spinBy(degrees: number, ms: number): void {
    this.spinTween?.stop();
    this.spin = 0;
    const counter = { v: 0 };
    this.spinTween = this.tweens.add({
      targets: counter,
      v: degrees,
      duration: ms,
      ease: 'Sine.inOut',
      onUpdate: () => (this.spin = counter.v),
      onComplete: () => (this.spin = 0),
    });
  }

  /** The goal is reached: sparkles, chimes, a turn in the air, and the prize. */
  private celebrate(): void {
    if (this.ending) return;
    this.ending = true;
    flySounds.chimes();
    vibrate([40, 60, 40]);
    this.spinBy(720, 1100);
    const r = this.run;
    this.burst(r.tatoX, r.body.y, 26);
    // What he collected jumps up and bursts.
    this.tail.forEach((t, i) =>
      this.tweens.add({
        targets: t.image,
        y: t.image.y - 120 - i * 8,
        scale: 0.9,
        duration: 500,
        delay: i * 40,
        ease: 'Back.out',
        onComplete: () => this.burst(t.image.x, t.image.y, 3),
      }),
    );
    this.time.delayedCall(1500, () => {
      this.prizing = true;
      givePrize(this, () => this.nextLevel());
    });
  }

  private nextLevel(): void {
    this.completed++;
    const camera = this.cameras.main;
    camera.fadeOut(260, 255, 246, 229);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.startLevel(this.levelIndex + 1);
      camera.fadeIn(300, 255, 246, 229);
    });
  }

  // --- Drawing ---------------------------------------------------------------------------------------------------------

  private draw(dt: number): void {
    const r = this.run;
    const d = r.distance;
    const t = this.time0;

    this.farHills!.tilePositionX = d * PARALLAX.far;
    this.nearHills!.tilePositionX = d * PARALLAX.near;
    this.ground!.tilePositionX = d;
    for (const c of this.farClouds) {
      const span = 4200;
      c.image.setX((((c.base - d * PARALLAX.clouds) % span) + span) % span - 900);
    }

    this.drawGates();
    this.drawHazards(t);
    this.drawItems(t);
    this.drawRingsAndGoal();
    this.drawTato(dt, t);
    this.drawTail(t);
    this.drawAir(t);
    this.drawWind(t);
  }

  private onScreen(sx: number): boolean {
    return sx > -MARGIN_LEFT && sx < WIDTH + MARGIN_RIGHT;
  }

  private makeGate(g: Gate): GateView {
    const low: ColumnSpec = COLUMNS[g.bottom];
    const high: ColumnSpec = COLUMNS[g.top];
    const bottomShaft = this.add.tileSprite(0, 0, low.shaftW, 100, low.shaft).setOrigin(0.5, 0);
    const bottomCap = this.add.image(0, 0, low.cap).setOrigin(0.5, 0);
    const topShaft = this.add.tileSprite(0, 0, high.shaftW, 100, high.shaft).setOrigin(0.5, 1);
    const topCap = this.add.image(0, 0, high.cap).setOrigin(0.5, 1);
    const drops = g.top === 'raincloud' ? [0, 1, 2].map(() => this.add.image(0, 0, 'fly-drop').setAlpha(0)) : [];
    this.layer.add([bottomShaft, bottomCap, topShaft, topCap, ...drops]);
    return { gate: g, bottomShaft, bottomCap, topShaft, topCap, drops };
  }

  private drawGates(): void {
    const r = this.run;
    this.level.gates.forEach((g, i) => {
      const sx = g.x - r.distance;
      let view = this.gateViews.get(i);
      if (!this.onScreen(sx)) {
        if (view) {
          this.destroyGate(view);
          this.gateViews.delete(i);
        }
        return;
      }
      view ??= this.makeGate(g);
      this.gateViews.set(i, view);
      const e = gateEdges(g, r.clock);
      const low = COLUMNS[g.bottom];
      const high = COLUMNS[g.top];
      view.bottomCap.setPosition(sx, e.bottom);
      const shaftTop = e.bottom + low.capH - 10;
      view.bottomShaft.setPosition(sx, shaftTop).setSize(low.shaftW, Math.max(10, GROUND_Y + 260 - shaftTop));
      view.topCap.setPosition(sx, e.top);
      const shaftBottom = e.top - high.capH + 10;
      view.topShaft.setPosition(sx, shaftBottom).setSize(high.shaftW, Math.max(10, shaftBottom + 700));
      view.drops.forEach((drop, k) => {
        const cycle = ((this.time0 * 0.9 + k / view.drops.length) % 1);
        drop.setPosition(sx + (k - 1) * 90, e.top + 6 + cycle * 130).setAlpha(Math.sin(cycle * Math.PI) * 0.85);
      });
    });
  }

  private drawHazards(t: number): void {
    const r = this.run;
    this.level.hazards.forEach((h, i) => {
      const p = hazardPos(h, r.distance, r.clock);
      const sx = p.x - r.distance;
      let view = this.hazardViews.get(i);
      if (r.gone.has(i)) return;
      if (!this.onScreen(sx)) {
        if (view) {
          view.image.destroy();
          this.hazardViews.delete(i);
        }
        return;
      }
      const spec = HAZARDS[h.kind];
      if (!view) {
        const key = h.kind === 'bird' ? 'fly-bird-a' : h.kind === 'party' ? PARTY_KEYS[i % PARTY_KEYS.length]! : spec.key;
        const image = this.add.image(0, 0, key).setOrigin(spec.centerX / spec.width, spec.centerY / spec.height);
        this.layer.add(image);
        view = { index: i, image };
        this.hazardViews.set(i, view);
      }
      view.image.setPosition(sx, p.y);
      if (h.kind === 'bird') view.image.setTexture(Math.floor(t * 7 + i) % 2 === 0 ? 'fly-bird-a' : 'fly-bird-b');
      else view.image.setAngle(Math.sin((r.clock / h.period + h.phase) * Math.PI * 2) * (h.kind === 'party' ? 9 : 5));
    });
  }

  private drawItems(t: number): void {
    const r = this.run;
    for (const item of this.level.items) {
      const sx = item.x - r.distance;
      let view = this.itemViews.get(item.id);
      if (r.collected.has(item.id) || !this.onScreen(sx)) {
        if (view && !r.collected.has(item.id)) {
          view.image.destroy();
          this.itemViews.delete(item.id);
        }
        continue;
      }
      if (!view) {
        const image = this.add.image(0, 0, item.kind === 'star' ? 'fly-star' : 'fly-fish').setScale(item.kind === 'star' ? 0.9 : 0.85);
        this.layer.add(image);
        view = { item, image };
        this.itemViews.set(item.id, view);
      }
      view.image.setPosition(sx, item.y + Math.sin(t * 3 + item.id) * 7);
      view.image.setAngle(item.kind === 'star' ? Math.sin(t * 2 + item.id) * 10 : Math.sin(t * 4 + item.id) * 8);
    }
  }

  private drawRingsAndGoal(): void {
    const r = this.run;
    this.level.checkpoints.forEach((cp, i) => {
      const sx = cp.x - r.distance;
      this.rings[i]?.setPosition(sx, cp.y).setVisible(this.onScreen(sx));
    });
    const gx = this.level.goalX - r.distance;
    if (this.goalImage) {
      // The flat bottom of a goal's cloud hides behind the ground.
      const y = GROUND_Y + 40;
      this.goalImage.setPosition(gx, y).setVisible(this.onScreen(gx));
    }
  }

  private drawTato(dt: number, t: number): void {
    const r = this.run;
    const waiting = r.phase === 'ready';
    const vy = r.phase === 'fly' ? r.body.vy : 0;
    const bob = waiting ? Math.sin(t * 2.4) * 14 : 0;
    // He leans into the climb and into the dive, like a flying hero.
    const angle = Phaser.Math.Clamp(vy, -500, 800) * 0.045 + this.spin;
    const rad = Phaser.Math.DegToRad(angle);
    this.flapPulse = Math.max(0, this.flapPulse - dt * 5);
    const s = CAT_SCALE * (1 + this.flapPulse * 0.07);
    const x = r.tatoX;
    const shown = this.show.pretending ? Math.min(1, (this.time0 - this.showFrom) / (SHOW_MS / 1000)) : 0;
    this.showLift = SHOW_LIFT * Math.sin(Math.PI * shown);
    const y = r.body.y + bob - this.showLift;
    this.cat.setScale(s).setRotation(rad).setPosition(x, y);
    if (this.flapPulse > 0.9) this.cat.flutter = 2.2;
    const blink = r.immune && r.phase === 'fly' ? (Math.floor(t * 9) % 2 === 0 ? 0.35 : 1) : 1;
    this.cat.setAlpha(blink);
    this.trail.unshift({ x, y });
    if (this.trail.length > TRAIL) this.trail.pop();
  }

  private drawTail(t: number): void {
    // The tail hangs behind him: each thing is a little further back and repeats the height he had a moment before.
    this.tail.forEach((thing, i) => {
      const at = this.trail[Math.min(this.trail.length - 1, (i + 1) * TAIL_GAP)];
      if (!at || this.ending) return;
      thing.pop = Math.min(1, thing.pop + 0.08);
      const base = thing.image.texture.key === 'fly-star' ? 0.55 : 0.45;
      thing.image
        .setPosition(this.run.tatoX - 90 - i * 34, at.y + 20 + Math.sin(t * 5 + i) * 8)
        .setScale(base * thing.pop * (1 + Math.sin(t * 6 + i) * 0.05))
        .setAngle(Math.sin(t * 3 + i) * 12);
    });
  }

  private clearTail(): void {
    this.tail.forEach((t) => t.image.destroy());
    this.tail = [];
  }

  /** Wind streaks under the cape and sparkles while the voice lasts. */
  private drawAir(t: number): void {
    if (!this.lastVoice) return;
    if (t < this.nextStreak) return;
    this.nextStreak = t + 0.09;
    const r = this.run;
    const x = r.tatoX - 30 + Math.random() * 60;
    const y = this.cat.y + 70 + Math.random() * 70;
    const image = this.add.image(x, y, 'fly-wind').setScale(0.5 + Math.random() * 0.4).setAlpha(0.85);
    this.air.add(image);
    this.tweens.add({ targets: image, x: x - 420, y: y + 30, alpha: 0, duration: 700, ease: 'Sine.in', onComplete: () => image.destroy() });
    this.sparks.emitParticleAt(x + 10, y - 20, 1);
  }

  /** Where the wind blows, streaks cross the air the way it pushes. */
  private drawWind(t: number): void {
    if (t < this.nextGust) return;
    this.nextGust = t + 0.045;
    const d = this.run.distance;
    for (const w of this.level.winds) {
      const from = Math.max(w.x0 - d, -100);
      const to = Math.min(w.x1 - d, WIDTH + 200);
      if (to - from < 80) continue;
      const up = w.push < 0;
      const x = from + Math.random() * (to - from);
      const y = 180 + Math.random() * (GROUND_Y - 320);
      const image = this.add.image(x, y, 'fly-wind').setAngle(up ? -78 : 78).setScale(0.8 + Math.random() * 0.5).setAlpha(0);
      this.air.add(image);
      const moving = this.run.phase === 'fly' ? this.level.speed * 0.9 : 0;
      this.tweens.add({ targets: image, x: x - moving, y: y + (up ? -300 : 300), duration: 900, ease: 'Sine.inOut', onComplete: () => image.destroy() });
      this.tweens.add({ targets: image, alpha: 0.95, duration: 280, yoyo: true, hold: 300 });
    }
  }

  /** A few soft puffs of cloud that drift back and fade. */
  private puffs(x: number, y: number, count: number, ground = false): void {
    for (let i = 0; i < count; i++) {
      const puff = this.add.image(x + (Math.random() - 0.5) * 50, y + (Math.random() - 0.5) * 20, 'fly-puff').setAlpha(0.9).setScale(0.5 + Math.random() * 0.3);
      this.air.add(puff);
      this.tweens.add({
        targets: puff,
        x: puff.x - 120 - Math.random() * 80,
        y: puff.y + (ground ? -50 : 40) + Math.random() * 30,
        scale: puff.scale * 1.6,
        alpha: 0,
        duration: 520,
        ease: 'Sine.out',
        onComplete: () => puff.destroy(),
      });
    }
  }

  private burst(x: number, y: number, count: number): void {
    this.sparks.explode(count, x, y);
  }
}
