// Tato's wishes: now and then he thinks of something he feels like, as a picture in a thought
// bubble (never text): food, the ball, the yarn, a caress, music, a bath, bed. If the child gives
// him that, he celebrates; if the child does something else, that thing works as always and the
// bubble just fades. It is a proposal, never a test: no wrong answer, no error sound, no insisting.

import * as Phaser from 'phaser';
import { sounds, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import { ROTATION, WishClock, fulfils, nextWish, stillWanted, type WishKind } from '../../content/room-wishes';
import { vibrate } from '../screen';
import { BUBBLE, DEPTH, type Feature, type Room } from './types';

/** What the toys feature needs to know: the wish he has now (so the toy he wishes for comes out soon). */
export interface WishNow {
  kind: WishKind;
  /** Grows with every wish, so a new wish with the same kind is told apart from the one before. */
  id: number;
}
export const wishing = new WeakMap<Room, () => WishNow | null>();

/** The picture inside the bubble, and how big it is drawn (the drawings come from art/toys.ts). */
const PICTURE: Record<WishKind, { keys: string[]; scale: number }> = {
  food: { keys: ['food-fish', 'food-cookie'], scale: 0.78 },
  ball: { keys: ['toy-ball'], scale: 1.1 },
  yarn: { keys: ['toy-yarn'], scale: 1.15 },
  caress: { keys: ['wish-caress'], scale: 0.8 },
  music: { keys: ['wish-music'], scale: 0.8 },
  bath: { keys: ['wish-bath'], scale: 0.8 },
  bed: { keys: ['wish-bed'], scale: 0.8 },
};
const FOOD_SCALE: Record<string, number> = { 'food-fish': 0.78, 'food-cookie': 1.1 };

/** Where the cloud's picture sits inside its drawing (so the picture lands on BUBBLE). */
const CLOUD_ORIGIN = { x: 196 / 360, y: 148 / 310 };
/** After a wish is given, he waits for the eating, the toy or the bath to finish before he celebrates (ms, at most). */
const CELEBRATE_AFTER: Partial<Record<WishKind, number>> = { food: 1300, ball: 300, yarn: 3500, bath: 600, caress: 150 };
const WAIT_FOR_HOLDER = 4000;

export interface WishesFeature extends Feature {
  /** The wish showing now, or null. */
  readonly wish: WishKind | null;
  /** How many wishes were shown and how many the child fulfilled, since entering. */
  readonly shown: number;
  readonly fulfilled: number;
  /** Shows a wish right away (for the tests). */
  force(kind: WishKind): void;
  /** The thought bubble, while it is on screen (for the tests). */
  readonly bubble: Phaser.GameObjects.Container | null;
}

export function createWishes(room: Room): WishesFeature {
  const scene = room.scene;
  const clock = new WishClock();
  let current: WishNow | null = null;
  let bubble: Phaser.GameObjects.Container | null = null;
  let last: WishKind | null = null;
  let cursor = Math.floor(Math.random() * ROTATION.length);
  let ids = 0;
  /** A wish forced by a test is not dropped when the state it depends on is not set. */
  let forced = false;
  let shown = 0;
  let fulfilled = 0;
  let celebration: { at: number; until: number } | null = null;
  /** The game's own time: the sum of the frame times (what timers and tweens run on, even when frames are slow). */
  let clockNow = 0;

  wishing.set(room, () => current);

  function hideBubble(fade: boolean): void {
    const old = bubble;
    bubble = null;
    if (!old) return;
    scene.tweens.killTweensOf(old);
    if (!fade) {
      old.destroy();
      return;
    }
    scene.tweens.add({ targets: old, alpha: 0, scale: 0.85, duration: 900, ease: 'Sine.in', onComplete: () => old.destroy() });
  }

  function show(kind: WishKind): void {
    hideBubble(false);
    forced = false;
    const picture = PICTURE[kind];
    const key = Phaser.Utils.Array.GetRandom(picture.keys);
    const scale = kind === 'food' ? (FOOD_SCALE[key] ?? 1) : picture.scale;
    const cloud = scene.add.image(0, 0, 'wish-bubble').setOrigin(CLOUD_ORIGIN.x, CLOUD_ORIGIN.y);
    const icon = scene.add.image(0, 0, key).setScale(scale);
    bubble = scene.add.container(BUBBLE.x, BUBBLE.y, [cloud, icon]).setDepth(DEPTH.bubble).setScale(0.1).setAlpha(0);
    bubble.setName('wish-bubble');
    scene.tweens.add({ targets: bubble, scale: 1, alpha: 1, duration: 420, ease: 'Back.out' });
    // It floats a little, like a thought.
    scene.tweens.add({ targets: icon, y: -10, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    voice.ignoreFor(300);
    tone({ from: 620, to: 840, ms: 150, volume: 0.1 });
    tone({ from: 840, to: 1040, ms: 190, volume: 0.1, delay: 140 });
    // Tato thinks: his head tilts and he blinks slowly.
    room.cat.doubt(1500);
    current = { kind, id: ++ids };
    last = kind;
    shown++;
  }

  function offer(): void {
    const next = nextWish({ sleepy: room.state.sleepy, dirty: room.state.dirty, last, cursor });
    cursor = next.cursor;
    show(next.kind);
  }

  function popBubble(): void {
    const old = bubble;
    bubble = null;
    if (!old) return;
    scene.tweens.killTweensOf(old);
    room.sparkle(old.x, old.y, 12);
    scene.tweens.add({ targets: old, scale: 1.35, alpha: 0, duration: 240, ease: 'Cubic.out', onComplete: () => old.destroy() });
  }

  function celebrate(): void {
    const cat = room.cat;
    cat.face('happy', 1500);
    cat.hop(640);
    const head = room.head();
    room.sparkle(head.x, head.y - 40, 16);
    sounds.meow();
    if (Math.random() < 0.5) scene.time.delayedCall(450, () => sounds.purr(1500));
    vibrate([20, 50, 20]);
  }

  function heard(what: string): void {
    if (!current || !fulfils(current.kind, what)) return;
    const kind = current.kind;
    current = null;
    fulfilled++;
    clock.rest();
    sounds.pop();
    popBubble();
    if (room.awake()) celebration = { at: clockNow + (CELEBRATE_AFTER[kind] ?? 300), until: clockNow + WAIT_FOR_HOLDER + (CELEBRATE_AFTER[kind] ?? 300) };
  }

  const off = room.on(heard);

  return {
    get wish() {
      return current?.kind ?? null;
    },
    get shown() {
      return shown;
    },
    get fulfilled() {
      return fulfilled;
    },
    get bubble() {
      return bubble;
    },
    force(kind) {
      clock.startShowing();
      show(kind);
      forced = true;
    },
    update(deltaMs) {
      clockNow += deltaMs;
      const free = room.awake() && room.holder === null && !room.state.music;
      if (celebration && clockNow >= celebration.at) {
        // He waits until nobody holds him (a bath, a dance) and then celebrates, at most a few seconds.
        if (room.awake() && room.holder === null) {
          celebration = null;
          celebrate();
        } else if (!room.awake() || clockNow >= celebration.until) celebration = null;
      }
      if (!room.awake()) {
        if (current) {
          current = null;
          hideBubble(true);
        }
        clock.reset();
        return;
      }
      // Music that starts while he wants music is what he wanted, whichever the party tells first.
      if (current?.kind === 'music' && room.state.music) {
        heard('music');
        return;
      }
      if (current && (!free || (!forced && !stillWanted(current.kind, room.state)))) {
        // Something else has him (or the wish no longer holds): the bubble fades, nothing else happens.
        current = null;
        hideBubble(true);
        clock.rest();
        return;
      }
      const event = clock.tick(deltaMs, free);
      if (event === 'show') offer();
      else if (event === 'expire') {
        current = null;
        hideBubble(true);
      }
    },
    destroy() {
      off();
      wishing.delete(room);
    },
  };
}
