// The bath. Tato gets dirty as he eats and plays (the others tell it with room.did): a few smudges
// show on him and `room.state.dirty` is true. On the sill the soap bobs; touching it, dirty or not,
// brings a tub under Tato. The child rubs him with a finger: foam grows where the finger passes, the
// dirt fades under it and a squeak follows. Soap bubbles float up and pop when touched. When he is
// rubbed enough (or when nothing is done for a while) the water rinses him, the tub leaves, he shakes
// himself dry and it is told with room.did('bathed'). Being dirty changes nothing else.
//
// Everything that sticks to Tato (smudges, foam) is kept as a place on his body, not on the screen,
// and put on him again every frame: it follows him as he hops, stretches and leans.

import * as Phaser from 'phaser';
import { TUB_RIM_Y } from '../../art/room-bath';
import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';
import {
  FOAM_CAP,
  IDLE_END_MS,
  addThing,
  afterBath,
  bubbleCap,
  bubbleEvery,
  dirtShown,
  foamMade,
  freshMess,
  rubProgress,
  rubbed,
  type Mess,
} from '../../content/room-bath';
import { vibrate } from '../screen';
import { CAT_X, DEPTH, FLOOR, SHELF, type Feature, type Room } from './types';

export type BathPhase = 'idle' | 'waking' | 'arriving' | 'rubbing' | 'rinsing' | 'leaving' | 'shaking';

/** The middle of the tub's rim (the water line) and how far off screen the tub waits. */
const RIM_Y = 905;
const TUB_OFF_X = CAT_X + 2100;
/** The distance from Tato's feet to the centre of his head when he stands normally (before scaling). */
const REST_LENGTH = 402;
/** How far from the centre of his head a finger still rubs his head, and the half width of his body. */
const BODY_RADIUS = 220;

/** Where the soap stands: on the window sill, which is the shelf. Its touch area is big. */
const SOAP = { x: SHELF.x, y: SHELF.y + 6 };
const SOAP_HIT = { left: SOAP.x - 140, right: SOAP.x + 140, top: 340, bottom: SOAP.y + 20 };
const SOAP_SCALE = 0.95;

/** A place on Tato: on his body (rest units up from his feet) or on his head (from its centre). */
interface Place {
  onHead: boolean;
  lx: number;
  ly: number;
}

/** A thing that sticks to Tato. */
interface Stuck {
  img: Phaser.GameObjects.Image;
  at: Place;
  /** Size in canvas px when Tato is as drawn. */
  size: number;
  turn: number;
  /** 0 to 1 while it shows up or goes away. */
  grow: number;
}

interface Bubble {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  size: number;
  speed: number;
  wave: number;
  born: number;
}

interface Drop {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
}

/** What a test needs to read. */
export interface Bath extends Feature {
  readonly phase: BathPhase;
  /** Finger travel over Tato so far in this bath (px). */
  readonly rubbedPx: number;
  readonly foamCount: number;
  readonly dirtCount: number;
  /** The highest opacity among the smudges now (0 when none shows). */
  readonly dirtOpacity: number;
  readonly bubbleCount: number;
  readonly poppedCount: number;
  /** Where to touch the soap (canvas px), and whether the tub is on screen. */
  readonly soapAt: { x: number; y: number };
  readonly tubVisible: boolean;
  /** A live bubble: where it is and how big, or null. */
  bubbleAt(index: number): { x: number; y: number; radius: number } | null;
}

// --- Sounds (made by code; each tells the voice detector to ignore it) -------------------

function squeak(rise: boolean): void {
  voice.ignoreFor(150);
  const base = 1500 + Math.random() * 500;
  tone({ from: rise ? base * 0.7 : base, to: rise ? base : base * 0.75, ms: 80, volume: 0.07, wave: 'sine' });
  tone({ from: base * 1.5, to: base * 1.2, ms: 50, volume: 0.03, wave: 'sine', delay: 40 });
}

function bubblePop(): void {
  voice.ignoreFor(130);
  tone({ from: 760, to: 1500, ms: 70, volume: 0.16, wave: 'sine' });
  noise(50, 3400, 0.07, 1);
}

function splash(strength: number): void {
  voice.ignoreFor(520);
  noise(420, 1500, 0.12 * strength, 0.6);
  noise(300, 700, 0.1 * strength, 0.8);
}

function soapChime(): void {
  voice.ignoreFor(260);
  tone({ from: 880, to: 1320, ms: 140, volume: 0.1, wave: 'triangle' });
  tone({ from: 1320, to: 1760, ms: 160, volume: 0.07, wave: 'triangle', delay: 110 });
}

/** Where on Tato the smudges can be, above the tub's rim. */
const SMUDGES: Array<{ key: string; at: Place; size: number }> = [
  { key: 'bath-dirt-mud', at: { onHead: false, lx: -85, ly: -150 }, size: 130 },
  { key: 'bath-dirt-crumbs', at: { onHead: false, lx: 85, ly: -140 }, size: 120 },
  { key: 'bath-dirt-paint', at: { onHead: false, lx: 105, ly: -205 }, size: 80 },
  { key: 'bath-dirt-mud', at: { onHead: true, lx: -100, ly: 72 }, size: 84 },
];

export function createBath(room: Room): Bath {
  const scene = room.scene;
  const cat = room.cat;

  let phase: BathPhase = 'idle';
  let mess: Mess = freshMess(Math.random());
  let rubTotal = 0;
  let idleMs = 0;
  let waited = 0;
  let voiceOn = false;
  let lastSqueakAt = -1000;
  let nextBubbleIn = 800;
  let popped = 0;
  let clock = 0;
  let ring = 0;
  const lastAt = new Map<number, { x: number; y: number }>();

  const foam: Stuck[] = [];
  const dirt: Stuck[] = [];
  const bubbles: Bubble[] = [];
  const drops: Drop[] = [];

  // --- What is on the screen from the start ---------------------------------------------

  const soap = scene.add.image(SOAP.x, SOAP.y, 'bath-soap').setOrigin(0.5, 1).setScale(SOAP_SCALE).setDepth(DEPTH.furniture).setName('soap');
  const wobble = { v: 0 };
  // Three small bubbles rise from the bottle, again and again, so that it invites a touch.
  const soapBubbles = [0, 1, 2].map((i) =>
    scene.add.image(SOAP.x, SOAP.y, 'bath-bubble').setScale(0.3 + i * 0.04).setDepth(DEPTH.furniture + 0.1).setAlpha(0),
  );

  const tubBack = scene.add.image(TUB_OFF_X, RIM_Y - TUB_RIM_Y, 'bath-tub-back').setOrigin(0.5, 0).setDepth(DEPTH.behindCat).setVisible(false);
  const tubFront = scene.add.image(TUB_OFF_X, RIM_Y - TUB_RIM_Y, 'bath-tub-front').setOrigin(0.5, 0).setDepth(DEPTH.onCat + 0.5).setVisible(false);
  /** Where the tub is now (both drawings move together). */
  const tub = { x: TUB_OFF_X };

  const after = (ms: number, fn: () => void): void => {
    scene.time.delayedCall(ms, fn);
  };

  // --- Tato's frame: where his body is now ----------------------------------------------

  const frame = { bx: 0, by: 0, hx: 0, hy: 0, lean: 0, ratio: 1, scale: 1, rotation: 0 };
  const point = { x: 0, y: 0 };

  /** Reads where Tato is: his feet, his head, how much he leans and how stretched he is (all from `room.head()`). */
  function readFrame(): void {
    const head = room.head();
    const sx = cat.scaleX;
    const sy = cat.scaleY;
    const vx = (head.x - cat.x) / sx;
    const vy = (head.y - (cat.y - cat.altitude)) / sy;
    frame.lean = Math.atan2(vx, -vy);
    frame.ratio = Math.max(0.3, Math.hypot(vx, vy) / REST_LENGTH);
    frame.scale = sy;
    frame.bx = cat.x;
    frame.by = cat.y - cat.altitude * sy;
    frame.hx = frame.bx + vx * sx;
    frame.hy = frame.by + vy * sy;
    frame.rotation = cat.rotation;
  }

  /** The place on Tato, as a point of the screen (written into `point`). */
  function toScreen(at: Place): void {
    const f = frame;
    let x: number;
    let y: number;
    if (at.onHead) {
      const a = f.lean * 0.7;
      const drop = cat.state === 'asleep' ? 26 : 0;
      x = f.hx + (at.lx * Math.cos(a) - at.ly * Math.sin(a)) * f.scale;
      y = f.hy + (at.lx * Math.sin(a) + at.ly * Math.cos(a) + drop) * f.scale;
    } else {
      const w = at.ly * f.ratio;
      x = f.bx + (at.lx * Math.cos(f.lean) - w * Math.sin(f.lean)) * f.scale;
      y = f.by + (at.lx * Math.sin(f.lean) + w * Math.cos(f.lean)) * f.scale;
    }
    if (f.rotation !== 0) {
      const dx = x - cat.x;
      const dy = y - cat.y;
      const c = Math.cos(f.rotation);
      const s = Math.sin(f.rotation);
      x = cat.x + dx * c - dy * s;
      y = cat.y + dx * s + dy * c;
    }
    point.x = x;
    point.y = y;
  }

  /** The place on Tato where a point of the screen is. */
  function placeOf(x: number, y: number): Place {
    const f = frame;
    let dx = x;
    let dy = y;
    if (f.rotation !== 0) {
      const px = x - cat.x;
      const py = y - cat.y;
      const c = Math.cos(-f.rotation);
      const s = Math.sin(-f.rotation);
      dx = cat.x + px * c - py * s;
      dy = cat.y + px * s + py * c;
    }
    if (Math.hypot(dx - f.hx, dy - f.hy) < 150 * f.scale) {
      const a = -f.lean * 0.7;
      const px = dx - f.hx;
      const py = dy - f.hy - (cat.state === 'asleep' ? 26 * f.scale : 0);
      return { onHead: true, lx: (px * Math.cos(a) - py * Math.sin(a)) / f.scale, ly: (px * Math.sin(a) + py * Math.cos(a)) / f.scale };
    }
    const px = dx - f.bx;
    const py = dy - f.by;
    const a = -f.lean;
    return {
      onHead: false,
      lx: (px * Math.cos(a) - py * Math.sin(a)) / f.scale,
      ly: (px * Math.sin(a) + py * Math.cos(a)) / (f.scale * f.ratio),
    };
  }

  /** Puts a thing that sticks to Tato where it belongs, now. */
  function stick(item: Stuck, opacity: number): void {
    toScreen(item.at);
    const turn = (item.at.onHead ? frame.lean * 0.7 : frame.lean) + frame.rotation + item.turn;
    const size = (item.size * frame.scale * item.grow) / item.img.width;
    item.img.setPosition(point.x, point.y).setRotation(turn).setScale(size).setAlpha(opacity);
  }

  function overTato(x: number, y: number): boolean {
    const head = room.head();
    if (Phaser.Math.Distance.Between(x, y, head.x, head.y) < BODY_RADIUS) return true;
    return Math.abs(x - cat.x) < BODY_RADIUS + 10 && y > head.y && y < FLOOR + 20 - cat.altitude;
  }

  // --- Dirt ----------------------------------------------------------------------------

  function becomeDirty(): void {
    room.state.dirty = true;
    readFrame();
    const slots = Phaser.Utils.Array.Shuffle([...SMUDGES]).slice(0, 3 + Math.floor(Math.random() * 2));
    slots.forEach((slot, i) => {
      const item: Stuck = {
        img: scene.add.image(0, 0, slot.key).setDepth(DEPTH.onCat).setAlpha(0),
        at: { ...slot.at, lx: slot.at.lx + Phaser.Math.Between(-12, 12), ly: slot.at.ly + Phaser.Math.Between(-10, 10) },
        size: slot.size,
        turn: Phaser.Math.FloatBetween(-0.4, 0.4),
        grow: 0,
      };
      dirt.push(item);
      scene.tweens.add({ targets: item, grow: 1, duration: 420, delay: 150 + i * 260, ease: 'Back.out' });
    });
  }

  function clearDirt(): void {
    dirt.splice(0).forEach((d) => {
      scene.tweens.killTweensOf(d);
      d.img.destroy();
    });
  }

  // --- Foam, bubbles and drops --------------------------------------------------------------

  function addFoam(x: number, y: number): void {
    const at = placeOf(x + Phaser.Math.Between(-22, 22), y + Phaser.Math.Between(-22, 22));
    let item: Stuck;
    if (foam.length < FOAM_CAP) {
      item = { img: scene.add.image(0, 0, 'bath-foam').setDepth(DEPTH.onCat + 0.2).setAlpha(0), at, size: 150, turn: 0, grow: 0 };
      foam.push(item);
    } else {
      // Full: the oldest puff moves to where the finger is now, so rubbing still answers.
      item = foam[ring++ % foam.length]!;
      item.at = at;
      item.grow = 0;
    }
    item.size = Phaser.Math.Between(125, 175);
    item.turn = Phaser.Math.FloatBetween(-0.5, 0.5);
    scene.tweens.killTweensOf(item);
    scene.tweens.add({ targets: item, grow: 1, duration: 260, ease: 'Back.out' });
  }

  function clearFoam(): void {
    foam.splice(0).forEach((f) => {
      scene.tweens.killTweensOf(f);
      f.img.destroy();
    });
  }

  /** Drops of water thrown from a point: up and out, then falling. */
  function spray(x: number, y: number, count: number, speed: number, up = 1): void {
    for (let i = 0; i < count && drops.length < 36; i++) {
      const a = -Math.PI / 2 + Phaser.Math.FloatBetween(-1.1, 1.1);
      const v = speed * Phaser.Math.FloatBetween(0.5, 1);
      const img = scene.add.image(x, y, 'bath-drop').setDepth(DEPTH.fx).setScale(Phaser.Math.FloatBetween(0.35, 0.6));
      drops.push({ img, vx: Math.cos(a) * v, vy: Math.sin(a) * v * up });
    }
  }

  function spawnBubble(): void {
    const size = Phaser.Math.Between(150, 200);
    const x = CAT_X + Phaser.Math.Between(-290, 290);
    const img = scene.add.image(x, RIM_Y, 'bath-bubble').setDepth(DEPTH.onCat + 1).setScale(0);
    bubbles.push({ img, x, y: RIM_Y + 10, size, speed: Phaser.Math.Between(85, 140), wave: Phaser.Math.FloatBetween(0, 6.28), born: clock });
  }

  function removeBubble(bubble: Bubble): void {
    bubbles.splice(bubbles.indexOf(bubble), 1);
    bubble.img.destroy();
  }

  function popBubble(bubble: Bubble): void {
    bubblePop();
    vibrate(10);
    popped++;
    spray(bubble.x, bubble.y, 5, 330);
    removeBubble(bubble);
  }

  /** A bubble under a finger: the hit area is a good deal bigger than the bubble. */
  function bubbleNear(x: number, y: number): Bubble | undefined {
    return bubbles.find((b) => Phaser.Math.Distance.Between(x, y, b.x, b.y) < b.size * 0.5 + 45);
  }

  // --- The bath, step by step ------------------------------------------------------------

  function startBath(): void {
    vibrate(15);
    scene.tweens.killTweensOf(wobble);
    wobble.v = -0.16;
    scene.tweens.add({ targets: wobble, v: 0, duration: 520, ease: 'Elastic.out' });
    if (!room.hold('bath')) {
      // Somebody else has Tato: the soap only wobbles and squeaks.
      squeak(false);
      return;
    }
    soapChime();
    phase = 'waking';
    waited = 0;
    idleMs = 0;
    rubTotal = 0;
    if (!room.awake()) room.wakeUp();
  }

  function arrive(): void {
    phase = 'arriving';
    tubBack.setVisible(true);
    tubFront.setVisible(true);
    tub.x = TUB_OFF_X;
    scene.tweens.add({
      targets: tub,
      x: CAT_X,
      duration: 1000,
      ease: 'Cubic.out',
      onComplete: () => {
        if (phase !== 'arriving') return;
        phase = 'rubbing';
        idleMs = 0;
        nextBubbleIn = 500;
        splash(0.8);
        spray(CAT_X, RIM_Y, 8, 380);
      },
    });
    // He hops and lands in the tub as it arrives.
    after(450, () => cat.hop(640));
  }

  /** The rinse, the tub going away, the shake: the end of every bath, whether it was rubbed or not. */
  function finish(): void {
    if (phase !== 'rubbing') return;
    phase = 'rinsing';
    splash(1);
    vibrate([20, 30, 20]);
    // The water takes the foam and the dirt away.
    foam.forEach((f, i) => {
      scene.tweens.killTweensOf(f);
      scene.tweens.add({ targets: f, grow: 0, duration: 420, delay: i * 22, ease: 'Sine.in' });
    });
    dirt.forEach((d) => {
      scene.tweens.killTweensOf(d);
      scene.tweens.add({ targets: d, grow: 0, duration: 380, ease: 'Sine.in' });
    });
    bubbles.slice().forEach((b) => {
      spray(b.x, b.y, 2, 260);
      removeBubble(b);
    });
    const head = room.head();
    spray(CAT_X - 220, RIM_Y - 40, 8, 560);
    spray(CAT_X + 220, RIM_Y - 40, 8, 560);
    spray(head.x, head.y - 30, 6, 420);
    after(750, () => {
      if (phase !== 'rinsing') return;
      phase = 'leaving';
      clearFoam();
      clearDirt();
      cat.hop(560);
      scene.tweens.add({ targets: tub, x: TUB_OFF_X, duration: 850, ease: 'Cubic.in', onComplete: shake });
    });
  }

  function shake(): void {
    if (phase !== 'leaving') return;
    phase = 'shaking';
    tubBack.setVisible(false);
    tubFront.setVisible(false);
    cat.shiver(1100);
    cat.face('happy', 1900);
    voice.ignoreFor(900);
    [0, 160, 320, 480].forEach((ms) => after(ms, () => noise(110, 1700, 0.08, 1)));
    const head = room.head();
    spray(cat.x - 150, head.y + 150, 7, 640, 0.5);
    spray(cat.x + 150, head.y + 150, 7, 640, 0.5);
    room.sparkle(head.x, head.y - 60, 14);
    after(1500, complete);
  }

  function complete(): void {
    if (phase !== 'shaking') return;
    mess = afterBath(Math.random());
    rubTotal = 0;
    phase = 'idle';
    room.state.dirty = false;
    room.did('bathed');
    room.release('bath');
  }

  // --- Touch --------------------------------------------------------------------------------

  function overSoap(x: number, y: number): boolean {
    return x > SOAP_HIT.left && x < SOAP_HIT.right && y > SOAP_HIT.top && y < SOAP_HIT.bottom;
  }

  const bath: Bath = {
    get phase() {
      return phase;
    },
    get rubbedPx() {
      return rubTotal;
    },
    get foamCount() {
      return foam.filter((f) => f.grow > 0.05).length;
    },
    get dirtCount() {
      return dirt.length;
    },
    get dirtOpacity() {
      return dirt.reduce((most, d) => Math.max(most, d.img.alpha), 0);
    },
    get bubbleCount() {
      return bubbles.length;
    },
    get poppedCount() {
      return popped;
    },
    get soapAt() {
      return { x: SOAP.x, y: (SOAP_HIT.top + SOAP_HIT.bottom) / 2 };
    },
    get tubVisible() {
      return tubFront.visible && tub.x < CAT_X + 800;
    },
    bubbleAt(index) {
      const b = bubbles[index];
      return b ? { x: b.x, y: b.y, radius: b.size / 2 } : null;
    },

    down(x, y, pointer) {
      if (phase === 'idle') {
        if (!overSoap(x, y)) return false;
        startBath();
        return true;
      }
      // In a bath every touch belongs to it: nothing else is thrown or woken meanwhile.
      lastAt.set(pointer.id, { x, y });
      if (phase !== 'rubbing') return true;
      const bubble = bubbleNear(x, y);
      if (bubble) {
        popBubble(bubble);
        idleMs = 0;
        room.touched();
      } else if (overTato(x, y)) {
        idleMs = 0;
        room.touched();
      }
      return true;
    },

    move(x, y, pointer) {
      const from = lastAt.get(pointer.id);
      lastAt.set(pointer.id, { x, y });
      if (phase !== 'rubbing' || !from) return;
      // A finger that swipes through a bubble pops it too.
      const bubble = bubbleNear(x, y);
      if (bubble) {
        popBubble(bubble);
        idleMs = 0;
      }
      if (!overTato(x, y)) return;
      const travel = Phaser.Math.Distance.Between(from.x, from.y, x, y);
      if (travel < 2) return;
      idleMs = 0;
      room.touched();
      readFrame();
      const before = foamMade(rubTotal);
      rubTotal = rubbed(rubTotal, travel);
      const made = foamMade(rubTotal) - before;
      for (let i = 1; i <= made; i++) {
        const t = i / made;
        addFoam(from.x + (x - from.x) * t, from.y + (y - from.y) * t);
      }
      if (scene.time.now - lastSqueakAt > 170) {
        lastSqueakAt = scene.time.now;
        squeak(Math.random() < 0.5);
        vibrate(6);
      }
      if (rubProgress(rubTotal) >= 1) finish();
    },

    up(_x, _y, pointer) {
      lastAt.delete(pointer.id);
    },

    voice(on) {
      voiceOn = on;
    },

    busy() {
      return phase !== 'idle';
    },

    update(delta) {
      clock += delta;
      const dt = delta / 1000;
      readFrame();

      // The soap bobs a little and its bubbles rise, so it invites a touch.
      soap.y = SOAP.y - 5 - Math.sin(clock / 700) * 5;
      soap.rotation = Math.sin(clock / 1100) * 0.025 + wobble.v;
      soapBubbles.forEach((b, i) => {
        const t = (clock / 3200 + i / 3) % 1;
        b.setPosition(SOAP.x + (i - 1) * 62 + Math.sin(clock / 500 + i * 2) * 10, SOAP.y - 190 - t * 150).setAlpha(Math.sin(t * Math.PI) * 0.9);
      });

      // The tub: both drawings move together.
      tubBack.x = tub.x;
      tubFront.x = tub.x;

      // The dirt and the foam follow Tato.
      const clean = phase === 'rubbing' || phase === 'arriving' ? dirtShown(rubProgress(rubTotal)) : 1;
      dirt.forEach((d) => stick(d, Math.min(1, d.grow) * clean));
      foam.forEach((f) => stick(f, Math.min(1, f.grow * 1.6)));

      if (phase === 'waking') {
        waited += delta;
        if ((room.awake() && cat.altitude < 8 && waited > 250) || waited > 1700) arrive();
      } else if (phase === 'rubbing') {
        idleMs += delta;
        if (idleMs > IDLE_END_MS) {
          finish();
        } else {
          nextBubbleIn -= delta;
          if (nextBubbleIn <= 0) {
            nextBubbleIn = bubbleEvery(voiceOn) * Phaser.Math.FloatBetween(0.7, 1.3);
            if (bubbles.length < bubbleCap(voiceOn)) spawnBubble();
          }
        }
      }

      // Bubbles float up, sway and grow as they leave the water.
      for (const b of bubbles.slice()) {
        b.y -= b.speed * dt;
        b.x += Math.sin(clock / 600 + b.wave) * 26 * dt;
        const age = clock - b.born;
        b.img.setPosition(b.x, b.y).setScale((b.size / 180) * Math.min(1, age / 500)).setAlpha(Math.min(1, (b.y - 250) / 120));
        if (b.y < 260 || age > 11_000) removeBubble(b);
      }

      // Drops fly and fall.
      for (const d of drops.slice()) {
        d.vy += 2300 * dt;
        d.img.x += d.vx * dt;
        d.img.y += d.vy * dt;
        d.img.setRotation(Math.atan2(d.vy, d.vx) - Math.PI / 2);
        if (d.img.y > FLOOR + 40) {
          drops.splice(drops.indexOf(d), 1);
          d.img.destroy();
        }
      }
    },

    destroy() {
      scene.tweens.killTweensOf([wobble, tub]);
    },
  };

  // Eating and playing make him dirty.
  room.on((what) => {
    if (phase !== 'idle') return;
    const next = addThing(mess, what, scene.time.now);
    if (next === mess) return;
    const wasDirty = mess.dirty;
    mess = next;
    if (mess.dirty && !wasDirty && !room.state.dirty) becomeDirty();
  });

  return bath;
}
