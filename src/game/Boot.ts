// First screen: one big button. The browser requires a touch before using the
// microphone or playing sound, so everything starts from here. The very first
// time, before the button, a notice for the adults says what the microphone
// is for and lets them choose (D-42).

import * as Phaser from 'phaser';
import { HOUSE_SHEET } from '../art/house';
import { HALLWAY_LIFE_SHEET } from '../art/hallway-life';
import { CAT_SHEET } from '../art/cat';
import { loadSheets } from '../art/svg';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { PALETTE as P, SHADOW_ALPHA, lighter } from './colors';
import { CENTER_X, CENTER_Y, frameCamera, vibrate } from './screen';
import { ensureGrain, paintedBackground } from './backdrop';
import { DAY_SKY, gardenLayers, type BackgroundSpec } from '../art/paint';
import { MINIGAMES } from './minigames';
import { session } from './session';
import { readSettings } from '../data/settings';
import { updates } from '../data/update';

/** A sunny garden, the first thing the child sees. */
const GARDEN: BackgroundSpec = {
  key: 'bg-garden',
  sky: DAY_SKY,
  skyEnd: 900,
  glows: [
    { x: 1600, y: 200, r: 420, color: P.sunGlow, alpha: 0.9 },
    { x: 1600, y: 200, r: 110, color: P.sun, alpha: 1 },
  ],
  layers: gardenLayers(820),
  washes: [
    { seed: 3, count: 6, area: [-200, 60, 2300, 420], color: '#ffffff', alpha: 0.22, radius: [200, 360] },
    { seed: 9, count: 12, area: [-200, 960, 2300, 260], color: P.grassShade, alpha: 0.35, radius: [90, 220] },
  ],
  paint: (ctx) => {
    ctx.fillStyle = P.sun;
    ctx.beginPath();
    ctx.arc(1600, 200, 72, 0, Math.PI * 2);
    ctx.fill();
    for (const [cx, cy, k] of [[420, 230, 1], [1420, 420, 0.7]] as const) {
      for (const [color, dy] of [[P.cloudShade, 8], [P.cloud, 0]] as const) {
        ctx.fillStyle = color;
        for (const [x, y, r] of [[-60, 10, 50], [0, -16, 62], [62, 6, 52], [0, 18, 50]] as const) {
          ctx.beginPath();
          ctx.arc(cx + x * k, cy + (y + dy) * k, r * k, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  },
};

/** Resolves when the promise settles or after `ms`, whichever comes first; never rejects. */
function atMost(promise: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = (): void => resolve();
    setTimeout(done, ms);
    promise.then(done, done);
  });
}

/** The big red play button: red disc with its own darker border, a highlight, a rounded cream arrow. */
function playButton(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 520;
  const g = c.getContext('2d')!;
  g.translate(260, 250);
  g.fillStyle = P.shadow;
  g.globalAlpha = SHADOW_ALPHA;
  g.beginPath();
  g.ellipse(0, 236, 190, 26, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.fillStyle = P.redLine;
  g.beginPath();
  g.arc(0, 10, 224, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = P.red;
  g.beginPath();
  g.arc(0, 0, 216, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = lighter(P.red, 0.25);
  g.beginPath();
  g.ellipse(-92, -110, 62, 30, -0.7, 0, Math.PI * 2);
  g.fill();
  // Rounded triangle: a filled path stroked with a thick round line of the same colour.
  g.fillStyle = g.strokeStyle = P.cream;
  g.lineWidth = 44;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(-50, -92);
  g.lineTo(-50, 92);
  g.lineTo(102, 0);
  g.closePath();
  g.fill();
  g.stroke();
  return c;
}

export class Boot extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.starting = false;
    frameCamera(this);
    // The cat and the house, then each mini game's sheets (a sheet shared by two games loads once).
    const sheets = new Set([CAT_SHEET, HOUSE_SHEET, HALLWAY_LIFE_SHEET, ...MINIGAMES.flatMap((g) => g.sheets)]);
    const drawings = loadSheets(this.textures, ...sheets);
    ensureGrain(this.textures);
    paintedBackground(this, GARDEN);

    const params = new URLSearchParams(location.search);
    // ?nomic, ?scene and ?diag are for development and tests: they never show the first-run screens.
    const shortcut = params.has('nomic') || params.has('scene') || params.has('diag');
    // The first time, an adult sets the game up (src/panel/Welcome.ts); it comes back here when done.
    if (readSettings().microphone === 'ask' && !shortcut) void drawings.then(() => this.scene.start('Welcome'));
    else this.play(drawings);
  }

  /** The play button was pressed: from here on the game is not reloaded for a new version. */
  private starting = false;

  /** The play button; pressing it starts the game. */
  private play(drawings: Promise<unknown>): void {
    // Nothing is being played here: a new version of the game is applied now, or as soon as it arrives.
    if (updates.apply()) return;
    updates.onReady = () => this.scene.isActive() && !this.starting && updates.apply();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => (updates.onReady = null));
    // The game's title, above the button: the cat's name with him peeking over it.
    this.load.image('logo', `${import.meta.env.BASE_URL}art/logo.png`);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      if (!this.textures.exists('logo')) return;
      // The cat hangs off the right end of the drawing: shifted so the letters, not the image, are centred.
      const logo = this.add.image(CENTER_X + 34, 178, 'logo').setName('logo');
      const scale = 300 / logo.height;
      logo.setScale(scale);
      // The title introduces itself: it drops in with a bounce, wobbles and then floats.
      // (A tween created from the loader's event does not run: start it on the next step.)
      this.time.delayedCall(0, () => {
        logo.setY(-200).setAngle(-6);
        this.tweens.chain({
          targets: logo,
          tweens: [
            { y: 178, angle: 0, duration: 700, ease: 'Bounce.out' },
            { scaleX: scale * 1.05, scaleY: scale * 0.95, duration: 150, yoyo: true, ease: 'Sine.inOut' },
            { angle: 2.5, duration: 200, yoyo: true, repeat: 1, ease: 'Sine.inOut' },
            { y: 168, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' },
          ],
        });
      });
    });
    this.load.start();

    // Drawn with the canvas, synchronously: the SVG sheets are still loading.
    if (!this.textures.exists('play-button')) this.textures.addCanvas('play-button', playButton());
    const button = this.add.container(CENTER_X, CENTER_Y + 50);
    button.add(this.add.image(0, 10, 'play-button'));
    button.setSize(520, 520).setInteractive({ useHandCursor: true });
    button.setName('play');

    this.tweens.add({ targets: button, scale: 1.06, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    button.once(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.starting = true;
      vibrate(30);
      this.tweens.killTweensOf(button);
      this.tweens.add({ targets: button, scale: 0.85, duration: 120, yoyo: true });
      const params = new URLSearchParams(location.search);
      // With ?nomic the game runs without asking for the microphone: everything must still work.
      // The game never waits long for the microphone or the sound files: the
      // permission prompt may stay unanswered and a file may fail to load, and
      // the game must start anyway. The voice joins in whenever it is ready.
      // It listens only if an adult allowed it; the development shortcuts count as a yes.
      const choice = readSettings().microphone;
      const allowed = choice === 'on' || (choice === 'ask' && (params.has('scene') || params.has('diag')));
      const microphone = params.has('nomic') || !allowed ? Promise.resolve() : atMost(voice.start(), 1500);
      void Promise.all([microphone, drawings]).then(() => atMost(sounds.preload(), 4000)).then(() => {
        // ?scene=Name opens a scene directly (a mini game's key, as in minigames.ts), for development and tests.
        const requested = params.get('scene');
        const target = params.has('diag') ? 'Diagnostics' : requested && this.scene.manager.keys[requested] ? requested : 'House';
        if (target !== 'House' && target !== 'Diagnostics') session.start();
        this.scene.start(target);
      });
    });
  }
}
