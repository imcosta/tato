// "Balloon up" (D-36): keep a red balloon in the air by touching it, climbing
// from cloud to cloud up to a gift. Touching it from below (a big circle, much
// bigger than the balloon) or touching the cat, which jumps and heads it,
// lifts it. The clouds are resting places: the last one reached is the floor.
//
// A slip (D-34) is the balloon touching the floor. With the setting 'normal'
// it pops, the cat is surprised and a new balloon comes out from the last
// cloud reached; 'gentle' (the default) lets it bounce twice first; 'none'
// never pops it. Nothing else is ever lost: no lives, no score.
//
// Things that fall or cross (leaves, feathers, a bird) are not penalties:
// touching one makes it do something funny. From the third round some of them
// nudge the balloon a little. The voice is an extra (D-35): while it lasts the
// wind blows upwards and the balloon rises by itself; a short burst is a push.
//
// The world is taller than the screen. It is laid out in altitudes (up is
// positive) and drawn inside one container that slides down as the camera
// follows the balloon: screen y = world.y - altitude.

import { session } from './session';
import * as Phaser from 'phaser';
import { BALLOON_CENTER_Y, BALLOON_HEIGHT, BALLOON_SHARPNESS, BANK_HEIGHT, BANK_SURFACE, paintCloudBank, paintMeadow, paintPuff } from '../art/balloon';
import { DAY_SKY, type BackgroundSpec } from '../art/paint';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import {
  BOTTOM,
  CORE_RADIUS,
  MAX_X,
  MIDDLE_X,
  MIN_X,
  PECKER_REACH,
  PECKER_SPEED,
  THINGS,
  onThorn,
  sharpOutcome,
  thornSpots,
  TOUCH_RADIUS,
  balloonHit,
  bounceBody,
  cameraTarget,
  cloudAltitudes,
  cloudsReached,
  floorOutcome,
  goalKey,
  goalReached,
  newBody,
  nudgeOf,
  onFloor,
  pushBody,
  roundSpec,
  sizeOf,
  stepBody,
  thingBox,
  windAt,
  type Body,
  type RoundSpec,
  type ThingKind,
} from '../content/balloon';
import { readSettings, type Setbacks } from '../data/settings';
import { paintedBackground } from './backdrop';
import { balloonSounds } from './balloon/sounds';
import { Cat } from './Cat';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from './colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE, mountCommon } from './common';
import { givePrize } from './prize';
import { CENTER_X, HEIGHT, vibrate } from './screen';
import { VoiceShow } from './voiceShow';

const CLOUD_KEY = 'balloon-cloud-bank';
const MEADOW_KEY = 'balloon-meadow';
const PUFF_KEY = 'balloon-puff';

/** Where the cat stands on a cloud: it alternates sides, always near the middle where balloons float. */
const CAT_X = [640, 1280];
const CAT_SCALE = 0.85;
const CAT_SINK = 24;
const NEW_BALLOON_MS = 800;
/** Seconds of the physics in one step, so a slow frame does not skip through the floor. */
const STEP = 1 / 60;
/** The camera catches up with the balloon at this rate (per second). */
const CAMERA_RATE = 3.2;
/** A header from the cat reaches a balloon this close to it. */
const HEADER_REACH_X = 760;
const HEADER_REACH_UP = 1000;

/** A show lifts a balloon about this far at most (a push and a second of wind): no thorn may be in that corridor. */
const SHOW_RISE = 900;

/** The gift marker stands left of the clock, out of the way of the balloon's usual middle. */
const MARKER_X = 1470;

const SKY: BackgroundSpec = {
  key: 'bg-balloon-sky',
  sky: DAY_SKY,
  skyEnd: HEIGHT,
  glows: [
    { x: 1420, y: 210, r: 520, color: P.sunGlow, alpha: 0.75 },
    { x: 380, y: 760, r: 560, squash: 0.6, color: '#ffffff', alpha: 0.28 },
  ],
  washes: [{ seed: 21, count: 8, area: [-300, 0, 2500, 1200], color: '#ffffff', alpha: 0.2, radius: [200, 380] }],
};

export interface Floater {
  body: Body;
  weight: number;
  size: number;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  alive: boolean;
  /** It reached the gift and waits there for the others. */
  arrived: boolean;
  /** The blowing-up animation is over: from then on it is drawn from its body each frame. */
  grown: boolean;
  /** Soft bounces on the floor since the child last lifted it. */
  bounces: number;
  /** How squashed it is by a touch or a bounce (decays to 0). */
  squash: number;
  phase: number;
}

export interface Faller {
  kind: ThingKind;
  root: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  x: number;
  alt: number;
  baseX: number;
  baseAlt: number;
  /** Seconds since it appeared. */
  age: number;
  phase: number;
  /** A bird crosses to the right (1) or to the left (-1). */
  direction: 1 | -1;
  /** A little extra upward speed from a gesture, decays. */
  boost: number;
  busy: boolean;
  nextNudge: number;
  /** A pecker that was shooed (or has done its mischief) flies away. */
  fleeing: boolean;
}

interface Thorn {
  x: number;
  alt: number;
  image: Phaser.GameObjects.Image;
  /** Not before this time does it shove a balloon again (with no slips). */
  rest: number;
}

type Phase = 'play' | 'prize' | 'between';

export class Balloon extends Phaser.Scene {
  // --- For the tests ---------------------------------------------------------------
  /** Index of the round being played (0-based). */
  round = 0;
  spec!: RoundSpec;
  /** Clouds reached in this round (0: only the meadow). */
  reached = 0;
  /** Balloons popped since entering the scene. */
  popped = 0;
  /** Times a balloon was lifted by a touch or a header. */
  pushes = 0;
  /** Times a thing did its funny gesture because it was touched. */
  gestures = 0;
  /** Balloons waiting at the gift in this round. */
  arrived = 0;
  /** Peckers shooed away by a touch. */
  shooed = 0;
  phase: Phase = 'between';
  balloons: Floater[] = [];
  fallers: Faller[] = [];
  cat!: Cat;
  /** Altitude of the floor: the last cloud reached. */
  floorAlt = 0;
  /** The highest altitude a balloon has had in this round. */
  peak = 0;
  /** Tato shows what the voice does (D-57): the wind blows by itself for a moment. */
  show!: VoiceShow;

  private setbacks: Setbacks = 'gentle';
  private clouds: number[] = [];
  private view = 0;
  private clock = 0;
  private token = 0;
  private nextThing = 0;
  private nextPecker = 0;
  private thorns: Thorn[] = [];
  private nextStreak = 0;
  private world!: Phaser.GameObjects.Container;
  private bankLayer!: Phaser.GameObjects.Container;
  private thingLayer!: Phaser.GameObjects.Container;
  private actorLayer!: Phaser.GameObjects.Container;
  private banks: Phaser.GameObjects.Image[] = [];
  private goalSprite!: Phaser.GameObjects.Image;
  private marker!: Phaser.GameObjects.Container;
  private air!: Phaser.GameObjects.Container;
  private farClouds: Array<{ image: Phaser.GameObjects.Image; slot: number }> = [];
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super('Balloon');
  }

  create(): void {
    mountCommon(this);
    this.round = 0;
    this.reached = 0;
    this.popped = 0;
    this.pushes = 0;
    this.gestures = 0;
    this.balloons = [];
    this.fallers = [];
    this.clock = 0;
    this.token = 0;
    this.farClouds = [];
    this.banks = [];
    this.setbacks = readSettings().setbacks;
    this.phase = 'between';

    this.ensureTextures();
    paintedBackground(this, SKY);
    this.buildFarClouds();
    this.world = this.add.container(0, 0).setDepth(10);
    this.air = this.add.container(0, 0).setDepth(15);
    this.buildMarker();
    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 160, max: 520 },
        lifespan: 800,
        gravityY: 420,
        scale: { start: 0.9, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(60);

    this.buildRound(0);

    this.show = new VoiceShow(this, {
      game: 'Balloon',
      calm: () => this.calmForShow(),
      // Tato's mouth, on the screen: the waves go in `air`, which is not rebuilt with a round (the world is).
      mouth: () => this.mouthPoint(),
      // The thing the voice moves is the balloon: the wind leaves from just under it.
      effectAt: () => {
        const f = this.liveBalloons()[0];
        return this.phase === 'play' && f ? { x: f.body.x, y: this.screenY(f.body.alt) + 60 } : null;
      },
      // The same as a real voice: a push, and the wind blows upwards while `pretending` lasts (voiceOn).
      demo: () => {
        this.cat.talk(true);
        this.pushAll();
      },
      demoEnd: () => {
        if (!voice.speaking) this.cat.talk(false);
      },
      waves: { layer: this.air, scale: 1.6 },
      dir: () => (this.cat.x < MIDDLE_X ? 1 : -1),
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.unsubscribers = [
      voice.on('voiceStart', () => this.onVoiceStart()),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribers.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    });
  }

  // --- For the tests: where things are, in screen (canvas) coordinates -----------------

  /** Where to touch each balloon in the air. */
  get touchPoints(): Array<{ x: number; y: number }> {
    return this.liveBalloons().map((f) => ({ x: f.body.x, y: this.screenY(f.body.alt) }));
  }

  /** The things in the air and where to touch each one. */
  get thingPoints(): Array<{ kind: ThingKind; x: number; y: number }> {
    return this.fallers.map((f) => ({ kind: f.kind, x: f.x, y: this.screenY(f.alt) }));
  }

  /** Height above the floor of each balloon in the air, px. */
  get heights(): number[] {
    return this.liveBalloons().map((f) => f.body.alt - this.floorAlt);
  }

  /** Vertical speed of each balloon in the air (up is positive), px/s. */
  get speeds(): number[] {
    return this.liveBalloons().map((f) => f.body.vy);
  }

  /** Puts a thing in the air at a screen position (the tests use it to touch one without waiting). */
  addThing(kind: ThingKind, x: number, y: number): void {
    this.spawnFaller(kind, x, this.toAlt(y));
  }

  /** Whether the voice is blowing: the child's, or the pretended one of a show. */
  private voiceOn(): boolean {
    return voice.speaking || this.show.pretending;
  }

  /** Where Tato's mouth is on the screen (his layer slides with the camera). */
  private mouthPoint(): { x: number; y: number } | null {
    if (!this.cat?.active || this.phase !== 'play') return null;
    const head = this.cat.headPosition;
    return { x: head.x + (this.cat.x < MIDDLE_X ? 165 : -165), y: head.y + 80 + this.world.y };
  }

  /**
   * A show may start only when a second of wind cannot hurt: it is a round being played, every
   * balloon is blown up, there is no pecker, and above each balloon (as far as a push and the
   * wind can take it) there is no cloud of thorns. The floor is no danger: wind only lifts.
   */
  private calmForShow(): boolean {
    if (this.phase !== 'play' || this.data.get('leaving')) return false;
    const live = this.liveBalloons();
    if (live.length === 0 || live.some((f) => !f.grown)) return false;
    if (this.fallers.some((f) => THINGS[f.kind].chases)) return false;
    return live.every((f) => this.thorns.every((t) => t.alt < f.body.alt - 300 || t.alt > f.body.alt + SHOW_RISE));
  }

  // --- Coordinates -------------------------------------------------------------------------

  private screenY(altitude: number): number {
    return this.world.y - altitude;
  }

  private toAlt(screenY: number): number {
    return this.world.y - screenY;
  }

  // --- Textures and background ---------------------------------------------------------------

  private ensureTextures(): void {
    if (!this.textures.exists(CLOUD_KEY)) this.textures.addCanvas(CLOUD_KEY, paintCloudBank());
    if (!this.textures.exists(MEADOW_KEY)) this.textures.addCanvas(MEADOW_KEY, paintMeadow());
    if (!this.textures.exists(PUFF_KEY)) this.textures.addCanvas(PUFF_KEY, paintPuff());
  }

  /** Faint small clouds far behind: they slide down slowly as the climb goes up. */
  private buildFarClouds(): void {
    const xs = [260, 1500, 820, 1750, 120, 1140, 560];
    this.farClouds = xs.map((x, i) => {
      const image = this.add
        .image(x, 0, PUFF_KEY)
        .setDepth(-500)
        .setScale(0.5 + (i % 3) * 0.18)
        .setAlpha(0.55)
        .setFlipX(i % 2 === 0);
      return { image, slot: (i * 1900) / xs.length };
    });
  }

  /** A small gift at the top of the screen with an arrow, while the goal is still far above. */
  private buildMarker(): void {
    const glow = this.add.ellipse(0, 62, 190, 200, toNumber(P.sunGlow), 0.85);
    const arrow = this.add.graphics();
    for (const [width, color] of [[26, toNumber(P.starLine)], [14, toNumber(P.star)]] as const) {
      arrow.lineStyle(width, color, 1);
      arrow.lineBetween(-34, 22, 0, -10);
      arrow.lineBetween(0, -10, 34, 22);
    }
    this.marker = this.add.container(MARKER_X, 150, [glow, arrow]).setDepth(20).setAlpha(0);
  }

  // --- Building a round ----------------------------------------------------------------------

  /** Lays out the climb of a round: the meadow, the clouds, the gift, the cat and the first balloon(s). */
  private buildRound(index: number): void {
    this.token++;
    // Removing the clock's events below would leave a show's pretended voice on for ever.
    if (this.show) this.show.pretending = false;
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.world.removeAll(true);
    this.marker.getAll().slice(2).forEach((o) => o.destroy());

    this.round = index;
    this.spec = roundSpec(index);
    this.clouds = cloudAltitudes(this.spec);
    this.reached = 0;
    this.arrived = 0;
    this.floorAlt = 0;
    this.peak = 0;
    this.balloons = [];
    this.fallers = [];
    this.banks = [];
    this.view = this.floorAlt - 150;
    this.nextThing = this.clock + 2200;
    this.nextPecker = this.clock + (this.spec.peckers?.[0] ?? 0) * 0.6;
    this.nextStreak = 0;

    this.bankLayer = this.add.container(0, 0);
    this.thingLayer = this.add.container(0, 0);
    this.actorLayer = this.add.container(0, 0);
    this.world.add([this.bankLayer, this.thingLayer, this.actorLayer]);

    // Below the meadow the ground goes on, in case the screen is taller than the canvas.
    this.bankLayer.add(this.add.rectangle(CENTER_X, BANK_HEIGHT - BANK_SURFACE - 2, 3200, 2400, toNumber(P.grassShade)).setOrigin(0.5, 0));
    this.clouds.forEach((alt, k) => {
      const bank = this.add
        .image(CENTER_X + (k % 2 === 0 ? 0 : 140), -alt, k === 0 ? MEADOW_KEY : CLOUD_KEY)
        .setOrigin(0.5, BANK_SURFACE / BANK_HEIGHT)
        .setFlipX(k % 2 === 1);
      this.banks.push(bank);
      this.bankLayer.add(bank);
    });

    // The goal: a glow and the prize on the last cloud.
    const goalAlt = this.clouds[this.clouds.length - 1]!;
    const halo = this.add.ellipse(CENTER_X, -goalAlt - 150, 520, 400, toNumber(P.sunGlow), 0.7);
    this.goalSprite = this.add.image(CENTER_X, -goalAlt + 18, goalKey(this.spec.goal)).setOrigin(0.5, 0.97);
    this.bankLayer.add([halo, this.goalSprite]);
    this.tweens.add({ targets: this.goalSprite, y: this.goalSprite.y - 14, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: halo, alpha: 0.4, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.marker.add(this.add.image(0, 70, goalKey(this.spec.goal)).setScale(0.36));
    this.marker.setY(150);
    this.tweens.add({ targets: this.marker, y: 138, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    // Clouds of thorns in the way: a balloon has to go round them.
    this.thorns = thornSpots(this.spec).map((spot) => {
      const image = this.add.image(spot.x, -spot.alt, 'balloon-thorn');
      this.thingLayer.add(image);
      this.tweens.add({ targets: image, y: image.y - 16, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      return { ...spot, image, rest: 0 };
    });

    // The cat stands on the meadow; the balloon comes out beside it.
    this.cat = new Cat(this, CAT_X[0]!, -this.floorAlt + CAT_SINK).setScale(CAT_SCALE);
    this.actorLayer.add(this.cat);
    this.cat.wakeUp();
    const token = this.token;
    for (let i = 0; i < this.spec.balloons; i++) this.time.delayedCall(250 + i * 350, () => this.spawnBalloon(token));

    this.followCamera(1, true);
    this.phase = 'play';
  }

  /** After the gift: a short fade and the next round. */
  private nextRound(): void {
    this.phase = 'between';
    const camera = this.cameras.main;
    camera.fadeOut(260, 255, 246, 229);
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.buildRound(this.round + 1);
      camera.fadeIn(300, 255, 246, 229);
    });
  }

  // --- Balloons --------------------------------------------------------------------------------

  /** A new balloon comes out from the last cloud reached, beside the cat, apart from any other. */
  private spawnBalloon(token: number): void {
    if (token !== this.token || this.phase !== 'play') return;
    this.balloons = this.balloons.filter((f) => f.alive);
    const side = this.cat.x < MIDDLE_X ? 1 : -1;
    const taken = this.balloons.map((f) => f.body.x);
    let x = this.cat.x + side * 340;
    for (const offset of [0, 360, -360, 720, -720]) {
      const tryX = Phaser.Math.Clamp(this.cat.x + side * 340 + offset, MIN_X + 60, MAX_X - 60);
      x = tryX;
      if (taken.every((t) => Math.abs(t - tryX) > 300)) break;
    }
    const weight = this.spec.weight;
    const size = sizeOf(weight);
    const body = newBody(x, this.floorAlt + BOTTOM * size + 150, 160);
    const shown = size / BALLOON_SHARPNESS;
    const image = this.add.image(x, -body.alt, 'balloon-red').setOrigin(0.5, BALLOON_CENTER_Y / BALLOON_HEIGHT).setScale(0.1);
    const shadow = this.add.ellipse(x, -this.floorAlt + 6, 150, 34, COLOR.shadow, SHADOW_ALPHA);
    this.bankLayer.add(shadow);
    this.actorLayer.add(image);
    const floater: Floater = { body, weight, size, image, shadow, alive: true, arrived: false, grown: false, bounces: 0, squash: 0, phase: Math.random() * 6 };
    this.tweens.add({ targets: image, scale: shown, duration: 420, ease: 'Back.out', onComplete: () => (floater.grown = true) });
    balloonSounds.blow();
    this.burst(x, body.alt, 6);
    this.balloons.push(floater);
  }

  /** The balloons in the air: not popped, and not yet at the gift. */
  private liveBalloons(): Floater[] {
    return this.balloons.filter((f) => f.alive && !f.arrived);
  }

  /** Lifts a balloon: the child touched it, the cat headed it or the voice blew. */
  private lift(f: Floater, fromX: number | null, strength = 1): void {
    pushBody(f.body, f.weight, fromX, strength);
    f.bounces = 0;
    f.squash = 1;
    this.pushes++;
  }

  private popBalloon(f: Floater): void {
    session.note('slips');
    f.alive = false;
    this.popped++;
    sounds.explode();
    vibrate([30, 40, 30]);
    const { x, y } = f.image;
    // Scraps of red fly out and fall.
    for (let i = 0; i < 9; i++) {
      const bit = this.add.image(x, y, 'balloon-bit').setScale(0.6 + Math.random() * 0.5).setAngle(Math.random() * 360);
      this.actorLayer.add(bit);
      const angle = (i / 9) * Math.PI * 2 + Math.random() * 0.5;
      const reach = 140 + Math.random() * 160;
      this.tweens.add({
        targets: bit,
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach + 170,
        angle: bit.angle + 200,
        alpha: 0,
        duration: 760,
        ease: 'Quad.out',
        onComplete: () => bit.destroy(),
      });
    }
    this.burst(x, f.body.alt, 8);
    this.tweens.killTweensOf(f.image);
    f.image.destroy();
    f.shadow.destroy();
    // The cat is surprised: it stretches up and then springs back.
    this.cat.stretchTowards(this.cat.x + 40, this.cat.y - 420);
    const token = this.token;
    this.time.delayedCall(420, () => {
      if (token === this.token) this.cat.release();
    });
    // A new balloon from the last cloud reached. Nothing else is lost.
    this.time.delayedCall(NEW_BALLOON_MS, () => this.spawnBalloon(token));
  }

  /** The floor (the last cloud reached) under a balloon: it bounces softly or, if the adult chose so, pops. */
  private touchFloor(f: Floater): void {
    if (floorOutcome(this.setbacks, f.bounces) === 'pop') {
      this.popBalloon(f);
      return;
    }
    f.bounces++;
    bounceBody(f.body, this.floorAlt, f.size);
    f.squash = 1;
    balloonSounds.bounce();
    vibrate(12);
    this.bumpBank(this.reached);
  }

  /** A cloud puffs up a little when the balloon lands on it. */
  private bumpBank(k: number): void {
    const bank = this.banks[k];
    if (!bank) return;
    this.tweens.add({ targets: bank, scaleY: 1.05, duration: 120, yoyo: true, ease: 'Sine.out' });
  }

  /** A cloud was reached: it becomes the floor, the cat is there already and balloons left below it come out again. */
  private reachCloud(k: number): void {
    this.reached = k;
    this.floorAlt = this.clouds[k]!;
    sounds.found();
    vibrate([20, 40, 20]);
    this.bumpBank(k);
    this.burst(MIDDLE_X, this.floorAlt + 40, 14);
    this.tweens.killTweensOf(this.cat);
    this.cat.setPosition(CAT_X[k % 2]!, -this.floorAlt + CAT_SINK).setScale(0.1);
    this.tweens.add({ targets: this.cat, scale: CAT_SCALE, duration: 420, ease: 'Back.out' });
    this.cat.pet();
    const token = this.token;
    for (const f of this.liveBalloons()) {
      if (f.body.alt - BOTTOM * f.size >= this.floorAlt) continue;
      f.alive = false;
      this.tweens.killTweensOf(f.image);
      f.image.destroy();
      f.shadow.destroy();
      this.time.delayedCall(300, () => this.spawnBalloon(token));
    }
  }

  /** A balloon reaches the gift: it stays there, tied beside it, until all of them are up. */
  private arrive(f: Floater): void {
    f.arrived = true;
    const slot = this.arrived++;
    const goalAlt = this.clouds[this.clouds.length - 1]!;
    const x = CENTER_X + (slot - (this.spec.balloons - 1) / 2) * 230;
    f.shadow.setVisible(false);
    this.tweens.add({ targets: f.image, x, y: -(goalAlt + 210 + (slot % 2) * 40), angle: 0, duration: 520, ease: 'Cubic.inOut' });
    this.tweens.add({ targets: f.image, angle: { from: -4, to: 4 }, duration: 900, delay: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    sounds.found();
    vibrate([20, 40, 20]);
    this.burst(f.body.x, f.body.alt, 12);
    if (this.arrived >= this.spec.balloons) this.reachGoal();
  }

  /** Every balloon is at the gift: it jumps and sings, and then the prize. */
  private reachGoal(): void {
    this.phase = 'prize';
    const goalAlt = this.clouds[this.clouds.length - 1]!;
    const token = this.token;
    this.time.delayedCall(540, () => {
      if (token !== this.token) return;
      sounds.found();
      balloonSounds.chimes();
      vibrate([40, 60, 40]);
      this.burst(CENTER_X, goalAlt + 240, 26);
      this.tweens.add({ targets: this.goalSprite, scale: 1.3, duration: 220, yoyo: true, ease: 'Back.out' });
      this.cat.pet();
    });
    this.time.delayedCall(1100, () => {
      if (token === this.token) givePrize(this, () => this.nextRound());
    });
  }

  // --- Touches -------------------------------------------------------------------------------------

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.phase !== 'play' || this.data.get('leaving')) return;
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    const alt = this.toAlt(y);
    const wy = y - this.world.y;

    // A pecker comes first: shooing it is urgent, even when it is right on a balloon.
    const pecker = this.fallers.find((f) => THINGS[f.kind].chases && !f.fleeing && this.overThing(f, x, alt));
    if (pecker) return this.touchThing(pecker);
    const near = this.nearest(x, alt, CORE_RADIUS);
    if (near) return this.touchBalloon(near, x);
    if (this.overCat(x, wy)) return this.touchCat();
    const thing = this.fallers.find((f) => this.overThing(f, x, alt));
    if (thing) return this.touchThing(thing);
    const wide = this.nearest(x, alt, TOUCH_RADIUS);
    if (wide) this.touchBalloon(wide, x);
  }

  /** The balloon whose reach holds the touch, the closest one if two. */
  private nearest(x: number, alt: number, radius: number): Floater | null {
    let best: Floater | null = null;
    let bestDistance = Infinity;
    for (const f of this.liveBalloons()) {
      if (!balloonHit(f.body, x, alt, radius)) continue;
      const d = Math.hypot(x - f.body.x, alt - f.body.alt);
      if (d < bestDistance) {
        best = f;
        bestDistance = d;
      }
    }
    return best;
  }

  private overCat(x: number, wy: number): boolean {
    const head = this.cat.headPosition;
    const onHead = Phaser.Math.Distance.Between(x, wy, head.x, head.y) < 230;
    const onBody = Math.abs(x - this.cat.x) < 200 && wy > head.y && wy < this.cat.y + 40;
    return onHead || onBody;
  }

  private overThing(f: Faller, x: number, alt: number): boolean {
    const box = thingBox(f.kind);
    return Math.abs(x - f.x) < box.width / 2 && Math.abs(alt - f.alt) < box.height / 2;
  }

  private touchBalloon(f: Floater, x: number): void {
    this.lift(f, x);
    balloonSounds.boop();
    vibrate(10);
    this.burst(f.body.x + (x - f.body.x) * 0.5, f.body.alt - 40, 3);
  }

  /** The cat jumps and heads whatever balloon is close: it goes up. */
  private touchCat(): void {
    this.cat.pet();
    sounds.meow();
    vibrate(20);
    const base = -this.floorAlt + CAT_SINK;
    this.tweens.killTweensOf(this.cat);
    this.cat.y = base;
    this.tweens.add({ targets: this.cat, y: base - 120, duration: 170, yoyo: true, ease: 'Quad.out' });
    const token = this.token;
    this.time.delayedCall(170, () => {
      if (token !== this.token || this.phase !== 'play') return;
      let headed = false;
      for (const f of this.liveBalloons()) {
        if (Math.abs(f.body.x - this.cat.x) > HEADER_REACH_X || f.body.alt - this.floorAlt > HEADER_REACH_UP) continue;
        this.lift(f, this.cat.x, 1.25);
        headed = true;
      }
      if (!headed) return;
      balloonSounds.header();
      const head = this.cat.headPosition;
      this.burst(head.x, -head.y + 60, 8);
    });
  }

  private touchThing(f: Faller): void {
    if (f.busy || f.fleeing) return;
    this.gestures++;
    if (THINGS[f.kind].chases) this.shooed++;
    this.playGesture(f);
  }

  // --- Things that fall or cross ------------------------------------------------------------------------

  private spawnFaller(kind: ThingKind, x: number, alt: number): void {
    const spec = THINGS[kind];
    const image = this.add.image(0, 0, spec.key);
    const root = this.add.container(x, -alt, [image]);
    this.thingLayer.add(root);
    const direction: 1 | -1 = spec.crosses && x > MIDDLE_X ? -1 : 1;
    root.setScale(direction, 1);
    this.fallers.push({ kind, root, image, x, alt, baseX: x, baseAlt: alt, age: 0, phase: Math.random() * 6, direction, boost: 0, busy: false, nextNudge: 0, fleeing: false });
  }

  /** A new leaf, feather or bird from the round's list, just above (or beside) the screen. */
  private spawnNextThing(): void {
    const kind = Phaser.Utils.Array.GetRandom(this.spec.things);
    if (THINGS[kind].crosses) {
      // A bird crosses at the height of a balloon: it is there to bother.
      const fromLeft = Math.random() < 0.5;
      const target = Phaser.Utils.Array.GetRandom(this.liveBalloons()) as Floater | undefined;
      const alt = target ? target.body.alt + Phaser.Math.Between(-60, 160) : this.view + Phaser.Math.Between(480, 900);
      this.spawnFaller(kind, fromLeft ? -260 : 2180, alt);
    } else {
      this.spawnFaller(kind, Phaser.Math.Between(330, 1590), this.view + HEIGHT + 200);
    }
    const [min, max] = this.spec.thingEvery;
    this.nextThing = this.clock + Phaser.Math.Between(min, max);
  }

  private playGesture(f: Faller): void {
    f.busy = true;
    const { image } = f;
    const done = (): void => {
      f.busy = false;
      image.setAngle(0).setScale(1).setPosition(0, 0);
    };
    switch (THINGS[f.kind].gesture) {
      case 'twirl':
        balloonSounds.swish();
        this.tweens.add({ targets: image, scale: 1.35, duration: 380, yoyo: true, ease: 'Sine.out' });
        this.tweens.add({ targets: image, angle: 720, duration: 760, ease: 'Cubic.inOut', onComplete: done });
        break;
      case 'tickle':
        balloonSounds.tickle();
        f.boost = 240;
        this.tweens.chain({
          targets: image,
          tweens: [
            { angle: -28, x: -18, duration: 90, ease: 'Sine.out' },
            { angle: 28, x: 18, duration: 160, ease: 'Sine.inOut' },
            { angle: -20, x: -12, duration: 150, ease: 'Sine.inOut' },
            { angle: 0, x: 0, duration: 140, ease: 'Sine.in' },
          ],
          onComplete: done,
        });
        break;
      case 'flee':
        // Shooed: a squawk, a spin, and away it goes.
        sounds.tweet();
        balloonSounds.swish();
        vibrate(20);
        f.fleeing = true;
        this.tweens.add({ targets: image, angle: 360, scale: 0.8, duration: 420, ease: 'Sine.out', onComplete: done });
        break;
      case 'loop':
        sounds.tweet();
        this.tweens.add({ targets: image, angle: -360, y: -90, duration: 750, ease: 'Sine.inOut', onComplete: done });
        break;
    }
  }

  private updateFallers(dt: number): void {
    for (const f of this.fallers) {
      const spec = THINGS[f.kind];
      f.age += dt;
      const turn = ((f.age * 1000) / spec.period) * Math.PI * 2 + f.phase;
      if (spec.chases) {
        this.movePecker(f, dt, turn);
      } else if (spec.crosses) {
        f.baseX += f.direction * spec.speed * dt;
        f.x = f.baseX;
        f.alt = f.baseAlt + Math.sin(turn) * spec.sway;
        f.root.setScale(f.direction, 1 + Math.sin(f.age * 14) * 0.05);
      } else {
        f.boost *= Math.exp(-2.6 * dt);
        const up = this.voiceOn() ? 140 : 0;
        f.baseAlt -= (spec.speed - f.boost - up) * dt;
        f.alt = f.baseAlt;
        f.x = f.baseX + Math.sin(turn) * spec.sway;
        f.root.setAngle(Math.cos(turn) * 24);
      }
      f.root.setPosition(f.x, -f.alt);
    }
    // Gone: fell below the view or crossed it.
    this.fallers = this.fallers.filter((f) => {
      const gone = f.alt < this.view - 320 || f.x < -420 || f.x > 2340 || (f.fleeing && f.alt > this.view + HEIGHT + 400);
      if (gone) {
        f.root.destroy();
        if (THINGS[f.kind].chases && this.spec.peckers) this.nextPecker = this.clock + Phaser.Math.Between(...this.spec.peckers);
      }
      return !gone;
    });
    // Some of them nudge a balloon they meet, a little, from the third round.
    for (const f of this.fallers) {
      const push = nudgeOf(this.spec, f.kind);
      if (push === 0 || this.clock < f.nextNudge) continue;
      for (const b of this.liveBalloons()) {
        if (Math.hypot(b.body.x - f.x, b.body.alt - f.alt) > 200) continue;
        b.body.vx += (b.body.x >= f.x ? 1 : -1) * push;
        b.body.vy += push * 0.3;
        f.nextNudge = this.clock + 2600;
        if (!f.busy) this.playGesture(f);
        break;
      }
    }
  }

  /** A pecker flies straight at the nearest balloon; touched, or once it has pecked, it flies away. */
  private movePecker(f: Faller, dt: number, turn: number): void {
    if (f.fleeing) {
      f.baseX += f.direction * 760 * dt;
      f.baseAlt += 420 * dt;
    } else {
      let target: Floater | null = null;
      for (const b of this.liveBalloons()) {
        if (!target || Math.hypot(b.body.x - f.x, b.body.alt - f.alt) < Math.hypot(target.body.x - f.x, target.body.alt - f.alt)) target = b;
      }
      if (target) {
        const dx = target.body.x - f.baseX;
        const dy = target.body.alt - f.baseAlt;
        const d = Math.hypot(dx, dy) || 1;
        const speed = PECKER_SPEED[this.setbacks];
        f.baseX += (dx / d) * speed * dt;
        f.baseAlt += (dy / d) * speed * dt;
        if (Math.abs(dx) > 30) f.direction = dx > 0 ? 1 : -1;
        if (d < PECKER_REACH * target.size) {
          f.fleeing = true;
          f.direction = f.direction > 0 ? -1 : 1;
          if (sharpOutcome(this.setbacks) === 'pop') this.popBalloon(target);
          else {
            target.body.vx += (dx >= 0 ? 1 : -1) * 320;
            target.squash = 1;
            balloonSounds.boop();
          }
        }
      }
    }
    f.x = f.baseX;
    f.alt = f.baseAlt + Math.sin(turn) * THINGS[f.kind].sway;
    f.root.setScale(f.direction, 1 + Math.sin(f.age * 16) * 0.06);
  }

  /** A pecker comes in from a side, above the balloons, when it is its time. */
  private updatePeckers(): void {
    if (!this.spec.peckers || this.clock < this.nextPecker) return;
    if (this.fallers.some((f) => THINGS[f.kind].chases) || this.liveBalloons().length === 0) return;
    const fromLeft = Math.random() < 0.5;
    this.spawnFaller('pecker', fromLeft ? -200 : 2120, this.view + HEIGHT - 160);
    sounds.tweet();
  }

  /** A balloon that touches a cloud of thorns pops (or, with no slips, is shoved away). */
  private updateThorns(): void {
    for (const thorn of this.thorns) {
      for (const f of this.liveBalloons()) {
        if (!onThorn(f.body, f.size, thorn)) continue;
        if (sharpOutcome(this.setbacks) === 'pop') {
          this.popBalloon(f);
        } else if (this.clock >= thorn.rest) {
          thorn.rest = this.clock + 500;
          const away = f.body.x >= thorn.x ? 1 : -1;
          f.body.vx = away * 360;
          f.body.vy = f.body.alt >= thorn.alt ? 260 : -200;
          f.squash = 1;
          balloonSounds.bounce();
        }
        this.tweens.add({ targets: thorn.image, scale: 1.12, duration: 110, yoyo: true, ease: 'Sine.out' });
      }
    }
  }

  // --- The air ---------------------------------------------------------------------------------------------

  /** Streaks of wind: upwards while the child's voice lasts, sideways when the round has side wind. */
  private updateStreaks(): void {
    if (this.clock < this.nextStreak) return;
    const wind = windAt(this.spec, this.clock);
    if (this.voiceOn()) {
      this.nextStreak = this.clock + 110;
      this.streak(Phaser.Math.Between(260, 1660), 1260, 0, -1500, 90);
    } else if (this.spec.wind && Math.abs(wind) > 150) {
      this.nextStreak = this.clock + 650;
      const toRight = wind > 0;
      this.streak(toRight ? -260 : 2180, Phaser.Math.Between(320, 1000), toRight ? 2600 : -2600, 0, 0, !toRight);
    } else {
      this.nextStreak = this.clock + 200;
    }
  }

  private streak(x: number, y: number, dx: number, dy: number, angle: number, flip = false): void {
    const image = this.add.image(x, y, 'balloon-wind').setAngle(angle).setAlpha(0.8).setFlipX(flip).setScale(0.9 + Math.random() * 0.6);
    this.air.add(image);
    this.tweens.add({
      targets: image,
      x: x + dx,
      y: y + dy,
      alpha: 0,
      duration: dx === 0 ? 900 : 2400,
      ease: 'Sine.in',
      onComplete: () => image.destroy(),
    });
  }

  private burst(x: number, alt: number, count: number): void {
    this.sparks.explode(count, x, this.screenY(alt));
  }

  // --- The voice (D-35) ------------------------------------------------------------------------------------

  private onVoiceStart(): void {
    if (this.phase !== 'play') return;
    this.cat.talk(true);
    this.pushAll();
  }

  /** A short burst is one push; a long one keeps blowing upwards (stepBalloons). Not a touch: no `pushes`. */
  private pushAll(): void {
    for (const f of this.liveBalloons()) {
      pushBody(f.body, f.weight, null, 0.9);
      f.squash = 0.6;
    }
  }

  // --- Every frame -----------------------------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (!this.cat?.active) return;
    const dt = Math.min(delta, 100) / 1000;
    this.cat.tick(delta);

    if (this.phase === 'play') {
      this.clock += dt * 1000;
      this.stepBalloons(dt);
      this.updateFallers(dt);
      this.updateThorns();
      this.updatePeckers();
      if (this.clock >= this.nextThing && this.fallers.length < 3) this.spawnNextThing();
      this.updateStreaks();
    }
    this.followCamera(dt, false);
    this.draw(dt);
  }

  private stepBalloons(dt: number): void {
    const wind = windAt(this.spec, this.clock);
    const lift = this.voiceOn();
    for (let left = dt; left > 1e-6; left -= STEP) {
      const h = Math.min(left, STEP);
      for (const f of this.balloons) if (f.alive && !f.arrived) stepBody(f.body, h, { weight: f.weight, wind, lift });
    }
    for (const f of this.liveBalloons()) {
      this.peak = Math.max(this.peak, f.body.alt);
      if (onFloor(f.body, this.floorAlt, f.size)) this.touchFloor(f);
    }
    for (const f of this.liveBalloons()) {
      const k = cloudsReached(this.spec, f.body.alt);
      if (k > this.reached) {
        this.reachCloud(k);
        break;
      }
    }
    for (const f of this.liveBalloons()) if (this.phase === 'play' && goalReached(this.spec, f.body.alt)) this.arrive(f);
  }

  /** The camera slides to keep the balloons in view and the last cloud on screen as long as it can. */
  private followCamera(dt: number, instant: boolean): void {
    const live = this.liveBalloons();
    const follow = live.length ? live.reduce((sum, f) => sum + f.body.alt, 0) / live.length : this.floorAlt + BOTTOM;
    // Once the gift is reached the camera frames it, whatever the balloon does.
    const target = this.phase === 'prize' ? this.clouds[this.clouds.length - 1]! - 780 : cameraTarget(this.spec, this.floorAlt, follow);
    this.view = instant ? target : this.view + (target - this.view) * (1 - Math.exp(-CAMERA_RATE * dt));
    this.world.setY(HEIGHT + this.view);
  }

  private draw(dt: number): void {
    for (const f of this.balloons) {
      if (!f.alive) continue;
      const { body } = f;
      f.squash = Math.max(0, f.squash - dt * 4);
      const shown = f.size / BALLOON_SHARPNESS;
      if (f.grown) f.image.setScale(shown * (1 + f.squash * 0.1), shown * (1 - f.squash * 0.12));
      if (f.arrived) continue;
      if (this.phase === 'play' || !f.grown) {
        f.image.setPosition(body.x, -body.alt);
        f.image.setAngle(Phaser.Math.Clamp(body.vx * 0.05, -13, 13) + Math.sin(this.clock / 480 + f.phase) * 2.2);
      }
      const gap = Math.max(0, body.alt - BOTTOM * f.size - this.floorAlt);
      const grow = Phaser.Math.Clamp(1 - gap / 1600, 0.3, 1);
      f.shadow.setPosition(body.x, -this.floorAlt + 6).setSize(190 * grow, 34 * grow).setAlpha(SHADOW_ALPHA * (0.5 + grow * 0.5));
    }
    // Far clouds slide down slowly.
    for (const c of this.farClouds) c.image.setY(((c.slot + this.view * 0.3) % 1900) - 350);
    // The gift marker: only while the gift is far above the screen.
    const goalScreen = this.screenY(this.clouds[this.clouds.length - 1]!);
    this.marker.setAlpha(Phaser.Math.Clamp((470 - goalScreen) / 150, 0, 1) * 0.95);
  }
}
