// The end of the session, always the same (D-26): night falls, the same
// melody plays and the cat falls asleep. Playing again needs the adults'
// passcode.

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { PALETTE as P, SHADOW_ALPHA, darker, lighter } from './colors';
import { Cat } from './Cat';
import { HEIGHT, WIDTH, CENTER_X, frameCamera } from './screen';
import { addGrain, paintedBackground } from './backdrop';
import { NIGHT_SKY, gardenLayers, paintGlow, seeded, type BackgroundSpec } from '../art/paint';

const MOON = { x: WIDTH - 420, y: 300, r: 120 };

/** The cat's round hill, in front of the far hills, the same in both lights. */
function paintHill(ctx: CanvasRenderingContext2D, color: string): void {
  ctx.fillStyle = darker(color, 0.08);
  ctx.beginPath();
  ctx.ellipse(CENTER_X, HEIGHT + 90, 1500, 330, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(CENTER_X, HEIGHT + 120, 1300, 300, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.shadow;
  ctx.globalAlpha = SHADOW_ALPHA;
  ctx.beginPath();
  ctx.ellipse(CENTER_X, HEIGHT - 175, 330, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

const DUSK: BackgroundSpec = {
  key: 'bg-farewell-day',
  sky: [P.skyTop, P.skyHorizon, '#f6e2c4'],
  skyEnd: 900,
  glows: [{ x: 260, y: 760, r: 700, squash: 0.6, color: '#ffd9a8', alpha: 0.7 }],
  layers: gardenLayers(760).slice(0, 2),
  paint: (ctx) => paintHill(ctx, P.grass),
};

const NIGHT: BackgroundSpec = {
  key: 'bg-farewell-night',
  sky: NIGHT_SKY,
  skyEnd: 900,
  glows: [{ x: MOON.x, y: MOON.y, r: 520, color: '#8f8cc8', alpha: 0.55 }],
  layers: [
    { y: 760, color: P.nightHillFar, wave: 44, length: 1300, seed: 3 },
    { y: 820, color: P.nightHill, wave: 30, length: 900, seed: 5 },
  ],
  paint: (ctx) => {
    // Stars: little four-pointed sparkles, scattered (seeded) away from the moon.
    const rnd = seeded(11);
    ctx.fillStyle = P.moon;
    for (let i = 0; i < 46; i++) {
      const x = -500 + rnd() * 2900;
      const y = -200 + rnd() * 860;
      const r = 5 + rnd() * 9;
      if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r + 80) continue;
      ctx.globalAlpha = 0.55 + rnd() * 0.45;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.quadraticCurveTo(x, y, x, y + r);
      ctx.quadraticCurveTo(x, y, x - r, y);
      ctx.quadraticCurveTo(x, y, x, y - r);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // The moon: a pale disc with a halo and two soft spots.
    paintGlow(ctx, { x: MOON.x, y: MOON.y, r: MOON.r * 1.8, color: P.moon, alpha: 0.35 });
    ctx.fillStyle = P.moon;
    ctx.beginPath();
    ctx.arc(MOON.x, MOON.y, MOON.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = darker(P.moon, 0.07);
    for (const [dx, dy, r] of [[-38, -26, 26], [30, 36, 18], [44, -40, 12]] as const) {
      ctx.beginPath();
      ctx.arc(MOON.x + dx, MOON.y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lighter(P.moon, 0.5);
    ctx.beginPath();
    ctx.ellipse(MOON.x - 52, MOON.y - 60, 26, 14, -0.6, 0, Math.PI * 2);
    ctx.fill();
    paintHill(ctx, '#56578c');
  },
};
import { session } from './session';

export class Farewell extends Phaser.Scene {
  cat!: Cat;

  constructor() {
    super('Farewell');
  }

  create(): void {
    session.end();
    frameCamera(this);
    this.input.enabled = true;
    this.cameras.main.fadeIn(600, 255, 246, 229);

    // Late afternoon fades into a night with stars and the moon; one grain over both.
    paintedBackground(this, DUSK, { grain: 0 });
    const night = paintedBackground(this, NIGHT, { grain: 0, depth: -995 }).setAlpha(0);
    addGrain(this);

    this.cat = new Cat(this, CENTER_X, HEIGHT - 190).setScale(1.15);
    this.cat.state = 'awake';

    // It waves twice, and falls asleep when the melody ends.
    const duration = sounds.farewell();
    this.time.delayedCall(500, () => this.cat.pet());
    this.time.delayedCall(1900, () => this.cat.pet());
    this.tweens.add({ targets: night, alpha: 1, duration, ease: 'Sine.inOut' });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sounds.stopMusic());
    this.time.delayedCall(duration - 900, () => {
      this.cat.sleep();
      sounds.purr(6000);
    });
    this.time.addEvent({ delay: 3300, startAt: 0, loop: true, callback: () => this.snoreZ() });

    const adults = this.add.image(WIDTH - 60, HEIGHT - 60, 'adults-button').setInteractive().setName('adults-button');
    adults.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.scene.start('Passcode', { returnTo: 'Farewell' }));
  }

  private snoreZ(): void {
    if (this.cat.state !== 'asleep') return;
    const head = this.cat.headPosition;
    const z = this.add.image(head.x + 150, head.y - 120, 'sleep-z').setScale(0.5);
    this.tweens.add({
      targets: z,
      x: z.x + 130,
      y: z.y - 260,
      scale: 1.3,
      alpha: { from: 1, to: 0 },
      duration: 2600,
      onComplete: () => z.destroy(),
    });
  }

  update(_t: number, delta: number): void {
    this.cat.tick(delta);
  }
}
