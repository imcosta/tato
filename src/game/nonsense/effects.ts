// The reusable nonsense effects. Each one receives the stage and two actors:
// `a` is the one that was dropped (it jumps, rides, bounces), `b` the one it
// was dropped on. They last 2 to 4 seconds and leave the actors wherever the
// effect ends: whoever called it puts them back.

import * as Phaser from 'phaser';
import { sounds } from '../../audio/sounds';
import type { EffectId } from '../../content/nonsense';
import { WIDTH, CENTER_X, vibrate } from '../screen';
import type { Actor, Point, Stage } from './stage';

export type Effect = (s: Stage, a: Actor, b: Actor) => Promise<void>;

const lerp = Phaser.Math.Linear;

/** Height of the rain cloud drawing, and the sky it always leaves above it. */
const CLOUD_HEIGHT = 192;
const CLOUD_TOP_MARGIN = 70;

/** Moves `a` along a hop towards a point (which may be moving). */
async function arc(s: Stage, a: Actor, to: () => Point, height: number, ms: number, scaleTo = a.body.scaleY): Promise<void> {
  const fx = a.body.x;
  const fy = a.body.y;
  const fs = a.body.scaleY;
  await s.count(
    ms,
    (t) => {
      const p = to();
      a.body.setPosition(lerp(fx, p.x, t), lerp(fy, p.y, t) - Math.sin(t * Math.PI) * height);
      a.body.setScale(lerp(fs, scaleTo, t));
    },
    'Sine.inOut',
  );
}

/** `a` hops onto `b`'s head and stays there. */
async function jumpOnto(s: Stage, a: Actor, b: Actor, scale = 0.7, tilt = 0): Promise<void> {
  sounds.boing();
  a.body.setDepth(b.body.depth + 1);
  await arc(s, a, () => s.top(b), 220, 420, a.scale * scale);
  s.follow(a, b, tilt);
  sounds.thud(0.3);
}

/** `a` hops out of the way, next to `b`. */
async function hopAside(s: Stage, a: Actor, b: Actor): Promise<void> {
  // Away from the middle (where the cat is), unless that leaves the screen.
  const gap = (b.width * b.scale) / 2 + (a.width * a.scale) / 2 + 10;
  let x = b.body.x + (b.body.x < CENTER_X ? -1 : 1) * gap;
  if (x < 130 || x > WIDTH - 130) x = b.body.x + (b.body.x < CENTER_X ? 1 : -1) * gap;
  sounds.boing();
  await arc(s, a, () => ({ x, y: b.body.y }), 160, 380, a.scale);
}

/** `b` grows legs, walks off one side of the screen and comes back in from the other. */
async function walk(s: Stage, b: Actor): Promise<void> {
  const lift = 80;
  const legs = [-1, 1].map((side) =>
    s.image(side * b.width * 0.22, -10, 'leg', b).setOrigin(30 / 70, 0.05).setScale(0),
  );
  sounds.pop();
  await Promise.all([
    s.tween({ targets: legs, scale: 1, duration: 250, ease: 'Back.out' }),
    s.tween({ targets: b.body, y: b.body.y - lift * b.scale, duration: 250, ease: 'Back.out' }),
  ]);
  s.loop({ targets: legs[0], angle: { from: -28, to: 28 }, duration: 170, yoyo: true, repeat: -1 });
  s.loop({ targets: legs[1], angle: { from: 28, to: -28 }, duration: 170, yoyo: true, repeat: -1 });
  let high = false;
  const steps = s.every(170, () => sounds.step((high = !high)));
  b.cat?.pet();

  const speed = 1.2; // px per ms
  const dir = b.body.x < CENTER_X ? -1 : 1;
  const out = dir < 0 ? -350 : WIDTH + 350;
  // The things are drawn facing left: they turn to face where they walk.
  b.body.scaleX = -dir * Math.abs(b.body.scaleX);
  await s.tween({ targets: b.body, x: out, duration: Math.abs(out - b.body.x) / speed });
  b.body.x = dir < 0 ? WIDTH + 350 : -350;
  await s.tween({ targets: b.body, x: b.home.x, duration: Math.abs(b.home.x - b.body.x) / speed });
  steps.remove(false);
  b.body.scaleX = Math.abs(b.body.scaleX);
  await Promise.all([
    s.tween({ targets: legs, scale: 0, duration: 200 }),
    s.tween({ targets: b.body, y: b.home.y, duration: 220, ease: 'Bounce.out' }),
  ]);
}

const fly: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.6);
  const x = b.width * 0.34;
  const y = -b.height * 0.55;
  const left = s.image(-x, y, 'wing', b).setFlipX(true).setOrigin(1 - 12 / 150, 96 / 110).setScale(0);
  const right = s.image(x, y, 'wing', b).setOrigin(12 / 150, 96 / 110).setScale(0);
  sounds.pop();
  await s.tween({ targets: [left, right], scale: 1, duration: 260, ease: 'Back.out' });
  s.loop({ targets: [left, right], scaleY: 0.35, duration: 120, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  s.every(240, () => sounds.flap());
  await s.tween({ targets: b.body, y: b.body.y - 60, duration: 380, ease: 'Sine.out' });
  b.cat?.pet();
  sounds.takeoff();
  const dir = b.body.x < CENTER_X ? 1 : -1;
  await s.tween({ targets: b.body, y: -600, x: b.body.x + dir * 380, angle: dir * 14, duration: 1500, ease: 'Sine.in' });
};

const confetti: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.7);
  // The cat is the hero: it never explodes. What explodes is what fell on it.
  const balloon = b.cat ? a : b;
  sounds.inflate(1000);
  for (let i = 0; i < 3; i++) {
    const k = 1 + 0.2 * s.intensity;
    await s.tween({ targets: balloon.body, scaleX: balloon.body.scaleX * k, scaleY: balloon.body.scaleY * k, duration: 320, ease: 'Back.out' });
  }
  await s.tween({ targets: balloon.body, angle: 8, duration: 50, yoyo: true, repeat: 2 });
  const c = s.center(balloon);
  s.unfollow(a);
  balloon.body.setVisible(false);
  s.confetti(c.x, c.y, 55 * s.intensity);
  sounds.explode();
  vibrate([30, 30, 60]);
  s.scene.cameras.main.shake(220, 0.006);
  if (b.cat) {
    b.cat.pet();
    sounds.meow();
  } else {
    // What was sitting on top falls to the floor.
    a.body.setRotation(0);
    void s.tween({ targets: a.body, y: b.home.y, duration: 600, ease: 'Bounce.out' });
  }
  await s.wait(1000);
};

const hat: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.65, -0.2);
  const y0 = b.body.y;
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    sounds.step(i % 2 === 0);
    if (b.cat && i % 2 === 0) b.cat.pet();
    if (i === 3) sounds.meow();
    await s.tween({ targets: b.body, angle: side * 14 * s.intensity, y: y0 - 40 * s.intensity, duration: 170, yoyo: true, ease: 'Sine.out' });
  }
  sounds.fanfare();
  await s.tween({ targets: b.body, scaleY: b.body.scaleY * 0.8, duration: 120, yoyo: true });
};

const giant: Effect = async (s, a, b) => {
  await hopAside(s, a, b);
  const s0 = b.body.scaleY;
  const y0 = b.body.y;
  // Big, but without the top going too far off the screen.
  const limit = Math.max(s0 * 1.3, (y0 - 30) / b.height);
  const k = Phaser.Math.Clamp(s0 * 2.1 * (s.intensity > 1 ? 1.25 : 1), s0 * 1.3, limit);
  sounds.inflate(600);
  await s.tween({ targets: b.body, scale: k, duration: 700, ease: 'Elastic.out' });
  for (let i = 0; i < 3; i++) {
    await s.tween({ targets: b.body, y: y0 - 110 * s.intensity, duration: 240, ease: 'Sine.out' });
    await s.tween({ targets: b.body, y: y0, duration: 200, ease: 'Sine.in' });
    sounds.thud(1);
    vibrate(40);
    s.scene.cameras.main.shake(150, 0.008);
    // The little one next to it jumps with each step.
    void s.tween({ targets: a.body, y: a.body.y - 90, duration: 160, yoyo: true, ease: 'Sine.out' });
  }
  b.cat?.pet();
  await s.tween({ targets: b.body, scale: s0, duration: 380, ease: 'Back.in' });
  sounds.pop();
};

const rain: Effect = async (s, a, b) => {
  const top = s.top(b);
  // Over a thing that is already high up (the floating one), the cloud is a
  // bit smaller and comes down onto its top a little, so it never sticks to
  // the top of the screen.
  const k = Phaser.Math.Clamp((top.y - 40 - CLOUD_TOP_MARGIN) / CLOUD_HEIGHT, 0.7, 1);
  const base = Math.max(top.y - 40, CLOUD_TOP_MARGIN + CLOUD_HEIGHT * k);
  let cloud: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  if (a.id === 'cloud') {
    // The cloud itself goes over and turns gray.
    sounds.boing();
    a.body.setDepth(b.body.depth + 1);
    await arc(s, a, () => ({ x: b.body.x, y: base }), 120, 450, a.scale * k);
    a.image?.setTint(0x9aa5c4);
    cloud = a.body;
  } else {
    await hopAside(s, a, b);
    cloud = s.image(b.body.x, base, 'gray-cloud').setOrigin(0.5, 1).setScale(0);
    sounds.pop();
    await s.tween({ targets: cloud, scale: k, duration: 300, ease: 'Back.out' });
  }
  const from = base - 30;
  const drops = s.emitter('drop', {
    x: { min: -110, max: 110 },
    speedY: { min: 750, max: 950 },
    lifespan: Math.max(200, ((b.body.y - from) / 850) * 1000),
  });
  drops.setPosition(b.body.x, from);
  const shower = s.every(45, () => drops.explode(Math.round(2 * s.intensity)));
  sounds.rain(2000);
  b.cat?.pet();
  const x0 = b.body.x;
  const shiver = s.loop({ targets: b.body, x: x0 + 7, duration: 55, yoyo: true, repeat: -1 });
  await s.wait(700);
  if (b.id === 'cake' && b.image) {
    // The rain puts the candles out.
    b.image.setTexture('thing-cake-out');
    sounds.blow();
  }
  await s.wait(1300);
  shower.remove(false);
  shiver.stop();
  b.body.x = x0;
  if (cloud !== a.body) void s.tween({ targets: cloud, alpha: 0, y: base - 120, duration: 400 });
  // Shakes the water off like a dog.
  sounds.boing();
  await s.tween({ targets: b.body, angle: 10, duration: 70, yoyo: true, repeat: 3 });
  await s.wait(300);
};

const spin: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.6);
  const turns = Math.round(8 * s.intensity);
  sounds.whirl(1600);
  // Fake spin: flip horizontally back and forth, very fast.
  const flips = [b, a].map((t) =>
    s.loop({ targets: t.body, scaleX: -t.body.scaleX, duration: 90, yoyo: true, repeat: turns }),
  );
  const x0 = b.body.x;
  const dir = x0 < CENTER_X ? 1 : -1;
  await s.tween({ targets: b.body, x: x0 + dir * 230, duration: 550, ease: 'Sine.inOut' });
  await s.tween({ targets: b.body, x: x0 - dir * 60, duration: 550, ease: 'Sine.inOut' });
  await s.tween({ targets: b.body, x: x0, duration: 400, ease: 'Sine.out' });
  flips.forEach((f) => f.stop());
  b.body.scaleX = Math.abs(b.body.scaleY);
  a.body.scaleX = Math.abs(a.body.scaleY);
  // Dizzy: stars going round its head.
  sounds.surprise();
  b.cat?.pet();
  const stars = [0, 1, 2].map(() => s.image(0, 0, 'spark-star'));
  void s.tween({ targets: b.body, angle: 8, duration: 160, yoyo: true, repeat: 2 });
  await s.count(900, (t) => {
    const p = s.top(a);
    stars.forEach((star, i) => {
      const ang = t * Math.PI * 4 + (i * Math.PI * 2) / 3;
      star.setPosition(p.x + Math.cos(ang) * 80, p.y - 20 + Math.sin(ang) * 22).setAngle(t * 360);
    });
  });
};

const legs: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.6);
  await walk(s, b);
};

const bounce: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.7);
  s.unfollow(a);
  const s0 = b.body.scaleY;
  for (let i = 0; i < 3; i++) {
    const h = (170 + i * 120) * s.intensity;
    sounds.boing();
    b.cat?.pet();
    void s.tween({ targets: b.body, scaleY: s0 * 0.72, scaleX: s0 * 1.18, duration: 90, yoyo: true });
    const spinTo = (i + 1) * 360;
    const a0 = a.body.angle;
    await s.count(560, (t) => {
      const p = s.top(b);
      a.body.setPosition(p.x, p.y - 4 * h * t * (1 - t));
      a.body.setAngle(lerp(a0, spinTo, t));
    });
  }
  // Last one goes into the sky.
  sounds.boing();
  sounds.takeoff();
  void s.tween({ targets: b.body, scaleY: s0 * 0.6, scaleX: s0 * 1.25, duration: 110, yoyo: true });
  await s.tween({ targets: a.body, y: -500, angle: 1080, duration: 750, ease: 'Quad.out' });
  await s.wait(250);
};

/** The baby gets blown out like the candles and flies to the moon; it comes down a ladder. */
const moon: Effect = async (s, a, b) => {
  await hopAside(s, a, b);
  const dir = a.body.x >= b.body.x ? 1 : -1;
  const top = s.top(b);
  const gust = s.image(top.x, top.y + 20, 'gust').setFlipX(dir < 0).setAlpha(0);
  sounds.blow();
  b.image?.setTexture('thing-cake-out');
  await s.tween({ targets: gust, x: a.body.x, alpha: { from: 1, to: 0.2 }, duration: 450 });
  gust.setVisible(false);

  const moonX = Phaser.Math.Clamp(a.body.x + dir * 260, 420, 1460);
  const moonY = 250;
  const theMoon = s.image(moonX, moonY, 'moon').setScale(0);
  void s.tween({ targets: theMoon, scale: 1, duration: 400, ease: 'Back.out' });
  sounds.takeoff();
  a.body.setDepth(s.depth + 8);
  void s.tween({ targets: a.body, angle: 360 * dir, duration: 900 });
  await arc(s, a, () => ({ x: moonX - 20, y: moonY + 90 }), 260, 900, a.scale * 0.8);
  sounds.surprise();
  await s.tween({ targets: a.body, angle: '+=10', duration: 160, yoyo: true, repeat: 1 });

  // A ladder grows from the floor up to the moon, and the baby slides down.
  const ladderX = moonX + 70;
  const floor = Math.max(s.floor, b.home.y);
  const ladder = s.image(ladderX, floor, 'ladder').setOrigin(0.5, 1).setScale(1, 0).setDepth(s.depth + 7);
  sounds.pop();
  await s.tween({ targets: ladder, scaleY: (floor - moonY - 40) / 720, duration: 500, ease: 'Back.out' });
  sounds.slide(1000);
  await s.tween({ targets: a.body, x: ladderX, y: floor, duration: 1000, ease: 'Sine.in' });
  sounds.thud(0.5);
  await Promise.all([
    s.tween({ targets: [ladder, theMoon], alpha: 0, duration: 350 }),
    s.tween({ targets: a.body, y: floor - 60, duration: 180, yoyo: true }),
  ]);
};

/** The fish puts the hat on and goes for a walk. */
const stroll: Effect = async (s, a, b) => {
  await jumpOnto(s, a, b, 0.75, -0.15);
  await s.tween({ targets: b.body, angle: -10, duration: 150, yoyo: true });
  await walk(s, b);
};

export const EFFECTS: Record<EffectId, Effect> = {
  fly,
  confetti,
  hat,
  giant,
  rain,
  spin,
  legs,
  bounce,
  moon,
  stroll,
};
