// "Find the red things": first the child picks the colour to look for, among
// six big paint blobs (he accepts what he picks himself, like the decks of the
// memory door). Then a painted scene full of soft-coloured things, with a
// few things of that colour ("red" in the code) to find (cars, a ball, an apple, a balloon...). Touching a red
// one makes it jump, sing, sparkle and fly to a row of silhouettes at the
// bottom. Touching anything else is never a mistake: that thing does its own
// funny little thing. When everything is found there is a prize and the next
// scene. The voice is an extra: everything hops at once and the cat repeats it.
//
// Some things move (cars drive, balloons float, kites rock, the bird flies):
// their place is a pure function of the scene clock (poseAt in the content),
// worked out every frame. A moving red thing is easier to touch: its touch
// box is larger and stretches back to where it was a moment ago.

import * as Phaser from 'phaser';
import { ICON_KEY, TARGET_PALETTES, findColorLoaded, loadFindColor, sceneryFor } from '../art/find-red';
import { sounds } from '../audio/sounds';
import { say } from '../audio/words';
import { wordOfColor, wordOfTarget } from '../content/words';
import { voice } from '../audio/voice';
import {
  SCENES,
  UNTOUCHABLE,
  ZONE_CAT,
  chooseSpots,
  coreOf,
  drawnSize,
  floats,
  hitBox,
  inside,
  poseAt,
  spotDepth,
  spotMotion,
  travels,
  visibleIn,
  widthAt,
  type Box,
  type FindScene,
  type Gesture,
  type Motion,
  type Pose,
  type RedThing,
  type Spot,
  type Thing,
} from '../content/find-red';
import { FIND_COLORS, readSettings, saveSettings, type FindColor } from '../data/settings';
import { paintedBackground } from './backdrop';
import { COLOR, PALETTE, SHADOW_ALPHA, toNumber } from './colors';
import { HOME_BUTTON_ZONE, CLOCK_ZONE, switchScene, mountCommon } from './common';
import { Cat } from './Cat';
import { givePrize } from './prize';
import { CENTER_X, plainBackground, vibrate } from './screen';
import { VoiceShow, voiceWaves } from './voiceShow';

const ROW_Y = 1132;
const SLOT_SIZE = 100;
const SLOT_GAP = 26;
const DEFAULT_MS_UNTIL_HINT = 20_000;
const MS_BETWEEN_HINTS = 12_000;
/** A thing fading at the end of its lane cannot be touched below this opacity. */
const MIN_ALPHA_TO_TOUCH = 0.35;
/** The yellow waves of a show and of "I hear you", in front of everything. */
const SHOW_WAVES = { depth: 1500, scale: 1.3 };
/** A show waits until nothing was touched and no hint happened for this long (ms). */
const QUIET_BEFORE_SHOW = 1800;

interface Item {
  key: string;
  red: boolean;
  /** Which silhouette of the row it belongs to (red things only). */
  slot: number;
  depth: number;
  /** The solid part, where it is now. */
  core: Box;
  gesture: Gesture | null;
  width: number;
  height: number;
  baseX: number;
  baseY: number;
  baseFlip: boolean;
  motion: Motion | undefined;
  pose: Pose;
  root: Phaser.GameObjects.Container;
  posed: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse | null;
  busy: boolean;
  /** Out of its motion for a while (the bird flying off). */
  away: boolean;
  found: boolean;
}

interface Slot {
  x: number;
  y: number;
  silhouette: Phaser.GameObjects.Image;
}

/** The colour blobs of the chooser: their radius and where their row is. */
const BLOB_RADIUS = 118;
const BLOB_Y = 560;
const BLOB_STEP = 290;

interface Blob {
  color: FindColor;
  x: number;
  y: number;
  root: Phaser.GameObjects.Container;
}

/** The scene shown last, so the next visit shows another one. */
let lastIndex = -1;
/** The spots chosen the last time each scene was played, to change them. */
const lastSpots = new Map<number, number[]>();

export class FindRed extends Phaser.Scene {
  /** Which scene of SCENES is being played. */
  index = 0;
  /** How many red things are still to be found. */
  remaining = 0;
  /** True once everything was found and the prize started. */
  finished = false;
  /** How many hints it has given. */
  hints = 0;
  /** How many times everything hopped because of the voice. */
  voiceHops = 0;
  /** How long without finding anything before a hint. Public so a test can shorten it. */
  msUntilHint = DEFAULT_MS_UNTIL_HINT;
  /** Spot chosen for each red thing in this play. */
  chosenSpots: number[] = [];
  /** Choosing the colour among the blobs, or playing a scene. */
  mode: 'choose' | 'play' = 'choose';
  /** The colour to find in this play: the one the child picked on the way in. */
  color: FindColor = 'red';
  /** Milliseconds of motion since the scene started. */
  clock = 0;
  /** What the voice does, shown by Tato himself (D-57): one per phase (the chooser and the search). Public so a test can read it. */
  show!: VoiceShow;

  private layout!: FindScene;
  private items: Item[] = [];
  private slots: Slot[] = [];
  private arrived = 0;
  private lastProgress = 0;
  private cat!: Cat;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** False while the drawings are being redrawn in another colour. */
  private ready = false;
  private unsubscribe: Array<() => void> = [];
  /** The colour picked for this play, or null when the child still has to pick. */
  private picked: FindColor | null = null;
  private blobs: Blob[] = [];
  /** When the child last touched something or a hint last happened. */
  private lastTouch = 0;

  constructor() {
    super('FindRed');
  }

  /** Without a colour (coming from the house) the child picks one first; the next scenes keep it. */
  init(data?: { index?: number; color?: FindColor }): void {
    this.picked = data?.color ?? null;
    if (this.picked) {
      const wanted = data?.index ?? lastIndex + 1;
      this.index = ((wanted % SCENES.length) + SCENES.length) % SCENES.length;
      lastIndex = this.index;
    } else if (data?.index !== undefined) {
      // The scene that will be played once the colour is picked.
      lastIndex = data.index - 1;
    }
  }

  // --- For tests ----------------------------------------------------------------

  /** The red things of this play, with where to touch each one right now. */
  get reds(): Array<{ key: string; x: number; y: number; found: boolean; moving: boolean }> {
    return this.items
      .filter((i) => i.red)
      .map((i) => {
        const p = this.touchPoint(i);
        return { key: i.key, x: p.x, y: p.y, found: i.found, moving: travels(i.motion) };
      });
  }

  /** The things that are not red and react to a touch, with where to touch them. */
  get decoys(): Array<{ key: string; x: number; y: number }> {
    return this.items
      .filter((i) => !i.red && i.gesture)
      .map((i) => ({ key: i.key, x: i.core.x + i.core.w / 2, y: i.core.y + i.core.h / 2 }));
  }

  /** The blobs of the chooser, with where to touch each one. */
  get colorChoices(): Array<{ color: FindColor; x: number; y: number }> {
    return this.blobs.map((b) => ({ color: b.color, x: b.x, y: b.y }));
  }

  // --- Choosing the colour --------------------------------------------------------

  /** Six big paint blobs in a row, one per colour. */
  private showChooser(): void {
    this.mode = 'choose';
    this.ready = false;
    this.items = [];
    this.slots = [];
    this.remaining = 0;
    this.finished = false;
    mountCommon(this);
    plainBackground(this, toNumber(PALETTE.cream));
    this.buildCat();
    const first = CENTER_X - ((FIND_COLORS.length - 1) * BLOB_STEP) / 2;
    this.blobs = FIND_COLORS.map((color, i) => {
      const p = TARGET_PALETTES[color];
      const x = first + i * BLOB_STEP;
      // Up and down a little, so the row does not look like a ruler.
      const y = BLOB_Y + (i % 2 ? 70 : -70);
      const g = this.add.graphics();
      g.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillEllipse(8, BLOB_RADIUS + 26, BLOB_RADIUS * 1.7, 44);
      g.fillStyle(toNumber(p.dark)).fillCircle(0, 0, BLOB_RADIUS);
      g.fillStyle(toNumber(p.base)).fillCircle(0, 0, BLOB_RADIUS - 12);
      g.fillStyle(toNumber(p.light), 0.9).fillEllipse(-BLOB_RADIUS * 0.34, -BLOB_RADIUS * 0.4, BLOB_RADIUS * 0.5, BLOB_RADIUS * 0.3);
      const root = this.add.container(x, y, [g]).setScale(0).setDepth(100);
      this.tweens.add({ targets: root, scale: 1, duration: 420, delay: 100 + i * 90, ease: 'Back.out', onStart: () => sounds.pop() });
      return { color, x, y, root };
    });
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onChooserTouch, this);
    this.unsubscribe = [
      voice.on('voiceStart', () => {
        this.hopBlobs();
        this.cat.talk(true);
      }),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onChooserTouch, this);
    });

    this.lastTouch = this.time.now;
    this.show = new VoiceShow(this, {
      game: 'FindRed',
      // At rest: the blobs are all in, nothing was touched for a moment, no colour was picked yet.
      calm: () =>
        !this.picked &&
        !this.data.get('leaving') &&
        this.blobs.length > 0 &&
        this.blobs.every((b) => b.root.scale >= 0.99) &&
        this.cat.altitude < 5 &&
        this.time.now - this.lastTouch > QUIET_BEFORE_SHOW,
      ...this.showOptions(),
    });
  }

  /** What both phases share in a show: the cat is the one that sings and where the voice is "heard". */
  private showOptions(): Pick<ConstructorParameters<typeof VoiceShow>[1], 'mouth' | 'effectAt' | 'demo' | 'demoEnd' | 'waves'> {
    return {
      mouth: () => this.catMouth(),
      effectAt: () => this.catMouth(),
      // The voice makes everything hop, so a show does too (without counting it as a voice).
      demo: () => {
        if (this.mode === 'choose') this.hopBlobs();
        else this.hopEverything(false);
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
        if (!voice.speaking) this.cat.talk(false);
      },
      waves: SHOW_WAVES,
    };
  }

  /** Where the cat's mouth is now, for the waves. */
  private catMouth(): { x: number; y: number } {
    const head = this.cat.headPosition;
    return { x: head.x, y: head.y + 100 * this.cat.scaleY };
  }

  /** The colour blobs hop one after the other. */
  private hopBlobs(): void {
    this.blobs.forEach((b, i) => this.tweens.add({ targets: b.root, y: b.y - 60, duration: 160, delay: i * 50, yoyo: true, ease: 'Quad.out' }));
  }

  private onChooserTouch(pointer: Phaser.Input.Pointer): void {
    if (this.picked || this.data.get('leaving')) return;
    this.lastTouch = this.time.now;
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    if (inside(ZONE_CAT, x, y)) {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
      return;
    }
    const blob = this.blobs.find((b) => Math.hypot(x - b.x, y - b.y) <= BLOB_RADIUS + 20);
    if (blob) this.pick(blob);
  }

  /** The child picks a colour: the other blobs drop, this one grows and the scene starts in that colour. */
  private pick(blob: Blob): void {
    this.picked = blob.color;
    // Remembered, so the door of the house shows the colour picked last.
    saveSettings({ findColor: blob.color });
    sounds.found();
    // The game names what was just picked: one word, never an instruction (D-38).
    this.sayLater(wordOfColor(blob.color));
    vibrate(20);
    this.cat.pet();
    void loadFindColor(this.textures, blob.color);
    for (const b of this.blobs) {
      this.tweens.killTweensOf(b.root);
      if (b !== blob) this.tweens.add({ targets: b.root, y: b.y + 800, alpha: 0, duration: 450, ease: 'Cubic.in' });
    }
    blob.root.setDepth(200);
    this.tweens.chain({
      targets: blob.root,
      tweens: [
        { scale: 1.2, duration: 160, ease: 'Quad.out' },
        { x: CENTER_X, y: 600, scale: 2.2, duration: 380, ease: 'Cubic.inOut' },
      ],
      onComplete: () => switchScene(this, 'FindRed', { index: lastIndex + 1, color: blob.color }),
    });
  }

  // --- Building the scene ---------------------------------------------------------

  create(): void {
    this.blobs = [];
    if (!this.picked) {
      this.showChooser();
      return;
    }
    this.mode = 'play';
    this.color = this.picked;
    const scenery = sceneryFor(this.color);
    this.ready = findColorLoaded() === this.color;
    if (!this.ready) {
      // The drawings are in another colour: redraw them and start again.
      this.items = [];
      plainBackground(this, toNumber(scenery.skyTop));
      void loadFindColor(this.textures, this.color).then(() => this.scene.restart({ index: this.index, color: this.color }));
      return;
    }
    mountCommon(this);
    this.layout = SCENES[this.index]!;
    this.items = [];
    this.slots = [];
    this.arrived = 0;
    this.finished = false;
    this.hints = 0;
    this.voiceHops = 0;
    this.clock = 0;
    this.msUntilHint = DEFAULT_MS_UNTIL_HINT;

    paintedBackground(this, { ...this.layout.backdrop(scenery), key: `bg-find-${this.layout.name}-${this.color}` });

    const chosen = chooseSpots(this.layout, Math.random, lastSpots.get(this.index)) ?? this.layout.reds.map(() => 0);
    this.chosenSpots = chosen;
    lastSpots.set(this.index, chosen);

    for (const t of this.layout.things) this.items.push(this.makeThing(t));
    this.layout.reds.forEach((red, i) => this.items.push(this.makeRed(red, chosen[i]!, i)));
    this.remaining = this.layout.reds.length;
    this.move();

    this.buildRow(scenery.silhouette);
    this.buildCat();

    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 160, max: 520 },
        lifespan: 850,
        gravityY: 380,
        scale: { start: 0.9, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(1400);

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTouch, this);
    this.unsubscribe = [
      voice.on('voiceStart', () => {
        this.hopEverything(true);
        this.cat.talk(true);
      }),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onTouch, this);
    });

    this.lastProgress = this.time.now;
    this.lastTouch = this.time.now;
    this.show = new VoiceShow(this, {
      game: 'FindRed',
      // At rest: the search goes on, every thing found has reached the row, nothing is busy or was touched for a moment.
      calm: () =>
        this.ready &&
        !this.finished &&
        !this.data.get('leaving') &&
        this.remaining > 0 &&
        this.arrived === this.layout.reds.length - this.remaining &&
        this.cat.altitude < 5 &&
        !this.items.some((i) => i.busy || i.away) &&
        this.time.now - this.lastTouch > QUIET_BEFORE_SHOW,
      ...this.showOptions(),
    });
  }

  private makeItem(key: string, x: number, y: number, width: number, depth: number, flip: boolean): Pick<Item, 'root' | 'posed' | 'image' | 'shadow' | 'width' | 'height'> {
    const { w, h } = drawnSize(key, width);
    const root = this.add.container(x, y).setDepth(depth);
    const onGround = !floats(key) && !key.startsWith('cloud') && !key.startsWith('sun');
    const shadow = onGround ? this.add.ellipse(0, -4, w * 0.82, Math.min(30, w * 0.1), COLOR.shadow, SHADOW_ALPHA) : null;
    const posed = this.add.container(0, 0);
    const image = this.add.image(0, -h / 2, key).setDisplaySize(w, h).setFlipX(flip);
    posed.add(image);
    root.add(shadow ? [shadow, posed] : [posed]);
    return { root, posed, image, shadow, width: w, height: h };
  }

  private makeThing(t: Thing): Item {
    const parts = this.makeItem(t.key, t.x, t.y, t.width, t.depth, t.flip ?? false);
    return {
      ...parts,
      key: t.key,
      red: false,
      slot: -1,
      depth: t.depth,
      core: coreOf(t.key, t.x, t.y, t.width),
      gesture: t.gesture,
      baseX: t.x,
      baseY: t.y,
      baseFlip: t.flip ?? false,
      motion: t.motion,
      pose: poseAt(undefined, t.x, t.y, 0, t.flip),
      busy: false,
      away: false,
      found: false,
    };
  }

  private makeRed(red: RedThing, spotIndex: number, slot: number): Item {
    const s: Spot = red.spots[spotIndex]!;
    const width = widthAt(red, s);
    const depth = spotDepth(this.layout, red, s);
    const parts = this.makeItem(red.key, s.x, s.y, width, depth, s.flip ?? false);
    return {
      ...parts,
      key: red.key,
      red: true,
      slot,
      depth,
      core: coreOf(red.key, s.x, s.y, width),
      gesture: null,
      baseX: s.x,
      baseY: s.y,
      baseFlip: s.flip ?? false,
      motion: spotMotion(red, s),
      pose: poseAt(undefined, s.x, s.y, 0, s.flip),
      busy: false,
      away: false,
      found: false,
    };
  }

  /** Puts every moving thing where it is at this moment of the scene clock. */
  private move(): void {
    for (const item of this.items) {
      if (!item.motion || item.found || item.away) continue;
      const p = poseAt(item.motion, item.baseX, item.baseY, this.clock, item.baseFlip);
      item.pose = p;
      item.root.setPosition(p.x, p.y).setAngle(p.angle).setAlpha(p.alpha);
      item.image.setFlipX(p.flip);
      item.core = coreOf(item.key, p.x, p.y, item.width);
    }
  }

  private buildRow(silhouetteColor: string): void {
    const n = this.layout.reds.length;
    const width = n * SLOT_SIZE + (n - 1) * SLOT_GAP + 90;
    const g = this.add.graphics().setDepth(1200);
    g.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillRoundedRect(CENTER_X - width / 2 + 6, ROW_Y - 58, width, 132, 48);
    g.fillStyle(toNumber(PALETTE.cream), 0.85).fillRoundedRect(CENTER_X - width / 2, ROW_Y - 66, width, 132, 48);
    this.layout.reds.forEach((red, i) => {
      const x = CENTER_X - width / 2 + 45 + SLOT_SIZE / 2 + i * (SLOT_SIZE + SLOT_GAP);
      const { w, h } = drawnSize(red.key, SLOT_SIZE);
      const scale = SLOT_SIZE / Math.max(w, h);
      const silhouette = this.add
        .image(x, ROW_Y, red.key)
        .setDisplaySize(w * scale, h * scale)
        .setTint(toNumber(silhouetteColor))
        .setTintMode(Phaser.TintModes.FILL)
        .setDepth(1201);
      this.slots.push({ x, y: ROW_Y, silhouette });
    });
  }

  private buildCat(): void {
    this.add.ellipse(150, 1160, 250, 40, COLOR.shadow, SHADOW_ALPHA + 0.04).setDepth(1205);
    this.cat = new Cat(this, 150, 1150).setScale(0.4).setDepth(1210);
    this.cat.wakeUp();
  }

  // --- Touch ----------------------------------------------------------------------

  private onTouch(pointer: Phaser.Input.Pointer): void {
    if (this.finished || this.data.get('leaving')) return;
    this.lastTouch = this.time.now;
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;

    if (inside(ZONE_CAT, x, y)) {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
      return;
    }
    const item = this.itemAt(x, y);
    if (!item) return;
    if (item.red) this.find(item);
    else this.playGesture(item);
  }

  /** Can it be touched now? Not while gone or fading at the end of its lane. */
  private touchable(i: Item): boolean {
    if (i.away || i.root.alpha < MIN_ALPHA_TO_TOUCH) return false;
    return i.red ? !i.found : i.gesture !== null;
  }

  /** The solid parts of the things drawn in front of an item, where they are now. */
  private coversOf(item: Item): Box[] {
    return this.items.filter((o) => !o.red && !o.away && o.depth > item.depth && o.root.alpha >= MIN_ALPHA_TO_TOUCH).map((o) => o.core);
  }

  /** What was touched: the thing in front among those that react, or a red one that was almost touched. */
  private itemAt(x: number, y: number): Item | null {
    const free = (i: Item): boolean => !this.coversOf(i).some((c) => inside(c, x, y));
    let best: Item | null = null;
    for (const i of this.items) {
      if (!this.touchable(i) || !inside(i.core, x, y) || !free(i)) continue;
      if (!best || i.depth > best.depth) best = i;
    }
    if (best) return best;
    // Near misses count for red things; the moving ones forgive more, and where they just were.
    let nearest: Item | null = null;
    let distance = Infinity;
    for (const i of this.items) {
      if (!i.red || !this.touchable(i) || !inside(hitBox(i.core, i.pose, travels(i.motion)), x, y)) continue;
      const d = Math.hypot(x - (i.core.x + i.core.w / 2), y - (i.core.y + i.core.h / 2));
      if (d < distance) {
        nearest = i;
        distance = d;
      }
    }
    return nearest;
  }

  /** A good place to touch a thing right now: the middle of what can be seen of it. */
  private touchPoint(item: Item): { x: number; y: number } {
    const part = visibleIn(item.core, [...this.coversOf(item), ...UNTOUCHABLE]);
    return part ? { x: part.x, y: part.y } : { x: item.core.x + item.core.w / 2, y: item.core.y + item.core.h / 2 };
  }

  // --- A red thing is found ---------------------------------------------------------

  /** Says a word a moment after the chime of the touch, so they do not sound on top of each other. */
  private sayLater(word: string | undefined): void {
    if (word) this.time.delayedCall(280, () => say(word));
  }

  private find(item: Item): void {
    item.found = true;
    this.remaining--;
    this.lastProgress = this.time.now;
    sounds.found();
    this.sayLater(wordOfTarget(item.key));
    vibrate([25, 40, 25]);
    this.cat.pet();
    const at = this.touchPoint(item);
    this.glow(at.x, at.y);
    this.sparks.explode(14, at.x, at.y);

    // It stops where it is and flies to its place in the row.
    this.tweens.killTweensOf([item.root, item.posed]);
    item.posed.setPosition(0, 0).setScale(1).setAngle(0);
    item.root.setAngle(0).setAlpha(1).setDepth(1300);
    if (item.shadow) this.tweens.add({ targets: item.shadow, alpha: 0, duration: 200 });

    const slot = this.slots[item.slot]!;
    const scale = SLOT_SIZE / Math.max(item.width, item.height);
    this.tweens.chain({
      targets: item.root,
      tweens: [
        { y: item.root.y - 110, scale: 1.25, duration: 260, ease: 'Back.out' },
        { x: slot.x, y: slot.y + (item.height * scale) / 2, scale, duration: 620, ease: 'Cubic.inOut' },
      ],
      onComplete: () => this.arrive(item, slot),
    });
  }

  private arrive(item: Item, slot: Slot): void {
    slot.silhouette.setVisible(false);
    // In the row it faces the same way as its silhouette.
    item.image.setFlipX(false);
    sounds.pop();
    const scale = item.root.scaleX;
    this.tweens.add({ targets: item.root, scale: scale * 1.3, duration: 130, yoyo: true, ease: 'Quad.out' });
    this.sparks.explode(6, slot.x, slot.y);
    this.arrived++;
    if (this.arrived === this.layout.reds.length) this.time.delayedCall(350, () => this.celebrate());
  }

  private celebrate(): void {
    this.finished = true;
    this.cat.pet();
    this.items
      .filter((i) => i.red)
      .forEach((i, n) => {
        this.tweens.add({ targets: i.root, y: i.root.y - 36, duration: 160, delay: n * 90, yoyo: true, ease: 'Quad.out' });
      });
    this.time.delayedCall(500, () => this.cat.pet());
    this.time.delayedCall(300, () => {
      givePrize(this, () => switchScene(this, 'FindRed', { index: this.index + 1, color: this.color }));
    });
  }

  /** A ring of light that grows and fades. */
  private glow(x: number, y: number): void {
    const ring = this.add.circle(x, y, 40, 0xffffff, 0).setStrokeStyle(12, COLOR.star).setDepth(1350);
    this.tweens.add({ targets: ring, scale: 3.4, alpha: 0, duration: 650, ease: 'Cubic.out', onComplete: () => ring.destroy() });
  }

  // --- What the others do ------------------------------------------------------------

  private resetPose(item: Item): void {
    item.posed.setPosition(0, 0).setScale(1).setAngle(0);
    item.image.setAngle(0);
  }

  private playGesture(item: Item): void {
    if (item.busy || !item.gesture) return;
    item.busy = true;
    this.resetPose(item);
    const done = (): void => {
      this.resetPose(item);
      item.busy = false;
    };
    const posed = item.posed;
    switch (item.gesture) {
      case 'wobble':
        sounds.boing();
        this.tweens.chain({
          targets: posed,
          tweens: [
            { angle: -9, duration: 90, ease: 'Sine.out' },
            { angle: 9, duration: 170, ease: 'Sine.inOut' },
            { angle: -6, duration: 150, ease: 'Sine.inOut' },
            { angle: 3, duration: 130, ease: 'Sine.inOut' },
            { angle: 0, duration: 110, ease: 'Sine.in' },
          ],
          onComplete: done,
        });
        break;
      case 'honk':
        sounds.honk();
        this.tweens.chain({
          targets: posed,
          tweens: [
            { y: -26, duration: 90, ease: 'Quad.out' },
            { y: 0, duration: 90, ease: 'Quad.in' },
            { y: -26, duration: 90, ease: 'Quad.out' },
            { y: 0, duration: 100, ease: 'Quad.in' },
          ],
          onComplete: done,
        });
        break;
      case 'hop':
        sounds.pop();
        this.hop(posed, 70, done);
        break;
      case 'stretch':
        sounds.pop();
        this.tweens.chain({
          targets: posed,
          tweens: [
            { scaleX: 1.2, scaleY: 0.86, duration: 220, ease: 'Sine.out' },
            { scaleX: 0.94, scaleY: 1.08, duration: 200, ease: 'Sine.inOut' },
            { scaleX: 1, scaleY: 1, duration: 160, ease: 'Sine.in' },
          ],
          onComplete: done,
        });
        break;
      case 'spin':
        sounds.takeoff();
        this.tweens.add({ targets: item.image, angle: 360, duration: 900, ease: 'Cubic.inOut', onComplete: done });
        break;
      case 'tweet':
        sounds.tweet();
        this.flyAway(item, done);
        break;
    }
  }

  private hop(posed: Phaser.GameObjects.Container, height: number, onComplete: () => void): void {
    this.tweens.chain({
      targets: posed,
      tweens: [
        { y: -height, scaleX: 0.95, scaleY: 1.08, duration: 160, ease: 'Quad.out' },
        { y: 0, scaleX: 1.08, scaleY: 0.9, duration: 170, ease: 'Quad.in' },
        { scaleX: 1, scaleY: 1, duration: 100, ease: 'Back.out' },
      ],
      onComplete,
    });
  }

  /** The bird chirps, hops, flies off and, a little later, comes back to where its flight goes on. */
  private flyAway(item: Item, done: () => void): void {
    const root = item.root;
    this.tweens.chain({
      targets: item.posed,
      tweens: [
        { y: -20, duration: 90, ease: 'Quad.out' },
        { y: 0, duration: 90, ease: 'Quad.in' },
        { y: -20, duration: 90, ease: 'Quad.out' },
        { y: 0, duration: 90, ease: 'Quad.in' },
      ],
      onComplete: () => {
        item.away = true;
        this.tweens.add({
          targets: root,
          x: root.x + 800,
          y: root.y - 520,
          alpha: 0,
          duration: 1400,
          ease: 'Cubic.in',
          onComplete: () => {
            done();
            this.time.delayedCall(3200, () => {
              const back = poseAt(item.motion, item.baseX, item.baseY, this.clock + 1200, item.baseFlip);
              root.setPosition(back.x - 900, back.y - 80).setAlpha(0).setAngle(0);
              this.tweens.add({
                targets: root,
                x: back.x,
                y: back.y,
                alpha: back.alpha,
                duration: 1200,
                ease: 'Sine.out',
                onComplete: () => {
                  item.away = false;
                  if (!item.motion) item.core = coreOf(item.key, item.baseX, item.baseY, item.width);
                },
              });
            });
          },
        });
      },
    });
  }

  // --- Voice, an extra ----------------------------------------------------------------

  /** Everything hops. `real` is false for a show, which must not count as the child's voice. */
  private hopEverything(real: boolean): void {
    if (real) this.voiceHops++;
    for (const item of this.items) {
      if (item.away || item.busy || item.found) continue;
      this.resetPose(item);
      this.tweens.add({ targets: item.posed, y: -50, duration: 150, yoyo: true, ease: 'Quad.out', onComplete: () => this.resetPose(item) });
    }
  }

  // --- A soft hint -----------------------------------------------------------------------

  /** One of the red things still hidden hops a little and shines. No arrows, no hands. */
  private hint(): void {
    const missing = this.items.filter((i) => i.red && !i.found);
    if (missing.length === 0) return;
    const item = missing[Math.floor(Math.random() * missing.length)]!;
    this.hints++;
    this.lastTouch = this.time.now;
    const at = this.touchPoint(item);
    this.glow(at.x, at.y);
    this.sparks.explode(4, at.x, at.y);
    this.tweens.killTweensOf(item.posed);
    this.resetPose(item);
    this.tweens.chain({
      targets: item.posed,
      tweens: [
        { y: -34, duration: 150, ease: 'Quad.out' },
        { y: 0, duration: 150, ease: 'Quad.in' },
        { y: -22, duration: 130, ease: 'Quad.out' },
        { y: 0, duration: 130, ease: 'Quad.in' },
      ],
      onComplete: () => this.resetPose(item),
    });
    // The next one, if nothing happens, comes sooner than the first.
    this.lastProgress = this.time.now - this.msUntilHint + Math.min(MS_BETWEEN_HINTS, this.msUntilHint);
  }

  // --- Every frame ---------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (this.mode === 'choose' && this.cat?.active) this.cat.tick(delta);
    if (!this.ready) return;
    // A long pause (the tab was hidden) does not make things jump far.
    this.clock += Math.min(delta, 100);
    this.move();
    this.cat.tick(delta);
    if (!this.finished && this.remaining > 0 && this.time.now - this.lastProgress >= this.msUntilHint) this.hint();
  }
}

/**
 * The door's icon shows the colour the child picked last: redraw it if that colour
 * is not loaded yet. Its `color` data says which one it shows (for tests).
 * Used by the house through this game's registry entry (minigames.ts).
 */
export function paintFindDoorIcon(icon: Phaser.GameObjects.Image): void {
  const color = readSettings().findColor;
  icon.setData('color', findColorLoaded());
  if (findColorLoaded() === color) return;
  icon.setVisible(false);
  void loadFindColor(icon.scene.textures, color).then(() => {
    if (!icon.active) return;
    icon.setTexture(ICON_KEY).setVisible(true);
    icon.setData('color', color);
  });
}
