// The Draw door (D-56): an activity, not a game. Nothing here can be failed and the child can
// never lose or delete a drawing.
//
// Two modes:
//  - GALLERY (on entering): a room whose wall holds the child's drawings in frames, six at a time,
//    and an easel with a blank sheet. Touching the easel opens a new sheet; touching a frame opens
//    that drawing to go on with it. The wall is walked page by page with two big arrows or a swipe,
//    and opens on the newest drawing. When the wall is full the easel shows no blank sheet and
//    cannot be touched: nothing is deleted and nothing says "no" (an adult frees room in the panel).
//  - SHEET: the sheet (src/game/draw/Sheet.ts) draws every control of the drawing screen. Saving is
//    automatic: a moment after a change, when the picture is hung, when leaving by the house button
//    and when the app goes to the background. An untouched new sheet is never saved.
//
// The voice is an extra: in the gallery a vocalisation makes the frames sway and Tato fly and echo; on the
// sheet it leaves stars on the line, wiggles a loose sticker and makes Tato's mischief bigger. Both are shown
// to the child, never asked for (D-57): one VoiceShow per mode (`galleryShow`, `sheetShow`). The sheet's show is
// Tato's head and a line on an overlay above the paper (src/game/draw/sheet-show.ts), so nothing of it can
// reach the picture.
//
// CONTRACT kept for the tests of the sheet: `?sheet=new` in the address opens a new sheet at once,
// skipping the gallery.

import * as Phaser from 'phaser';
import { FRAME, frameKey } from '../art/draw-gallery';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { MAX_DRAWINGS, THUMB_HEIGHT, THUMB_WIDTH } from '../content/draw';
import { listDrawings, loadDrawing, saveDrawing, type DrawingInfo, type StoredDrawing } from '../data/drawings';
import { paintedBackground } from './backdrop';
import { COLOR, PALETTE as P, SHADOW_ALPHA, lighter, outlineOf, toNumber } from './colors';
import { mountCommon } from './common';
import { Cat } from './Cat';
import {
  ARROW_X,
  ARROW_Y,
  CAT_AT,
  CAT_SCALE,
  DOTS_Y,
  EASEL_AT,
  EASEL_SCALE,
  PER_PAGE,
  dotX,
  ghostSlots,
  openingPage,
  pageOf,
  pagesFor,
  slotOf,
  stepPage,
  thumbKey,
  tiltOf,
  toneOf,
} from './draw/gallery';
import { CALM, ROOM } from './draw/gallery-room';
import { canvasOf, copyOf, encode, flyingCopy } from './draw/gallery-save';
import { Sheet } from './draw/Sheet';
import { CENTER_X, vibrate } from './screen';
import { session } from './session';
import { VoiceShow, type Point } from './voiceShow';

/** How long after the last change (with the finger up) the picture is saved by itself. */
const SAVE_AFTER_MS = 1500;
/** After a save that failed, how long before trying again. */
const RETRY_AFTER_MS = 8000;
const FLY_KEY = 'draw-gallery-flying';
/** How big a thumbnail shows in its frame (a little less than the window, so the frame's border shows). */
const SHOWN = { width: 270, height: 180 };
/** The finger may move this much between touching and lifting and it still is a tap. */
const TAP_SLOP = 40;
const SWIPE = 150;
const CREAM = { r: 251, g: 243, b: 228 };

/** The waves of the shows go over everything on both screens. */
const WAVES_DEPTH = 400;

const DEPTH = { decor: 10, easel: 20, catShadow: 25, cat: 30, frames: 50, arrows: 60, sparks: 300, fly: 5000 };

/** Every save of every visit goes through one line, so a picture is never written twice at once. */
let tail: Promise<void> = Promise.resolve();

interface FrameView {
  info: DrawingInfo;
  index: number;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Image;
}

export class Draw extends Phaser.Scene {
  /** Which of the two screens shows. */
  mode: 'gallery' | 'sheet' = 'gallery';
  /** The sheet being drawn on (null in the gallery). */
  sheet: Sheet | null = null;
  /** The drawings hanging on the wall, oldest first (as of the last time the gallery was built). */
  drawings: DrawingInfo[] = [];
  /** The gallery is built and can be touched. */
  ready = false;
  /** The page of the wall that shows. */
  page = 0;
  /** There is room for one more: the easel offers a blank sheet. */
  roomLeft = true;
  /** The picture is being hung: saved and about to fly to its frame. */
  hanging = false;
  /** The hung picture is flying to its frame: that frame cannot be touched until it lands. */
  landing = false;
  /** How many times the frames swayed because of the voice. */
  sways = 0;
  /** The last save started and not yet written (null when none is running). A save can finish after the scene was left. */
  saving: Promise<void> | null = null;
  /** For the tests: what the voice does, shown in the gallery and on the sheet (D-57). Each reads `shows`, `heard`, `pretending` and `showNow()`. */
  galleryShow!: VoiceShow;
  sheetShow!: VoiceShow;

  private visit = { saves: 0 };
  /** The picture on the sheet: its id once it has been saved. */
  private piece: { id: string | null } = { id: null };
  private token = 0;
  private opening = false;
  private turning = false;
  private retryAt = 0;
  private quietMs = 0;
  private pressed: unknown = null;
  private thumbKeys = new Set<string>();
  private unsubscribe: Array<() => void> = [];
  private room: Phaser.GameObjects.Container | null = null;
  private calm: Phaser.GameObjects.Container | null = null;
  private galleryItems: Phaser.GameObjects.GameObject[] = [];
  private pageLayer: Phaser.GameObjects.Container | null = null;
  private frameViews: FrameView[] = [];
  private easel: Phaser.GameObjects.Image | null = null;
  private cat: Cat | null = null;
  private arrows: { left: Phaser.GameObjects.Image; right: Phaser.GameObjects.Image } | null = null;
  private dots: Phaser.GameObjects.Arc[] = [];
  private sparks: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private inviteTimer: Phaser.Time.TimerEvent | null = null;
  /** The picture being hung, lifted off the sheet while it is saved and flies to its frame. */
  private flyer: Phaser.GameObjects.Image | null = null;

  constructor() {
    super('Draw');
  }

  // --- For tests ---------------------------------------------------------------------

  /** The id the picture on the sheet was saved with (null until the first save). */
  get drawingId(): string | null {
    return this.piece.id;
  }

  /** How many saves finished in this visit. */
  get saves(): number {
    return this.visit.saves;
  }

  /** Every hung drawing and where to touch it (only the ones on the page that shows can be touched). */
  get frames(): Array<{ id: string; index: number; page: number; x: number; y: number; visible: boolean }> {
    return this.drawings.map((d, index) => {
      const slot = slotOf(index);
      return { id: d.id, index, page: slot.page, x: slot.x, y: slot.y, visible: this.ready && !this.turning && !(this.landing && index === this.drawings.length - 1) && slot.page === this.page };
    });
  }

  get pages(): number {
    return pagesFor(this.drawings.length);
  }

  /** Where to touch the easel, and whether it offers a blank sheet. */
  get easelAt(): { x: number; y: number; offered: boolean } {
    return { x: EASEL_AT.x, y: EASEL_AT.bottom - 500 * EASEL_SCALE, offered: this.ready && this.roomLeft };
  }

  get arrowsAt(): { left: { x: number; y: number; visible: boolean }; right: { x: number; y: number; visible: boolean } } {
    const at = (side: 'left' | 'right'): { x: number; y: number; visible: boolean } => ({ x: ARROW_X[side], y: ARROW_Y, visible: !!this.arrows?.[side].visible });
    return { left: at('left'), right: at('right') };
  }

  // --- Building ----------------------------------------------------------------------

  create(): void {
    mountCommon(this);
    this.token++;
    this.mode = 'gallery';
    this.sheet = null;
    this.drawings = [];
    this.ready = false;
    this.page = 0;
    this.roomLeft = true;
    this.hanging = false;
    this.landing = false;
    this.sways = 0;
    this.saving = null;
    this.visit = { saves: 0 };
    this.piece = { id: null };
    this.opening = false;
    this.turning = false;
    this.retryAt = 0;
    this.quietMs = 0;
    this.pressed = null;
    this.thumbKeys = new Set();
    this.room = null;
    this.calm = null;
    this.galleryItems = [];
    this.pageLayer = null;
    this.frameViews = [];
    this.easel = null;
    this.cat = null;
    this.arrows = null;
    this.dots = [];
    this.inviteTimer = null;
    this.sparks = null;
    this.flyer = null;

    this.unsubscribe = [
      voice.on('voiceStart', () => {
        if (this.mode !== 'gallery' || !this.ready || !this.cat) return;
        this.cat.talk(true);
        this.sway(true);
      }),
      voice.on('voiceEnd', (v) => {
        if (this.mode !== 'gallery' || !this.cat) return;
        this.sway(false);
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.galleryShow = new VoiceShow(this, {
      game: 'Draw',
      // The sentence is about the stars of the sheet: only the sheet's show says it.
      silent: true,
      calm: () => this.galleryCalm(),
      mouth: () => this.catMouth(),
      effectAt: () => this.catMouth(),
      demo: () => this.pretendVoice(true),
      demoEnd: () => this.pretendVoice(false),
      waves: { depth: WAVES_DEPTH },
    });
    this.sheetShow = new VoiceShow(this, {
      game: 'Draw',
      calm: () => this.mode === 'sheet' && !!this.sheet && !this.hanging && !this.fingerDown() && this.sheet.showCalm(),
      mouth: () => this.sheet?.showMouth() ?? null,
      effectAt: () => (this.mode === 'sheet' ? (this.sheet?.showEffectAt() ?? null) : null),
      demo: () => this.sheet?.showDemo(),
      demoEnd: () => this.sheet?.showDemoEnd(),
      waves: { depth: WAVES_DEPTH, scale: 0.8 },
    });
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onSwipe, this);
    document.addEventListener('visibilitychange', this.onHidden);
    window.addEventListener('pagehide', this.onHidden);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.leave());

    if (new URLSearchParams(location.search).get('sheet') === 'new') this.enterSheet(undefined, null, false);
    else void this.openGallery();
  }

  update(_time: number, delta: number): void {
    if (this.cat?.active) this.cat.tick(delta);
    if (this.mode === 'sheet' && this.sheet) {
      this.sheet.tick(delta);
      this.autosave(delta);
    }
  }

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.galleryItems.push(object);
    return object;
  }

  private dispose(object: Phaser.GameObjects.GameObject): void {
    this.tweens.killTweensOf(object);
    if (object instanceof Phaser.GameObjects.Container) object.list.forEach((child) => this.tweens.killTweensOf(child));
    object.destroy();
  }

  private destroyGallery(): void {
    this.inviteTimer?.remove();
    this.inviteTimer = null;
    this.galleryItems.forEach((o) => this.dispose(o));
    this.galleryItems = [];
    if (this.pageLayer) this.dispose(this.pageLayer);
    this.pageLayer = null;
    this.frameViews = [];
    this.dots = [];
    this.easel = null;
    this.cat = null;
    this.arrows = null;
    this.sparks = null;
  }

  // --- The gallery -------------------------------------------------------------------

  /** Reads the wall and shows it. `fly` is a picture just hung: it flies to its frame. */
  private async openGallery(fly?: { id: string; key: string }): Promise<void> {
    const token = this.token;
    this.mode = 'gallery';
    this.ready = false;
    await tail;
    let list: StoredDrawing[] = [];
    try {
      list = await listDrawings();
    } catch {
      // No storage (a private window): an empty wall, and nothing can be kept.
    }
    if (token !== this.token) return;
    await this.loadThumbs(list, token);
    if (token !== this.token) return;
    this.buildGallery(list, fly);
  }

  /** Makes the textures of the thumbnails; forgets the ones of drawings that are no longer on the wall. */
  private async loadThumbs(list: StoredDrawing[], token: number): Promise<void> {
    const wanted = new Set(list.map(thumbKey));
    for (const key of this.thumbKeys) {
      if (wanted.has(key)) continue;
      this.textures.remove(key);
      this.thumbKeys.delete(key);
    }
    await Promise.all(
      list
        .filter((d) => !this.thumbKeys.has(thumbKey(d)))
        .map(async (d) => {
          const canvas = (await canvasOf(d.thumb, THUMB_WIDTH, THUMB_HEIGHT)) ?? this.blankThumb();
          const key = thumbKey(d);
          if (token !== this.token || this.textures.exists(key)) return;
          this.textures.addCanvas(key, canvas);
          this.thumbKeys.add(key);
        }),
    );
  }

  private blankThumb(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = THUMB_WIDTH;
    canvas.height = THUMB_HEIGHT;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);
    return canvas;
  }

  private ensureRoom(): void {
    this.room ??= paintedBackground(this, ROOM);
    this.room.setVisible(true);
    this.calm?.setVisible(false);
  }

  private ensureCalm(): void {
    this.calm ??= paintedBackground(this, CALM);
    this.calm.setVisible(true);
    this.room?.setVisible(false);
  }

  private buildGallery(list: StoredDrawing[], fly?: { id: string; key: string }): void {
    this.destroyGallery();
    this.ensureRoom();
    this.drawings = list.map(({ id, created, updated }) => ({ id, created, updated }));
    this.roomLeft = list.length < MAX_DRAWINGS;
    const flyIndex = fly ? this.drawings.findIndex((d) => d.id === fly.id) : -1;
    this.page = flyIndex >= 0 ? pageOf(flyIndex) : openingPage(list.length);
    this.turning = false;
    this.opening = false;

    this.track(this.add.image(1706, 1122, 'draw-gallery-plant').setOrigin(0.5, 1).setDepth(DEPTH.decor));
    this.buildEasel();
    this.buildCat();
    this.sparks = this.track(
      this.add
        .particles(0, 0, 'spark-star', {
          speed: { min: 140, max: 420 },
          lifespan: 800,
          gravityY: 360,
          scale: { start: 0.8, end: 0 },
          rotate: { min: 0, max: 360 },
          emitting: false,
        })
        .setDepth(DEPTH.sparks),
    );
    this.buildArrows();

    const { layer, views } = this.makePage(this.page);
    this.pageLayer = layer;
    this.frameViews = views;
    this.updateArrows();
    this.updateDots();
    this.ready = true;

    const landing = flyIndex >= 0 ? views.find((v) => v.index === flyIndex) : undefined;
    if (fly && landing) {
      this.fly(landing, fly.key);
    } else {
      this.dropFlyer();
      this.cameras.main.fadeIn(240, CREAM.r, CREAM.g, CREAM.b);
      this.popIn(views);
    }
    // A full wall: Tato tilts his head kindly, once. Nothing else changes and nothing is said.
    if (!this.roomLeft) {
      const token = this.token;
      this.time.delayedCall(1100, () => {
        if (token === this.token && this.cat) this.cat.doubt(1800);
      });
    }
  }

  private buildCat(): void {
    const shadow = this.add.ellipse(CAT_AT.x, CAT_AT.y + 6, 190, 30, COLOR.shadow, SHADOW_ALPHA + 0.04).setDepth(DEPTH.catShadow);
    this.track(shadow);
    const cat = new Cat(this, CAT_AT.x, CAT_AT.y).setScale(CAT_SCALE).setDepth(DEPTH.cat);
    cat.wakeUp();
    this.cat = this.track(cat);
    const zone = this.track(this.add.zone(CAT_AT.x - 5, CAT_AT.y - 130, 190, 270).setInteractive({ useHandCursor: true }));
    zone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      cat.pet();
      sounds.meow();
      vibrate(20);
    });
  }

  private buildEasel(): void {
    const offered = this.roomLeft;
    const image = this.add.image(EASEL_AT.x, EASEL_AT.bottom, offered ? 'draw-gallery-easel' : 'draw-gallery-easel-bare').setOrigin(0.5, 1).setScale(EASEL_SCALE).setDepth(DEPTH.easel);
    this.easel = this.track(image);
    if (!offered) return;
    image.setInteractive({ useHandCursor: true });
    this.onTap(image, () => this.touchEasel());
    // Now and then the easel hops a little, to say "here".
    this.inviteTimer = this.time.addEvent({
      delay: 5200,
      loop: true,
      callback: () => {
        if (this.mode === 'gallery' && this.ready && !this.opening) this.hop(image, 0.04);
      },
    });
  }

  private hop(image: Phaser.GameObjects.Image | Phaser.GameObjects.Container, amount: number): void {
    const { scaleX, scaleY } = image;
    this.tweens.add({ targets: image, scaleX: scaleX * (1 + amount * 0.5), scaleY: scaleY * (1 - amount), duration: 130, yoyo: true, ease: 'Sine.out' });
  }

  /** A tap: the finger goes down and comes up on the same thing without travelling far (a swipe is not a tap). */
  private onTap(object: Phaser.GameObjects.Image, action: () => void): void {
    object.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.pressed = object;
    });
    object.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
      const same = this.pressed === object;
      this.pressed = null;
      if (same && Phaser.Math.Distance.Between(pointer.downX, pointer.downY, pointer.upX, pointer.upY) <= TAP_SLOP) action();
    });
  }

  private touchEasel(): void {
    if (this.opening || this.turning || this.mode !== 'gallery' || !this.ready || !this.roomLeft) return;
    this.opening = true;
    sounds.pop();
    vibrate(20);
    this.cat?.pet();
    if (this.easel) this.hop(this.easel, 0.06);
    const token = this.token;
    this.time.delayedCall(170, () => {
      if (token === this.token) this.enterSheet(undefined, null, true);
    });
  }

  private openDrawing(view: FrameView): void {
    if (this.opening || this.turning || this.mode !== 'gallery' || !this.ready) return;
    this.opening = true;
    sounds.pop();
    vibrate(20);
    this.hop(view.container, 0.06);
    const token = this.token;
    void (async () => {
      let base: ImageBitmap | undefined;
      try {
        const stored = await loadDrawing(view.info.id);
        if (stored) base = await createImageBitmap(stored.picture);
      } catch {
        base = undefined;
      }
      if (token !== this.token) return;
      // A drawing that cannot be read is never replaced by a blank sheet: the wall just stays.
      if (!base) {
        this.opening = false;
        return;
      }
      this.enterSheet(base, view.info.id, true);
    })();
  }

  // --- Frames, pages and arrows ----------------------------------------------------------

  private makePage(page: number): { layer: Phaser.GameObjects.Container; views: FrameView[] } {
    const layer = this.add.container(0, 0).setDepth(DEPTH.frames);
    const views: FrameView[] = [];
    const first = page * PER_PAGE;
    for (let i = first; i < Math.min(this.drawings.length, first + PER_PAGE); i++) {
      const view = this.makeFrame(i);
      layer.add(view.container);
      views.push(view);
    }
    for (const i of ghostSlots(this.drawings.length, page, this.roomLeft)) {
      const slot = slotOf(i);
      layer.add(this.add.image(slot.x, slot.y, 'draw-gallery-ghost').setOrigin(FRAME.centerX / FRAME.art.width, FRAME.centerY / FRAME.art.height).setAngle(tiltOf(i)));
    }
    return { layer, views };
  }

  private makeFrame(index: number): FrameView {
    const info = this.drawings[index]!;
    const slot = slotOf(index);
    const frame = this.add.image(0, 0, frameKey(toneOf(index))).setOrigin(FRAME.centerX / FRAME.art.width, FRAME.centerY / FRAME.art.height);
    const picture = this.add.image(0, 0, thumbKey(info)).setDisplaySize(SHOWN.width, SHOWN.height);
    const container = this.add.container(slot.x, slot.y, [frame, picture]).setAngle(tiltOf(index));
    frame.setInteractive({ useHandCursor: true });
    const view: FrameView = { info, index, container, frame };
    this.onTap(frame, () => this.openDrawing(view));
    return view;
  }

  /** The frames of a page come in with a soft little pop, one after another. */
  private popIn(views: FrameView[]): void {
    views.forEach((v, i) => {
      v.container.setAlpha(0).setScale(0.9);
      this.tweens.add({ targets: v.container, alpha: 1, scale: 1, duration: 320, delay: 120 + i * 70, ease: 'Back.out' });
    });
  }

  private buildArrows(): void {
    const make = (direction: -1 | 1): Phaser.GameObjects.Image => {
      const side = direction < 0 ? 'left' : 'right';
      const x = ARROW_X[side];
      const image = this.track(this.add.image(x, ARROW_Y, 'hall-arrow').setScale(0.8).setFlipX(direction < 0).setDepth(DEPTH.arrows).setName(`arrow-${side}`));
      image.setInteractive(new Phaser.Geom.Circle(100, 100, 100), Phaser.Geom.Circle.Contains);
      image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        if (!image.visible) return;
        this.tweens.add({ targets: image, scale: 0.68, duration: 90, yoyo: true });
        this.turn(direction);
      });
      this.tweens.add({ targets: image, x: x + direction * 12, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      return image;
    };
    this.arrows = { left: make(-1), right: make(1) };
  }

  private updateArrows(): void {
    if (!this.arrows) return;
    this.arrows.left.setVisible(this.page > 0);
    this.arrows.right.setVisible(this.page < this.pages - 1);
  }

  /** One dot per page, the page that shows is bigger and bluer. Nothing to touch. */
  private updateDots(): void {
    this.dots.forEach((d) => d.destroy());
    this.dots = [];
    const pages = this.pages;
    if (pages < 2) return;
    for (let i = 0; i < pages; i++) {
      const tone = i === this.page ? P.blue : lighter(P.blue, 0.55);
      const dot = this.add.circle(dotX(i, pages), DOTS_Y, i === this.page ? 17 : 12, toNumber(tone)).setStrokeStyle(5, toNumber(outlineOf(tone))).setDepth(DEPTH.arrows);
      this.dots.push(this.track(dot));
    }
  }

  /** Walks the wall one page: the old frames leave to one side and the new ones come from the other. */
  private turn(direction: -1 | 1): void {
    if (this.mode !== 'gallery' || !this.ready || this.turning || this.opening) return;
    const next = stepPage(this.page, direction, this.drawings.length);
    if (next === this.page) return;
    this.turning = true;
    sounds.pop();
    vibrate(20);
    this.sway(false);
    const old = this.pageLayer;
    this.page = next;
    const { layer, views } = this.makePage(next);
    this.pageLayer = layer;
    this.frameViews = views;
    layer.setX(direction * 200).setAlpha(0);
    if (old) {
      this.tweens.add({ targets: old, x: -direction * 200, alpha: 0, duration: 240, ease: 'Sine.in', onComplete: () => this.dispose(old) });
    }
    this.tweens.add({
      targets: layer,
      x: 0,
      alpha: 1,
      duration: 300,
      ease: 'Sine.out',
      onComplete: () => {
        this.turning = false;
      },
    });
    this.updateArrows();
    this.updateDots();
  }

  /** A horizontal swipe on the wall walks a page, like the arrows. */
  private onSwipe(pointer: Phaser.Input.Pointer): void {
    if (this.mode !== 'gallery') return;
    const dx = pointer.upX - pointer.downX;
    const dy = pointer.upY - pointer.downY;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    this.turn(dx < 0 ? 1 : -1);
  }

  /** Where Tato's mouth is on the wall (null when he is not there). */
  private catMouth(): Point | null {
    if (this.mode !== 'gallery' || !this.ready || !this.cat?.active) return null;
    const head = this.cat.headPosition;
    return { x: head.x + 22, y: head.y - 2 };
  }

  /** The gallery's show may start: the wall is built and at rest, nobody is touching it. */
  private galleryCalm(): boolean {
    return this.mode === 'gallery' && this.ready && !!this.cat?.active && !this.opening && !this.turning && !this.landing && !this.flyer && !this.fingerDown();
  }

  /**
   * Tato pretends there is a voice: he sings and flies and the frames sway, as they do for a real voice,
   * but nothing is noted and `sways` does not count it. A real voice that starts meanwhile is left alone.
   */
  private pretendVoice(on: boolean): void {
    if (this.mode !== 'gallery' || !this.cat?.active) return;
    if (!on && voice.speaking) return;
    this.cat.talk(on);
    this.sway(on, false);
  }

  /** While the child's voice lasts the frames sway, one after another. */
  private sway(on: boolean, real = true): void {
    this.frameViews.forEach((v, i) => {
      this.tweens.killTweensOf(v.container);
      const home = tiltOf(v.index);
      if (on) {
        this.tweens.add({ targets: v.container, angle: home + (i % 2 === 0 ? 3.5 : -3.5), duration: 260, yoyo: true, repeat: -1, delay: i * 50, ease: 'Sine.inOut' });
      } else {
        this.tweens.add({ targets: v.container, angle: home, scale: 1, alpha: 1, duration: 220 });
      }
    });
    if (on && real) this.sways++;
  }

  private dropFlyer(): void {
    if (this.flyer) this.dispose(this.flyer);
    this.flyer = null;
    if (this.textures.exists(FLY_KEY)) this.textures.remove(FLY_KEY);
  }

  /** The picture just hung flies from the middle of the screen to its frame; Tato is happy when it lands. */
  private fly(view: FrameView, key: string): void {
    const slot = slotOf(view.index);
    view.container.setAlpha(0);
    view.frame.disableInteractive();
    this.landing = true;
    const flying = this.flyer ?? this.add.image(CENTER_X, 560, key).setDisplaySize(900, 600).setDepth(DEPTH.fly);
    this.flyer = null;
    this.track(flying);
    this.tweens.add({
      targets: flying,
      x: slot.x,
      y: slot.y,
      displayWidth: SHOWN.width,
      displayHeight: SHOWN.height,
      angle: tiltOf(view.index),
      duration: 900,
      delay: 350,
      ease: 'Cubic.inOut',
      onComplete: () => {
        this.dispose(flying);
        if (this.textures.exists(FLY_KEY)) this.textures.remove(FLY_KEY);
        view.container.setAlpha(1).setScale(1.12);
        this.tweens.add({ targets: view.container, scale: 1, duration: 420, ease: 'Back.out' });
        view.frame.setInteractive({ useHandCursor: true });
        this.landing = false;
        this.sparks?.explode(16, slot.x, slot.y);
        sounds.found();
        vibrate([30, 40, 30]);
        this.cat?.pet();
      },
    });
  }

  // --- The sheet ---------------------------------------------------------------------

  /** Shows the sheet: a new one, or the drawing `id` with its picture as the base. */
  private enterSheet(base: ImageBitmap | undefined, id: string | null, fade: boolean): void {
    this.destroyGallery();
    this.ensureCalm();
    this.mode = 'sheet';
    this.ready = false;
    this.opening = false;
    this.hanging = false;
    this.quietMs = 0;
    this.retryAt = 0;
    this.piece = { id };
    if (fade) this.cameras.main.fadeIn(240, CREAM.r, CREAM.g, CREAM.b);
    this.sheet = new Sheet(this, { base, onHang: () => void this.hang() });
  }

  private fingerDown(): boolean {
    return this.input.manager.pointers.some((p) => p.isDown);
  }

  /** Saves a moment after the child stops: with the finger up and nothing new for SAVE_AFTER_MS. */
  private autosave(delta: number): void {
    const sheet = this.sheet;
    if (!sheet || this.hanging || !sheet.changed || this.fingerDown()) {
      this.quietMs = 0;
      return;
    }
    this.quietMs += delta;
    if (this.quietMs >= SAVE_AFTER_MS && performance.now() >= this.retryAt) {
      this.quietMs = 0;
      void this.save();
    }
  }

  /**
   * Starts saving what is on the sheet (if anything changed): a copy is taken at once, so the child can go
   * on drawing, and the pictures are written one save after another. Resolves when this save is written.
   */
  save(): Promise<void> {
    const sheet = this.sheet;
    if (!sheet || !sheet.changed) return this.saving ?? Promise.resolve();
    const copy = copyOf(sheet.canvas);
    sheet.markSaved();
    const piece = this.piece;
    const visit = this.visit;
    const job = tail.then(async () => {
      try {
        const { picture, thumb } = await encode(copy);
        // The id is read now, not when the save was asked for: an earlier save may have given it since.
        const info = await saveDrawing(picture, thumb, piece.id ?? undefined);
        if (info) {
          piece.id = info.id;
          visit.saves++;
        }
      } catch {
        // Not written: the change stays pending and is tried again a little later.
        if (this.sheet === sheet) {
          sheet.changed = true;
          this.retryAt = performance.now() + RETRY_AFTER_MS;
        }
      }
    });
    tail = job;
    this.saving = job;
    void job.then(() => {
      if (this.saving === job) this.saving = null;
    });
    return job;
  }

  /** The app goes to the background: it may never come back, so what is on the sheet is kept now. */
  private onHidden = (event: Event): void => {
    if (event.type === 'visibilitychange' && !document.hidden) return;
    if (this.mode !== 'sheet' || !this.sheet) return;
    this.sheet.settle();
    void this.save();
  };

  /**
   * The child hung the picture: it is saved and the gallery comes back with the picture flying to its frame.
   * (An untouched new sheet has nothing to hang: the gallery just comes back.)
   */
  async hang(): Promise<void> {
    const sheet = this.sheet;
    if (this.mode !== 'sheet' || !sheet || this.hanging) return;
    this.hanging = true;
    const token = this.token;
    sheet.settle();
    const something = this.piece.id !== null || sheet.changed;
    let key: string | null = null;
    if (something) {
      if (this.textures.exists(FLY_KEY)) this.textures.remove(FLY_KEY);
      this.textures.addCanvas(FLY_KEY, flyingCopy(sheet.canvas));
      key = FLY_KEY;
      // The picture lifts off the sheet at once: the child sees it was understood while it is saved.
      const flyer = this.add.image(CENTER_X, 560, FLY_KEY).setDisplaySize(900, 600).setDepth(DEPTH.fly).setAlpha(0);
      this.flyer = flyer;
      this.tweens.add({ targets: flyer, alpha: 1, displayWidth: 940, displayHeight: 627, duration: 220, ease: 'Back.out' });
      sounds.pop();
    }
    await this.save();
    if (token !== this.token) return;
    sheet.settle();
    await this.save();
    if (token !== this.token) return;
    sheet.destroy();
    this.sheet = null;
    if (something) session.note('rounds');
    const id = this.piece.id;
    this.piece = { id: null };
    this.hanging = false;
    await this.openGallery(id && key ? { id, key } : undefined);
  }

  // --- Leaving -----------------------------------------------------------------------

  private leave(): void {
    this.token++;
    this.unsubscribe.forEach((off) => off());
    this.unsubscribe = [];
    this.input.off(Phaser.Input.Events.POINTER_UP, this.onSwipe, this);
    document.removeEventListener('visibilitychange', this.onHidden);
    window.removeEventListener('pagehide', this.onHidden);
    // The sheet is saved even though the scene is going: the copy is taken now and the write finishes later.
    if (this.sheet) {
      this.sheet.settle();
      void this.save();
      this.sheet.destroy();
      this.sheet = null;
    }
    this.destroyGallery();
    this.dropFlyer();
    for (const key of this.thumbKeys) this.textures.remove(key);
    this.thumbKeys.clear();
    if (this.textures.exists(FLY_KEY)) this.textures.remove(FLY_KEY);
  }
}
