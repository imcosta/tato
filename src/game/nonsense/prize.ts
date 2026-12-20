// The default prize: a short nonsense surprise on top of whatever scene asks
// for it. Two random things show up in the middle, one drops on the other and
// a random effect plays, faster than in the scene. Everything it creates is
// destroyed at the end. Importing this module registers it.

import * as Phaser from 'phaser';
import { sounds } from '../../audio/sounds';
import { THINGS, type EffectId } from '../../content/nonsense';
import { CENTER_X, CENTER_Y, vibrate } from '../screen';
import { prizeDepth, setPrize, type Prize } from '../prize';
import { EFFECTS } from './effects';
import { createThing, Stage } from './stage';

/** Effects that fit in about two seconds and stay in the middle of the screen. */
export const PRIZE_EFFECTS: EffectId[] = ['fly', 'confetti', 'hat', 'giant', 'spin', 'bounce'];

const FLOOR = CENTER_Y + 300;
/** The things are bigger than in the scene: the prize is the star for a moment. */
const SCALE = 1.5;

const GLOW_KEY = 'prize-glow';
/** Radius of the soft light behind the prize, in design pixels. */
const GLOW_RADIUS = 500;

/**
 * The soft light behind the prize: a warm white disc with a feathered edge,
 * painted once with the 2D canvas (drawn at half size and scaled up).
 */
function glowTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(GLOW_KEY)) return GLOW_KEY;
  const r = GLOW_RADIUS / 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = r * 2;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 252, 244, 0.82)');
  grad.addColorStop(0.62, 'rgba(255, 249, 236, 0.72)');
  grad.addColorStop(0.85, 'rgba(255, 246, 228, 0.32)');
  grad.addColorStop(1, 'rgba(255, 246, 228, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, r * 2, r * 2);
  scene.textures.addCanvas(GLOW_KEY, canvas);
  return GLOW_KEY;
}

/** Plays the prize. The effect is random unless given (tests use that). */
export function playPrize(scene: Phaser.Scene, onDone: () => void, effect: EffectId = Phaser.Utils.Array.GetRandom(PRIZE_EFFECTS)): void {
  // Above everything in the scene (things, cat, rows, sparks). The effects put
  // their pieces at the stage's depth or a little above.
  const DEPTH = prizeDepth(scene);
  const stage = new Stage(scene, 1.8, DEPTH, FLOOR);
  const [thingB, thingA] = Phaser.Utils.Array.Shuffle([...THINGS]);

  // A soft light behind, so the surprise reads on top of any scene.
  const light = scene.add.image(CENTER_X, CENTER_Y + 60, glowTexture(scene)).setDepth(DEPTH - 2).setScale(0);
  const b = createThing(scene, thingB!, CENTER_X, FLOOR);
  const a = createThing(scene, thingA!, CENTER_X, -300);
  a.scale = b.scale = SCALE;
  b.body.setDepth(DEPTH).setScale(0);
  a.body.setDepth(DEPTH + 1).setScale(SCALE);
  const destroyOwn = (): void => [light, a.body, b.body].forEach((o) => o.destroy());
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, destroyOwn);

  sounds.fanfare();
  vibrate([40, 60, 40]);
  void (async () => {
    await Promise.all([
      stage.tween({ targets: light, scale: 2, duration: 300, ease: 'Back.out' }),
      stage.tween({ targets: b.body, scale: SCALE, duration: 300, ease: 'Back.out' }),
      // `a` falls from the sky next to `b`.
      stage.tween({ targets: a.body, x: CENTER_X - 380, y: FLOOR, duration: 450, ease: 'Bounce.out' }),
    ]);
    await EFFECTS[effect](stage, a, b);
    await stage.tween({ targets: [light, a.body, b.body], alpha: 0, duration: 250 });
    stage.clear();
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, destroyOwn);
    destroyOwn();
    onDone();
  })();
}

const nonsensePrize: Prize = (scene, onDone) => playPrize(scene, onDone);

setPrize(nonsensePrize);
