// Nonsense: a few big things and the cat. The child drags one
// thing onto another (or onto the cat) and something absurd happens. There is
// no right or wrong pair: every pair does something, always the same thing
// for the same pair, so he can repeat the one he liked. Every few turns the
// things change.
//
// Voice is a bonus: during an effect it makes it bigger; when everything is
// still, the things jump and the cat repeats what it heard.

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { CAT, THINGS, outcomeFor, type EffectId } from '../content/nonsense';
import { COLOR, PALETTE as P, SHADOW_ALPHA } from './colors';
import { paintedBackground } from './backdrop';
import { DAY_SKY, paintGlow, roundRect, seeded, type BackgroundSpec } from '../art/paint';
import { HOME_BUTTON_ZONE, CLOCK_ZONE, mountCommon } from './common';
import { Cat } from './Cat';
import { EFFECTS } from './nonsense/effects';
// Registers the nonsense prize as the default prize for every scene.
import './nonsense/prize';
import { createThing, Stage, type Actor, type Point } from './nonsense/stage';
import { HEIGHT, WIDTH, vibrate } from './screen';
import { VoiceShow, voiceWaves } from './voiceShow';

const FLOOR = 1050;
const CAT_X = 960;
const CAT_SCALE = 0.72;
/** Where the things rest. The last one floats above the cat. */
const SLOTS: Point[] = [
  { x: 240, y: FLOOR },
  { x: 590, y: FLOOR },
  { x: 1340, y: FLOOR },
  { x: 1690, y: FLOOR },
  { x: 960, y: 400 },
];
/** After this many turns, the things change. */
const TURNS_PER_ROUND = 4;
/** How far from a thing a finger still grabs it. */
const GRAB_MARGIN = 70;
/** How close the drop has to be to a target, measured between centers (generous on purpose). */
const DROP_DISTANCE = 300;
const DRAG_THRESHOLD = 30;
const DEPTH_SHADOW = 5;
const DEPTH_THING = 20;
const DEPTH_EFFECT = 40;
const DEPTH_DRAGGED = 60;
/** The yellow waves of a show and of "I hear you", in front of everything. */
const SHOW_WAVES = { depth: DEPTH_DRAGGED + 10, scale: 1.6 };
/** A show waits this long after a round starts or an effect ends (ms), so the things are in place. */
const SETTLE_BEFORE_SHOW = 1500;

// On the right, below the clock and past where the moon of the moon effect can appear (x ≤ 1460 + its radius).
const SUN = { x: 1720, y: 340 };
/** Top of the lawn the things stand on. */
const LAWN = 850;

/** A low picket fence across the yard, behind the lawn. */
function paintFence(ctx: CanvasRenderingContext2D): void {
  const top = 735;
  const shade = '#e9dcc4';
  roundRect(ctx, -600, top + 40, 3120, 22, 11, shade);
  roundRect(ctx, -600, top + 92, 3120, 22, 11, shade);
  for (let x = -590; x < 2520; x += 74) {
    roundRect(ctx, x, top, 50, LAWN - top + 20, 25, P.cream);
    roundRect(ctx, x, LAWN - 30, 50, 50, 0, shade);
  }
}

/** Round bushes and a tree in front of the fence, at the sides. */
function paintGreens(ctx: CanvasRenderingContext2D): void {
  const blob = (x: number, y: number, r: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // A tree on the left, its crown well away from the home button.
  roundRect(ctx, 82, 520, 46, 340, 23, P.trunk);
  blob(104, 480, 150, P.leaf);
  blob(60, 430, 80, P.leafLight);
  for (const [x, r] of [[-120, 110], [1820, 120], [1990, 100], [-20, 80]] as const) {
    blob(x, LAWN - r * 0.25, r, P.leaf);
    blob(x - r * 0.3, LAWN - r * 0.6, r * 0.45, P.leafLight);
  }
}

/** The nonsense backyard: sky with a sun, far hills, a fence and a wide lawn. */
const BACKYARD: BackgroundSpec = {
  key: 'bg-nonsense',
  sky: DAY_SKY,
  skyEnd: 760,
  glows: [
    { x: SUN.x, y: SUN.y, r: 340, color: P.sunGlow, alpha: 0.95 },
    { x: 1180, y: 210, r: 260, squash: 0.35, color: P.cloud, alpha: 0.55 },
    { x: 1260, y: 180, r: 150, squash: 0.5, color: P.cloud, alpha: 0.5 },
    { x: 660, y: 150, r: 200, squash: 0.35, color: P.cloud, alpha: 0.5 },
  ],
  layers: [
    { y: 640, color: P.farHill, wave: 44, length: 1300, seed: 3 },
    { y: 720, color: P.hill, wave: 30, length: 900, seed: 5 },
  ],
  resolution: 0.75,
  paint: (ctx) => {
    paintGlow(ctx, { x: SUN.x, y: SUN.y, r: 92, color: P.sunGlow, alpha: 1 });
    ctx.fillStyle = P.sun;
    ctx.beginPath();
    ctx.arc(SUN.x, SUN.y, 70, 0, Math.PI * 2);
    ctx.fill();
    paintFence(ctx);
    paintGreens(ctx);
    // The lawn: a gentle gradient down to the front, with soft darker washes.
    const lawn = ctx.createLinearGradient(0, LAWN, 0, HEIGHT);
    lawn.addColorStop(0, P.grass);
    lawn.addColorStop(1, '#8dbd7f');
    ctx.fillStyle = lawn;
    ctx.beginPath();
    ctx.moveTo(-600, 1560);
    for (let x = -600; x <= 2544; x += 24) ctx.lineTo(x, LAWN - 8 * Math.sin(x / 260));
    ctx.lineTo(2520, 1560);
    ctx.closePath();
    ctx.fill();
    const rnd = seeded(11);
    for (let i = 0; i < 16; i++) {
      paintGlow(ctx, { x: -400 + rnd() * 2700, y: 900 + rnd() * 380, r: 90 + rnd() * 150, squash: 0.35, color: P.grassShade, alpha: 0.28 });
    }
    for (let i = 0; i < 6; i++) {
      paintGlow(ctx, { x: rnd() * 1920, y: 880 + rnd() * 120, r: 120 + rnd() * 80, squash: 0.3, color: P.leafLight, alpha: 0.35 });
    }
  },
};

export class Nonsense extends Phaser.Scene {
  cat!: Cat;
  /** The things on screen. */
  things: Actor[] = [];
  catActor!: Actor;
  /** True while an effect is playing. */
  playing = false;
  /** Effects played since the scene started. */
  turns = 0;
  lastEffect: EffectId | null = null;
  /** Rounds of things shown (starts at 1). */
  round = 0;
  /** What the voice does, shown by Tato himself (D-57). Public so a test can read it. */
  show!: VoiceShow;

  private stage: Stage | null = null;
  private dragged: Actor | null = null;
  private grabOffset = new Phaser.Math.Vector2();
  private grabStart = new Phaser.Math.Vector2();
  private unsubscribe: Array<() => void> = [];
  private shadows = new Map<Actor, Phaser.GameObjects.Ellipse>();
  /** When the things last came in or went home (scene time, ms). */
  private settledAt = 0;

  constructor() {
    super('Nonsense');
  }

  create(): void {
    mountCommon(this);
    this.things = [];
    this.playing = false;
    this.turns = 0;
    this.round = 0;
    this.lastEffect = null;
    this.stage = null;
    this.dragged = null;
    this.shadows = new Map();
    this.drawBackground();

    this.cat = new Cat(this, CAT_X, FLOOR).setScale(CAT_SCALE).setDepth(10);
    this.cat.state = 'awake';
    this.cat.onTakeoff = () => sounds.takeoff();
    this.cat.onLand = (force) => {
      if (force > 0.15) sounds.thud(force * 0.7);
    };
    this.catActor = { id: CAT, body: this.cat, width: 360, height: 500, scale: CAT_SCALE, home: { x: CAT_X, y: FLOOR }, cat: this.cat };
    this.addShadow(this.catActor);

    this.newRound();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);

    this.unsubscribe = [
      voice.on('voiceStart', () => this.onVoiceStart()),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        if (this.playing) return;
        this.cat.mouth(sounds.echo(v));
        this.jumpAll();
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribe.forEach((u) => u()));

    // Outside an effect the voice makes the cat talk and fly, and then everything jumps: a show does the same.
    this.show = new VoiceShow(this, {
      game: 'Nonsense',
      // At rest: no effect, nothing dragged, the things are in their places.
      calm: () => !this.playing && !this.dragged && this.cat.altitude < 5 && this.time.now - this.settledAt > SETTLE_BEFORE_SHOW,
      mouth: () => this.catMouth(),
      effectAt: () => this.catMouth(),
      demo: () => {
        this.cat.talk(true);
        // More waves while he flies: the first ones stay behind when he rises.
        for (const ms of [380, 760]) {
          this.time.delayedCall(ms, () => {
            if (!this.show.pretending) return;
            const at = this.catMouth();
            voiceWaves(this, at.x, at.y, SHOW_WAVES);
          });
        }
      },
      demoEnd: () => {
        // A real voice that started in the meantime is not cut short.
        if (voice.speaking) return;
        this.cat.talk(false);
        if (!this.playing && !this.dragged) this.jumpAll();
      },
      waves: SHOW_WAVES,
    });
    // The cat comes down as soon as a finger takes something: the effect that may follow starts with the cat on the floor.
    this.input.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.show.pretending && !voice.speaking) this.cat.talk(false);
    });
  }

  /** Where the cat's mouth is now, for the waves of the voice. */
  private catMouth(): Point {
    const head = this.cat.headPosition;
    return { x: head.x, y: head.y + 100 * this.cat.scaleY };
  }

  update(_time: number, delta: number): void {
    this.cat.tick(delta);
    this.updateShadows();
  }

  // --- Background ----------------------------------------------------------

  private drawBackground(): void {
    paintedBackground(this, BACKYARD);
  }

  /** A tinted shadow on the grass that follows an actor and fades as it rises. */
  private addShadow(a: Actor): void {
    const shadow = this.add.ellipse(a.body.x, FLOOR, a.width * 0.78, 30, COLOR.shadow, SHADOW_ALPHA).setDepth(DEPTH_SHADOW);
    this.shadows.set(a, shadow);
    this.placeShadow(a, shadow);
  }

  private placeShadow(a: Actor, shadow: Phaser.GameObjects.Ellipse): void {
    const body = a.body;
    const sx = Math.abs(body.scaleX);
    const lift = FLOOR - body.y + (a.cat ? a.cat.altitude * Math.abs(body.scaleY) : 0);
    const fade = Phaser.Math.Clamp(1 - lift / 420, 0, 1);
    shadow
      .setPosition(body.x, Math.max(FLOOR, body.y) + 2)
      .setScale(sx * (0.75 + 0.25 * fade), sx)
      .setVisible(body.visible)
      .setAlpha(fade * body.alpha);
  }

  private updateShadows(): void {
    for (const [a, shadow] of this.shadows) {
      if (!a.body.active) {
        shadow.destroy();
        this.shadows.delete(a);
      } else {
        this.placeShadow(a, shadow);
      }
    }
  }

  // --- Rounds --------------------------------------------------------------

  /** Replaces the things on screen with a new mix: mostly new ones, a couple repeated. */
  private newRound(): void {
    this.round++;
    this.settledAt = this.time.now;
    const shown = new Set(this.things.map((t) => t.id));
    for (const old of this.things) {
      this.tweens.killTweensOf(old.body);
      this.tweens.add({ targets: old.body, scale: 0, duration: 220, ease: 'Back.in', onComplete: () => old.body.destroy() });
    }
    const fresh = Phaser.Utils.Array.Shuffle(THINGS.filter((t) => !shown.has(t.id)));
    const repeated = Phaser.Utils.Array.Shuffle(THINGS.filter((t) => shown.has(t.id)));
    const chosen = Phaser.Utils.Array.Shuffle([...fresh.slice(0, SLOTS.length - 2), ...repeated, ...fresh.slice(SLOTS.length - 2)].slice(0, SLOTS.length));

    this.things = chosen.map((thing, i) => {
      const slot = SLOTS[i]!;
      const actor = createThing(this, thing, slot.x, slot.y);
      actor.body.setDepth(DEPTH_THING).setScale(0);
      this.addShadow(actor);
      this.tweens.add({ targets: actor.body, scale: 1, duration: 320, delay: 120 + i * 90, ease: 'Back.out', onStart: () => sounds.pop() });
      return actor;
    });
  }

  // --- Dragging ------------------------------------------------------------

  /** Center of an actor in the scene, counting the cat's flight. */
  private centerOf(a: Actor): Point {
    const fly = a.cat ? a.cat.altitude * a.body.scaleY : 0;
    return { x: a.body.x, y: a.body.y - fly - (a.height * Math.abs(a.body.scaleY)) / 2 };
  }

  private thingAt(x: number, y: number): Actor | null {
    let best: Actor | null = null;
    let bestDistance = Infinity;
    for (const t of this.things) {
      const c = this.centerOf(t);
      const inside = Math.abs(x - c.x) < t.width / 2 + GRAB_MARGIN && Math.abs(y - c.y) < t.height / 2 + GRAB_MARGIN;
      const d = Phaser.Math.Distance.Between(x, y, c.x, c.y);
      if (inside && d < bestDistance) {
        best = t;
        bestDistance = d;
      }
    }
    return best;
  }

  private onCat(x: number, y: number): boolean {
    const c = this.centerOf(this.catActor);
    return Math.abs(x - c.x) < 190 && Math.abs(y - c.y) < 240;
  }

  private onDown(p: Phaser.Input.Pointer): void {
    const { worldX: x, worldY: y } = p;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    if (this.playing) return;
    const thing = this.thingAt(x, y);
    if (thing) {
      this.dragged = thing;
      this.grabStart.set(x, y);
      this.grabOffset.set(thing.body.x - x, thing.body.y - y);
      this.tweens.killTweensOf(thing.body);
      thing.body.setDepth(DEPTH_DRAGGED);
      this.tweens.add({ targets: thing.body, scale: 1.12, duration: 120, ease: 'Back.out' });
      sounds.pop();
      vibrate(15);
      return;
    }
    if (this.onCat(x, y)) {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.dragged || !p.isDown) return;
    this.dragged.body.setPosition(
      Phaser.Math.Clamp(p.worldX + this.grabOffset.x, 60, WIDTH - 60),
      Phaser.Math.Clamp(p.worldY + this.grabOffset.y, 200, HEIGHT + 40),
    );
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const a = this.dragged;
    if (!a) return;
    this.dragged = null;
    this.settledAt = this.time.now;
    const moved = Phaser.Math.Distance.Between(p.worldX, p.worldY, this.grabStart.x, this.grabStart.y);
    if (moved < DRAG_THRESHOLD) {
      // A tap: the thing does a little happy hop.
      sounds.boing();
      void this.goHome(a, 380).then(() => {
        if (!this.playing) this.tweens.add({ targets: a.body, y: a.home.y - 90, duration: 180, yoyo: true, ease: 'Sine.out' });
      });
      return;
    }
    const target = this.targetFor(a, { x: p.worldX, y: p.worldY });
    if (target) {
      void this.play(a, target);
    } else {
      // Dropped far from everything: it just goes back. Nothing bad happens.
      sounds.boing();
      void this.goHome(a, 420);
    }
  }

  /** The closest target to the drop, if it is close enough. "Near" counts. */
  private targetFor(a: Actor, finger: Point): Actor | null {
    const mine = this.centerOf(a);
    let best: Actor | null = null;
    let bestDistance = DROP_DISTANCE;
    for (const t of [...this.things, this.catActor]) {
      if (t === a) continue;
      const c = this.centerOf(t);
      const d = Math.min(Phaser.Math.Distance.Between(mine.x, mine.y, c.x, c.y), Phaser.Math.Distance.Between(finger.x, finger.y, c.x, c.y));
      if (d < bestDistance) {
        best = t;
        bestDistance = d;
      }
    }
    return best;
  }

  // --- Effects -------------------------------------------------------------

  private async play(dropped: Actor, target: Actor): Promise<void> {
    this.playing = true;
    const outcome = outcomeFor(dropped.id, target.id);
    const [a, b] = outcome.swapped ? [target, dropped] : [dropped, target];
    this.lastEffect = outcome.effect;
    this.tweens.killTweensOf([a.body, b.body]);
    a.body.setScale(a.scale);
    b.body.setDepth(DEPTH_EFFECT);
    a.body.setDepth(DEPTH_EFFECT + 1);
    if (outcome.swapped) {
      // The roles are swapped: the dropped one goes back to its place first.
      await this.goHome(b, 250);
    }

    const stage = new Stage(this, 1, DEPTH_EFFECT, FLOOR);
    this.stage = stage;
    await EFFECTS[outcome.effect](stage, a, b);
    if (!this.scene.isActive()) return;
    stage.clear();
    this.stage = null;

    await Promise.all([this.goHome(a, 450), this.goHome(b, 450)]);
    this.turns++;
    this.settledAt = this.time.now;
    this.playing = false;
    if (this.turns % TURNS_PER_ROUND === 0) this.newRound();
  }

  /** Puts an actor back in its place, as it was. If it ended up out of sight, it pops back in. */
  private goHome(a: Actor, ms: number): Promise<void> {
    const body = a.body;
    this.tweens.killTweensOf(body);
    const lost = !body.visible || body.alpha < 0.1 || body.x < -100 || body.x > WIDTH + 100 || body.y < 60 || body.y > HEIGHT + 200;
    body.setVisible(true).setAlpha(1).setRotation(0);
    if (a.image && a.texture) a.image.setTexture(a.texture).clearTint();
    body.setDepth(a.cat ? 10 : DEPTH_THING);
    return new Promise((resolve) => {
      if (lost && a.cat) {
        // The cat falls back from the sky.
        body.setPosition(a.home.x, -300).setScale(a.scale);
        this.tweens.add({ targets: body, y: a.home.y, duration: 700, ease: 'Bounce.out', onComplete: () => resolve() });
        this.time.delayedCall(330, () => sounds.thud(0.8));
      } else if (lost) {
        body.setPosition(a.home.x, a.home.y).setScale(0);
        sounds.pop();
        this.tweens.add({ targets: body, scale: a.scale, duration: 320, ease: 'Back.out', onComplete: () => resolve() });
      } else {
        this.tweens.add({
          targets: body,
          x: a.home.x,
          y: a.home.y,
          scaleX: a.scale,
          scaleY: a.scale,
          duration: ms,
          ease: 'Back.out',
          onComplete: () => resolve(),
        });
      }
    });
  }

  // --- Voice (a bonus, never needed) ---------------------------------------

  private onVoiceStart(): void {
    const stage = this.stage;
    if (!this.playing || !stage) {
      this.cat.talk(true);
      return;
    }
    // During an effect, the voice makes it bigger.
    stage.intensity = 1.7;
    const c = this.centerOf(this.catActor);
    stage.confetti(c.x, 300, 40);
    sounds.surprise();
    vibrate([20, 30, 20]);
    // A quick zoom pulse. (camera.zoomTo does not take these ease names: a tween does.)
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    cam.setZoom(1);
    this.tweens.add({ targets: cam, zoom: 1.06, duration: 170, yoyo: true, ease: 'Sine.out' });
  }

  /** With everything still, a voice makes all the things jump. */
  private jumpAll(): void {
    this.things.forEach((t, i) => {
      if (t === this.dragged) return;
      this.tweens.add({ targets: t.body, y: t.home.y - 110, angle: i % 2 ? 12 : -12, duration: 200, delay: i * 60, yoyo: true, ease: 'Sine.out' });
    });
    sounds.boing();
  }
}
