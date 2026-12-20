// The adult's screen of the child's drawings (D-56): see them, share them and
// delete them. The child can never delete one, so this is the only place where
// the wall is emptied, and the adult screens are behind the code (D-51).
//
// A gallery of thumbnails, newest first, in pages of twelve (big arrows, no
// scrolling to get wrong). Touching one shows it large with Share and Delete;
// Delete asks a second touch in place, then removes it. It is started like the
// other panel screens: this.scene.start('Drawings', { returnTo }).
//
// The thumbnails are textures made from the stored Blobs; they are removed when
// the scene shuts down so a screen visited often does not pile them up.

import * as Phaser from 'phaser';
import { MAX_DRAWINGS } from '../content/draw';
import { deleteDrawing, listDrawings, type StoredDrawing } from '../data/drawings';
import { drawingFileNames, shareDrawing } from '../data/share';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from '../game/colors';
import { frameCamera, plainBackground } from '../game/screen';
import { language, t } from '../i18n';
import { FONT } from './ui';

const MUTED = '#6b6257';

type Spot = { x: number; y: number };

/** Where things stand, in design pixels (everything inside x 160..1760, the 4:3 part of the screen). */
export const DRAWINGS = {
  back: { x: 1570, y: 100 },
  columns: 4,
  rows: 3,
  /** Centre of the first cell and the distance between cells. */
  first: { x: 360, y: 340 },
  pitch: { x: 400, y: 290 },
  cell: { width: 360, height: 280 },
  /** The small picture inside a cell (the stored thumbnails are 360×240). */
  thumb: { width: 330, height: 220 },
  pager: { prev: { x: 740, y: 1135 }, text: { x: 960, y: 1135 }, next: { x: 1180, y: 1135 }, size: { width: 150, height: 76 } },
  /** The large view: the picture on the left, the actions in a column on the right. */
  picture: { x: 700, y: 640, width: 1008, height: 672 },
  share: { x: 1520, y: 470 },
  remove: { x: 1520, y: 620 },
  all: { x: 1520, y: 770 },
  status: { x: 1520, y: 850 },
  action: { width: 380, height: 110 },
} as const;

/** How many drawings one page of the gallery holds. */
export const PER_PAGE = DRAWINGS.columns * DRAWINGS.rows;

/** A second touch on Delete counts only after this long (a quick double tap must not delete), and the question expires after EXPIRES. */
const CONFIRM_AFTER_MS = 500;
const CONFIRM_EXPIRES_MS = 6000;

interface Item extends StoredDrawing {
  name: string;
  thumbKey: string;
}

export class Drawings extends Phaser.Scene {
  private returnTo = 'House';
  /** The drawings, newest first (public for tests). */
  items: Item[] = [];
  /** True once the drawings have been read and their thumbnails are in (public for tests). */
  ready = false;
  /** The page of the gallery showing, from 0 (public for tests). */
  pageIndex = 0;
  /** The drawing shown large, or null for the gallery (public for tests). */
  selectedId: string | null = null;
  /** True while Delete is asking for its second touch (public for tests). */
  confirming = false;
  /** The last thing said under the buttons (public for tests). */
  statusText = '';

  private layer!: Phaser.GameObjects.Container;
  private alive = false;
  private textureKeys = new Set<string>();
  private confirmSince = 0;
  private confirmTimer?: Phaser.Time.TimerEvent;
  private armed: unknown = null;
  private deleteLabel?: Phaser.GameObjects.Text;
  private deleteBox?: Phaser.GameObjects.Rectangle;
  private statusLabel?: Phaser.GameObjects.Text;

  constructor() {
    super('Drawings');
  }

  init(data: { returnTo?: string }): void {
    this.returnTo = data.returnTo ?? 'House';
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    plainBackground(this, COLOR.cream);
    this.alive = true;
    this.items = [];
    this.ready = false;
    this.pageIndex = 0;
    this.selectedId = null;
    this.confirming = false;
    this.statusText = '';
    this.armed = null;
    this.textureKeys = new Set();

    const B = DRAWINGS.back;
    this.add.rectangle(B.x, B.y + 7, 380, 92, COLOR.shadow, SHADOW_ALPHA).setRounded(26);
    const back = this.add.rectangle(B.x, B.y, 380, 92, toNumber(P.ink)).setRounded(26).setName('button:back');
    this.tappable(back, () => this.scene.start('Panel', { returnTo: this.returnTo }));
    this.add.text(B.x, B.y, t('common.back'), { ...FONT, fontSize: '36px', fontStyle: 'bold', color: P.cream }).setOrigin(0.5);
    this.layer = this.add.container(0, 0);

    // Escape goes back one step; the arrows turn the pages.
    const keys = this.input.keyboard;
    const escape = (): void => (this.selectedId ? this.closeDetail() : void this.scene.start('Panel', { returnTo: this.returnTo }));
    const left = (): void => this.turn(-1);
    const right = (): void => this.turn(1);
    keys?.on('keydown-ESC', escape);
    keys?.on('keydown-LEFT', left);
    keys?.on('keydown-RIGHT', right);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keys?.off('keydown-ESC', escape);
      keys?.off('keydown-LEFT', left);
      keys?.off('keydown-RIGHT', right);
      this.cleanUp();
    });

    this.paint();
    void this.readWall();
  }

  // --- Public for tests ------------------------------------------------------------

  get pages(): number {
    return Math.max(1, Math.ceil(this.items.length / PER_PAGE));
  }

  /** The drawings of the page showing, newest first. */
  get shown(): Item[] {
    return this.items.slice(this.pageIndex * PER_PAGE, (this.pageIndex + 1) * PER_PAGE);
  }

  /** Where to touch the thumbnail of a drawing, in design coordinates (-1 when it is not on this page). */
  thumbPoint(id: string): Spot {
    const i = this.shown.findIndex((item) => item.id === id);
    return i < 0 ? { x: -1, y: -1 } : this.cellCentre(i);
  }

  sharePoint(): Spot {
    return { ...DRAWINGS.share };
  }

  deletePoint(): Spot {
    return { ...DRAWINGS.remove };
  }

  allPoint(): Spot {
    return { ...DRAWINGS.all };
  }

  nextPoint(): Spot {
    return { ...DRAWINGS.pager.next };
  }

  prevPoint(): Spot {
    return { ...DRAWINGS.pager.prev };
  }

  // --- Loading ---------------------------------------------------------------------

  private async readWall(): Promise<void> {
    let all: StoredDrawing[] = [];
    try {
      all = await listDrawings();
    } catch {
      // No storage (a private window, say): the wall looks empty, which is what the child sees too.
    }
    if (!this.alive) return;
    const names = drawingFileNames(all.map((d) => d.created));
    this.items = all.map((d, i) => ({ ...d, name: names[i]!, thumbKey: `drawing-thumb-${d.id}` })).reverse();
    await Promise.all(this.items.map((item) => this.makeTexture(item.thumbKey, item.thumb)));
    if (!this.alive) return;
    this.ready = true;
    this.paint();
  }

  /** Turns a stored picture into a texture. Resolves false when it cannot be decoded. */
  private makeTexture(key: string, blob: Blob): Promise<boolean> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const image = new Image();
      image.onload = () => {
        URL.revokeObjectURL(url);
        if (!this.alive) return resolve(false);
        if (this.textures.exists(key)) this.textures.remove(key);
        this.textures.addImage(key, image);
        this.textureKeys.add(key);
        resolve(true);
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(false);
      };
      image.src = url;
    });
  }

  private cleanUp(): void {
    this.alive = false;
    this.confirmTimer?.remove();
    this.textureKeys.forEach((key) => {
      if (this.textures.exists(key)) this.textures.remove(key);
    });
    this.textureKeys.clear();
  }

  // --- Painting --------------------------------------------------------------------

  private paint(): void {
    this.layer.removeAll(true);
    this.deleteLabel = this.deleteBox = this.statusLabel = undefined;
    const item = this.items.find((d) => d.id === this.selectedId);
    if (item) this.paintDetail(item);
    else this.paintGallery();
  }

  private label(x: number, y: number, content: string, size = 30, bold = false, color: string = P.ink): Phaser.GameObjects.Text {
    const text = this.add.text(x, y, content, { ...FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' }).setOrigin(0, 0.5);
    this.layer.add(text);
    return text;
  }

  private paintGallery(): void {
    this.label(160, 86, t('drawings.title'), 56, true);
    if (!this.ready) return;
    const total = this.items.length;
    const head = this.label(160, 140, t('panel.drawings.count', { n: total, total: MAX_DRAWINGS }), 28, true);
    // When the wall is full the one line that matters is that the child cannot start another.
    this.label(head.x + head.width + 24, 140, total >= MAX_DRAWINGS ? t('drawings.full') : `· ${t('drawings.subtitle')}`, 28, false, MUTED);

    if (total === 0) {
      this.layer.add(this.add.text(960, 600, t('drawings.empty'), { ...FONT, fontSize: '44px', color: MUTED }).setOrigin(0.5));
      return;
    }

    const date = new Intl.DateTimeFormat(language(), { dateStyle: 'medium', timeStyle: 'short' });
    this.shown.forEach((item, i) => {
      const at = this.cellCentre(i);
      const { cell, thumb } = DRAWINGS;
      const box = this.add.rectangle(at.x, at.y, cell.width, cell.height, COLOR.white).setRounded(22).setStrokeStyle(4, toNumber(P.wood)).setName(`drawing:${item.id}`);
      this.tappable(box, () => this.open(item.id));
      const picture = this.add.image(at.x, at.y - 22, item.thumbKey).setDisplaySize(thumb.width, thumb.height);
      const when = this.add.text(at.x, at.y + 112, date.format(item.created), { ...FONT, fontSize: '24px', color: MUTED }).setOrigin(0.5);
      this.layer.add([box, picture, when]);
    });

    if (this.pages > 1) {
      const pager = DRAWINGS.pager;
      this.arrow(pager.prev, '‹', 'prev', this.pageIndex > 0, () => this.turn(-1));
      this.arrow(pager.next, '›', 'next', this.pageIndex < this.pages - 1, () => this.turn(1));
      this.layer.add(this.add.text(pager.text.x, pager.text.y, t('drawings.page', { page: this.pageIndex + 1, pages: this.pages }), { ...FONT, fontSize: '32px', fontStyle: 'bold' }).setOrigin(0.5));
    }
  }

  private arrow(at: Spot, glyph: string, name: string, on: boolean, action: () => void): void {
    const { width, height } = DRAWINGS.pager.size;
    const box = this.add.rectangle(at.x, at.y, width, height, toNumber(P.blueLight), on ? 1 : 0.4).setRounded(20).setStrokeStyle(4, toNumber(P.blueLine), on ? 1 : 0.4).setName(`button:${name}`);
    if (on) this.tappable(box, action);
    const mark = this.add.text(at.x, at.y - 4, glyph, { ...FONT, fontSize: '56px', fontStyle: 'bold', color: on ? P.ink : MUTED }).setOrigin(0.5);
    this.layer.add([box, mark]);
  }

  private paintDetail(item: Item): void {
    const pic = DRAWINGS.picture;
    this.label(160, 86, t('drawings.title'), 56, true);
    this.label(160, 140, t('drawings.subtitle'), 28, false, MUTED);
    const date = new Intl.DateTimeFormat(language(), { dateStyle: 'long', timeStyle: 'short' });
    this.label(pic.x - pic.width / 2 - 12, 256, date.format(item.created), 30, true);
    const frame = this.add.rectangle(pic.x, pic.y + 20, pic.width + 24, pic.height + 24, COLOR.white).setRounded(20).setStrokeStyle(4, toNumber(P.wood));
    // The small picture shows at once; the whole sheet takes its place when it has been decoded.
    const image = this.add.image(pic.x, pic.y + 20, item.thumbKey).setDisplaySize(pic.width, pic.height);
    this.layer.add([frame, image]);
    const fullKey = `drawing-full-${item.id}`;
    void this.makeTexture(fullKey, item.picture).then((ok) => {
      if (ok && this.alive && this.selectedId === item.id && image.active) image.setTexture(fullKey).setDisplaySize(pic.width, pic.height);
    });

    const { width, height } = DRAWINGS.action;
    // Share acts on the lift of the finger, with the picture already in memory (see tappable and shareDrawing).
    this.action(DRAWINGS.share, width, height, t('drawings.share'), 'share', toNumber(P.blueLight), P.ink, () => this.share(item));
    const remove = this.action(DRAWINGS.remove, width, height, t('drawings.delete'), 'delete', toNumber(P.blueLight), P.ink, () => this.askDelete(item));
    this.deleteBox = remove.box;
    this.deleteLabel = remove.text;
    this.action(DRAWINGS.all, width, 84, t('drawings.all'), 'all', COLOR.white, P.ink, () => this.closeDetail());
    this.statusLabel = this.add.text(DRAWINGS.status.x, DRAWINGS.status.y, this.statusText, { ...FONT, fontSize: '26px', color: MUTED, align: 'center', wordWrap: { width: width + 40 } }).setOrigin(0.5, 0);
    this.layer.add(this.statusLabel);
    this.showConfirm();
  }

  private action(at: Spot, width: number, height: number, label: string, name: string, fill: number, color: string, run: () => void): { box: Phaser.GameObjects.Rectangle; text: Phaser.GameObjects.Text } {
    const shadow = this.add.rectangle(at.x, at.y + 7, width, height, COLOR.shadow, SHADOW_ALPHA).setRounded(26);
    const box = this.add.rectangle(at.x, at.y, width, height, fill).setRounded(26).setStrokeStyle(5, toNumber(P.ink)).setName(`button:${name}`);
    const text = this.add.text(at.x, at.y, label, { ...FONT, fontSize: '34px', fontStyle: 'bold', color, align: 'center', wordWrap: { width: width - 30 } }).setOrigin(0.5);
    this.tappable(box, () => {
      this.tweens.add({ targets: box, alpha: 0.6, duration: 80, yoyo: true });
      run();
    });
    this.layer.add([shadow, box, text]);
    return { box, text };
  }

  private cellCentre(i: number): Spot {
    const { first, pitch, columns } = DRAWINGS;
    return { x: first.x + (i % columns) * pitch.x, y: first.y + Math.floor(i / columns) * pitch.y };
  }

  // --- Doing things ----------------------------------------------------------------

  /**
   * A button that acts when the finger lifts, but only if it also went down on it
   * in this scene: the lift that ends the touch which opened the screen, or a drawing
   * (and so a button under it), must not press anything.
   *
   * Acting on the lift also matters to sharing: a touch counts as a user gesture for
   * the system's share sheet when it ends (`touchend`; for a mouse, from `mousedown`).
   * Phaser 4 handles `touchend` / `mouseup` synchronously inside the browser's event
   * (InputManager.onTouchEnd -> InputPlugin.processUpEvents), it does not queue them
   * for the next frame, so the handler still has the gesture and a real DOM listener
   * is not needed. The e2e test checks `navigator.userActivation.isActive` inside a
   * stubbed `navigator.share` to keep it so.
   */
  private tappable(box: Phaser.GameObjects.Rectangle, action: () => void): void {
    box.setInteractive({ useHandCursor: true });
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.armed = box;
    });
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (this.armed !== box) return;
      this.armed = null;
      action();
    });
  }

  private open(id: string): void {
    this.selectedId = id;
    this.statusText = '';
    this.resetConfirm();
    this.paint();
  }

  private closeDetail(): void {
    this.selectedId = null;
    this.resetConfirm();
    this.paint();
  }

  private turn(by: number): void {
    if (this.selectedId || !this.ready) return;
    const next = Phaser.Math.Clamp(this.pageIndex + by, 0, this.pages - 1);
    if (next === this.pageIndex) return;
    this.pageIndex = next;
    this.paint();
  }

  private share(item: Item): void {
    this.resetConfirm();
    this.showConfirm();
    // No `await` before this call: the Blob is already in memory.
    void shareDrawing(item.picture, item.name).then((result) => {
      if (!this.alive || this.selectedId !== item.id) return;
      this.statusText = result === 'shared' ? t('drawings.shared') : result === 'downloaded' ? t('drawings.downloaded', { name: item.name }) : '';
      this.statusLabel?.setText(this.statusText);
    });
  }

  private askDelete(item: Item): void {
    if (!this.confirming) {
      this.confirming = true;
      this.confirmSince = this.time.now;
      this.statusText = '';
      this.statusLabel?.setText('');
      this.confirmTimer?.remove();
      this.confirmTimer = this.time.delayedCall(CONFIRM_EXPIRES_MS, () => {
        this.resetConfirm();
        this.showConfirm();
      });
      this.showConfirm();
      return;
    }
    // A quick second tap is still the first one: the adult has not read the question yet.
    if (this.time.now - this.confirmSince < CONFIRM_AFTER_MS) return;
    void this.remove(item);
  }

  private resetConfirm(): void {
    this.confirming = false;
    this.confirmTimer?.remove();
    this.confirmTimer = undefined;
  }

  /** The Delete button says what the next touch does. */
  private showConfirm(): void {
    if (!this.deleteBox?.active || !this.deleteLabel?.active) return;
    this.deleteBox.setFillStyle(this.confirming ? toNumber(P.ink) : toNumber(P.blueLight));
    this.deleteLabel.setText(this.confirming ? t('drawings.delete.confirm') : t('drawings.delete')).setColor(this.confirming ? P.cream : P.ink);
  }

  private async remove(item: Item): Promise<void> {
    this.resetConfirm();
    try {
      await deleteDrawing(item.id);
    } catch {
      this.showConfirm();
      return;
    }
    if (!this.alive) return;
    this.items = this.items.filter((d) => d.id !== item.id);
    // The names follow the order they were drawn in, so the ones of that day move up.
    const names = drawingFileNames(this.items.map((d) => d.created).reverse()).reverse();
    this.items.forEach((d, i) => (d.name = names[i]!));
    this.selectedId = null;
    this.statusText = '';
    this.pageIndex = Math.min(this.pageIndex, this.pages - 1);
    this.paint();
    for (const key of [item.thumbKey, `drawing-full-${item.id}`]) {
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textureKeys.delete(key);
    }
  }
}
