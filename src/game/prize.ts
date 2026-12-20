// The prize after finishing a maze or a search: a short surprise.
// The default one is the nonsense surprise from src/game/nonsense/prize.ts,
// which registers itself with setPrize when the Nonsense scene module loads
// (D-27). The star shower below is only the fallback.

import { session } from './session';
import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { CENTER_X, CENTER_Y, vibrate } from './screen';

export type Prize = (scene: Phaser.Scene, onDone: () => void) => void;

/**
 * The prize goes on top of everything in the scene that hosts it: things,
 * the cat, rows, sparks, buttons. Scenes stay well below this depth.
 */
export const PRIZE_DEPTH = 10_000;

/**
 * The depth for what a prize creates in `scene`: PRIZE_DEPTH, or more if the
 * scene already has something higher. Everything the prize creates (and the
 * effects and particles it spawns) goes at this depth or a little above.
 */
export function prizeDepth(scene: Phaser.Scene): number {
  const highest = scene.children.list.reduce((max, o) => Math.max(max, (o as unknown as { depth?: number }).depth ?? 0), 0);
  return Math.max(PRIZE_DEPTH, highest + 10);
}

const starShower: Prize = (scene, onDone) => {
  const sparks = scene.add
    .particles(CENTER_X, CENTER_Y, 'spark-star', {
      speed: { min: 300, max: 900 },
      gravityY: 700,
      lifespan: 1400,
      scale: { start: 1.4, end: 0.2 },
      rotate: { min: 0, max: 360 },
      emitting: false,
    })
    .setDepth(prizeDepth(scene));
  sparks.explode(40);
  sounds.fanfare();
  vibrate([40, 60, 40]);
  scene.time.delayedCall(1600, () => {
    sparks.destroy();
    onDone();
  });
};

let current: Prize = starShower;

/** Replaces the prize with another one. */
export function setPrize(prize: Prize): void {
  current = prize;
}

/** Shows the prize and calls back when it ends. */
export function givePrize(scene: Phaser.Scene, onDone: () => void): void {
  session.note('rounds');
  current(scene, onDone);
}
