// What every game scene shares: camera framing, a button to go back to the
// house, the visual session clock and the switch to the farewell when time
// runs out. Each scene mounts it with a single call in create().

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, outlineOf, toNumber } from './colors';
import { WIDTH, frameCamera, vibrate } from './screen';
import { session } from './session';

export interface Common {
  /** Goes back to the house with a fade. */
  goHome(): void;
}

interface Options {
  /** Shows the button to go back to the house. Yes by default. */
  homeButton?: boolean;
}

const DEPTH = 900;

/** Switches scene with a short fade. */
export function switchScene(scene: Phaser.Scene, target: string, data?: object): void {
  if (scene.data.get('leaving')) return;
  scene.data.set('leaving', true);
  scene.input.enabled = false;
  scene.cameras.main.fadeOut(280, 255, 246, 229);
  scene.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => scene.scene.start(target, data));
}

export function mountCommon(scene: Phaser.Scene, options: Options = {}): Common {
  frameCamera(scene);
  scene.data.set('leaving', false);
  scene.input.enabled = true;
  scene.cameras.main.fadeIn(280, 255, 246, 229);
  session.enter(scene.scene.key);

  const goHome = (): void => switchScene(scene, 'House');

  if (options.homeButton ?? true) {
    const button = scene.add.image(110, 110, 'home-button').setDepth(DEPTH).setName('home-button');
    button.setInteractive({ useHandCursor: true });
    button.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (_p: unknown, _x: unknown, _y: unknown, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      sounds.pop();
      vibrate(20);
      scene.tweens.add({ targets: button, scale: 0.8, duration: 90, yoyo: true });
      goHome();
    });
  }

  // Visual clock: a red disc that empties, like the timers used to
  // announce the end of an activity ahead of time.
  const x = WIDTH - 110;
  const y = 110;
  const radius = 52;
  // A cream badge with its own-tone border and a tinted shadow, like the house button.
  const face = scene.add.container(0, 0, [
    scene.add.ellipse(x, y + 7, (radius + 14) * 2, (radius + 14) * 2, COLOR.shadow, SHADOW_ALPHA),
    scene.add.circle(x, y, radius + 12, COLOR.cream).setStrokeStyle(6, toNumber(outlineOf(darker(P.cream, 0.05)))),
    // The emptied part: a faint track, so it is clear the disc was full.
    scene.add.circle(x, y, radius, toNumber(darker(P.cream, 0.07))),
  ]).setDepth(DEPTH);
  const disc = scene.add.graphics().setDepth(DEPTH + 1);
  let last = -1;

  face.setVisible(!session.unlimited);

  const onUpdate = (): void => {
    if (session.unlimited) return;
    const left = session.remaining;
    if (Math.abs(left - last) > 0.002) {
      last = left;
      disc.clear();
      if (left > 0.001) {
        disc.fillStyle(COLOR.red);
        disc.lineStyle(5, COLOR.darkRed);
        disc.slice(x, y, radius - 3, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2, false);
        disc.fillPath();
        disc.strokePath();
      }
    }
    if (session.finished) switchScene(scene, 'Farewell');
  };
  onUpdate();
  scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate));

  return { goHome };
}

/** The top areas taken by the house button and the clock: put nothing touchable there. */
export const HOME_BUTTON_ZONE = new Phaser.Geom.Rectangle(0, 0, 230, 230);
export const CLOCK_ZONE = new Phaser.Geom.Rectangle(WIDTH - 230, 0, 230, 230);
