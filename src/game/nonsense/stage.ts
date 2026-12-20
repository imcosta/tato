// What an effect plays on: the actors and a "stage" that creates tweens,
// timers, images and particles for it and keeps track of all of them, so
// everything can be cleaned up at the end (or if the scene leaves halfway).
// The same effects are used by the scene and by the prize, which runs on top
// of any other scene.

import * as Phaser from 'phaser';
import type { Thing } from '../../content/nonsense';
import type { Cat } from '../Cat';
import { PALETTE as P, toNumber } from '../colors';

/** Confetti colours: the soft palette, never the hero red. */
const CONFETTI_TINTS = [P.yellow, P.blue, P.sage, P.lilac, P.star, P.blueLight].map(toNumber);

export interface Point {
  x: number;
  y: number;
}

/** Something that takes part in an effect: one of the things, or the cat. */
export interface Actor {
  id: string;
  /** Container whose origin is the actor's base (bottom center). */
  body: Phaser.GameObjects.Container;
  /** Unscaled size. For the cat, `height` is up to the top of its head. */
  width: number;
  height: number;
  /** Resting scale. */
  scale: number;
  /** Where it rests. */
  home: Point;
  /** Main image (things only). */
  image?: Phaser.GameObjects.Image;
  /** Texture the image rests with. */
  texture?: string;
  cat?: Cat;
}

/** Creates a thing as an actor: a container with the drawing standing on its origin. */
export function createThing(scene: Phaser.Scene, thing: Thing, x: number, y: number): Actor {
  const image = scene.add.image(0, 0, thing.texture).setOrigin(0.5, 1);
  const body = scene.add.container(x, y, [image]).setName(`thing-${thing.id}`);
  return { id: thing.id, body, width: thing.width, height: thing.height, scale: 1, home: { x, y }, image, texture: thing.texture };
}

type TweenConfig = Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'onComplete'>;

export class Stage {
  /** Goes above 1 when the child uses his voice during the effect: everything gets bigger. */
  intensity = 1;

  private tweenList: Phaser.Tweens.Tween[] = [];
  private timers: Phaser.Time.TimerEvent[] = [];
  private objects: Phaser.GameObjects.GameObject[] = [];
  private followers = new Map<Actor, () => void>();
  private cleared = false;

  /**
   * @param speed Higher plays everything faster (the prize uses it to stay short).
   * @param depth Depth for loose pieces (clouds, confetti, moon).
   * @param floor Height of the floor, for effects that come back down to it.
   */
  constructor(
    readonly scene: Phaser.Scene,
    readonly speed = 1,
    readonly depth = 40,
    readonly floor = 1050,
  ) {
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.clear, this);
  }

  ms(n: number): number {
    return n / this.speed;
  }

  private scaled(cfg: TweenConfig): TweenConfig {
    const out: TweenConfig = { ...cfg };
    for (const key of ['duration', 'delay', 'hold', 'repeatDelay'] as const) {
      if (typeof out[key] === 'number') out[key] = this.ms(out[key]);
    }
    if (out.duration === undefined) out.duration = this.ms(300);
    return out;
  }

  /** A tween that resolves when it ends. */
  tween(cfg: TweenConfig): Promise<void> {
    return new Promise((resolve) => {
      this.tweenList.push(this.scene.tweens.add({ ...this.scaled(cfg), onComplete: () => resolve() }));
    });
  }

  /** A tween that is not awaited (usually one that repeats forever). */
  loop(cfg: TweenConfig): Phaser.Tweens.Tween {
    const t = this.scene.tweens.add(this.scaled(cfg));
    this.tweenList.push(t);
    return t;
  }

  /** Calls `onUpdate` with t going from 0 to 1, eased. */
  count(ms: number, onUpdate: (t: number) => void, ease = 'Linear'): Promise<void> {
    return new Promise((resolve) => {
      this.tweenList.push(
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: this.ms(ms),
          ease,
          onUpdate: (tw) => onUpdate(tw.getValue() ?? 0),
          onComplete: () => {
            onUpdate(1);
            resolve();
          },
        }),
      );
    });
  }

  wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.timers.push(this.scene.time.delayedCall(this.ms(ms), () => resolve()));
    });
  }

  every(ms: number, fn: () => void): Phaser.Time.TimerEvent {
    const t = this.scene.time.addEvent({ delay: this.ms(ms), loop: true, callback: fn });
    this.timers.push(t);
    return t;
  }

  /** A loose image, or a piece attached to an actor (in its local coordinates, behind it). */
  image(x: number, y: number, key: string, parent?: Actor): Phaser.GameObjects.Image {
    const img = this.scene.add.image(x, y, key);
    if (parent) parent.body.addAt(img, 0);
    else img.setDepth(this.depth + 5);
    this.objects.push(img);
    return img;
  }

  emitter(key: string, cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig): Phaser.GameObjects.Particles.ParticleEmitter {
    const e = this.scene.add.particles(0, 0, key, { emitting: false, ...cfg }).setDepth(this.depth + 6);
    this.objects.push(e);
    return e;
  }

  /** A burst of confetti. */
  confetti(x: number, y: number, amount: number): void {
    const e = this.emitter('confetti', {
      speed: { min: 350, max: 1000 },
      angle: { min: 200, max: 340 },
      gravityY: 1100,
      lifespan: 1500,
      rotate: { min: 0, max: 360 },
      scale: { min: 0.8, max: 1.4 },
      tint: CONFETTI_TINTS,
    });
    e.explode(Math.round(amount), x, y);
  }

  /** Top of an actor, following its rotation, scale and (for the cat) its flight. */
  top(a: Actor, fraction = 1): Point {
    const sy = Math.abs(a.body.scaleY);
    const h = a.height * sy * fraction + (a.cat ? a.cat.altitude * sy : 0);
    return { x: a.body.x + Math.sin(a.body.rotation) * h, y: a.body.y - Math.cos(a.body.rotation) * h };
  }

  center(a: Actor): Point {
    return this.top(a, 0.5);
  }

  /** Keeps `a` sitting on top of `b` every frame. */
  follow(a: Actor, b: Actor, tilt = 0): void {
    const sink = 14;
    this.followers.set(a, () => {
      const p = this.top(b);
      const r = b.body.rotation;
      a.body.setPosition(p.x - Math.sin(r) * sink, p.y + Math.cos(r) * sink);
      a.body.setRotation(r + tilt);
    });
  }

  unfollow(a: Actor): void {
    this.followers.delete(a);
  }

  private onUpdate(): void {
    for (const fn of this.followers.values()) fn();
  }

  /** Stops and destroys everything this stage created. Actors are left as they are. */
  clear(): void {
    if (this.cleared) return;
    this.cleared = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.clear, this);
    this.followers.clear();
    for (const t of this.tweenList) t.remove();
    for (const t of this.timers) t.remove(false);
    for (const o of this.objects) o.destroy();
    this.tweenList = [];
    this.timers = [];
    this.objects = [];
  }
}
