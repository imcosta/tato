// "Buscar a Tato": a find-the-character map. A big place (a park, a beach, a fair)
// full of cats and bunnies, and somewhere Tato, the dark grey cat with the red
// cape and the star. One finger moves the map, two fingers zoom it, and so do
// the plus and minus buttons. Pressing Tato ends the scene with a prize and
// the next place, a little harder. Pressing anybody else is never a mistake:
// they wave, hop or spin. Three little things are hidden too; they fly to the
// tray at the bottom and add sparkle to the celebration, never a score.
//
// The scene is generated (src/content/seek.ts) and drawn from one atlas
// (src/game/seek/atlas.ts). Everything on the map lives in one container,
// `world`, that is moved and scaled for panning and zooming; the home button,
// the clock, the tray, Tato's picture and the zoom buttons stay fixed.
//
// It is a search, so nothing ever points at him (D-53). Help when stuck (D-34,
// setting `setbacks`) is only the map drifting a little towards his side: after
// 30 s with 'none', 60 s with 'gentle', 120 s with 'normal'. The voice is an
// extra (D-24) and a very small one: only a voice that lasts a few seconds makes
// Tato shiver a little where he is, with no light and no sparkles.
//
// Tato shows what the voice does (D-57), but never where he is: the show is made
// on his "wanted" picture (it shivers and the waves leave it), and the hidden Tato
// does not move. The waves of "I hear you" appear on the picture too.

import * as Phaser from 'phaser';
import { extraWord, partBox, type Theme } from '../art/seek';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { say } from '../audio/words';
import {
  FIXED_UI,
  GROUND_TONES,
  HINTS,
  MAX_LEVEL,
  MAX_ZOOM,
  fitZoom,
  figureTarget,
  generate,
  grow,
  VOICE_ANSWER_AFTER_MS,
  VOICE_ANSWER_EVERY_MS,
  inside,
  nextTheme,
  visiblePoint,
  type HintKind,
  type Placed,
  type SeekScene,
} from '../content/seek';
import { readSettings, type Setbacks } from '../data/settings';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, toNumber } from './colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE, mountCommon, switchScene } from './common';
import { givePrize } from './prize';
import { HEIGHT, WIDTH, plainBackground, vibrate } from './screen';
import { LO_BELOW, atlasReady, buildAtlas, currentAtlas, pageKey, type Lod } from './seek/atlas';
import { seekSounds } from './seek/sounds';
import { VoiceShow, type Point } from './voiceShow';

/** A touch that moves less than this (design px) and lasts less than PRESS_MS is a press. */
const PRESS_MOVE = 14;
const PRESS_MS = 400;
/** How far past its edges the map can be pulled, so nothing stays under the fixed buttons. */
const SLACK = 170;
/** Each press of plus or minus. */
const ZOOM_STEP = 1.6;
/** Ground texture: pixels per world unit, and how far it reaches past the world's edges. */
const GROUND_RES = 0.2;
const GROUND_MARGIN = 1500;
const GROUND_KEY = 'seek-ground';

const WORLD_DEPTH = 0;
const FX_DEPTH = 500;
const UI_DEPTH = 800;

interface Sprite {
  image: Phaser.GameObjects.Image;
  part: string;
  /** World units per texture pixel, for each texture size. */
  hi: { kx: number; ky: number };
  lo: { kx: number; ky: number };
}

interface Item {
  placed: Placed;
  sprites: Sprite[];
  /** The figure's pose on top of where it stands: lift, stretch, turn, tilt. */
  dy: number;
  sx: number;
  sy: number;
  angle: number;
  busy: boolean;
  found: boolean;
}

interface Touch {
  x: number;
  y: number;
  startX: number;
  startY: number;
  at: number;
  moved: boolean;
}

interface Slot {
  key: string;
  x: number;
  y: number;
  silhouette: Phaser.GameObjects.Image;
  filled: Phaser.GameObjects.Image | null;
}

interface SceneData {
  level?: number;
  theme?: Theme;
  seed?: number;
}

/** The highest level reached in this visit to the game, and the last theme. */
let reached = 0;
let lastTheme: Theme = 'fair';

export class Seek extends Phaser.Scene {
  level = 0;
  theme: Theme = 'park';
  seed = 1;
  /** Scale of the map: screen px per world unit. */
  zoom = 1;
  minZoom = 1;
  maxZoom = MAX_ZOOM;
  /** Where the world's origin is on the screen (design px). */
  viewX = 0;
  viewY = 0;
  found = false;
  /** Keys of the extras found in this scene. */
  extrasFound: string[] = [];
  /** Hints given, and the kind of the last one. */
  hints = 0;
  lastHint: HintKind | null = null;
  /** How long without finding anything before a hint; public so a test can shorten it. */
  msUntilHint = HINTS.gentle.ms;
  setbacks: Setbacks = 'gentle';
  /** Presses on someone who is not Tato. */
  decoyPresses = 0;
  /** Times Tato answered the voice. */
  voiceAnswers = 0;
  /** Which textures the map uses now. */
  lod: Lod = 'hi';
  /** False while the atlas is being drawn. */
  ready = false;
  /** Items on the screen now (the rest are not drawn). */
  shownItems = 0;
  layout!: SeekScene;
  /** Tato shows what the voice does (D-57); the tests read it. */
  show!: VoiceShow;

  private world!: Phaser.GameObjects.Container;
  private items: Item[] = [];
  private tato!: Item;
  private touches = new Map<number, Touch>();
  private pinch: { distance: number; zoom: number; wx: number; wy: number } | null = null;
  /** True from the moment a second finger lands until all fingers are up: no press then. */
  private multi = false;
  private velocity = { x: 0, y: 0 };
  private lastMoveAt = 0;
  private viewTween: Phaser.Tweens.Tween | null = null;
  private lastProgress = 0;
  private slots: Slot[] = [];
  private zoomIn!: Phaser.GameObjects.Image;
  private zoomOut!: Phaser.GameObjects.Image;
  private wanted!: Phaser.GameObjects.Container;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** When Tato may shiver next, while a voice lasts. */
  private nextShiver = 0;
  private wantedShake: Phaser.Tweens.Tween | null = null;
  private speaking = false;
  private touchedYet = false;
  private unsubscribe: Array<() => void> = [];
  private request: SceneData = {};

  constructor() {
    super('Seek');
  }

  /** From the house there is no data: one level below the highest reached, a new seed, the next theme. */
  init(data?: SceneData): void {
    this.request = data ?? {};
  }

  create(): void {
    mountCommon(this);
    const d = this.request;
    this.level = Math.max(0, Math.min(MAX_LEVEL, d.level ?? Math.max(0, reached - 1)));
    this.theme = d.theme ?? nextTheme(lastTheme);
    this.seed = d.seed ?? Math.floor(Math.random() * 1e9);
    this.request = { level: this.level, theme: this.theme, seed: this.seed };
    this.items = [];
    this.slots = [];
    this.touches.clear();
    this.pinch = null;
    this.multi = false;
    this.velocity = { x: 0, y: 0 };
    this.viewTween = null;
    this.found = false;
    this.extrasFound = [];
    this.hints = 0;
    this.lastHint = null;
    this.decoyPresses = 0;
    this.voiceAnswers = 0;
    this.speaking = false;
    this.wantedShake = null;
    this.touchedYet = false;
    this.setbacks = readSettings().setbacks;
    this.msUntilHint = HINTS[this.setbacks].ms;

    if (!atlasReady(this.textures)) {
      // The atlas is drawn once per page load; then the scene starts again.
      this.ready = false;
      plainBackground(this, toNumber(P.cream));
      const glass = this.add.image(WIDTH / 2, HEIGHT / 2, 'icon-seek').setScale(0.9);
      this.tweens.add({ targets: glass, scale: 1, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      void buildAtlas(this.textures).then(() => {
        if (this.scene.isActive()) this.scene.restart(this.request);
      });
      return;
    }
    this.ready = true;
    lastTheme = this.theme;
    reached = Math.max(reached, this.level);
    this.layout = generate(this.theme, this.level, this.seed);

    plainBackground(this, toNumber(GROUND_TONES[this.layout.ground.base]));
    this.world = this.add.container(0, 0).setDepth(WORLD_DEPTH).setName('seek-world');
    this.paintGround();
    this.buildItems();
    this.buildFx();
    this.buildTray();
    this.buildWanted();
    this.buildZoomButtons();

    this.minZoom = fitZoom(this.layout.width, this.layout.height);
    this.maxZoom = MAX_ZOOM;
    this.setView(this.minZoom, (WIDTH - this.layout.width * this.minZoom) / 2, (HEIGHT - this.layout.height * this.minZoom) / 2);

    // The whole place for a moment, then a little closer: it is big and it can be moved.
    this.time.delayedCall(1700, () => {
      if (this.touchedYet || this.found) return;
      this.flyTo(this.layout.width / 2, this.layout.height / 2, this.minZoom * 1.45, 1100);
    });

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
    this.show = new VoiceShow(this, {
      game: 'Seek',
      calm: () => this.calm(),
      // He is hidden: there is no mouth to show. The waves leave his "wanted" picture.
      mouth: () => null,
      effectAt: () => this.portraitMouth(),
      demo: () => this.shakeWanted(),
      demoEnd: () => {
        if (!this.speaking) this.stopWantedShake();
      },
      waves: { depth: UI_DEPTH + 10, scale: 1.6 },
    });
    this.unsubscribe = [voice.on('voiceStart', () => this.voiceStart()), voice.on('voiceEnd', () => this.voiceEnd())];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe.forEach((off) => off());
      this.unsubscribe = [];
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
      this.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
      this.input.off(Phaser.Input.Events.POINTER_UP, this.onUp, this);
      this.input.off(Phaser.Input.Events.POINTER_UP_OUTSIDE, this.onUp, this);
      this.input.off(Phaser.Input.Events.POINTER_WHEEL, this.onWheel, this);
      // The painted ground is big: let it go once the scene is gone (another Seek scene paints its own).
      const textures = this.textures;
      setTimeout(() => {
        if (!this.scene.isActive() && textures.exists(GROUND_KEY)) textures.remove(GROUND_KEY);
      }, 0);
    });
    this.lastProgress = this.time.now;
  }

  // --- Drawing -------------------------------------------------------------------------------

  /** The ground, painted small once and stretched: soft fields, paths, water. */
  private paintGround(): void {
    const { width: w, height: h, ground } = this.layout;
    const M = GROUND_MARGIN;
    const k = GROUND_RES;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((w + 2 * M) * k);
    canvas.height = Math.ceil((h + 2 * M) * k);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(k, k);
    ctx.translate(M, M);
    ctx.fillStyle = GROUND_TONES[ground.base];
    ctx.fillRect(-M, -M, w + 2 * M, h + 2 * M);
    for (const wash of ground.washes) {
      const g = ctx.createRadialGradient(wash.x, wash.y, 0, wash.x, wash.y, wash.r);
      const c = GROUND_TONES[wash.tone];
      g.addColorStop(0, c);
      g.addColorStop(1, `${c}00`);
      ctx.globalAlpha = wash.alpha;
      ctx.fillStyle = g;
      ctx.fillRect(wash.x - wash.r, wash.y - wash.r, wash.r * 2, wash.r * 2);
    }
    ctx.globalAlpha = 1;
    for (const s of ground.shapes) {
      ctx.fillStyle = ctx.strokeStyle = GROUND_TONES[s.tone];
      if (s.kind === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (s.kind === 'path') {
        ctx.lineWidth = s.width;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        const pts = s.points;
        ctx.moveTo(pts[0]![0], pts[0]![1]);
        for (let i = 1; i + 1 < pts.length; i++) {
          const [x, y] = pts[i]!;
          const [nx, ny] = pts[i + 1]!;
          ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
        }
        ctx.lineTo(pts[pts.length - 1]![0], pts[pts.length - 1]![1]);
        ctx.stroke();
      } else {
        ctx.beginPath();
        const edge = s.below ? h + M : -M;
        ctx.moveTo(-M, edge);
        for (let x = -M; x <= w + M; x += 40) ctx.lineTo(x, s.y + Math.sin(x / 260 + 1.3) * s.amplitude + Math.sin(x / 97) * s.amplitude * 0.35);
        ctx.lineTo(w + M, edge);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (this.textures.exists(GROUND_KEY)) this.textures.remove(GROUND_KEY);
    this.textures.addCanvas(GROUND_KEY, canvas);
    const image = this.add.image(-M, -M, GROUND_KEY).setOrigin(0, 0).setScale(1 / k);
    this.world.add(image);
  }

  private makeSprite(part: string, x: number, y: number): Sprite {
    const atlas = currentAtlas()!;
    const frame = atlas.frames.get(part)!;
    const box = partBox(part);
    const image = new Phaser.GameObjects.Image(this, x, y, pageKey(this.lod, frame.page), part);
    image.setOrigin(-box.x / box.w, -box.y / box.h);
    const hiFrame = this.textures.getFrame(pageKey('hi', frame.page), part);
    const loFrame = this.textures.getFrame(pageKey('lo', frame.page), part);
    return {
      image,
      part,
      hi: { kx: box.w / hiFrame.width, ky: box.h / hiFrame.height },
      lo: { kx: box.w / loFrame.width, ky: box.h / loFrame.height },
    };
  }

  private buildItems(): void {
    const images: Phaser.GameObjects.Image[] = [];
    for (const placed of this.layout.items) {
      const sprites = placed.parts.map((p) => this.makeSprite(p, placed.x, placed.y));
      const item: Item = { placed, sprites, dy: 0, sx: 1, sy: 1, angle: 0, busy: false, found: false };
      this.pose(item);
      this.items.push(item);
      for (const s of sprites) images.push(s.image);
    }
    this.world.add(images);
    this.tato = this.items[this.layout.tato]!;
  }

  /** Puts an item's sprites where its pose says. */
  private pose(item: Item): void {
    const p = item.placed;
    const flip = p.flip ? -1 : 1;
    for (const s of item.sprites) {
      const k = s[this.lod];
      s.image.setPosition(p.x, p.y + item.dy * p.scale);
      s.image.setScale(flip * item.sx * k.kx * p.scale, item.sy * k.ky * p.scale);
      s.image.setAngle(item.angle * flip);
    }
  }

  private setLod(lod: Lod): void {
    if (lod === this.lod) return;
    this.lod = lod;
    const atlas = currentAtlas()!;
    for (const item of this.items) {
      if (item.found && item.placed.kind === 'extra') continue;
      for (const s of item.sprites) s.image.setTexture(pageKey(lod, atlas.frames.get(s.part)!.page), s.part);
      this.pose(item);
    }
  }

  private buildFx(): void {
    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 160, max: 520 },
        lifespan: 900,
        gravityY: 380,
        scale: { start: 0.9, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(FX_DEPTH + 10);
  }

  /** The tray at the bottom with the silhouettes of the three extras. */
  private buildTray(): void {
    const keys = this.layout.extras.map((i) => this.layout.items[i]!.parts[0]!);
    const tray = FIXED_UI.tray;
    const cx = tray.x + tray.w / 2;
    const y = tray.y + tray.h / 2 + 8;
    const width = keys.length * 112 + 70;
    const g = this.add.graphics().setDepth(UI_DEPTH);
    g.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillRoundedRect(cx - width / 2 + 6, y - 58, width, 124, 46);
    g.fillStyle(toNumber(P.cream), 0.9).fillRoundedRect(cx - width / 2, y - 66, width, 124, 46);
    keys.forEach((key, i) => {
      const x = cx - ((keys.length - 1) * 112) / 2 + i * 112;
      const silhouette = this.add
        .image(x, y, pageKey('hi', currentAtlas()!.frames.get(key)!.page), key)
        .setTint(toNumber(darker(P.cream, 0.14)))
        .setTintMode(Phaser.TintModes.FILL)
        .setDepth(UI_DEPTH + 1);
      silhouette.setScale(84 / Math.max(silhouette.width, silhouette.height));
      this.slots.push({ key, x, y, silhouette, filled: null });
    });
  }

  /** Tato's picture in a frame, bottom left: whom to look for. Pressing it helps once. */
  private buildWanted(): void {
    const b = FIXED_UI.wanted;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const g = this.add.graphics();
    g.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillRoundedRect(-b.w / 2 + 6, -b.h / 2 + 10, b.w - 20, b.h - 20, 34);
    g.fillStyle(toNumber(P.wood)).fillRoundedRect(-b.w / 2 + 4, -b.h / 2 + 4, b.w - 22, b.h - 22, 32);
    g.fillStyle(toNumber(P.sunGlow)).fillRoundedRect(-b.w / 2 + 18, -b.h / 2 + 18, b.w - 50, b.h - 50, 22);
    g.fillStyle(toNumber(P.sun), 0.35).fillCircle(-6, -14, 74);
    const parts = this.tatoPortraitParts();
    const atlas = currentAtlas()!;
    const images = parts.map((part) => {
      const box = partBox(part);
      const img = this.add.image(-6, 66, pageKey('hi', atlas.frames.get(part)!.page), part).setOrigin(-box.x / box.w, -box.y / box.h);
      img.setScale((box.w / img.width) * 1.25, (box.h / img.height) * 1.25);
      return img;
    });
    this.wanted = this.add.container(cx, cy, [g, ...images]).setDepth(UI_DEPTH);
  }

  private tatoPortraitParts(): string[] {
    return ['a-cape-red-stand', 'b-tato-stand'];
  }

  private buildZoomButtons(): void {
    const z = FIXED_UI.zoom;
    const x = z.x + z.w / 2 + 6;
    this.zoomIn = this.add.image(x, z.y + 120, 'seek-zoom-in').setDepth(UI_DEPTH);
    this.zoomOut = this.add.image(x, z.y + z.h - 120, 'seek-zoom-out').setDepth(UI_DEPTH);
  }

  private refreshZoomButtons(): void {
    this.zoomIn?.setAlpha(this.zoom >= this.maxZoom - 1e-3 ? 0.45 : 1);
    this.zoomOut?.setAlpha(this.zoom <= this.minZoom + 1e-3 ? 0.45 : 1);
  }

  // --- The view --------------------------------------------------------------------------------

  /** Sets zoom and origin, keeping the map over the screen. */
  private setView(zoom: number, x: number, y: number): void {
    const z = Phaser.Math.Clamp(zoom, this.minZoom, this.maxZoom);
    const ww = this.layout.width * z;
    const hh = this.layout.height * z;
    const sx = Math.min(SLACK, Math.max(0, ww - WIDTH));
    const sy = Math.min(SLACK, Math.max(0, hh - HEIGHT));
    this.viewX = ww <= WIDTH ? (WIDTH - ww) / 2 : Phaser.Math.Clamp(x, WIDTH - ww - sx, sx);
    this.viewY = hh <= HEIGHT ? (HEIGHT - hh) / 2 : Phaser.Math.Clamp(y, HEIGHT - hh - sy, sy);
    this.zoom = z;
    this.world.setPosition(this.viewX, this.viewY).setScale(z);
    if (this.lod === 'hi' && z < LO_BELOW * 0.95) this.setLod('lo');
    else if (this.lod === 'lo' && z > LO_BELOW * 1.05) this.setLod('hi');
    this.cull();
    this.refreshZoomButtons();
  }

  /** Hides what is off the screen, so a close view draws only what it shows. */
  private cull(): void {
    const cam = this.cameras.main;
    const { width, height } = this.scale.gameSize;
    const margin = 120;
    const a = this.toWorld(cam.scrollX - margin, cam.scrollY - margin);
    const b = this.toWorld(cam.scrollX + width + margin, cam.scrollY + height + margin);
    let shown = 0;
    for (const item of this.items) {
      const box = item.placed.box;
      const visible = box.x < b.x && box.x + box.w > a.x && box.y < b.y && box.y + box.h > a.y;
      if (visible) shown++;
      if (item.sprites[0]!.image.visible === visible) continue;
      for (const sp of item.sprites) sp.image.setVisible(visible);
    }
    this.shownItems = shown;
  }

  private toWorld(x: number, y: number): { x: number; y: number } {
    return { x: (x - this.viewX) / this.zoom, y: (y - this.viewY) / this.zoom };
  }

  private toScreen(x: number, y: number): { x: number; y: number } {
    return { x: this.viewX + x * this.zoom, y: this.viewY + y * this.zoom };
  }

  /** Zooms keeping the world point under (sx, sy) where it is. */
  private zoomAround(zoom: number, sx: number, sy: number): void {
    const w = this.toWorld(sx, sy);
    const z = Phaser.Math.Clamp(zoom, this.minZoom, this.maxZoom);
    this.setView(z, sx - w.x * z, sy - w.y * z);
  }

  /** Eases the view so the world point (wx, wy) comes to the middle of the screen at this zoom. */
  private flyTo(wx: number, wy: number, zoom: number, ms: number, onComplete?: () => void): void {
    this.viewTween?.stop();
    const from = this.toWorld(WIDTH / 2, HEIGHT / 2);
    const z0 = this.zoom;
    const z1 = Phaser.Math.Clamp(zoom, this.minZoom, this.maxZoom);
    const t = { v: 0 };
    this.viewTween = this.tweens.add({
      targets: t,
      v: 1,
      duration: ms,
      ease: 'Sine.inOut',
      onUpdate: () => {
        const z = z0 * Math.pow(z1 / z0, t.v);
        const cx = from.x + (wx - from.x) * t.v;
        const cy = from.y + (wy - from.y) * t.v;
        this.setView(z, WIDTH / 2 - cx * z, HEIGHT / 2 - cy * z);
      },
      onComplete: () => {
        this.viewTween = null;
        onComplete?.();
      },
    });
  }

  // --- Touch -------------------------------------------------------------------------------------

  private design(p: Phaser.Input.Pointer): { x: number; y: number } {
    const cam = this.cameras.main;
    return { x: p.x + cam.scrollX, y: p.y + cam.scrollY };
  }

  private onDown(p: Phaser.Input.Pointer): void {
    if (!this.ready || this.found || this.data.get('leaving')) return;
    const { x, y } = this.design(p);
    this.touchedYet = true;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    // The fixed buttons answer at once, on the way down.
    if (Math.hypot(x - this.zoomIn.x, y - this.zoomIn.y) < 82) return this.zoomButton(true);
    if (Math.hypot(x - this.zoomOut.x, y - this.zoomOut.y) < 82) return this.zoomButton(false);
    if (inside(FIXED_UI.wanted, x, y)) return this.wantedPressed();
    if (inside(FIXED_UI.tray, x, y) && y > FIXED_UI.tray.y + 20) return;
    this.viewTween?.stop();
    this.viewTween = null;
    this.velocity = { x: 0, y: 0 };
    this.touches.set(p.id, { x, y, startX: x, startY: y, at: this.time.now, moved: false });
    if (this.touches.size >= 2) {
      this.multi = true;
      this.startPinch();
    }
  }

  private startPinch(): void {
    const [a, b] = [...this.touches.values()];
    if (!a || !b) return;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const w = this.toWorld(mx, my);
    this.pinch = { distance: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), zoom: this.zoom, wx: w.x, wy: w.y };
  }

  private onMove(p: Phaser.Input.Pointer): void {
    const t = this.touches.get(p.id);
    if (!t || !this.ready) return;
    const { x, y } = this.design(p);
    const dx = x - t.x;
    const dy = y - t.y;
    t.x = x;
    t.y = y;
    if (Math.hypot(x - t.startX, y - t.startY) > PRESS_MOVE) t.moved = true;
    if (this.touches.size >= 2 && this.pinch) {
      const [a, b] = [...this.touches.values()];
      const mx = (a!.x + b!.x) / 2;
      const my = (a!.y + b!.y) / 2;
      const z = Phaser.Math.Clamp((this.pinch.zoom * Math.hypot(a!.x - b!.x, a!.y - b!.y)) / this.pinch.distance, this.minZoom, this.maxZoom);
      this.setView(z, mx - this.pinch.wx * z, my - this.pinch.wy * z);
      return;
    }
    if (!t.moved) return;
    this.setView(this.zoom, this.viewX + dx, this.viewY + dy);
    const now = this.time.now;
    const dt = Math.max(1, now - this.lastMoveAt);
    this.lastMoveAt = now;
    // Smoothed speed for the glide after letting go.
    this.velocity.x = this.velocity.x * 0.6 + (dx / dt) * 0.4;
    this.velocity.y = this.velocity.y * 0.6 + (dy / dt) * 0.4;
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const t = this.touches.get(p.id);
    if (!t) return;
    this.touches.delete(p.id);
    if (this.touches.size === 1) {
      // Back to one finger: it pans from where it is.
      this.pinch = null;
      for (const o of this.touches.values()) o.moved = true;
      return;
    }
    if (this.touches.size > 1) {
      this.startPinch();
      return;
    }
    const wasMulti = this.multi;
    this.multi = false;
    this.pinch = null;
    if (this.time.now - this.lastMoveAt > 80) this.velocity = { x: 0, y: 0 };
    if (!wasMulti && !t.moved && this.time.now - t.at < PRESS_MS) this.press(t.startX, t.startY);
  }

  private onWheel(p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number): void {
    if (!this.ready || this.found) return;
    const { x, y } = this.design(p);
    this.touchedYet = true;
    this.viewTween?.stop();
    this.zoomAround(this.zoom * (dy > 0 ? 1 / 1.15 : 1.15), x, y);
  }

  private zoomButton(closer: boolean): void {
    const button = closer ? this.zoomIn : this.zoomOut;
    this.tweens.add({ targets: button, scale: 0.86, duration: 80, yoyo: true });
    const target = Phaser.Math.Clamp(closer ? this.zoom * ZOOM_STEP : this.zoom / ZOOM_STEP, this.minZoom, this.maxZoom);
    if (Math.abs(target - this.zoom) < 1e-3) return;
    seekSounds.zoom(closer);
    vibrate(12);
    const c = this.toWorld(WIDTH / 2, HEIGHT / 2);
    this.flyTo(c.x, c.y, target, 280);
  }

  // --- Pressing things --------------------------------------------------------------------------------

  private press(sx: number, sy: number): void {
    const w = this.toWorld(sx, sy);
    // Tato and the extras forgive a near miss (in screen px), the rest must be hit.
    const pad = Math.min(70, 34 / this.zoom);
    if (inside(grow(figureTarget(this.tato.placed), pad), w.x, w.y)) return this.findTato();
    const extra = this.items.find((i) => i.placed.kind === 'extra' && !i.found && inside(grow(i.placed.box, pad), w.x, w.y));
    if (extra) return this.findExtra(extra);
    let best: Item | null = null;
    for (const item of this.items) {
      const p = item.placed;
      if (!p.gesture || item.found || (p.kind !== 'figure' && p.kind !== 'prop')) continue;
      const hit = p.kind === 'figure' ? [...p.solids, p.head!].some((b) => inside(b, w.x, w.y)) : inside(p.box, w.x, w.y) && (p.solids.length === 0 || p.solids.some((b) => inside(b, w.x, w.y)));
      if (hit && (!best || p.depth > best.placed.depth)) best = item;
    }
    if (best) this.gesture(best);
  }

  private animate(item: Item, steps: Array<Partial<Pick<Item, 'dy' | 'sx' | 'sy' | 'angle'>> & { duration: number; ease?: string }>, done?: () => void): void {
    this.tweens.chain({
      targets: item,
      tweens: steps.map((s) => ({ ...s, ease: s.ease ?? 'Sine.inOut', onUpdate: () => this.pose(item) })),
      onComplete: () => {
        this.pose(item);
        done?.();
      },
    });
  }

  private gesture(item: Item): void {
    if (item.busy) return;
    item.busy = true;
    const done = (): void => {
      item.busy = false;
      Object.assign(item, { dy: 0, sx: 1, sy: 1, angle: 0 });
      this.pose(item);
    };
    const kind = item.placed.kind;
    if (kind === 'figure') {
      this.decoyPresses++;
      seekSounds.giggle();
    }
    switch (item.placed.gesture) {
      case 'hop':
        if (kind !== 'figure') sounds.pop();
        this.animate(item, [
          { dy: -34, sy: 1.06, duration: 150, ease: 'Quad.out' },
          { dy: 0, sy: 0.9, duration: 150, ease: 'Quad.in' },
          { sy: 1, duration: 110, ease: 'Back.out' },
        ], done);
        break;
      case 'wave':
        this.animate(item, [
          { angle: -10, duration: 110 },
          { angle: 10, duration: 180 },
          { angle: -8, duration: 170 },
          { angle: 6, duration: 150 },
          { angle: 0, duration: 120 },
        ], done);
        break;
      case 'spin':
        this.animate(item, [
          { sx: -1, dy: -10, duration: 220, ease: 'Sine.inOut' },
          { sx: 1, dy: 0, duration: 220, ease: 'Sine.inOut' },
        ], done);
        break;
      case 'squash':
        this.animate(item, [
          { sx: 1.2, sy: 0.82, duration: 160, ease: 'Sine.out' },
          { sx: 0.92, sy: 1.1, duration: 160 },
          { sx: 1, sy: 1, duration: 140, ease: 'Sine.in' },
        ], done);
        break;
      case 'roll':
        this.animate(item, [
          { angle: -12, dy: -6, duration: 180 },
          { angle: 10, dy: -6, duration: 220 },
          { angle: 0, dy: 0, duration: 180 },
        ], done);
        break;
      case 'rustle':
        seekSounds.rustle();
        this.animate(item, [
          { angle: -3, sx: 1.04, duration: 90 },
          { angle: 3, sx: 0.97, duration: 120 },
          { angle: -2, sx: 1.02, duration: 110 },
          { angle: 0, sx: 1, duration: 100 },
        ], done);
        break;
      case 'rock':
        sounds.boing();
        this.animate(item, [
          { angle: -8, duration: 200 },
          { angle: 7, duration: 300 },
          { angle: 0, duration: 220 },
        ], done);
        break;
      default:
        done();
    }
  }

  private findExtra(item: Item): void {
    item.found = true;
    this.lastProgress = this.time.now;
    const key = item.placed.parts[0]!;
    this.extrasFound.push(key);
    sounds.found();
    const word = extraWord(key);
    if (word) this.time.delayedCall(280, () => say(word));
    vibrate([20, 30, 20]);
    const slot = this.slots.find((s) => s.key === key)!;
    // It leaves the map and flies over everything to its place in the tray.
    const at = this.toScreen(item.placed.x, item.placed.y);
    const s = item.sprites[0]!;
    this.world.remove(s.image);
    const box = partBox(key);
    const flyer = this.add
      .image(at.x, at.y, pageKey('hi', currentAtlas()!.frames.get(key)!.page), key)
      .setOrigin(-box.x / box.w, -box.y / box.h)
      .setDepth(UI_DEPTH + 5);
    const k = box.w / flyer.width;
    flyer.setScale(k * this.zoom);
    s.image.destroy();
    this.sparks.explode(12, at.x, at.y - box.h * this.zoom * 0.5);
    seekSounds.whoosh();
    const final = 84 / Math.max(flyer.width, flyer.height);
    this.tweens.chain({
      targets: flyer,
      tweens: [
        { y: at.y - 120, scale: Math.max(k * this.zoom, final) * 1.6, duration: 280, ease: 'Back.out' },
        { x: slot.x, y: slot.y + (box.h / box.w) * 42 * (box.w / Math.max(box.w, box.h)), scale: final, duration: 620, ease: 'Cubic.inOut' },
      ],
      onComplete: () => {
        flyer.setOrigin(0.5, 0.5).setPosition(slot.x, slot.y);
        slot.silhouette.setVisible(false);
        slot.filled = flyer;
        sounds.pop();
        this.tweens.add({ targets: flyer, scale: final * 1.3, duration: 130, yoyo: true, ease: 'Quad.out' });
        this.sparks.explode(6, slot.x, slot.y);
      },
    });
  }

  private findTato(): void {
    if (this.found) return;
    this.found = true;
    this.speaking = false;
    reached = Math.max(reached, Math.min(MAX_LEVEL, this.level + 1));
    this.touches.clear();
    this.velocity = { x: 0, y: 0 };
    sounds.found();
    this.time.delayedCall(250, () => sounds.meow());
    this.time.delayedCall(900, () => say('animal-cat'));
    vibrate([30, 40, 30]);
    const t = this.tato.placed;
    const head = { x: t.head!.x + t.head!.w / 2, y: t.head!.y + t.head!.h / 2 };
    const ring = (): void => {
      const s = this.toScreen(head.x, head.y);
      const c = this.add.circle(s.x, s.y, 46, 0xffffff, 0).setStrokeStyle(12, COLOR.star).setDepth(FX_DEPTH + 20);
      this.tweens.add({ targets: c, scale: 3.6, alpha: 0, duration: 700, ease: 'Cubic.out', onComplete: () => c.destroy() });
      this.sparks.explode(18, s.x, s.y);
    };
    ring();
    this.tweens.killTweensOf(this.tato);
    this.animate(this.tato, [
      { dy: -60, sy: 1.1, duration: 220, ease: 'Quad.out' },
      { dy: 0, sy: 0.88, duration: 200, ease: 'Quad.in' },
      { dy: -34, sy: 1.05, duration: 170, ease: 'Quad.out' },
      { dy: 0, sy: 1, duration: 170, ease: 'Quad.in' },
    ]);
    this.flyTo(head.x, head.y + 30, Math.max(this.zoom, 1.15), 900, () => {
      ring();
      this.celebrate();
    });
  }

  /** Tato hops with the extras found; each one found adds a burst of stars. Then the prize and the next place. */
  private celebrate(): void {
    const filled = this.slots.filter((s) => s.filled);
    filled.forEach((s, i) => {
      this.time.delayedCall(200 + i * 220, () => {
        this.tweens.add({ targets: s.filled, y: s.y - 40, duration: 160, yoyo: true, ease: 'Quad.out' });
        this.sparks.explode(16, s.x, s.y - 20);
        sounds.pop();
      });
    });
    this.time.delayedCall(450 + filled.length * 220, () => {
      givePrize(this, () =>
        switchScene(this, 'Seek', { level: Math.min(MAX_LEVEL, this.level + 1), theme: nextTheme(this.theme), seed: Math.floor(Math.random() * 1e9) }),
      );
    });
  }

  // --- The picture and the hints -------------------------------------------------------------------------

  private wantedPressed(): void {
    if (this.found) return;
    this.tweens.killTweensOf(this.wanted);
    this.wanted.setScale(1);
    this.tweens.add({ targets: this.wanted, scale: 1.08, duration: 120, yoyo: true, ease: 'Quad.out' });
    sounds.meow();
    vibrate(15);
  }

  /** The only help: the map drifts a little towards his side. No arrow, no light. */
  private hint(kind: HintKind): void {
    if (this.found) return;
    this.hints++;
    this.lastHint = kind;
    const t = this.tato.placed;
    const head = { x: t.head!.x + t.head!.w / 2, y: t.head!.y + t.head!.h / 2 };
    const centre = this.toWorld(WIDTH / 2, HEIGHT / 2);
    this.flyTo(centre.x + (head.x - centre.x) * 0.2, centre.y + (head.y - centre.y) * 0.2, this.zoom, 1800);
  }

  // --- Voice, an extra -------------------------------------------------------------------------------------

  private voiceStart(): void {
    if (!this.ready || this.found || this.speaking) return;
    this.speaking = true;
    this.nextShiver = this.time.now + VOICE_ANSWER_AFTER_MS;
  }

  private voiceEnd(): void {
    this.speaking = false;
  }

  /** A restful moment for Tato to show the voice: the map is still, no finger on it, nobody is doing a trick. */
  private calm(): boolean {
    if (!this.ready || this.found || !this.layout || this.data.get('leaving')) return false;
    if (this.touches.size > 0 || this.multi || this.viewTween) return false;
    if (Math.abs(this.velocity.x) > 0.02 || Math.abs(this.velocity.y) > 0.02) return false;
    return this.items.every((i) => !i.busy);
  }

  /** Where the waves leave: the head of Tato in his "wanted" picture (fixed on the screen, so it tells nothing of where he is). */
  private portraitMouth(): Point | null {
    if (!this.ready || this.found || !this.wanted) return null;
    return { x: this.wanted.x + 100, y: this.wanted.y - 30 };
  }

  /** The "wanted" picture shivers, as the hidden Tato does for a long voice. */
  private shakeWanted(): void {
    this.stopWantedShake();
    if (!this.wanted) return;
    this.wantedShake = this.tweens.add({
      targets: this.wanted,
      angle: { from: -5, to: 5 },
      duration: 90,
      yoyo: true,
      repeat: 5,
      onComplete: () => {
        this.wantedShake = null;
        this.wanted.setAngle(0);
      },
    });
  }

  private stopWantedShake(): void {
    this.wantedShake?.remove();
    this.wantedShake = null;
    this.wanted?.setAngle(0);
  }

  /** A long voice makes Tato shiver, barely: it helps only who is already looking near him. */
  private shiver(): void {
    if (!this.speaking || this.found || this.tato.busy) return;
    this.voiceAnswers++;
    this.shakeWanted();
    this.tato.busy = true;
    this.animate(
      this.tato,
      [
        { dy: -7, angle: -3, duration: 110, ease: 'Quad.out' },
        { dy: 0, angle: 3, duration: 110, ease: 'Quad.in' },
        { angle: 0, duration: 90 },
      ],
      () => {
        this.tato.busy = false;
        Object.assign(this.tato, { dy: 0, sx: 1, sy: 1, angle: 0 });
        this.pose(this.tato);
      },
    );
  }

  // --- For tests ----------------------------------------------------------------------------------------

  /** Where to press Tato right now (design px): the middle of what shows of him. */
  tatoOnScreen(): { x: number; y: number; onScreen: boolean } {
    const t = this.tato.placed;
    const p = visiblePoint(figureTarget(t), t.depth, this.layout.items) ?? { x: t.x, y: t.y - 40 };
    const s = this.toScreen(p.x, p.y);
    return { ...s, onScreen: s.x > 0 && s.x < WIDTH && s.y > 0 && s.y < HEIGHT };
  }

  /** Tato in the world. */
  get tatoWorld(): { x: number; y: number } {
    const t = this.tato.placed;
    return { x: t.x, y: t.y - 50 };
  }

  /** The extras, with where to press each one now. */
  extrasOnScreen(): Array<{ key: string; x: number; y: number; found: boolean; wx: number; wy: number }> {
    return this.layout.extras.map((i) => {
      const item = this.items[i]!;
      const b = item.placed.box;
      const s = this.toScreen(b.x + b.w / 2, b.y + b.h / 2);
      return { key: item.placed.parts[0]!, x: s.x, y: s.y, found: item.found, wx: b.x + b.w / 2, wy: b.y + b.h / 2 };
    });
  }

  /** A figure that is not Tato, on screen, far from him, with nothing in front: where to press it. */
  decoyOnScreen(): { x: number; y: number } | null {
    const t = this.tato.placed;
    for (const item of this.items) {
      const p = item.placed;
      if (p.kind !== 'figure') continue;
      if (Math.hypot(p.x - t.x, p.y - t.y) < 400) continue;
      const head = p.head!;
      const c = { x: head.x + head.w / 2, y: head.y + head.h / 2 };
      const s = this.toScreen(c.x, c.y);
      if (s.x < 300 || s.x > WIDTH - 300 || s.y < 260 || s.y > HEIGHT - 300) continue;
      const front = this.layout.items.filter((o) => o.depth > p.depth && o.solids.some((b) => inside(b, c.x, c.y)));
      if (front.length) continue;
      if (this.layout.extras.some((e) => inside(grow(this.layout.items[e]!.box, 80), c.x, c.y))) continue;
      return s;
    }
    return null;
  }

  /** Puts the view at once: the world point (wx, wy) in the middle, at this zoom. */
  lookAt(wx: number, wy: number, zoom: number): void {
    this.viewTween?.stop();
    this.viewTween = null;
    this.touchedYet = true;
    const z = Phaser.Math.Clamp(zoom, this.minZoom, this.maxZoom);
    this.setView(z, WIDTH / 2 - wx * z, HEIGHT / 2 - wy * z);
  }

  /** Starts a given scene (for tests and screenshots). */
  play(level: number, theme: Theme, seed: number): void {
    this.scene.restart({ level, theme, seed });
  }

  /** Texture memory of the atlas, in bytes. */
  get atlasBytes(): number {
    return currentAtlas()?.bytes ?? 0;
  }

  /** How long the atlas took to draw, in ms. */
  get atlasMs(): number {
    return currentAtlas()?.ms ?? 0;
  }

  /** How many sprites the map has. */
  get spriteCount(): number {
    return this.items.reduce((n, i) => n + i.sprites.length, 0);
  }

  // --- Every frame -------------------------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (!this.ready || !this.layout) return;
    const dt = Math.min(delta, 50);
    if (this.touches.size === 0 && !this.viewTween && (Math.abs(this.velocity.x) > 0.02 || Math.abs(this.velocity.y) > 0.02)) {
      const x0 = this.viewX;
      const y0 = this.viewY;
      this.setView(this.zoom, this.viewX + this.velocity.x * dt, this.viewY + this.velocity.y * dt);
      if (this.viewX === x0) this.velocity.x = 0;
      if (this.viewY === y0) this.velocity.y = 0;
      const k = Math.exp(-dt / 260);
      this.velocity.x *= k;
      this.velocity.y *= k;
    }
    if (this.speaking && this.time.now >= this.nextShiver) {
      this.nextShiver = this.time.now + VOICE_ANSWER_EVERY_MS;
      this.shiver();
    }
    if (!this.found && this.time.now - this.lastProgress >= this.msUntilHint) {
      this.hint(HINTS[this.setbacks].kind);
      // The next one comes a little sooner.
      this.lastProgress = this.time.now - this.msUntilHint + Math.min(this.msUntilHint, 15_000);
    }
  }
}
