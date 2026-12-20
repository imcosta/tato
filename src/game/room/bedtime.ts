// Bedtime, the lamp and the day. The visit has an arc: Tato sleeps, the child wakes him, they eat and
// play, he gets tired, the child tucks him in with the blanket and turns the lamp off, he dreams of the
// day, the prize comes and a new day starts. Nothing here is a task: nothing is blocked, nothing nags,
// and every touch on the blanket or the lamp answers with something kind.
//
// The blanket lies folded on the cushion. Tato is sleepy (a yawn now and then, a slow rocking, a little
// moon next to him) after about a dozen different things or four minutes awake; then the blanket tucks
// him in. When he is not sleepy the blanket is a game of peekaboo. The lamp on the wall works at any time.
// Covered AND dark means good night, in either order.

import * as Phaser from 'phaser';
import { sounds, noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import { Day, dreamOf } from '../../content/room-day';
import { COLOR } from '../colors';
import { givePrize } from '../prize';
import { CENTER_X, HEIGHT, OVERSCAN, WIDTH, vibrate } from '../screen';
import { BLANKET, CAT_X, DEPTH, FLOOR, LAMP, type Feature, type Room } from './types';

/**
 * Where the day is.
 *  day: nothing special (the blanket is folded and Tato is free).
 *  tucking / peekaboo: the blanket is in the air or over Tato, an animation of a second or two.
 *  covered: Tato lies under the blanket; if the light is off he falls asleep for good, otherwise he dozes.
 *  night: he is asleep for good and dreams. prize: the prize is on. fold: the blanket goes back.
 */
export type BedPhase = 'day' | 'tucking' | 'peekaboo' | 'covered' | 'night' | 'prize' | 'fold';

/** What a test can see and do. */
export interface Bedtime extends Feature {
  readonly day: Day;
  readonly phase: BedPhase;
  /** The lamp is lit. */
  readonly lit: boolean;
  /** The picture the dream bubble shows now (a texture key), or null. */
  readonly dreaming: string | null;
  /** Makes Tato sleepy right now, as the lullaby does. */
  forceSleepy(): void;
}

/** How the blanket looks in each of its three states: folded, spread over his body and over all of him. */
const FOLDED = { x: BLANKET.x, y: BLANKET.y, w: 210, h: 130, key: 'bed-blanket' };
const SPREAD = { x: CAT_X, y: FLOOR - 82, w: 640, h: 230, key: 'bed-blanket-open' };
const OVER_ALL = { x: CAT_X, y: FLOOR - 335, w: 800, h: 700, key: 'bed-lump' };

/** Touch areas: big, because a young child's finger is not exact. */
const BLANKET_ZONE = new Phaser.Geom.Rectangle(BLANKET.x - 110, BLANKET.y - 100, 220, 190);
const LAMP_ZONE = new Phaser.Geom.Rectangle(LAMP.x - 150, LAMP.y - 100, 300, 320);

/** Where the lamp is drawn: its centre is a little below LAMP so that its plate stays clear of the home button. */
const LAMP_ORIGIN_Y = 0.45;
/** How strongly the lamp's halo shines, and how dark the room gets with the lamp off on top of the scene's own night. */
const GLOW_ALPHA = 0.55;
const DUSK_ALPHA = 0.5;

/** The dream: where the bubble floats, how long each picture stays, how big a picture is. */
const DREAM = { x: 790, y: 262 };
const PICTURE_MS = 1500;
const PICTURE_SIZE = 190;

const YAWN_EVERY_MS: [number, number] = [9000, 14000];
const SWAY = { lean: 0.035, stretch: 0, periodMs: 3200 };

export function createBedtime(room: Room): Bedtime {
  const scene = room.scene;
  const day = new Day();
  let phase: BedPhase = 'day';
  /** Changes whenever the story is cut short, so a timer that was waiting knows it is old. */
  let token = 0;
  /** True while this feature itself puts Tato to bed (so the scene's 'napped' is not a nap). */
  let ownSleep = false;
  let yawnIn = 0;
  let swaying = false;
  let moonAlpha = 0;
  let dreaming: string | null = null;
  let glide: Phaser.Tweens.Tween | null = null;

  room.state.sleepy = false;
  room.state.dark = false;

  // --- What is drawn -----------------------------------------------------------

  const cloth = scene.add.image(FOLDED.x, FOLDED.y, FOLDED.key).setDepth(DEPTH.furniture).setName('blanket');
  cloth.setDisplaySize(FOLDED.w, FOLDED.h);

  // The lamp is above the night veil, so it reads in the dark; its halo is a soft warm disc.
  const glow = scene.add
    .image(LAMP.x, LAMP.y + 110, 'bed-glow')
    .setDepth(DEPTH.veil + 1)
    .setAlpha(GLOW_ALPHA)
    .setScale(1.15)
    .setName('lamp-glow');
  const lamp = scene.add.image(LAMP.x, LAMP.y, 'bed-lamp-on').setOrigin(0.5, LAMP_ORIGIN_Y).setDepth(DEPTH.lights).setName('lamp');

  // With the lamp off the room is darker than the scene's own night, and Tato is still easy to see.
  const dusk = scene.add
    .rectangle(CENTER_X, HEIGHT / 2, WIDTH + OVERSCAN * 2, HEIGHT + OVERSCAN * 2, COLOR.nightSky, DUSK_ALPHA)
    .setDepth(DEPTH.veil + 0.5)
    .setAlpha(0)
    .setName('dusk');

  // A little moon next to Tato when he is sleepy.
  const moon = scene.add.image(0, 0, 'bed-moon').setDepth(DEPTH.fx).setScale(0.5).setAlpha(0).setVisible(false).setName('sleepy-moon');

  // The dream bubble (built when a dream starts).
  let bubble: Phaser.GameObjects.Container | null = null;
  let picture: Phaser.GameObjects.Image | null = null;

  // --- Small helpers -----------------------------------------------------------

  const wait = (ms: number, then: () => void): void => {
    const mine = token;
    scene.time.delayedCall(ms, () => {
      if (mine === token) then();
    });
  };

  /** A soft sound from this feature: nothing here may be taken for the child's voice. */
  const soft = (ms: number, play: () => void): void => {
    voice.ignoreFor(ms);
    play();
  };

  const overCat = (x: number, y: number): boolean => {
    const head = room.head();
    const onHead = Phaser.Math.Distance.Between(x, y, head.x, head.y) < 210;
    const onBody = Math.abs(x - CAT_X) < 210 && y > head.y && y < FLOOR + 20;
    return onHead || onBody;
  };

  const overCloth = (x: number, y: number): boolean => cloth.getBounds().contains(x, y);

  const syncSleepy = (): void => {
    room.state.sleepy = day.sleepy;
  };

  /**
   * The blanket flies from where it is to `to` in an arc, growing or shrinking as it goes, and
   * changes its drawing in the middle (`swapAt` from 0 to 1) to the one of `to`.
   */
  const fly = (to: { x: number; y: number; w: number; h: number; key: string }, ms: number, swapAt: number, arc: number, done: () => void): void => {
    glide?.remove();
    const from = { x: cloth.x, y: cloth.y, w: cloth.displayWidth, h: cloth.displayHeight, angle: cloth.angle };
    let swapped = false;
    cloth.setDepth(DEPTH.onCat);
    glide = scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Sine.inOut',
      onUpdate: (tween) => {
        const p = tween.getValue() ?? 0;
        if (!swapped && p >= swapAt) {
          swapped = true;
          cloth.setTexture(to.key);
        }
        cloth.setPosition(Phaser.Math.Linear(from.x, to.x, p), Phaser.Math.Linear(from.y, to.y, p) - Math.sin(Math.PI * p) * arc);
        cloth.setDisplaySize(Phaser.Math.Linear(from.w, to.w, p), Phaser.Math.Linear(from.h, to.h, p));
        cloth.setAngle(from.angle * (1 - p) + Math.sin(p * Math.PI * 2) * 7);
      },
      onComplete: () => {
        glide = null;
        cloth.setTexture(to.key).setPosition(to.x, to.y).setDisplaySize(to.w, to.h).setAngle(0);
        done();
      },
    });
  };

  /** The blanket back on the cushion, folded. */
  const foldAway = (ms: number, done: () => void): void => {
    fly(FOLDED, ms, 0.65, 90, () => {
      cloth.setDepth(DEPTH.furniture);
      done();
    });
  };

  /** A little wiggle of the folded blanket: "here I am". */
  const nudge = (): void => {
    scene.tweens.killTweensOf(cloth);
    cloth.setAngle(0).setDisplaySize(FOLDED.w, FOLDED.h);
    scene.tweens.add({ targets: cloth, angle: { from: -7, to: 7 }, duration: 110, yoyo: true, repeat: 3, ease: 'Sine.inOut', onComplete: () => cloth.setAngle(0) });
  };

  const lamplight = (lit: boolean): void => {
    lamp.setTexture(lit ? 'bed-lamp-on' : 'bed-lamp-off');
    scene.tweens.killTweensOf(glow);
    scene.tweens.add({ targets: glow, alpha: lit ? GLOW_ALPHA : 0, duration: 500 });
    scene.tweens.killTweensOf(dusk);
    scene.tweens.add({ targets: dusk, alpha: lit ? 0 : 1, duration: lit ? 4000 : 1100, ease: 'Sine.inOut' });
  };

  // --- Getting sleepy ----------------------------------------------------------

  const becameSleepy = (): void => {
    syncSleepy();
    yawnIn = 1400;
  };

  const yawn = (): void => {
    room.cat.face('yawning', 1100);
    soft(700, () => sounds.yawn());
    const head = room.head();
    const z = scene.add.image(head.x + 170, head.y - 110, 'sleep-z').setDepth(DEPTH.fx).setScale(0.4).setAlpha(0.9);
    scene.tweens.add({ targets: z, x: z.x + 70, y: z.y - 150, scale: 0.9, alpha: 0, duration: 2200, ease: 'Sine.out', onComplete: () => z.destroy() });
    if (phase === 'day') nudge();
  };

  // --- Good night: the dream, the prize, a new day ---------------------------------

  const showPicture = (keys: string[], index: number): void => {
    if (!bubble) return;
    if (index >= keys.length) {
      endDream();
      return;
    }
    const key = keys[index]!;
    dreaming = key;
    picture?.destroy();
    const shown = scene.add.image(0, -8, key).setScale(0);
    picture = shown;
    const fit = PICTURE_SIZE / Math.max(shown.width, shown.height);
    bubble.add(shown);
    scene.tweens.add({ targets: shown, scale: fit, duration: 340, ease: 'Back.out' });
    soft(260, () => tone({ from: 500 + index * 80, to: 640 + index * 80, ms: 200, volume: 0.07, wave: 'triangle' }));
    wait(PICTURE_MS - 260, () => {
      scene.tweens.add({ targets: shown, scale: 0, duration: 220, ease: 'Back.in' });
    });
    wait(PICTURE_MS, () => showPicture(keys, index + 1));
  };

  const startDream = (): void => {
    const keys = dreamOf(day.today()).filter((key) => scene.textures.exists(key));
    const head = room.head();
    const cloud = scene.add.image(0, 0, 'bed-dream');
    const dotBig = scene.add.image(-70, 178, 'bed-dream-dot').setScale(0.6);
    const dotSmall = scene.add.image(-92, 222, 'bed-dream-dot').setScale(0.36);
    bubble = scene.add.container(head.x, head.y - 40, [dotSmall, dotBig, cloud]).setDepth(DEPTH.bubble).setScale(0.1).setAlpha(0);
    scene.tweens.add({ targets: bubble, x: DREAM.x, y: DREAM.y, scale: 1, alpha: 1, duration: 1100, ease: 'Sine.out' });
    wait(1200, () => showPicture(keys, 0));
  };

  /** The day is over: the light comes back slowly, the blanket folds itself, everything starts again. */
  const newDay = (): void => {
    token++;
    phase = 'fold';
    day.reset();
    room.state.dark = false;
    syncSleepy();
    lamplight(true);
    if (swaying) {
      room.cat.still();
      swaying = false;
    }
    // The window light returns: a warm halo over the window that rises and fades.
    const sun = scene.add.image(1410, 390, 'bed-glow').setDepth(DEPTH.veil + 0.6).setTint(0xfcd56b).setScale(3.4).setAlpha(0);
    scene.tweens.add({ targets: sun, alpha: 0.55, duration: 2400, yoyo: true, hold: 600, ease: 'Sine.inOut', onComplete: () => sun.destroy() });
    room.dim(room.awake() ? 0 : 1, 3000);
    foldAway(900, () => {
      phase = 'day';
      room.release('bed');
      room.did('newDay');
    });
  };

  const prize = (): void => {
    token++;
    phase = 'prize';
    givePrize(scene, newDay);
  };

  /** The bubble floats up and pops into stars; then the prize. */
  const endDream = (): void => {
    dreaming = null;
    const old = bubble;
    bubble = null;
    picture = null;
    if (old) {
      scene.tweens.add({
        targets: old,
        y: old.y - 120,
        alpha: 0,
        scale: 1.15,
        duration: 600,
        ease: 'Sine.in',
        onComplete: () => {
          room.sparkle(old.x, old.y, 14);
          old.destroy();
        },
      });
    }
    wait(700, prize);
  };

  const goodNight = (): void => {
    token++;
    phase = 'night';
    room.did('slept');
    soft(1400, () => {
      tone({ from: 660, to: 640, ms: 700, volume: 0.07, wave: 'sine' });
      tone({ from: 523, to: 510, ms: 700, volume: 0.07, wave: 'sine', delay: 420 });
      tone({ from: 392, to: 385, ms: 900, volume: 0.07, wave: 'sine', delay: 840 });
    });
    wait(1200, startDream);
  };

  /** Covered and the light is off and he is asleep: good night. */
  const maybeGoodNight = (): void => {
    if (phase !== 'covered' || !room.state.dark) return;
    const mine = token;
    scene.time.delayedCall(800, () => {
      if (mine === token && phase === 'covered' && room.state.dark && !room.awake()) goodNight();
    });
  };

  // --- The lamp ---------------------------------------------------------------

  const toggleLamp = (): void => {
    room.touched();
    const turnOn = room.state.dark;
    room.state.dark = !turnOn;
    soft(150, () => tone({ from: turnOn ? 700 : 1000, to: turnOn ? 1000 : 640, ms: 90, volume: 0.12, wave: 'triangle' }));
    vibrate(15);
    lamplight(turnOn);
    if (turnOn) {
      // Asleep he stays at the scene's sleeping dimness; awake the room is as bright as the day.
      room.dim(room.awake() ? 0 : 1, 700);
      room.did('lightsOn');
    } else {
      room.dim(1, 1000);
      if (room.awake() && room.holder === null) room.cat.doubt(1800);
      room.did('lightsOut');
      maybeGoodNight();
    }
  };

  // --- Tucking in --------------------------------------------------------------

  const tuck = (): void => {
    if (!room.hold('bed')) {
      nudge();
      return;
    }
    token++;
    phase = 'tucking';
    room.touched();
    room.cat.still();
    room.cat.talk(false);
    swaying = false;
    soft(300, () => noise(320, 520, 0.12, 0.8));
    vibrate(20);
    const lieDown = (): void => {
      if (!room.awake()) return;
      ownSleep = true;
      room.fallAsleep();
      ownSleep = false;
    };
    fly(SPREAD, 760, 0.35, 150, () => {
      lieDown();
      phase = 'covered';
      room.sparkle(CAT_X, FLOOR - 160, 6);
      room.did('covered');
      maybeGoodNight();
    });
    // He lies down while the blanket is on its way.
    wait(430, lieDown);
  };

  /** He woke before the day was over: the blanket slides off and he is free again. */
  const slideOff = (): void => {
    token++;
    phase = 'fold';
    room.release('bed');
    foldAway(700, () => {
      phase = 'day';
    });
  };

  // --- Peekaboo -----------------------------------------------------------------

  const peekaboo = (): void => {
    if (!room.hold('bed')) {
      nudge();
      return;
    }
    token++;
    phase = 'peekaboo';
    room.touched();
    room.cat.still();
    room.cat.talk(false);
    swaying = false;
    soft(300, () => noise(260, 700, 0.1, 0.7));
    vibrate(15);
    fly(OVER_ALL, 560, 0.3, 120, () => {
      // A lump that wiggles.
      scene.tweens.add({ targets: cloth, angle: { from: -3.5, to: 3.5 }, duration: 170, yoyo: true, repeat: 4, ease: 'Sine.inOut' });
      soft(400, () => tone({ from: 420, to: 560, ms: 220, volume: 0.07, wave: 'triangle', delay: 150 }));
      wait(1300, () => {
        // Here he is!
        const asleep = !room.awake();
        foldAway(560, () => {
          phase = 'day';
          room.release('bed');
          room.did('toy:blanket');
        });
        if (asleep) {
          room.release('bed');
          room.wakeUp();
        }
        room.cat.face('happy', 1100);
        room.cat.hop(560);
        sounds.meow();
        vibrate([20, 50, 20]);
        const head = room.head();
        room.sparkle(head.x, head.y - 40, 10);
      });
    });
  };

  // --- Hearing the room ----------------------------------------------------------------

  room.on((what) => {
    switch (what) {
      case 'woke':
        if (phase === 'covered' || phase === 'tucking') {
          glide?.remove();
          slideOff();
        } else if (phase === 'night') {
          // Something woke him in the middle of his dream (a voice, a toy): the dream ends softly, the prize still comes.
          token++;
          endDream();
        }
        return;
      case 'napped':
        if (!ownSleep) day.napped();
        return;
      default:
        if (day.hear(what)) becameSleepy();
        else syncSleepy();
    }
  });

  return {
    get day() {
      return day;
    },
    get phase() {
      return phase;
    },
    get lit() {
      return !room.state.dark;
    },
    deepSleep() {
      return phase === 'night' || phase === 'prize';
    },
    get dreaming() {
      return dreaming;
    },
    forceSleepy() {
      day.hear('lullaby');
      becameSleepy();
    },

    down(x, y) {
      // The lamp answers at any time.
      if (LAMP_ZONE.contains(x, y)) {
        toggleLamp();
        return true;
      }
      switch (phase) {
        case 'day':
          if (BLANKET_ZONE.contains(x, y)) {
            room.touched();
            if (day.sleepy) tuck();
            else peekaboo();
            return true;
          }
          return false;
        case 'covered':
          // Before the good night a tap on Tato wakes him, and the blanket comes off.
          if (overCat(x, y) || overCloth(x, y)) {
            room.touched();
            room.wakeUp();
            return true;
          }
          return false;
        case 'night':
        case 'prize':
          // Asleep for good: a tap makes a soft "shh" and does not wake him.
          if (overCat(x, y) || overCloth(x, y)) {
            room.touched();
            soft(400, () => tone({ from: 320, to: 230, ms: 320, volume: 0.06, wave: 'sine' }));
            room.sparkle(x, y - 40, 4);
            return true;
          }
          return false;
        case 'tucking':
        case 'peekaboo':
          return overCat(x, y) || overCloth(x, y);
        case 'fold':
          return false;
      }
    },

    voice(on) {
      // During the dream the voice makes the pictures bounce.
      if (!on || phase !== 'night' || !bubble) return;
      scene.tweens.add({ targets: bubble, scale: 1.12, duration: 160, yoyo: true, ease: 'Sine.out' });
      if (picture) scene.tweens.add({ targets: picture, angle: { from: -10, to: 10 }, duration: 120, yoyo: true, repeat: 1 });
      room.sparkle(bubble.x, bubble.y, 5);
    },

    busy() {
      return phase !== 'day';
    },

    update(delta) {
      if (day.pass(delta, room.awake(), room.state.dark)) becameSleepy();

      // The blanket breathes with Tato while he is under it.
      if ((phase === 'covered' || phase === 'night' || phase === 'prize') && !glide) {
        cloth.setDisplaySize(SPREAD.w, SPREAD.h * (1 + 0.025 * Math.sin(scene.time.now / 510)));
      }

      // Sleepy: a slow rocking, a yawn now and then, a little moon. Nothing is blocked.
      const free = phase === 'day' && room.awake() && room.holder === null;
      const sleepyNow = day.sleepy && free;
      if (sleepyNow && !room.state.music && !swaying) {
        room.cat.sway(SWAY.lean, SWAY.stretch, SWAY.periodMs);
        swaying = true;
      } else if (!free) {
        // Another feature has him (a dance...): it brings its own movement, and mine comes back at the next yawn.
        swaying = false;
      } else if (swaying && !day.sleepy) {
        room.cat.still();
        swaying = false;
      }
      if (sleepyNow && !room.cat.flying) {
        yawnIn -= delta;
        if (yawnIn <= 0) {
          yawn();
          yawnIn = Phaser.Math.Between(YAWN_EVERY_MS[0], YAWN_EVERY_MS[1]);
          if (!room.state.music) {
            room.cat.sway(SWAY.lean, SWAY.stretch, SWAY.periodMs);
            swaying = true;
          }
        }
      }
      moonAlpha = Phaser.Math.Linear(moonAlpha, sleepyNow ? 0.95 : 0, Math.min(1, delta / 500));
      moon.setAlpha(moonAlpha).setVisible(moonAlpha > 0.02);
      if (moon.visible) {
        const head = room.head();
        moon.setPosition(head.x - 230, head.y - 150 + Math.sin(scene.time.now / 900) * 9).setAngle(-12 + Math.sin(scene.time.now / 1300) * 5);
      }
    },
  };
}
