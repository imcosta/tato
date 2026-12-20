// The sleeping cat's room is made of features (the speaker and its party, the toys, the bath,
// bedtime...). Each one is a small object the scene calls; they share the room through `Room`
// and never touch one another directly: what happened is told with `room.did(...)` and heard
// with `room.on(...)`.

import type * as Phaser from 'phaser';
import type { Toy } from '../../art/toys';
import type { Cat } from '../Cat';

/** Where things stand, in canvas pixels (the visible canvas is 1920 x 1200; wider screens show more at the sides). */
export const FLOOR = 1030;
export const CAT_X = 700;
export const BASKET_X = 1560;
export const PLATE_X = 1220;
/** The speaker stands on the floor, at the left of the cushion (which spans x 380..1020). */
export const SPEAKER = { x: 180, y: FLOOR };
/** A lamp on the wall above the speaker: touching it turns the room's light off and on. */
export const LAMP = { x: 230, y: 360 };
/** The folded blanket lies on the left end of the cushion. */
export const BLANKET = { x: 430, y: FLOOR - 40 };
/** A small shelf on the wall above the plate: the soap that starts a bath stands on it. */
export const SHELF = { x: 1220, y: 620 };
/** The mirror ball comes down from the ceiling here. */
export const BALL = { x: 1000, y: 250 };
/** Tato's thought bubble (what he feels like) floats here, right of his head. */
export const BUBBLE = { x: 1000, y: 470 };

/** Drawing order. The cat is at 10 and the night veil at 20: what is above 20 is not darkened by the night. */
export const DEPTH = {
  wall: 3,
  behindCat: 8,
  cat: 10,
  toys: 11,
  furniture: 12,
  onCat: 14,
  veil: 20,
  lights: 22,
  fx: 30,
  bubble: 40,
} as const;

/**
 * Things that happened in the room. Toys are told as 'toy:<kind>' with the toy's kind
 * (the part of its texture key after 'toy-', e.g. 'toy:ball').
 */
export type Did =
  | 'woke'
  | 'napped'
  | 'fed'
  | 'petted'
  | 'tickled'
  | 'music'
  | 'lullaby'
  | 'party'
  | 'musicOff'
  | 'bathed'
  | 'covered'
  | 'lightsOut'
  | 'lightsOn'
  | 'slept'
  | 'newDay'
  | `toy:${string}`;

/** What the features tell one another through the room. Each field has ONE writer, named here. */
export interface RoomState {
  /** Tato is tired and would like to go to bed. Written by the bedtime feature. */
  sleepy: boolean;
  /** Tato got dirty playing or eating and would like a bath. Written by the bath feature. */
  dirty: boolean;
  /** Music is sounding. Written by the party feature. */
  music: boolean;
  /** The lamp is off. Written by the bedtime feature. */
  dark: boolean;
}

export interface Room {
  readonly scene: Phaser.Scene;
  readonly cat: Cat;
  readonly state: RoomState;
  /** Tato is awake (not asleep on his cushion). */
  awake(): boolean;
  /**
   * A feature that needs Tato for itself for a while (the bath, a dance, being tucked in) asks for
   * him: false if another one has him. While he is held the scene does not stretch him, pet him,
   * let him fall asleep or run a voice show. Always `release` afterwards.
   */
  hold(name: string): boolean;
  release(name: string): void;
  /** Who holds Tato now, or null. */
  readonly holder: string | null;
  /** The child did something: the room stays awake (no nap, no voice show right now). */
  touched(): void;
  /** The toys and food that are in the room now. */
  toys(): Phaser.Physics.Matter.Image[];
  spawnToy(kind: Toy, x: number, y: number, vx?: number, vy?: number): Phaser.Physics.Matter.Image;
  /** Takes a toy out of the physics world and of the list; the caller then animates and destroys it. */
  takeToy(toy: Phaser.Physics.Matter.Image): void;
  /** The centre of Tato's head and his mouth, now. */
  head(): Phaser.Math.Vector2;
  mouth(): Phaser.Math.Vector2;
  /** A burst of little stars. */
  sparkle(x: number, y: number, count?: number): void;
  /** Wakes Tato up (with the jump and the stars) or lets him fall asleep on the cushion, as the scene does it. */
  wakeUp(): void;
  fallAsleep(): void;
  /** Darkens (1) or lights (0) the room with the night veil, in `ms`. */
  dim(alpha: number, ms: number): void;
  /** Tells everybody that something happened. */
  did(what: Did): void;
  /** Hears what happens; returns the function that stops hearing. */
  on(listener: (what: Did) => void): () => void;
}

/** One part of the room. Every method is optional. */
export interface Feature {
  /**
   * A finger went down at (x, y). Return true to take it: no other feature and not the scene will
   * get it, and `move` / `up` of this finger come to this feature only. Asked in the scene's order.
   */
  down?(x: number, y: number, pointer: Phaser.Input.Pointer): boolean;
  move?(x: number, y: number, pointer: Phaser.Input.Pointer): void;
  up?(x: number, y: number, pointer: Phaser.Input.Pointer): void;
  /**
   * The child tapped the awake Tato (a touch without dragging) at (x, y). Return true if this
   * feature answered it (a tickle...); otherwise the scene does its usual little hop and meow.
   */
  tapCat?(x: number, y: number): boolean;
  /** A toy or a piece of food bumped into the awake Tato. Return true if this feature did something with it. */
  toyHitCat?(toy: Phaser.Physics.Matter.Image): boolean;
  /** The child's voice started (true) or ended (false). */
  voice?(on: boolean): void;
  update?(deltaMs: number): void;
  /** In the middle of something that a nap or a voice show must not interrupt. */
  busy?(): boolean;
  /** Tato sleeps for the night (the dream, the prize): no voice and no bump wakes him now. */
  deepSleep?(): boolean;
  /** The scene is shutting down. Things added to the scene are destroyed by Phaser; stop sounds and timers of your own. */
  destroy?(): void;
}
