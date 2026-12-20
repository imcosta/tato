// Tickles. A tap on the awake Tato used to be one thing (a hop and a meow). Now where he is touched
// matters: the belly makes him laugh (a shaking, kicking fit with a giggle and little lines flying
// off), the top of the head and the ears make him purr (eyes closed, leaning into the finger), and
// the face keeps the usual hop and meow (this feature says no and the scene does it).
// While another feature has Tato (the bath, a dance) he is not tickled.

import type * as Phaser from 'phaser';
import { sounds, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import { laughLeft, purrLeft, tickleAt } from '../../content/room-bath';
import { vibrate } from '../screen';
import { DEPTH, type Feature, type Room } from './types';

/** What a test needs to read. */
export interface Tickles extends Feature {
  /** In a fit of laughter, and for how much longer (ms). */
  readonly laughing: boolean;
  readonly laughMs: number;
  readonly purring: boolean;
  readonly purrMs: number;
}

/** A giggle: a few short tones, each higher than the one before. */
function giggle(): void {
  voice.ignoreFor(560);
  const notes = [560, 640, 730, 830];
  notes.forEach((from, i) => tone({ from, to: from * 1.18, ms: 90, volume: 0.15, wave: 'triangle', delay: i * 115 }));
}

/** Purring made by code, for when the recorded purr is not loaded: a soft low hum. */
function hum(ms: number): void {
  voice.ignoreFor(ms + 80);
  tone({ from: 95, to: 110, ms, volume: 0.08, wave: 'sine' });
}

export function createTickles(room: Room): Tickles {
  const scene = room.scene;
  const cat = room.cat;
  let laughMs = 0;
  let purrMs = 0;
  /** The lean towards the finger, so that only this one is stopped (other features move Tato too). */
  let lean: Phaser.Tweens.Tween | null = null;

  function unlean(): void {
    lean?.stop();
    lean = null;
    cat.rotation = 0;
  }

  function stop(): void {
    if (laughMs > 0 || purrMs > 0) {
      laughMs = 0;
      purrMs = 0;
      unlean();
      if (room.holder === null) cat.still();
    }
  }

  /** Little curved lines that fly off to both sides of his head: "ha ha". */
  function laughLines(): void {
    const head = room.head();
    for (const side of [-1, 1]) {
      const mark = scene.add
        .image(head.x + side * 210, head.y - 40, 'tickle-ha')
        .setDepth(DEPTH.fx)
        .setFlipX(side < 0)
        .setScale(0.5)
        .setAlpha(0);
      scene.tweens.add({
        targets: mark,
        x: mark.x + side * 90,
        y: mark.y - 70,
        scale: 1,
        alpha: { from: 1, to: 0 },
        duration: 900,
        ease: 'Sine.out',
        onComplete: () => mark.destroy(),
      });
    }
  }

  function laugh(): void {
    laughMs = laughLeft(laughMs);
    cat.face('happy', laughMs + 250);
    cat.shiver(Math.min(laughMs, 1400));
    // Little kicks: a quick sway, up and down and from side to side.
    cat.sway(0.09, 0.05, 230);
    giggle();
    laughLines();
    const head = room.head();
    room.sparkle(head.x, head.y - 50, 7);
    vibrate([12, 30, 12]);
    room.did('tickled');
  }

  function purr(x: number): void {
    const head = room.head();
    purrMs = purrLeft(purrMs);
    // Eyes closed, content; he leans towards the finger and comes back slowly.
    cat.face('asleep', purrMs);
    const side = x < head.x ? -1 : 1;
    unlean();
    lean = scene.tweens.add({
      targets: cat,
      rotation: 0.06 * side,
      duration: 600,
      hold: Math.max(0, purrMs - 1500),
      yoyo: true,
      ease: 'Sine.inOut',
      onComplete: unlean,
    });
    const played = sounds.purr(purrMs);
    if (played === 0) hum(Math.min(purrMs, 1800));
    else voice.ignoreFor(played + 80);
    room.sparkle(head.x, head.y - 110, 4);
    vibrate(15);
    room.did('tickled');
  }

  return {
    get laughing() {
      return laughMs > 0;
    },
    get laughMs() {
      return laughMs;
    },
    get purring() {
      return purrMs > 0;
    },
    get purrMs() {
      return purrMs;
    },

    tapCat(x, y) {
      if (room.holder !== null || !room.awake()) return false;
      const head = room.head();
      const kind = tickleAt(x - head.x, y - head.y, cat.scaleY / 1.15);
      if (kind === 'belly') {
        // Laughing and purring do not go together.
        if (purrMs > 0) {
          purrMs = 0;
          unlean();
        }
        laugh();
        return true;
      }
      if (kind === 'ears') {
        if (laughMs > 0) {
          laughMs = 0;
          cat.still();
        }
        purr(x);
        return true;
      }
      return false;
    },

    update(delta) {
      if (laughMs <= 0 && purrMs <= 0) return;
      if (room.holder !== null) {
        stop();
        return;
      }
      if (laughMs > 0) {
        laughMs -= delta;
        if (laughMs <= 0) {
          laughMs = 0;
          cat.still();
        }
      }
      if (purrMs > 0) {
        purrMs -= delta;
        if (purrMs <= 0) purrMs = 0;
      }
    },

    destroy() {
      unlean();
    },
  };
}
