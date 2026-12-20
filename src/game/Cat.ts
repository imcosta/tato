// The hero cat. It is made of pieces (cape, tail, body, head) that are laid
// out every frame from a few numbers: how stretched it is, which way it leans
// and how high it flies. That way it can be stretched with a finger and it
// springs back by itself, like a rubber band.

import * as Phaser from 'phaser';
import { CAT_SHARPNESS } from '../art/cat';

export type CatState = 'asleep' | 'awake';
export type Face = 'asleep' | 'awake' | 'talking' | 'surprised' | 'happy' | 'yawning';

const SCALE = 1 / CAT_SHARPNESS;
const BODY_HEIGHT = 340;
/** How far up the body the neck is, from 0 to 1. */
const NECK = 0.8;
/** Distance from the neck to the centre of the head. */
const NECK_TO_HEAD = 130;
const ASLEEP_STRETCH = 0.72;
const MAX_ALTITUDE = 260;

export class Cat extends Phaser.GameObjects.Container {
  state: CatState = 'asleep';
  /** Height above the floor, in pixels. */
  altitude = 0;
  onTakeoff: () => void = () => {};
  onLand: (force: number) => void = () => {};
  onRelease: (stretch: number) => void = () => {};

  private cape: Phaser.GameObjects.Image;
  private tail: Phaser.GameObjects.Image;
  private torso: Phaser.GameObjects.Image;
  private head: Phaser.GameObjects.Image;

  // Stretch (1 = normal) and lean (radians), with their velocities.
  private stretch = ASLEEP_STRETCH;
  private stretchVel = 0;
  private lean = 0;
  private leanVel = 0;
  private altitudeVel = 0;

  private grabbed = false;
  private grabStretch = 1;
  private grabLean = 0;
  private talking = false;
  private fixedFace: Face | null = null;
  private faceUntil = 0;
  private mouthUntil = 0;
  private doubtFrom = 0;
  private doubtUntil = 0;
  private clock = 0;
  private airborne = false;
  // A rhythm that drives the body (a dance, a laugh): see `sway`.
  private swayLean = 0;
  private swayStretch = 0;
  private swayPeriod = 600;
  private shiverUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.cape = scene.add.image(0, 0, 'cat-cape').setOrigin(0.5, 0.02);
    this.tail = scene.add.image(0, 0, 'cat-tail').setOrigin(24 / 280, 176 / 200).setScale(SCALE);
    this.torso = scene.add.image(0, 0, 'cat-body').setOrigin(0.5, 1);
    this.head = scene.add.image(0, 0, 'cat-head-asleep').setOrigin(0.5, 0.87).setScale(SCALE);
    this.add([this.cape, this.tail, this.torso, this.head]);
    scene.add.existing(this);
    this.layout();
  }

  /** Position of the centre of the head, in scene coordinates. */
  get headPosition(): Phaser.Math.Vector2 {
    const length = BODY_HEIGHT * this.stretch * NECK + NECK_TO_HEAD;
    return new Phaser.Math.Vector2(
      this.x + Math.sin(this.lean) * length * this.scaleX,
      this.y - this.altitude - Math.cos(this.lean) * length * this.scaleY,
    );
  }

  get flying(): boolean {
    return this.airborne;
  }

  private get rest(): number {
    return this.state === 'asleep' ? ASLEEP_STRETCH : 1;
  }

  wakeUp(): void {
    if (this.state === 'awake') return;
    this.state = 'awake';
    this.stretchVel = 9; // It jumps up.
    this.altitudeVel = 900;
    this.airborne = true;
    this.show('surprised', 650);
  }

  sleep(): void {
    if (this.state === 'asleep') return;
    this.state = 'asleep';
    this.talking = false;
    this.show('yawning', 900);
  }

  /** A touch: a little hop and a happy face. */
  pet(): void {
    if (this.state === 'asleep') return;
    this.stretchVel = -5;
    if (!this.airborne) {
      this.altitudeVel = 520;
      this.airborne = true;
    }
    this.show('happy', 700);
  }

  /** While the child uses the voice, the cat opens its mouth and flies. */
  talk(on: boolean): void {
    if (this.state === 'asleep') return;
    if (on && !this.talking && this.altitude < 5) this.onTakeoff();
    this.talking = on;
    if (on) this.airborne = true;
  }

  /** Shows a face for a while (a laugh, a surprise), whatever else is going on. */
  face(face: Face, ms: number): void {
    if (this.state === 'asleep') return;
    this.show(face, ms);
  }

  /** A little jump, without changing the face. Does nothing in the air or asleep. */
  hop(speed = 520): void {
    if (this.state === 'asleep' || this.airborne) return;
    this.altitudeVel = speed;
    this.airborne = true;
  }

  /**
   * Moves the body to a rhythm until `still()`: it leans from side to side by `lean` radians and
   * stretches up by `stretch` (0.2 = a fifth taller) twice per `periodMs`. A dance, a rocking.
   */
  sway(lean: number, stretch: number, periodMs: number): void {
    this.swayLean = lean;
    this.swayStretch = stretch;
    this.swayPeriod = Math.max(120, periodMs);
  }

  still(): void {
    this.swayLean = 0;
    this.swayStretch = 0;
  }

  /** A quick shake of the whole body for a while (shaking water off, a fit of laughter). */
  shiver(ms: number): void {
    this.shiverUntil = this.clock + ms;
  }

  /** Moves the mouth for a while, as if repeating what it heard. */
  mouth(ms: number): void {
    this.mouthUntil = this.clock + ms;
  }

  /** A doubtful look for a while: the head tilts to one side and the eyes close slowly now and then, as if saying "hmm?". */
  doubt(ms: number): void {
    if (this.state === 'asleep') return;
    this.doubtFrom = this.clock;
    this.doubtUntil = this.clock + ms;
  }

  /** The finger grabs it and stretches it towards a point of the scene. */
  stretchTowards(x: number, y: number): void {
    const dx = (x - this.x) / this.scaleX;
    const dy = Math.min(-60, (y - (this.y - this.altitude)) / this.scaleY);
    const length = Math.hypot(dx, dy);
    this.grabbed = true;
    this.grabLean = Phaser.Math.Clamp(Math.atan2(dx, -dy), -1.15, 1.15);
    this.grabStretch = Phaser.Math.Clamp((length - NECK_TO_HEAD) / (BODY_HEIGHT * NECK), 0.4, 2.5);
  }

  release(): void {
    if (!this.grabbed) return;
    this.grabbed = false;
    this.onRelease(Math.abs(this.stretch - this.rest) + Math.abs(this.lean));
  }

  tick(deltaMs: number): void {
    // Short fixed steps: the cat moves just as fast even when the device
    // draws few frames per second.
    let left = Math.min(deltaMs, 250);
    while (left > 0) {
      const step = Math.min(left, 12);
      this.simulate(step);
      left -= step;
    }
    this.layout();
  }

  private simulate(deltaMs: number): void {
    const dt = deltaMs / 1000;
    this.clock += deltaMs;

    if (this.grabbed) {
      // Follows the finger with a little lag, so it feels soft.
      const follow = 1 - Math.exp(-dt * 22);
      this.stretchVel = ((this.grabStretch - this.stretch) * follow) / dt;
      this.leanVel = ((this.grabLean - this.lean) * follow) / dt;
      this.stretch += (this.grabStretch - this.stretch) * follow;
      this.lean += (this.grabLean - this.lean) * follow;
    } else {
      // Spring back to the resting pose.
      const stiffness = this.state === 'asleep' ? 60 : 150;
      const damping = this.state === 'asleep' ? 9 : 7;
      const beat = (this.clock / this.swayPeriod) * Math.PI * 2;
      const moving = this.state === 'awake';
      const shake = moving && this.clock < this.shiverUntil ? Math.sin(this.clock / 22) * 0.09 : 0;
      const restStretch = this.rest + (moving ? this.swayStretch * Math.abs(Math.sin(beat)) : 0);
      const restLean = (moving ? this.swayLean * Math.sin(beat) : 0) + shake;
      this.stretchVel += ((restStretch - this.stretch) * stiffness - this.stretchVel * damping) * dt;
      this.stretch = Phaser.Math.Clamp(this.stretch + this.stretchVel * dt, 0.35, 2.6);
      this.leanVel += ((restLean - this.lean) * 130 - this.leanVel * 6) * dt;
      this.lean += this.leanVel * dt;
    }

    // Flight.
    if (this.airborne) {
      if (this.talking && this.state === 'awake') {
        const target = MAX_ALTITUDE + Math.sin(this.clock / 260) * 22;
        this.altitudeVel += ((target - this.altitude) * 14 - this.altitudeVel * 5) * dt;
      } else {
        this.altitudeVel -= 2600 * dt;
      }
      this.altitude += this.altitudeVel * dt;
      if (this.altitude <= 0 && this.altitudeVel < 0) {
        const force = Phaser.Math.Clamp(-this.altitudeVel / 1500, 0, 1);
        this.altitude = 0;
        this.altitudeVel = 0;
        this.airborne = false;
        this.stretchVel = -3 - force * 7; // It squashes on landing.
        this.onLand(force);
      }
    }
  }

  private show(face: Face, ms: number): void {
    this.fixedFace = face;
    this.faceUntil = this.clock + ms;
  }

  private currentFace(): Face {
    if (this.fixedFace && this.clock < this.faceUntil) return this.fixedFace;
    if (this.state === 'asleep') return 'asleep';
    // A slow blink while it doubts.
    if (this.clock < this.doubtUntil && (this.clock - this.doubtFrom) % 900 > 640) return 'asleep';
    if (this.talking) return 'talking';
    if (this.clock < this.mouthUntil) return Math.floor(this.clock / 110) % 2 === 0 ? 'talking' : 'awake';
    if (this.grabbed && this.stretch > 1.5) return 'surprised';
    return 'awake';
  }

  /** How much the head is tilted by a doubt right now (radians): eases in, sways a little, eases out. */
  private doubtTilt(): number {
    if (this.clock >= this.doubtUntil) return 0;
    const ease = Math.min(1, (this.clock - this.doubtFrom) / 220, (this.doubtUntil - this.clock) / 260);
    return Math.max(0, ease) * (0.3 + Math.sin(this.clock / 330) * 0.05);
  }

  private layout(): void {
    const asleep = this.state === 'asleep';
    // Breathing: slow and deep when asleep.
    const breath = asleep ? Math.sin(this.clock / 510) * 0.035 : Math.sin(this.clock / 420) * 0.012;
    const tall = this.stretch + (this.grabbed ? 0 : breath);
    const wide = Phaser.Math.Clamp(1 / Math.sqrt(tall), 0.62, 1.5);
    const a = this.lean;
    const base = -this.altitude;

    this.torso.setPosition(0, base).setScale(SCALE * wide, SCALE * tall).setRotation(a);

    const neckLength = BODY_HEIGHT * tall * NECK;
    const neckX = Math.sin(a) * neckLength;
    const neckY = base - Math.cos(a) * neckLength;

    const headDrop = asleep ? 26 : 0;
    this.head
      .setPosition(neckX, neckY + headDrop)
      .setRotation(a * 0.7 + (asleep ? 0.1 : 0) + this.leanVel * 0.02 + this.doubtTilt())
      .setTexture(`cat-head-${this.currentFace()}`);

    // The cape hangs from the neck to the floor; in the air it opens and flutters.
    const inAir = this.altitude > 20;
    const flutter = inAir ? Math.sin(this.clock / 90) * 0.06 : Math.sin(this.clock / 700) * 0.015;
    const capeLength = (neckLength + 30) / 400;
    this.cape
      .setPosition(neckX + Math.sin(a) * 30, neckY - Math.cos(a) * 30)
      .setRotation(a + flutter)
      .setScale(SCALE * (inAir ? 1.3 : 1.05) * Math.max(wide, 0.9), SCALE * capeLength * (inAir ? 1.12 : 1));

    const wag = asleep ? Math.sin(this.clock / 900) * 0.05 : Math.sin(this.clock / 230) * 0.2;
    this.tail.setPosition(118 * wide, base - 22).setRotation(wag + (inAir ? 0.5 : 0));
  }
}
