// "Piso es lava" (D-37): a side-view platform game. Stone islands and wooden
// rafts float over warm lava; the child touches a platform within reach and
// the cat jumps there by itself, in an arc. No aiming and no buttons: the game
// is choosing the way to the flag and the moment to jump. Some stones drift and
// are within reach only when they come near; jets of lava come up in some gaps
// and a jump through one is a slip. Reachable platforms glow softly.
//
// Slips (D-34, setting `setbacks`): rafts sink slowly while the cat stands on
// them and lava slugs push it, so the cat may end up in the lava. It pops out
// with a smoking tail and lands back where the level starts: the way is walked
// again, and the crumbs and stars picked up are kept. With 'none' nothing sinks and nobody pushes. Jumping on a slug
// squashes it like a spring and it drops a star.
//
// The voice is an extra: while the child vocalizes (and a moment after) the
// cat glides, so far platforms with more stars glow and can be reached. The
// flag never needs it (tests/lava.test.ts proves it for every level).
//
// The level is wider than the screen: everything that scrolls lives in one
// container (`world`) moved sideways, as the house's hallway does; the
// painted sky, the home button and the clock stay fixed.

import { session } from './session';
import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { LAVA_COLORS, LAVA_TILE, PLATFORM_TOP, raftKey, rockKey } from '../art/lava';
import { DAY_SKY } from '../art/paint';
import {
  GLIDE_GRACE_MS,
  GLIDE_REACH,
  JETS,
  JET_HALF_WIDTH,
  LAVA_Y,
  PUSH_WARNING_MS,
  REACH,
  RISE_PER_SECOND,
  SINKING,
  arcPoint,
  canJump,
  canReach,
  findPath,
  isFirm,
  jumpDuration,
  jetState,
  jumpHeight,
  levelAt,
  placed,
  platformAt,
  sinkDistance,
  sinkState,
  touchPoint,
  type JetDef,
  type JetState,
  type Level,
  type PlatformDef,
  type Point,
} from '../content/lava';
import { readSettings, type Setbacks } from '../data/settings';
import { paintedBackground } from './backdrop';
import { Cat } from './Cat';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from './colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE, mountCommon } from './common';
import { lavaSounds } from './lava/sounds';
import { givePrize } from './prize';
import { HEIGHT, OVERSCAN, WIDTH, vibrate } from './screen';
import { VoiceShow, voiceWaves } from './voiceShow';

/** The cat's size on screen: about 250 px tall. */
const CAT_SCALE = 0.32;
/** The camera keeps the cat this far behind the middle of the screen, looking ahead toward the flag. */
const LOOK_AHEAD = 280;
/** A touch this close to an awake slug picks the slug (radius, design px). */
const CRITTER_TOUCH = 110;
const CRITTER_SCALE = 0.62;
const CRITTER_SPEED = 60;
const CRITTER_RUSH = 150;
/** How close a slug gets to the cat before it puffs up. */
const CRITTER_NEAR = 95;
/** A raft deeper than this (0..1) is under the lava: it cannot be touched. */
const HIDDEN_DEPTH = 0.6;

type Busy = 'idle' | 'jump' | 'fall' | 'celebrate';

interface Platform {
  def: PlatformDef;
  group: Phaser.GameObjects.Container;
  halo: Phaser.GameObjects.Ellipse;
  rewards: Phaser.GameObjects.Image[];
  /** How far it has sunk, 0..1, and in px. */
  depth: number;
  drop: number;
  /** Scene time when the cat landed on it, while the cat stays. */
  landedAt: number | null;
  wobbling: boolean;
}

interface Critter {
  platform: number;
  sprite: Phaser.GameObjects.Image;
  x: number;
  dir: 1 | -1;
  asleep: boolean;
  /** Scene time when it pushes, while it is puffed up. */
  pushAt: number | null;
  nuzzled: boolean;
}

/** A jet of lava in a gap: it bubbles, comes up for a moment and goes down again. */
interface Jet {
  def: JetDef;
  column: Phaser.GameObjects.Container;
  state: JetState;
  nextBubble: number;
}

/** How tall a jet is: higher than any jump. */
const JET_HEIGHT = 720;

/** What a test reads about each platform. */
export interface PlatformInfo {
  index: number;
  /** Touch point on the screen (design px). */
  x: number;
  y: number;
  reachable: boolean;
  /** Reachable only because the cat is gliding. */
  glideOnly: boolean;
  sink: boolean;
  critter: boolean;
  depth: number;
  hidden: boolean;
  /** Reachable, and no jet on the way is up or about to be. */
  safe: boolean;
}

export class Lava extends Phaser.Scene {
  cat!: Cat;
  level!: Level;
  /** Levels played since entering (0 = the first). */
  levelIndex = 0;
  completed = 0;
  /** The platform the cat stands on (or last stood on, while in the air). */
  current = 0;
  /** Where the cat comes back to after a slip. */
  lastFirm = 0;
  busy: Busy = 'idle';
  falls = 0;
  /** Falls that were a jump through a jet. */
  burns = 0;
  /** Times the cat hinted at the voice, for a platform only a glide reaches. */
  voiceHints = 0;
  /** Falls that were a jump at a drifting stone that was too far. */
  misses = 0;
  starsTaken = 0;
  crumbsTaken = 0;
  gliding = false;
  setbacks: Setbacks = 'gentle';
  /** How far the world is scrolled, in design px. */
  scroll = 0;
  /** Tato shows what the voice does (D-57): he hovers and sings, and the far stones glow. */
  show!: VoiceShow;

  private world!: Phaser.GameObjects.Container;
  /** The sign of the voice (waves) goes here: it scrolls with the world but is not rebuilt with a level. */
  private waveLayer!: Phaser.GameObjects.Container;
  private platforms: Platform[] = [];
  private critters: Critter[] = [];
  private jets: Jet[] = [];
  /** Every platform where it is now (some drift). */
  private live: PlatformDef[] = [];
  private builtAt = 0;
  /** Where on its platform the cat stands, from the platform's centre. */
  private ride = 0;
  private jumpTween: Phaser.Tweens.Tween | null = null;
  private flag!: Phaser.GameObjects.Image;
  private lava!: Phaser.GameObjects.TileSprite;
  private sparkles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private catShadow!: Phaser.GameObjects.Ellipse;
  private facing: 1 | -1 = 1;
  private glideUntil = 0;
  private smokeUntil = 0;
  private reachKey = '';
  private nextBubble = 0;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super('Lava');
  }

  create(): void {
    mountCommon(this);
    this.setbacks = readSettings().setbacks;
    this.levelIndex = 0;
    this.completed = 0;
    this.falls = 0;
    this.burns = 0;
    this.misses = 0;
    this.voiceHints = 0;
    this.starsTaken = 0;
    this.crumbsTaken = 0;
    this.gliding = false;
    this.glideUntil = 0;
    this.smokeUntil = 0;
    this.busy = 'idle';
    this.platforms = [];
    this.critters = [];
    this.reachKey = '';
    this.nextBubble = 0;

    paintedBackground(this, {
      key: 'bg-lava',
      sky: DAY_SKY,
      skyEnd: 980,
      glows: [
        { x: 1600, y: 170, r: 300, color: P.sunGlow, alpha: 0.85 },
        { x: 960, y: 1000, r: 1500, squash: 0.18, color: LAVA_COLORS.glow, alpha: 0.75 },
      ],
      layers: [
        { y: 700, color: '#d8d0e6', wave: 60, length: 1200, seed: 4 },
        { y: 800, color: P.farHill, wave: 36, length: 900, seed: 7 },
        { y: 900, color: '#e7d9bf', wave: 18, length: 1400, seed: 2 },
      ],
      washes: [{ seed: 5, count: 10, area: [-300, 120, 2520, 500], color: P.cloud, alpha: 0.35, radius: [120, 240] }],
    });

    this.sparkles = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 30, max: 140 },
        lifespan: 750,
        scale: { start: 0.55, end: 0 },
        alpha: { start: 1, end: 0.2 },
        rotate: { min: 0, max: 360 },
        frequency: 40,
        emitting: false,
      })
      .setDepth(30);
    this.smoke = this.add
      .particles(0, 0, 'lava-smoke', {
        speedY: { min: -90, max: -40 },
        speedX: { min: -30, max: 30 },
        lifespan: 900,
        scale: { start: 0.35, end: 0.9 },
        alpha: { start: 0.85, end: 0 },
        frequency: 70,
        emitting: false,
      })
      .setDepth(29);

    this.waveLayer = this.add.container(0, 0).setDepth(1);
    this.buildLevel();

    this.show = new VoiceShow(this, {
      game: 'Lava',
      calm: () => this.calmForShow(),
      // Tato's head, in the coordinates of the scrolling world, where the waves live too.
      mouth: () => this.mouthPoint(),
      effectAt: () => this.mouthPoint(),
      // While `pretending` the cat hovers and sings as with a real voice, and the far stones that are
      // safe to glide to glow yellow (`gliding`, `reach`). Nothing else changes.
      demo: () => {
        this.cat.talk(true);
        this.refreshGliding();
      },
      demoEnd: () => {
        if (!voice.speaking) this.cat.talk(false);
        this.refreshGliding();
      },
      waves: { layer: this.waveLayer },
      dir: () => this.showDirection(),
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);

    this.unsubscribers = [
      voice.on('voiceStart', () => {
        this.cat.talk(true);
        this.refreshGliding();
      }),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
        this.glideUntil = this.time.now + GLIDE_GRACE_MS;
        this.refreshGliding();
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribers.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    });
  }

  // --- Building a level -------------------------------------------------------

  private buildLevel(): void {
    this.world?.destroy();
    this.level = levelAt(this.levelIndex);
    this.platforms = [];
    this.critters = [];
    this.jets = [];
    this.builtAt = this.time.now;
    this.live = this.level.platforms.map((q) => placed(q, 0));
    this.ride = 0;
    this.jumpTween = null;
    this.reachKey = '';
    this.busy = 'idle';
    this.current = this.level.start;
    this.lastFirm = this.level.start;
    this.world = this.add.container(0, 0).setDepth(0).setName('lava-world');

    this.level.platforms.forEach((def, i) => this.platforms.push(this.addPlatform(def, i)));

    const goal = this.level.platforms[this.level.goal]!;
    const flagX = goal.x + this.goalDirection() * goal.w * 0.3;
    this.flag = this.add.image(flagX, goal.y + 4, 'lava-flag').setOrigin(46 / 170, 252 / 264).setScale(0.9);
    this.world.add(this.flag);
    this.tweens.add({ targets: this.flag, angle: { from: -3, to: 3 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.level.platforms.forEach((def, i) => {
      if (!def.critter) return;
      const sprite = this.add.image(def.x, def.y, 'lava-slug').setOrigin(0.5, 0.94).setScale(CRITTER_SCALE);
      this.world.add(sprite);
      this.critters.push({ platform: i, sprite, x: def.x + def.w * 0.2, dir: -1, asleep: false, pushAt: null, nuzzled: false });
    });

    const start = this.level.platforms[this.level.start]!;
    this.catShadow = this.add.ellipse(start.x, start.y + 6, 150, 26, COLOR.shadow, SHADOW_ALPHA);
    this.cat = new Cat(this, start.x, start.y);
    this.cat.state = 'awake';
    this.facing = this.goalDirection();
    this.world.add([this.catShadow, this.cat]);
    this.placeCatScale();

    for (const def of this.level.jets ?? []) this.jets.push(this.addJet(def));

    // The lava goes over the platforms' feet and over whatever falls in.
    const left = -OVERSCAN;
    const span = this.level.width + OVERSCAN * 2;
    this.lava = this.add.tileSprite(left, LAVA_Y - LAVA_TILE.top, span, LAVA_TILE.height, 'lava-tile').setOrigin(0, 0);
    const below = LAVA_Y - LAVA_TILE.top + LAVA_TILE.height - 2;
    const deep = this.add
      .rectangle(left, below, span, HEIGHT + OVERSCAN - below, toNumber(mix(LAVA_COLORS.surface, LAVA_COLORS.deep, 0.55)))
      .setOrigin(0, 0);
    this.world.add([this.lava, deep]);

    this.scroll = this.scrollTarget();
    this.world.x = -this.scroll;
    this.waveLayer.x = this.world.x;
    this.world.setAlpha(0);
    this.tweens.add({ targets: this.world, alpha: 1, duration: 300 });
    this.cat.pet();
    this.refreshReach(true);
  }

  private addPlatform(def: PlatformDef, i: number): Platform {
    const key = def.sink ? raftKey(def.w) : rockKey(def.w);
    const image = this.add.image(0, 0, key);
    image.setOrigin(0.5, PLATFORM_TOP / image.height);
    const halo = this.add.ellipse(0, 6, def.w + 90, 110, COLOR.white, 0.6).setVisible(false);
    const group = this.add.container(def.x, def.y, [halo, image]).setName(`platform-${i}`);
    this.tweens.add({ targets: halo, alpha: { from: 0.35, to: 0.85 }, scaleX: { from: 0.92, to: 1.06 }, scaleY: { from: 0.9, to: 1.1 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    if (def.dot) {
      // Dots on the front of the platform suggest an order. Only decoration.
      const y = def.sink ? 22 : 84;
      for (let d = 0; d < def.dot; d++) group.add(this.add.image((d - (def.dot - 1) / 2) * 40, y, 'lava-dot'));
    }

    const rewards: Phaser.GameObjects.Image[] = [];
    const count = def.reward ? (def.count ?? 1) : 0;
    for (let r = 0; r < count; r++) {
      const isStar = def.reward === 'star';
      const x = (r - (count - 1) / 2) * 80 + (def.critter ? -def.w * 0.18 : 0);
      const image = this.add.image(x, isStar ? -70 : -44, isStar ? 'lava-star' : 'lava-crumb').setScale(isStar ? 0.62 : 0.72);
      image.setData('star', isStar);
      this.tweens.add({ targets: image, y: image.y - 10, duration: 800 + r * 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      rewards.push(image);
      group.add(image);
    }

    this.world.add(group);
    return { def, group, halo, rewards, depth: 0, drop: 0, landedAt: null, wobbling: false };
  }

  /** A jet: a column of lava with a round head, flat on the lava until it comes up. */
  private addJet(def: JetDef): Jet {
    const body = this.add.rectangle(0, 0, 96, JET_HEIGHT, toNumber(LAVA_COLORS.surface)).setOrigin(0.5, 1);
    const core = this.add.rectangle(0, 0, 44, JET_HEIGHT, toNumber(LAVA_COLORS.light)).setOrigin(0.5, 1);
    const head = this.add.ellipse(0, -JET_HEIGHT, 150, 110, toNumber(LAVA_COLORS.surface));
    const shine = this.add.ellipse(-8, -JET_HEIGHT - 8, 80, 50, toNumber(LAVA_COLORS.light));
    const column = this.add.container(def.x, LAVA_Y + 30, [body, core, head, shine]).setScale(1, 0).setVisible(false);
    this.world.add(column);
    return { def, column, state: 'calm', nextBubble: 0 };
  }

  private goalDirection(): 1 | -1 {
    const { platforms, start, goal } = this.level;
    return platforms[goal]!.x >= platforms[start]!.x ? 1 : -1;
  }

  private nextLevel(): void {
    this.levelIndex++;
    this.tweens.add({ targets: this.world, alpha: 0, duration: 260, onComplete: () => this.buildLevel() });
  }

  // --- Geometry ---------------------------------------------------------------

  /** Top of a platform now (it moves down while it sinks). */
  private topOf(i: number): number {
    return this.live[i]!.y + this.platforms[i]!.drop;
  }

  /** Milliseconds since the level started: what moves the drifting stones and the jets. */
  private get clock(): number {
    return this.time.now - this.builtAt;
  }

  /** Whether a jump from the cat to x would cross a jet that is up now, or will be before the cat is past it. */
  private jetOnTheWay(x: number): boolean {
    const [a, b] = [Math.min(this.cat.x, x) - JET_HALF_WIDTH, Math.max(this.cat.x, x) + JET_HALF_WIDTH];
    return this.jets.some(
      (j) => j.def.x > a && j.def.x < b && (jetState(j.def, this.clock, this.setbacks) === 'up' || jetState(j.def, this.clock + 600, this.setbacks) === 'up'),
    );
  }

  private hidden(i: number): boolean {
    return this.platforms[i]!.depth > HIDDEN_DEPTH;
  }

  private scrollTarget(): number {
    const center = this.cat.x + this.goalDirection() * LOOK_AHEAD;
    return Phaser.Math.Clamp(center - WIDTH / 2, 0, Math.max(0, this.level.width - WIDTH));
  }

  private critterOn(i: number): Critter | undefined {
    return this.critters.find((c) => c.platform === i);
  }

  private awakeCritterOn(i: number): Critter | undefined {
    const c = this.critterOn(i);
    return c && !c.asleep ? c : undefined;
  }

  /** Whether the cat can jump now from where it is to platform i, and whether it needs to glide. */
  private reach(i: number): { ok: boolean; glide: boolean } {
    if (this.busy !== 'idle' || i === this.current || this.hidden(i)) return { ok: false, glide: false };
    const from = this.live[this.current]!;
    const to = this.live[i]!;
    if (canJump(from, to, REACH)) return { ok: true, glide: false };
    if (this.voiceGliding() && canJump(from, to, GLIDE_REACH)) return { ok: true, glide: true };
    // The pretended voice of a show lights only the far stones where a glide cannot hurt.
    if (this.show?.pretending && this.showCandidate(i) && canJump(from, to, GLIDE_REACH)) return { ok: true, glide: true };
    return { ok: false, glide: false };
  }

  // --- The show of the voice (D-57) -----------------------------------------------------

  /** Where the cat's head is, in the world's coordinates. */
  private mouthPoint(): Point {
    const head = this.cat.headPosition;
    return { x: head.x + this.showDirection() * 40, y: head.y + 20 };
  }

  /** Waves go towards the far stone the show lights (or where the cat looks, if none). */
  private showDirection(): number {
    const far = this.showTargets()[0];
    if (far === undefined) return this.facing;
    return Math.sign(this.live[far]!.x - this.cat.x) || this.facing;
  }

  /**
   * A far stone the show may light: the cat cannot jump to it with the finger alone from here, a
   * glide reaches it, and a glide there cannot hurt: it is not a raft, no slug is awake on it,
   * it does not drift, and no jet of lava stands between it and the cat (jets bubble up from
   * the lava on their own: a jump through one that is up is a slip).
   */
  private showCandidate(i: number): boolean {
    const def = this.level.platforms[i]!;
    if (def.sink || def.move || this.awakeCritterOn(i) || this.hidden(i) || this.busy !== 'idle') return false;
    if (JETS[this.setbacks] !== null) {
      const [a, b] = [Math.min(this.cat.x, def.x) - JET_HALF_WIDTH * 2, Math.max(this.cat.x, def.x) + JET_HALF_WIDTH * 2];
      if (this.jets.some((j) => j.def.x > a && j.def.x < b)) return false;
    }
    return true;
  }

  /** The stones a show would light from where the cat is: only a glide reaches them. */
  private showTargets(): number[] {
    const from = this.live[this.current]!;
    return this.level.platforms.flatMap((_q, i) => {
      if (i === this.current || !this.showCandidate(i)) return [];
      const to = this.live[i]!;
      return !canJump(from, to, REACH) && canJump(from, to, GLIDE_REACH) ? [i] : [];
    });
  }

  /**
   * A show may start when the cat stands on a firm stone (not a raft, no awake slug) and is not
   * jumping, falling or celebrating, no real voice is gliding, and there is a far stone to light.
   * It cannot hurt: the cat does not move and nothing sinks, pushes or jumps by itself.
   */
  private calmForShow(): boolean {
    if (this.busy !== 'idle' || this.voiceGliding()) return false;
    const here = this.platforms[this.current]!;
    if (!isFirm(here.def, !!this.awakeCritterOn(this.current)) || here.def.move || here.landedAt !== null) return false;
    return this.showTargets().length > 0;
  }

  // --- Public hooks for tests ---------------------------------------------------

  /** Every platform, with its touch point on the screen. */
  platformsOnScreen(): PlatformInfo[] {
    return this.level.platforms.map((def, i) => {
      const t = touchPoint(this.live[i]!, this.platforms[i]!.drop);
      const r = this.reach(i);
      return {
        index: i,
        x: t.x - this.scroll,
        y: t.y,
        reachable: r.ok,
        glideOnly: r.ok && r.glide,
        sink: !!def.sink,
        critter: !!def.critter,
        depth: this.platforms[i]!.depth,
        hidden: this.hidden(i),
        safe: r.ok && !this.jetOnTheWay(this.live[i]!.x),
      };
    });
  }

  /** The platforms to touch, in order, to reach the flag from where the cat is (finger only). */
  solution(): Array<{ index: number; x: number; y: number }> {
    const path = findPath(this.level, this.current, this.level.goal) ?? [];
    return path.slice(1).map((i) => {
      const t = touchPoint(this.live[i]!, this.platforms[i]!.drop);
      return { index: i, x: t.x - this.scroll, y: t.y };
    });
  }

  /** What each jet of the level is doing now (for tests). */
  jetStates(): JetState[] {
    return this.jets.map((j) => jetState(j.def, this.clock, this.setbacks));
  }

  /** Whether the cat stands still and the camera has caught up with it. */
  get settled(): boolean {
    // On a drifting stone the camera never stops: standing on it is settled enough.
    return this.busy === 'idle' && (!!this.level.platforms[this.current]!.move || Math.abs(this.scroll - this.scrollTarget()) < 2);
  }

  /** Jumps straight to a level (for tests). */
  goToLevel(n: number): void {
    this.levelIndex = n;
    this.tweens.killTweensOf(this.world);
    this.buildLevel();
  }

  // --- Input ------------------------------------------------------------------

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const { worldX: sx, worldY: sy } = pointer;
    if (HOME_BUTTON_ZONE.contains(sx, sy) || CLOCK_ZONE.contains(sx, sy)) return;
    if (this.busy !== 'idle') return;
    const x = sx + this.scroll;
    const y = sy;

    const critter = this.critters.find((c) => !c.asleep && Phaser.Math.Distance.Between(x, y, c.x, this.topOf(c.platform) - 40) < CRITTER_TOUCH);
    if (critter) {
      this.touchCritter(critter);
      return;
    }
    const i = platformAt({ ...this.level, platforms: this.live }, x, y, (k) => this.platforms[k]!.drop, (k) => this.hidden(k));
    if (i >= 0) {
      this.touchPlatform(i);
      return;
    }
    if (Phaser.Math.Distance.Between(x, y, this.cat.x, this.cat.y - 90) < 130) {
      this.petCat();
      return;
    }
    if (y > LAVA_Y - 40) this.bubbleAt(x);
  }

  private touchPlatform(i: number): void {
    if (i === this.current) {
      this.petCat();
      return;
    }
    const r = this.reach(i);
    if (!r.ok) {
      // A stone that drifts and is too far right now: the cat jumps all the same and does not make it.
      const comesNear = !this.hidden(i) && canReach(this.level.platforms[this.current]!, this.level.platforms[i]!, REACH);
      if (comesNear && this.setbacks !== 'none') this.miss(i);
      else if (!this.hidden(i) && canJump(this.live[this.current]!, this.live[i]!, GLIDE_REACH)) this.hintVoice(i);
      else this.lookAt(this.live[i]!.x, this.topOf(i));
      return;
    }
    const def = this.live[i]!;
    // On a platform with an awake slug, land on the side away from it.
    const slug = this.awakeCritterOn(i);
    const dx = slug ? (slug.x > def.x ? -1 : 1) * def.w * 0.25 : 0;
    this.jump(i, dx, r.glide, () => this.land(i));
  }

  private touchCritter(c: Critter): void {
    const i = c.platform;
    const r = i === this.current ? { ok: true, glide: false } : this.reach(i);
    if (!r.ok) {
      this.lookAt(c.x, this.topOf(i));
      return;
    }
    c.pushAt = null;
    this.jump(i, c.x - this.live[i]!.x, r.glide, () => this.squash(c));
  }

  private petCat(): void {
    this.cat.pet();
    sounds.meow();
    vibrate(20);
  }

  /** Out of reach: the cat leans over to look, curious. Nothing else happens. */
  private lookAt(x: number, y: number): void {
    const dir = Math.sign(x - this.cat.x) || 1;
    const up = y < this.cat.y - 150 ? -80 : 0;
    this.cat.stretchTowards(this.cat.x + dir * 250 * CAT_SCALE, this.cat.y - 400 * CAT_SCALE + up);
    lavaSounds.wonder();
    this.time.delayedCall(550, () => this.cat.release());
  }

  /**
   * A platform only a glide reaches, touched without the voice: the cat looks at it and
   * "sings" for a moment, with little waves of sound, and the platform blinks yellow. A hint
   * of how to get there, never a request (without it they looked like part of the way).
   */
  private hintVoice(i: number): void {
    this.voiceHints++;
    this.lookAt(this.live[i]!.x, this.topOf(i));
    this.cat.mouth(650);
    const halo = this.platforms[i]!.halo;
    halo.setFillStyle(toNumber(P.sun), 0.6).setVisible(true);
    this.time.delayedCall(900, () => this.refreshReach(true));
    const dir = Math.sign(this.live[i]!.x - this.cat.x) || 1;
    voiceWaves(this, this.cat.x + dir * 70, this.cat.y - 150, { dir, layer: this.waveLayer });
  }

  /** The lava bubbles where it was touched: a comic "blub". */
  private bubbleAt(x: number): void {
    lavaSounds.blub();
    vibrate(15);
    for (let k = 0; k < 3; k++) this.bubble(x + (k - 1) * 46, LAVA_Y + 30 + k * 12, k * 120, 1.1);
  }

  private bubble(x: number, y: number, delay = 0, size = 0.8): void {
    const b = this.add.image(x, y, 'lava-bubble').setScale(0.2);
    this.world.add(b);
    this.tweens.add({
      targets: b,
      y: y - 36 * size,
      scale: size * 0.8,
      delay,
      duration: 420,
      ease: 'Sine.out',
      onComplete: () => this.tweens.add({ targets: b, scale: size * 1.1, alpha: 0, duration: 140, onComplete: () => b.destroy() }),
    });
  }

  // --- Jumping, landing, slipping ----------------------------------------------

  /** An arc from where the cat is to platform i, `dx` from its centre (the platform may move meanwhile). */
  private jump(i: number, dx: number, glide: boolean, onLand: () => void): void {
    this.busy = 'jump';
    this.leave();
    this.refreshReach(true);
    const from = { x: this.cat.x, y: this.cat.y };
    const to = (): Point => ({ x: this.live[i]!.x + dx, y: this.topOf(i) });
    if (Math.abs(to().x - from.x) > 1) this.facing = to().x > from.x ? 1 : -1;
    this.placeCatScale();
    if (glide) lavaSounds.glide();
    else lavaSounds.jump();
    vibrate(15);
    const height = jumpHeight(from, to()) + (glide ? 80 : 0);
    this.sparkles.emitting = glide;
    this.jumpTween = this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: jumpDuration(from, to(), glide),
      ease: glide ? 'Sine.inOut' : 'Linear',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const p = arcPoint(from, to(), t, height);
        this.cat.setPosition(p.x, p.y);
        this.cat.rotation = this.facing * 0.12 * Math.sin(Math.PI * t);
      },
      onComplete: () => {
        this.sparkles.emitting = false;
        this.jumpTween = null;
        this.cat.setPosition(to().x, this.topOf(i)).setRotation(0);
        this.ride = dx;
        onLand();
      },
    });
  }

  /** A jump at a platform that is too far: the cat falls short of it, into the lava. */
  private miss(i: number): void {
    this.busy = 'jump';
    this.misses++;
    this.leave();
    this.refreshReach(true);
    const here = this.live[this.current]!;
    const there = this.live[i]!;
    const from = { x: this.cat.x, y: this.cat.y };
    const dir = there.x >= from.x ? 1 : -1;
    this.facing = dir;
    this.placeCatScale();
    lavaSounds.jump();
    vibrate(15);
    // As far as a jump goes, and never onto the platform it was aiming at.
    const ownEdge = here.x + (dir * here.w) / 2;
    const nearEdge = there.x - (dir * there.w) / 2;
    const reach = Math.max(80, Math.min(Math.abs(nearEdge - ownEdge) - 70, REACH.gap + 40));
    const to = { x: ownEdge + dir * reach, y: LAVA_Y - 20 };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 520,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const p = arcPoint(from, to, t, 170);
        this.cat.setPosition(p.x, p.y);
        this.cat.rotation = this.facing * 0.2 * t;
      },
      onComplete: () => {
        this.cat.setRotation(0);
        this.fall();
      },
    });
  }

  /** The cat leaves its platform: a raft stops counting and starts coming back up. */
  private leave(): void {
    const here = this.platforms[this.current];
    if (here) here.landedAt = null;
  }

  private land(i: number): void {
    this.current = i;
    this.busy = 'idle';
    this.ride = this.cat.x - this.live[i]!.x;
    lavaSounds.land();
    this.cat.pet();
    const p = this.platforms[i]!;
    if (p.def.sink && SINKING[this.setbacks]) {
      p.landedAt = this.time.now;
      lavaSounds.creak();
    }
    if (isFirm(p.def, !!this.awakeCritterOn(i))) this.lastFirm = i;
    this.collect(i);
    if (i === this.level.goal) this.celebrate();
    this.refreshReach(true);
  }

  private collect(i: number): void {
    const p = this.platforms[i]!;
    for (const image of p.rewards) {
      if (image.getData('taken')) continue;
      image.setData('taken', true);
      const isStar = image.getData('star') as boolean;
      if (isStar) this.starsTaken++;
      else this.crumbsTaken++;
      sounds.crumb(this.crumbsTaken + this.starsTaken * 2);
      this.tweens.killTweensOf(image);
      this.tweens.add({
        targets: image,
        y: image.y - 110,
        scale: image.scale * 1.5,
        alpha: 0,
        duration: 380,
        ease: 'Sine.out',
        onComplete: () => image.setVisible(false),
      });
    }
  }

  /** The cat lands on a slug: it squashes like a spring, the cat bounces and a star pops out. */
  private squash(c: Critter): void {
    const i = c.platform;
    const def = this.level.platforms[i]!;
    c.asleep = true;
    c.pushAt = null;
    lavaSounds.squash();
    vibrate([20, 40, 20]);
    this.tweens.killTweensOf(c.sprite);
    this.tweens.add({
      targets: c.sprite,
      scaleY: CRITTER_SCALE * 0.35,
      scaleX: CRITTER_SCALE * 1.4,
      duration: 140,
      yoyo: true,
      repeat: 1,
      onComplete: () => c.sprite.setTexture('lava-slug-asleep').setScale(CRITTER_SCALE),
    });

    // The star it drops flies up and into the cat.
    const top = this.topOf(i);
    const star = this.add.image(c.x, top - 40, 'lava-star').setScale(0.3);
    this.world.add(star);
    this.tweens.add({
      targets: star,
      y: top - 260,
      scale: 0.75,
      angle: 360,
      duration: 520,
      ease: 'Back.out',
      onComplete: () =>
        this.tweens.add({
          targets: star,
          x: this.cat.x,
          y: this.cat.y - 90,
          scale: 0.2,
          alpha: 0.4,
          duration: 380,
          ease: 'Sine.in',
          onComplete: () => {
            star.destroy();
            this.starsTaken++;
            sounds.crumb(this.crumbsTaken + this.starsTaken * 2);
          },
        }),
    });

    // The bounce: up high and down next to the sleeping slug.
    const side = Phaser.Math.Clamp(c.x + this.facing * 70, def.x - def.w / 2 + 50, def.x + def.w / 2 - 50);
    const from = { x: this.cat.x, y: this.cat.y };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 760,
      onUpdate: (tween) => {
        const p = arcPoint(from, { x: side, y: this.topOf(i) }, tween.getValue() ?? 0, 300);
        this.cat.setPosition(p.x, p.y);
      },
      onComplete: () => {
        this.cat.setPosition(side, this.topOf(i));
        this.land(i);
      },
    });
  }

  /** Into the lava: a sizzle, then the cat pops out with a smoking tail and lands on the last firm platform. */
  private fall(toX?: number): void {
    this.busy = 'fall';
    this.falls++;
    session.note('slips');
    this.leave();
    this.refreshReach(true);
    const fromX = this.cat.x;
    const fromY = this.cat.y;
    const x = toX ?? fromX;
    const bottom = LAVA_Y + 150;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      ease: 'Sine.in',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        this.cat.setPosition(fromX + (x - fromX) * t, fromY + (bottom - fromY) * t);
      },
      onComplete: () => {
        this.cat.setPosition(x, bottom);
        lavaSounds.sizzle();
        vibrate(30);
        for (let k = 0; k < 4; k++) this.bubble(x + (k - 1.5) * 50, LAVA_Y + 30, k * 90, 1.2);
        this.time.delayedCall(420, () => this.popOut());
      },
    });
  }

  private popOut(): void {
    // With 'normal' setbacks, back to where the level starts: a slip costs the way walked.
    // With 'gentle' ones, only back to the last firm stone. Crumbs and stars are kept either way.
    const target = this.setbacks === 'normal' ? this.level.start : this.lastFirm;
    const from = { x: this.cat.x, y: LAVA_Y + 60 };
    const tx = (): number => this.live[target]!.x;
    this.facing = tx() >= from.x ? 1 : -1;
    this.placeCatScale();
    lavaSounds.popOut();
    this.smokeUntil = this.time.now + 2600;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 1150,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const p = arcPoint(from, { x: tx(), y: this.topOf(target) }, t, 380);
        this.cat.setPosition(p.x, p.y);
        this.cat.rotation = this.facing * Math.PI * 2 * Phaser.Math.Easing.Sine.InOut(t);
      },
      onComplete: () => {
        this.cat.setPosition(tx(), this.topOf(target)).setRotation(0);
        this.land(target);
        sounds.meow();
      },
    });
  }

  private celebrate(): void {
    this.busy = 'celebrate';
    this.completed++;
    this.refreshReach(true);
    sounds.meow();
    vibrate(30);
    this.tweens.killTweensOf(this.flag);
    this.tweens.add({ targets: this.flag, scale: 1.1, angle: 8, duration: 260, yoyo: true, repeat: 2, ease: 'Sine.inOut' });
    this.time.delayedCall(700, () => {
      this.cat.pet();
      givePrize(this, () => this.nextLevel());
    });
  }

  // --- Every frame ----------------------------------------------------------------

  update(time: number, delta: number): void {
    const dt = Math.min(this.game.loop.rawDelta || delta, 100) / 1000;
    this.cat.tick(delta);
    this.refreshGliding();
    const clock = this.clock;
    this.live = this.level.platforms.map((q) => placed(q, clock));
    this.updateRafts(time, dt);
    this.updateCritters(time, dt);
    this.updateJets(time);

    // Standing on a stone that drifts, the cat goes with it.
    if (this.busy === 'idle') this.cat.setPosition(this.live[this.current]!.x + this.ride, this.topOf(this.current));
    this.catShadow.setPosition(this.cat.x, this.topOf(this.current) + 4);
    this.catShadow.setVisible(this.busy === 'idle' || this.busy === 'celebrate');

    // Reachable platforms bob a little, so they invite a touch; rafts about to sink wobble.
    this.platforms.forEach((p, i) => {
      const bob = p.halo.visible ? Math.sin(time / 300 + i) * 4 : 0;
      const shake = p.wobbling ? Math.sin(time / 45) * 4 : 0;
      p.group.setPosition(this.live[i]!.x + shake, this.live[i]!.y + p.drop + bob);
      p.group.angle = p.wobbling ? Math.sin(time / 70) * 2.5 : 0;
    });
    this.refreshReach();

    // The camera follows the cat, looking ahead toward the flag.
    const target = this.scrollTarget();
    this.scroll += (target - this.scroll) * (1 - Math.exp(-dt * 3.2));
    if (Math.abs(target - this.scroll) < 0.5) this.scroll = target;
    this.world.x = -this.scroll;
    this.waveLayer.x = this.world.x;

    this.lava.tilePositionX = time * 0.02;
    if (time > this.nextBubble) {
      this.nextBubble = time + 500 + Math.random() * 600;
      this.bubble(this.scroll + Math.random() * WIDTH, LAVA_Y + 40 + Math.random() * 80, 0, 0.5 + Math.random() * 0.4);
    }

    const screenX = this.cat.x - this.scroll;
    this.sparkles.setPosition(screenX, this.cat.y - 70 - this.cat.altitude * CAT_SCALE);
    this.smoke.emitting = time < this.smokeUntil && this.cat.y < LAVA_Y;
    this.smoke.setPosition(screenX - this.facing * 40, this.cat.y - 30);
  }

  /** The child's voice is gliding the cat (it lasts a moment after the voice). */
  private voiceGliding(): boolean {
    return voice.speaking || this.time.now < this.glideUntil;
  }

  private refreshGliding(): void {
    const gliding = this.voiceGliding() || !!this.show?.pretending;
    if (gliding !== this.gliding) {
      this.gliding = gliding;
      this.refreshReach(true);
    }
  }

  private updateRafts(time: number, dt: number): void {
    this.platforms.forEach((p, i) => {
      if (!p.def.sink) return;
      if (p.landedAt !== null && this.current === i && this.busy === 'idle') {
        const s = sinkState(time - p.landedAt, this.setbacks);
        p.wobbling = s.wobbling;
        p.depth = s.depth;
        if (s.under) {
          p.landedAt = null;
          p.wobbling = false;
          this.fall();
        }
      } else {
        p.wobbling = false;
        p.depth = Math.max(0, p.depth - RISE_PER_SECOND * dt);
      }
      p.drop = p.depth * sinkDistance(p.def);
    });
  }

  /** Jets bubble, come up and go down; a cat jumping through one that is up falls in the lava. */
  private updateJets(time: number): void {
    for (const j of this.jets) {
      const state = jetState(j.def, this.clock, this.setbacks);
      const onScreen = Math.abs(j.def.x - this.scroll - WIDTH / 2) < WIDTH / 2 + 200;
      if (state !== j.state) {
        j.state = state;
        this.tweens.killTweensOf(j.column);
        if (state === 'warning') {
          if (onScreen) lavaSounds.blub();
          j.column.setVisible(true);
          this.tweens.add({ targets: j.column, scaleY: 0.06, duration: 300, ease: 'Sine.out' });
        } else if (state === 'up') {
          if (onScreen) lavaSounds.puff(260);
          j.column.setVisible(true);
          this.tweens.add({ targets: j.column, scaleY: 1, duration: 170, ease: 'Back.out' });
        } else {
          this.tweens.add({ targets: j.column, scaleY: 0, duration: 260, ease: 'Sine.in', onComplete: () => j.column.setVisible(false) });
        }
      }
      if (state === 'warning' && time > j.nextBubble) {
        j.nextBubble = time + 150;
        this.bubble(j.def.x + (Math.random() - 0.5) * 90, LAVA_Y + 20, 0, 1 + Math.random() * 0.5);
      }
      j.column.scaleX = state === 'up' ? 1 + Math.sin(time / 60) * 0.06 : 1;
      if (state === 'up' && this.busy === 'jump' && this.jumpTween && Math.abs(this.cat.x - j.def.x) < JET_HALF_WIDTH) this.burn();
    }
  }

  /** The cat jumped into a jet: the jump ends there and it drops into the lava. */
  private burn(): void {
    this.jumpTween?.stop();
    this.jumpTween = null;
    this.sparkles.emitting = false;
    this.cat.setRotation(0);
    this.burns++;
    this.fall();
  }

  private updateCritters(time: number, dt: number): void {
    for (const c of this.critters) {
      const def = this.level.platforms[c.platform]!;
      c.sprite.y = this.topOf(c.platform) + 4;
      if (c.asleep) {
        c.sprite.x = c.x;
        continue;
      }
      const catHere = this.busy === 'idle' && this.current === c.platform;
      const warning = PUSH_WARNING_MS[this.setbacks];
      if (catHere) {
        const dx = this.cat.x - c.x;
        c.dir = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > CRITTER_NEAR) {
          c.x += c.dir * Math.min(CRITTER_RUSH * dt, Math.abs(dx) - CRITTER_NEAR);
        } else if (warning === null) {
          // No slips: the slug only nuzzles the cat, once.
          if (!c.nuzzled) {
            c.nuzzled = true;
            lavaSounds.nuzzle();
            this.tweens.add({ targets: c.sprite, angle: { from: -8, to: 8 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => c.sprite.setAngle(0) });
          }
        } else if (c.pushAt === null) {
          c.pushAt = time + warning;
          lavaSounds.puff(Math.min(warning, 1200));
          this.tweens.add({ targets: c.sprite, scale: CRITTER_SCALE * 1.25, duration: Math.min(warning, 900), ease: 'Sine.out' });
        } else if (time >= c.pushAt) {
          c.pushAt = null;
          this.tweens.add({ targets: c.sprite, scale: CRITTER_SCALE, duration: 200 });
          this.push(c, def);
        }
      } else {
        if (c.pushAt !== null) {
          c.pushAt = null;
          this.tweens.add({ targets: c.sprite, scale: CRITTER_SCALE, duration: 200 });
        }
        c.nuzzled = false;
        c.x += c.dir * CRITTER_SPEED * dt;
        const min = def.x - def.w / 2 + 60;
        const max = def.x + def.w / 2 - 60;
        if (c.x < min || c.x > max) {
          c.x = Phaser.Math.Clamp(c.x, min, max);
          c.dir = c.dir > 0 ? -1 : 1;
        }
      }
      c.sprite.x = c.x;
      // The drawing looks right; flip it when it goes left.
      c.sprite.setFlipX(c.dir < 0);
    }
  }

  /** A slug bumps the cat off its platform: a little hop sideways and down into the lava. */
  private push(c: Critter, def: PlatformDef): void {
    const dir = this.cat.x >= c.x ? 1 : -1;
    const edge = def.x + dir * (def.w / 2 + 90);
    lavaSounds.jump();
    this.busy = 'fall';
    this.refreshReach(true);
    const from = { x: this.cat.x, y: this.cat.y };
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      onUpdate: (tween) => {
        const p = arcPoint(from, { x: edge, y: from.y + 60 }, tween.getValue() ?? 0, 90);
        this.cat.setPosition(p.x, p.y);
      },
      onComplete: () => this.fall(edge),
    });
  }

  /** Shows the glow on the platforms the cat can jump to now (yellow for those only a glide reaches). */
  private refreshReach(force = false): void {
    const states = this.level.platforms.map((_, i) => {
      const r = this.reach(i);
      return r.ok ? (r.glide ? 2 : 1) : 0;
    });
    const key = states.join('');
    if (!force && key === this.reachKey) return;
    this.reachKey = key;
    states.forEach((s, i) => {
      const halo = this.platforms[i]!.halo;
      halo.setVisible(s > 0);
      halo.setFillStyle(s === 2 ? toNumber(P.sun) : COLOR.white, 0.6);
    });
  }

  private placeCatScale(): void {
    // Facing where it goes: the tail trails behind (as in the house).
    this.cat.setScale(this.facing > 0 ? -CAT_SCALE : CAT_SCALE, CAT_SCALE);
  }
}

/** A colour between two '#rrggbb' colours. */
function mix(a: string, b: string, t: number): string {
  const x = toNumber(a);
  const y = toNumber(b);
  const channel = (s: number): number => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t) << s;
  return `#${(channel(16) | channel(8) | channel(0)).toString(16).padStart(6, '0')}`;
}
