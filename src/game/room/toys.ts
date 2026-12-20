// The toys of the room. Each one does something WITH Tato when it reaches him while he is awake:
// the ball is headed back, the yarn tangles him, the wind-up mouse runs to him and he pounces,
// the box is a place to hide in, the feather makes him sneeze, and the cubes, the can and the
// brick make him boing. The basket decides which toy comes out and throws it towards him.

import * as Phaser from 'phaser';
import { TOYS, type Toy } from '../../art/toys';
import { noise, sounds, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import {
  AIR,
  familyOf,
  headerArc,
  kindOf,
  launchVelocity,
  pickFamily,
  sneezeSize,
  type Family,
} from '../../content/room-toys';
import { vibrate } from '../screen';
import { BASKET_X, CAT_X, DEPTH, FLOOR, type Feature, type Room } from './types';
import { wishing } from './wishes';

type Image = Phaser.Physics.Matter.Image;

/** The mouse runs at this many pixels per step (about 270 px per second). */
const MOUSE_SPEED = 4.6;
/** Tato pounces when the mouse is this close to the middle of him (it is then touching him). */
const POUNCE_DISTANCE = 290;
/** The mouse runs this long (ms) before its spring runs down. */
const MOUSE_RUN = 24_000;
/** A box that is this close (px from the middle of Tato) when it is on the floor is one he hops into. */
const BOX_DISTANCE = 560;
/** The ball is headed when it is this close to the middle of his head. */
const HEAD_DISTANCE = 215;
/** How long (ms) a reaction keeps the others from starting, so only one thing happens at a time. */
const QUIET = 500;

const MOUSE_HIT = { x: 150, y: 120 };

// --- Sounds: small, soft, and never taken for the child's voice -------------------

function squeak(): void {
  voice.ignoreFor(320);
  tone({ from: 1500, to: 2200, ms: 70, volume: 0.13, wave: 'triangle' });
  tone({ from: 1700, to: 2500, ms: 80, volume: 0.13, wave: 'triangle', delay: 110 });
}

function ratchet(ticks: number): void {
  voice.ignoreFor(ticks * 90 + 150);
  for (let i = 0; i < ticks; i++) tone({ from: 2200, to: 1500, ms: 30, volume: 0.09, wave: 'square', delay: i * 90 });
}

function buildUp(): void {
  voice.ignoreFor(900);
  tone({ from: 500, to: 820, ms: 260, volume: 0.13, wave: 'triangle' });
  tone({ from: 560, to: 980, ms: 280, volume: 0.13, wave: 'triangle', delay: 340 });
}

function achoo(big: boolean): void {
  voice.ignoreFor(520);
  noise(190, 2600, big ? 0.2 : 0.15, 1.2);
  tone({ from: 1100, to: 260, ms: 210, volume: big ? 0.2 : 0.15, wave: 'triangle' });
}

function swish(): void {
  voice.ignoreFor(340);
  noise(280, 1200, 0.12, 0.8);
}

function wriggle(from: number): void {
  voice.ignoreFor(220);
  tone({ from, to: from * 1.8, ms: 120, volume: 0.1, wave: 'triangle' });
}

function bonk(): void {
  voice.ignoreFor(320);
  tone({ from: 300, to: 150, ms: 140, volume: 0.28, wave: 'triangle' });
}

// --- The feature -----------------------------------------------------------------

type MouseMode = 'run' | 'away' | 'winding' | 'caught' | 'tired';

interface MouseState {
  mode: MouseMode;
  /** When the mode started (scene time, ms). */
  since: number;
  /** When the spring was last wound (scene time, ms). */
  wound: number;
  key: Phaser.GameObjects.Image;
  spin: number;
}

interface Steer {
  phase: 'rise' | 'glide' | 'land';
  since: number;
}

export interface ToysFeature extends Feature {
  /** The families that appeared in this visit, and the kinds the basket threw, in order. */
  readonly seen: ReadonlySet<Family>;
  readonly thrown: readonly string[];
  /** Puts a toy of that kind ('ball', 'yarn', 'mouse', 'box', 'feather', 'cube-blue'...) in the room (for the tests). */
  spawn(kind: string, x: number, y: number, vx?: number, vy?: number): Image;
  /** The mice in the room and what each is doing (for the tests). */
  mice(): Array<{ x: number; y: number; mode: MouseMode }>;
  /** True while the yarn is round Tato / he is in the box (for the tests). */
  readonly tangled: boolean;
  readonly inBox: boolean;
}

export function createToys(room: Room): ToysFeature {
  const scene = room.scene;
  const cat = room.cat;
  const seen = new Set<Family>();
  const thrown: string[] = [];
  let last: Family | null = null;
  let wishId = -1;
  let touchesSinceWish = 0;
  let voiceOn = false;

  const known = new WeakSet<Image>();
  const lastReact = new WeakMap<Image, number>();
  const mice = new Map<Image, MouseState>();
  const steers = new Map<Image, Steer>();
  /** Feathers that were just blown away: the air does not sway them until this time. */
  const blown = new WeakMap<Image, number>();
  const kicks: Array<{ toy: Image; at: number; vx: number; vy: number; spin: number }> = [];
  let quietUntil = 0;
  let busyUntil = 0;
  let loops: Phaser.GameObjects.Image | null = null;
  let inBox = false;

  /** The game's own time (the sum of the frame times the scene gives), which is what timers and tweens run on, even when frames are slow. */
  let clock = 0;
  const now = (): number => clock;
  const define = (kind: string): Toy => TOYS.find((t) => t.key === `toy-${kind}`)!;
  const kindOfToy = (toy: Image): string => toy.getData('kind') as string;
  const alive = (toy: Image): boolean => toy.active && toy.body !== undefined && toy.body !== null;
  /** The nose, from his head (the head position is the top of his head). */
  const nose = (): Phaser.Math.Vector2 => room.head().add(new Phaser.Math.Vector2(0, 119));
  /** The middle of his head. */
  const headCentre = (): Phaser.Math.Vector2 => room.head().add(new Phaser.Math.Vector2(0, 85));
  const base = (): Phaser.Math.Vector2 => new Phaser.Math.Vector2(cat.x, cat.y - cat.altitude);

  /** Something is going on for `ms`: the others wait and he does not nap. */
  function occupy(ms: number): void {
    quietUntil = Math.max(quietUntil, now() + QUIET);
    busyUntil = Math.max(busyUntil, now() + ms);
  }

  function canReact(toy: Image, cooldown = 800): boolean {
    return room.awake() && room.holder === null && now() >= quietUntil && now() - (lastReact.get(toy) ?? -1e9) > cooldown && alive(toy);
  }

  /** After the physics step, so the engine does not undo it. */
  function kick(toy: Image, vx: number, vy: number, spin: number, delay = 0): void {
    kicks.push({ toy, at: now() + delay, vx, vy, spin });
  }

  // --- The ball: he heads it back --------------------------------------------------

  function header(toy: Image): void {
    lastReact.set(toy, now());
    const side = toy.x >= CAT_X ? 1 : -1;
    const arc = headerArc(voiceOn);
    occupy(700);
    cat.hop(arc.hop);
    cat.face('happy', 900);
    bonk();
    sounds.boing();
    vibrate(20);
    const from = { x: CAT_X + side * 235, y: Math.min(toy.y, headCentre().y + 60) };
    const { vx, vy } = launchVelocity(side * arc.reach - side * 235, FLOOR - 75 - from.y, arc.steps);
    scene.time.delayedCall(80, () => {
      if (!alive(toy)) return;
      toy.setPosition(from.x, from.y);
      kick(toy, vx, vy, side * 0.12);
    });
    room.did('toy:ball');
  }

  // --- The yarn: he gets tangled ----------------------------------------------------

  function tangle(toy: Image): void {
    lastReact.set(toy, now());
    const side = toy.x >= CAT_X ? 1 : -1;
    occupy(3900);
    room.takeToy(toy);
    const chest = base().add(new Phaser.Math.Vector2(0, -200));
    scene.tweens.add({ targets: toy, x: chest.x, y: chest.y, scale: 0.1, duration: 300, ease: 'Cubic.in', onComplete: () => toy.destroy() });
    swish();
    cat.face('surprised', 700);
    cat.shiver(2700);
    room.did('toy:yarn');

    const wrap = scene.add.image(cat.x, cat.y - 250, 'toy-yarn-loops').setDepth(DEPTH.onCat).setScale(0.3).setAlpha(0).setName('yarn-loops');
    loops = wrap;
    scene.tweens.add({ targets: wrap, scaleX: 0.7 * cat.scaleX, scaleY: 0.7 * cat.scaleY, alpha: 1, duration: 360, ease: 'Back.out' });
    for (const delay of [500, 1100, 1700, 2300]) scene.time.delayedCall(delay, () => wriggle(260 + delay / 20));

    scene.time.delayedCall(3000, () => {
      if (loops !== wrap) return;
      // He pops out: the yarn unravels and he jumps, happy.
      scene.tweens.killTweensOf(wrap);
      scene.tweens.add({
        targets: wrap,
        scaleX: wrap.scaleX * 0.3,
        y: wrap.y - 70,
        angle: 90 * -side,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.out',
        onComplete: () => wrap.destroy(),
      });
      loops = null;
      cat.hop(720);
      cat.face('happy', 1200);
      sounds.boing();
      sounds.meow();
      const head = room.head();
      room.sparkle(head.x, head.y, 14);
      // The ball of yarn comes back and rests beside him.
      scene.time.delayedCall(500, () => {
        const back = room.spawnToy(define('yarn'), CAT_X + side * 700, FLOOR - 500, side * 2);
        lastReact.set(back, now() + 4000);
      });
    });
  }

  // --- The wind-up mouse: it runs, he pounces ---------------------------------------

  function trackMouse(toy: Image): void {
    toy.setFixedRotation();
    toy.setAngle(0).setAngularVelocity(0);
    const key = scene.add.image(toy.x, toy.y, 'toy-mouse-key').setDepth(DEPTH.furniture);
    mice.set(toy, { mode: 'run', since: now(), wound: now(), key, spin: 0 });
  }

  function pounce(toy: Image, state: MouseState): void {
    lastReact.set(toy, now());
    state.mode = 'caught';
    state.since = now();
    toy.setVelocityX(0);
    occupy(1400);
    cat.hop(voiceOn ? 860 : 640);
    cat.face('surprised', 300);
    scene.time.delayedCall(300, () => cat.face('happy', 1000));
    cat.shiver(500);
    squeak();
    vibrate(20);
    room.did('toy:mouse');
  }

  function windUp(state: MouseState): void {
    state.mode = 'winding';
    state.since = now();
    state.wound = now();
    room.touched();
    ratchet(5);
    vibrate(15);
  }

  function driveMouse(toy: Image, state: MouseState): void {
    const t = now();
    const onFloor = toy.y > FLOOR - 90 && Math.abs(toy.getVelocity().y ?? 0) < 3;
    const toward = Math.sign(CAT_X - toy.x) || 1;
    const dist = Math.abs(toy.x - CAT_X);
    if ((state.mode === 'run' || state.mode === 'away') && t - state.wound > MOUSE_RUN) {
      state.mode = 'tired';
      state.since = t;
    }
    let dir = 0;
    switch (state.mode) {
      case 'run':
        dir = toward;
        if (onFloor && dist < POUNCE_DISTANCE && canReact(toy, 1500)) pounce(toy, state);
        break;
      case 'away':
        dir = -toward;
        if (t - state.since > 1300 || dist > 780) {
          state.mode = 'run';
          state.since = t;
        }
        break;
      case 'winding':
        // It shakes in place while the key turns, then runs off the other way.
        if (onFloor) toy.setVelocityX(Math.sin(t / 25) * 1.2);
        if (t - state.since > 650) {
          state.mode = dist < 500 ? 'away' : 'run';
          state.since = t;
        }
        break;
      default:
        if (onFloor) toy.setVelocityX(0);
    }
    // It always stays on its wheels, even when the room is shaken.
    toy.setAngle(0).setAngularVelocity(0);
    const running = state.mode === 'run' || state.mode === 'away';
    if (running && onFloor && dir !== 0) {
      toy.setVelocityX(dir * MOUSE_SPEED);
      toy.setFlipX(dir > 0);
    }
    // The key on its back spins while it is wound (a butterfly seen from the side: it narrows and widens).
    if (running || state.mode === 'winding') state.spin += state.mode === 'winding' ? 0.5 : 0.22;
    state.key
      .setPosition(toy.x + (toy.flipX ? -1 : 1) * 40 * toy.scaleX, toy.y - 58 * toy.scaleY)
      .setScale(Math.max(0.15, Math.abs(Math.cos(state.spin))) * toy.scaleX, toy.scaleY)
      .setVisible(toy.visible);
  }

  // --- The box: he hops in, peeks and jumps out --------------------------------------

  function hopIn(toy: Image): void {
    if (!room.hold('box')) return;
    lastReact.set(toy, now());
    inBox = true;
    occupy(3600);
    const side = toy.x >= CAT_X ? 1 : -1;
    room.takeToy(toy);
    scene.tweens.add({ targets: toy, x: CAT_X, y: FLOOR - 120, scale: 0.9, alpha: 0, duration: 280, ease: 'Cubic.in', onComplete: () => toy.destroy() });
    cat.hop(voiceOn ? 760 : 600);
    cat.face('happy', 450);
    sounds.pop();
    room.did('toy:box');

    // The big box goes up around him: its back behind, its front over his body up to his nose.
    const s = 1.02;
    const back = scene.add.image(CAT_X, FLOOR - 340, 'toy-box-back').setOrigin(0.5, 1).setDepth(DEPTH.behindCat).setScale(0.6 * s * 1.1).setAlpha(0);
    const front = scene.add.image(CAT_X, FLOOR + 8, 'toy-box-front').setOrigin(0.5, 1).setDepth(DEPTH.onCat).setScale(0.6 * s).setAlpha(0);
    back.setName('box-back');
    front.setName('box-front');
    scene.time.delayedCall(260, () => {
      scene.tweens.add({ targets: front, scale: s, alpha: 1, duration: 200, ease: 'Back.out' });
      scene.tweens.add({ targets: back, scale: s * 1.1, alpha: 1, duration: 200, ease: 'Back.out' });
      sounds.boing();
    });
    // Peeking: only his eyes and ears show, and he looks from side to side.
    scene.time.delayedCall(560, () => {
      cat.sway(0.07, 0, 1100);
      voice.ignoreFor(150);
      tone({ from: 700, to: 900, ms: 90, volume: 0.08 });
    });
    const peek = voiceOn ? 2400 : 1900;
    scene.time.delayedCall(560 + peek, () => {
      // Out he jumps.
      cat.still();
      cat.hop(voiceOn ? 1100 : 900);
      cat.face('happy', 1100);
      sounds.boing();
      const head = room.head();
      room.sparkle(head.x, head.y, 12);
      scene.tweens.add({
        targets: [back, front],
        scaleX: s * 1.15,
        scaleY: s * 1.15,
        alpha: 0,
        duration: 320,
        onComplete: () => {
          back.destroy();
          front.destroy();
        },
      });
      scene.time.delayedCall(350, () => {
        inBox = false;
        room.release('box');
        const left = room.spawnToy(define('box'), CAT_X + side * 780, FLOOR - 500, side * 2);
        lastReact.set(left, now() + 4000);
      });
    });
  }

  // --- The feather: he sneezes --------------------------------------------------------

  function sneeze(toy: Image): void {
    lastReact.set(toy, now());
    steers.delete(toy);
    const side = toy.x >= nose().x ? 1 : -1;
    const size = sneezeSize(voiceOn);
    occupy(1900);
    toy.setIgnoreGravity(true).setVelocity(0, 0);
    cat.face('surprised', 700);
    cat.sway(0.03, 0.14, 700);
    buildUp();
    // The feather stays at his nose while he builds up.
    const stay = scene.time.addEvent({
      delay: 30,
      repeat: 22,
      callback: () => {
        if (alive(toy)) toy.setPosition(nose().x + side * 70, nose().y - 10).setVelocity(0, 0);
      },
    });
    scene.time.delayedCall(720, () => {
      stay.remove();
      cat.still();
      cat.face('yawning', 500);
      cat.hop(size.hop);
      achoo(voiceOn);
      vibrate(30);
      const at = nose();
      for (let i = 0; i < size.puffs; i++) {
        const dir = i % 2 === 0 ? side : -side;
        const puff = scene.add.image(at.x + dir * 40, at.y + 10, 'toy-puff').setDepth(DEPTH.fx).setScale(0.3).setAlpha(0.95);
        scene.tweens.add({
          targets: puff,
          x: puff.x + dir * (120 + i * 38),
          y: puff.y - 30 - i * 14,
          scale: 1.1 + i * 0.08,
          alpha: 0,
          duration: 520 + i * 40,
          delay: i * 45,
          ease: 'Cubic.out',
          onComplete: () => puff.destroy(),
        });
      }
      if (alive(toy)) {
        toy.setIgnoreGravity(false);
        kick(toy, side * (voiceOn ? 9 : 6), voiceOn ? -13 : -10, side * 0.05);
        // Thin air for a moment, so the blow carries it before it floats down again.
        toy.setFrictionAir(0.03);
        blown.set(toy, now() + 1600);
        // It does not tickle him again at once when it floats back.
        lastReact.set(toy, now() + 5000);
      }
      // The toys around jump a little.
      for (const other of room.toys()) {
        if (other === toy || !alive(other) || Math.abs(other.x - CAT_X) > 900) continue;
        other.setVelocityY(-(size.jump + Math.random() * 3));
      }
      room.did('toy:feather');
      scene.time.delayedCall(550, () => cat.face('happy', 800));
    });
  }

  /** The feather floats: it sways as it falls, and one from the basket is carried by the air to his nose. */
  function floatFeather(toy: Image): void {
    const t = now();
    const onFloor = toy.y > FLOOR - 50;
    const blowUntil = blown.get(toy);
    if (blowUntil !== undefined) {
      if (t < blowUntil) return;
      blown.delete(toy);
      toy.setFrictionAir(0.13);
    }
    const steer = steers.get(toy);
    const sway = Math.sin(t / 420 + toy.x * 0.01);
    if (steer) {
      const goal = nose();
      let vx = 0;
      let vy = 0;
      if (steer.phase === 'rise') {
        vx = -1.5;
        vy = -7;
        if (t - steer.since > 1100 || toy.y < 360) steer.phase = 'glide';
      } else if (steer.phase === 'glide') {
        const gx = goal.x + 120;
        const gy = goal.y - 240;
        vx = Phaser.Math.Clamp((gx - toy.x) * 0.03, -6.5, 6.5) + sway * 0.8;
        vy = Phaser.Math.Clamp((gy - toy.y) * 0.03, -3, 3);
        if (Math.abs(gx - toy.x) < 70) steer.phase = 'land';
      } else {
        vx = Phaser.Math.Clamp((goal.x + 20 - toy.x) * 0.05, -3, 3) + sway * 0.6;
        vy = 2.2;
      }
      toy.setIgnoreGravity(true).setVelocity(vx, vy).setAngle(sway * 20);
      if (t - steer.since > 14_000 || onFloor) {
        steers.delete(toy);
        toy.setIgnoreGravity(false);
      }
      return;
    }
    if (!onFloor) {
      toy.setVelocityX(sway * 1.6);
      toy.setAngle(sway * 18);
    }
  }

  // --- The cubes, the can, the brick: a boing ------------------------------------------

  function boing(toy: Image): void {
    lastReact.set(toy, now());
    const side = toy.x >= CAT_X ? 1 : -1;
    occupy(700);
    cat.face('surprised', 350);
    cat.sway(voiceOn ? 0.24 : 0.16, voiceOn ? 0.18 : 0.1, 380);
    scene.time.delayedCall(430, () => cat.still());
    sounds.boing();
    vibrate(15);
    kick(toy, side * 5, -10, side * 0.08);
    room.did(`toy:${kindOfToy(toy)}`);
  }

  // --- A toy reaches him ----------------------------------------------------------------

  function react(toy: Image): boolean {
    if (toy.getData('food') === true) return false;
    const family = familyOf(kindOfToy(toy));
    if (!canReact(toy)) return true;
    switch (family) {
      case 'ball':
        header(toy);
        break;
      case 'yarn':
        tangle(toy);
        break;
      case 'mouse': {
        const state = mice.get(toy);
        if (state && (state.mode === 'run' || state.mode === 'away')) pounce(toy, state);
        break;
      }
      case 'box':
        hopIn(toy);
        break;
      case 'feather':
        sneeze(toy);
        break;
      default:
        boing(toy);
    }
    return true;
  }

  // --- The basket ------------------------------------------------------------------------

  function wishedToy(): Family | null {
    const wish = wishing.get(room)?.() ?? null;
    if (!wish) return null;
    if (wish.id !== wishId) {
      wishId = wish.id;
      touchesSinceWish = 0;
    }
    return wish.kind === 'ball' || wish.kind === 'yarn' ? wish.kind : null;
  }

  function fromBasket(): void {
    room.touched();
    const wish = wishedToy();
    const family = pickFamily({ seen, last, wish, touchesSinceWish });
    if (wish !== null) touchesSinceWish++;
    last = family;
    seen.add(family);
    const kind = kindOf(family);
    thrown.push(kind);
    const def = define(kind);
    const x = BASKET_X + Phaser.Math.Between(-50, 50);
    const y = FLOOR - 230;
    const aim = (tx: number, ty: number, steps: number): { vx: number; vy: number } => launchVelocity(tx - x, ty - y, steps, AIR);
    let v: { vx: number; vy: number };
    switch (family) {
      case 'ball':
        v = aim(CAT_X + 215, headCentre().y - 20, 80);
        break;
      case 'yarn':
        v = aim(CAT_X + 190, FLOOR - 260, 78);
        break;
      case 'mouse':
        v = aim(CAT_X + 640, FLOOR - 70, 70);
        break;
      case 'box':
        v = aim(CAT_X + 480 + 150 + 30, FLOOR - 120, 72);
        break;
      case 'feather':
        v = { vx: 0, vy: 0 };
        break;
      default:
        v =
          Math.random() < 0.6
            ? aim(CAT_X + 180 + Phaser.Math.Between(0, 260), FLOOR - Phaser.Math.Between(150, 330), Phaser.Math.Between(70, 85))
            : { vx: Phaser.Math.Between(-9, 3), vy: -Phaser.Math.Between(22, 30) };
    }
    const toy = room.spawnToy(def, x, y, v.vx, v.vy);
    // Toys thrown one after another from the same spot pass through each other for a moment, so they do not knock each other off course.
    toy.setCollisionGroup(-1);
    scene.time.delayedCall(450, () => {
      if (alive(toy)) toy.setCollisionGroup(0);
    });
    if (family === 'feather') steers.set(toy, { phase: 'rise', since: now() });
  }

  function overBasket(x: number, y: number): boolean {
    return Math.abs(x - BASKET_X) < 200 && y > FLOOR - 260;
  }

  // --- Every frame ---------------------------------------------------------------------------

  function adopt(toy: Image): void {
    known.add(toy);
    const family = familyOf(kindOfToy(toy));
    seen.add(family);
    if (family === 'mouse') trackMouse(toy);
    else if (family === 'feather') {
      toy.setFrictionAir(0.13).setFixedRotation();
      toy.setAngularVelocity(0);
    }
  }

  const feature: ToysFeature = {
    get seen() {
      return seen;
    },
    get thrown() {
      return thrown;
    },
    get tangled() {
      return loops !== null;
    },
    get inBox() {
      return inBox;
    },
    spawn(kind, x, y, vx = 0, vy = 0) {
      return room.spawnToy(define(kind), x, y, vx, vy);
    },
    mice() {
      return [...mice].map(([toy, s]) => ({ x: toy.x, y: toy.y, mode: s.mode }));
    },
    down(x, y) {
      if (overBasket(x, y)) {
        fromBasket();
        return true;
      }
      for (const [toy, state] of mice) {
        if (!alive(toy)) continue;
        const near = Math.abs(x - toy.x) < MOUSE_HIT.x && Math.abs(y - toy.y) < MOUSE_HIT.y;
        if (near && (state.mode === 'caught' || state.mode === 'tired')) {
          windUp(state);
          return true;
        }
      }
      // A finger on a feather that the air is carrying takes it: the air lets go.
      for (const [toy] of steers) {
        if (Math.abs(x - toy.x) < 150 && Math.abs(y - toy.y) < 120) {
          steers.delete(toy);
          toy.setIgnoreGravity(false);
        }
      }
      return false;
    },
    toyHitCat(toy) {
      return react(toy);
    },
    voice(on) {
      voiceOn = on;
    },
    busy() {
      return now() < busyUntil || loops !== null || inBox;
    },
    update(deltaMs) {
      clock += deltaMs;
      const t = now();
      for (const toy of room.toys()) {
        if (toy.getData('food') === true || !alive(toy)) continue;
        if (!known.has(toy)) adopt(toy);
        const family = familyOf(kindOfToy(toy));
        if (family === 'feather') floatFeather(toy);
        if (!room.awake() || room.holder !== null || t < quietUntil) continue;
        if (family === 'ball') {
          const head = headCentre();
          if (Phaser.Math.Distance.Between(toy.x, toy.y, head.x, head.y) < HEAD_DISTANCE && canReact(toy, 700)) header(toy);
        } else if (family === 'box') {
          const slow = Math.abs(toy.getVelocity().x ?? 0) < 1.5 && Math.abs(toy.getVelocity().y ?? 0) < 1.5;
          if (toy.y > FLOOR - 200 && slow && Math.abs(toy.x - CAT_X) < BOX_DISTANCE && canReact(toy, 800)) hopIn(toy);
        } else if (family === 'feather') {
          const at = nose();
          if (Math.abs(toy.x - at.x) < 130 && Math.abs(toy.y - at.y) < 100 && canReact(toy, 1500)) sneeze(toy);
        }
      }
      for (const [toy, state] of mice) {
        if (!alive(toy)) {
          state.key.destroy();
          mice.delete(toy);
          continue;
        }
        driveMouse(toy, state);
      }
      // The yarn rings follow him (he hops and leans) and wriggle.
      if (loops) {
        const b = base();
        const h = room.head();
        loops.setPosition((b.x + h.x) / 2, b.y + (h.y - b.y) * 0.45 + 40).setAngle(Math.sin(t / 55) * 3);
      }
      for (let i = kicks.length - 1; i >= 0; i--) {
        const k = kicks[i]!;
        if (t < k.at) continue;
        kicks.splice(i, 1);
        if (!alive(k.toy)) continue;
        k.toy.setVelocity(k.vx, k.vy);
        k.toy.setAngularVelocity(k.spin);
      }
    },
  };
  return feature;
}
