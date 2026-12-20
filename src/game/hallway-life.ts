// Puts the day's small details in the hallway (D-43) and gives each its
// gesture. What comes each day is decided in src/content/hallway-life.ts.

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { dayNumber, detailsOfDay, type Gesture, type Placed } from '../content/hallway-life';
import type { HallwayLayout } from './hallway';
import { vibrate } from './screen';

/** Smallest touch area of a detail: they are small drawings for a small finger. */
const TOUCH = 170;

type Tween = Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>;

/** What each gesture does to the drawing, and its sound. */
const GESTURES: Record<Gesture, { tween: Tween; sound: () => void }> = {
  roll: { tween: { x: '+=120', angle: 360, duration: 520, yoyo: true, ease: 'Sine.inOut' }, sound: () => sounds.slide(500) },
  peek: { tween: { y: '+=70', scaleY: 0.5, duration: 200, yoyo: true, hold: 500, ease: 'Sine.inOut' }, sound: () => sounds.pop() },
  shake: { tween: { angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 3 }, sound: () => sounds.flap() },
  hop: { tween: { y: '-=90', duration: 220, yoyo: true, repeat: 1, ease: 'Quad.out' }, sound: () => sounds.boing() },
  tilt: { tween: { angle: { from: -14, to: 14 }, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.inOut' }, sound: () => sounds.step(true) },
  wave: { tween: { scaleY: 1.25, angle: 4, duration: 180, yoyo: true, repeat: 2, ease: 'Sine.inOut' }, sound: () => sounds.flap() },
  flutter: { tween: { x: '+=90', y: '-=70', scaleX: 0.6, duration: 320, yoyo: true, repeat: 1, ease: 'Sine.inOut' }, sound: () => sounds.tweet() },
  spin: { tween: { angle: 360, duration: 700, ease: 'Cubic.out' }, sound: () => sounds.found() },
};

/**
 * Adds today's details to the hallway's scrolling container and returns
 * them. `today` can be given for tests (?day=N in the address does it).
 */
export function mountHallwayLife(
  scene: Phaser.Scene,
  world: Phaser.GameObjects.Container,
  layout: HallwayLayout,
  today = dayNumber(new Date()),
): Placed[] {
  const forced = Number(new URLSearchParams(location.search).get('day'));
  const details = detailsOfDay(Number.isInteger(forced) && forced > 0 ? forced : today, layout);
  for (const detail of details) {
    const image = scene.add.image(detail.x, detail.y, detail.key).setName(detail.key);
    const side = Math.max(TOUCH, image.width, image.height);
    image.setInteractive(
      new Phaser.Geom.Rectangle((image.width - side) / 2, (image.height - side) / 2, side, side),
      Phaser.Geom.Rectangle.Contains,
    );
    // A slow breath, so it reads as something alive that can be touched.
    const idle = scene.tweens.add({ targets: image, scale: 1.04, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    let busy = false;
    image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (busy) return;
      busy = true;
      idle.pause();
      const gesture = GESTURES[detail.gesture];
      gesture.sound();
      vibrate(15);
      scene.tweens.add({
        targets: image,
        ...gesture.tween,
        onComplete: () => {
          image.setPosition(detail.x, detail.y).setAngle(0).setScale(1);
          idle.resume();
          busy = false;
        },
      });
    });
    world.add(image);
  }
  return details;
}
