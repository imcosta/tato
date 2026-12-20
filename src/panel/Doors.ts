// The adult screen that decides which doors the house shows and in which order
// (D-39). One row per game of the registry: its small icon, its name, how much
// it was played, a switch and up / down arrows. Enabled doors come first, in
// hallway order; the hidden ones follow, in registry order. Every change is
// saved at once. The texts follow the language of the game (src/i18n).

import * as Phaser from 'phaser';
import { doorFrame } from '../art/house';
import { canDisable, disableDoor, doorRows, doorUsage, enableDoor, moveDoor, usageText, wrappedDoors, type DoorRow } from '../content/doors';
import { gameName } from '../content/names';
import { readLog } from '../data/log';
import { readSettings, saveSettings } from '../data/settings';
import { COLOR, PALETTE as P, SHADOW_ALPHA, lighter, outlineOf, toNumber } from '../game/colors';
import { hasText, t, type TextKey } from '../i18n';
import { MINIGAMES, miniGame } from '../game/minigames';
import { CENTER_X, frameCamera, plainBackground } from '../game/screen';
import { FONT, button, text } from './ui';

/** Where the controls of a row stand: everything stays inside x 160..1760 (the 4:3 part of the screen). */
export const ROW_X = { frame: 232, name: 310, usage: 790, gift: 1135, switch: 1340, up: 1530, down: 1640 } as const;
const SWITCH = { width: 150, height: 64 } as const;
const ARROW = { width: 92, height: 72 } as const;
/** The rows start here and may take up to ROWS_HEIGHT; the note and the back button are below. */
const ROWS_TOP = 190;
const ROWS_HEIGHT = 790;
const MAX_PITCH = 112;
/** Extra space between the enabled doors and the hidden ones. */
const GROUP_GAP = 26;
const NOTE_Y = 1010;
/** The line under a name, "With the voice: ..." (D-57): small and muted, and never wider than the name column. */
const VOICE_LINE = { size: 22, color: '#6b6257', maxWidth: 470 } as const;

export class Doors extends Phaser.Scene {
  private returnTo = 'House';
  /** Everything of the rows, rebuilt after each change. */
  private rowsLayer!: Phaser.GameObjects.Container;
  private note!: Phaser.GameObjects.Text;
  private positions = new Map<string, number>();
  private enabledKeys: string[] = [];

  constructor() {
    super('Doors');
  }

  init(data: { returnTo?: string }): void {
    this.returnTo = data.returnTo ?? 'House';
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    plainBackground(this, COLOR.cream);
    text(this, CENTER_X, 80, t('doors.title'), 60).setFontStyle('bold');
    this.rowsLayer = this.add.container(0, 0);
    this.note = text(this, CENTER_X, NOTE_Y, '', 34);
    button(this, CENTER_X, 1108, t('common.back'), () => this.scene.start('Panel', { returnTo: this.returnTo }), 460, 120);
    this.paint();
  }

  /** The keys in the order the rows stand, top to bottom (public for tests). */
  get rowKeys(): string[] {
    return [...this.positions.keys()];
  }

  /** The enabled doors, in hallway order (public for tests). */
  get enabled(): string[] {
    return [...this.enabledKeys];
  }

  /** Where to touch the switch of a game, in design coordinates (public for tests). */
  switchPoint(key: string): { x: number; y: number } {
    return { x: ROW_X.switch, y: this.positions.get(key) ?? -1 };
  }

  /** Where to touch the "up" arrow of a game (public for tests). */
  upPoint(key: string): { x: number; y: number } {
    return { x: ROW_X.up, y: this.positions.get(key) ?? -1 };
  }

  /** Where to touch the "down" arrow of a game (public for tests). */
  downPoint(key: string): { x: number; y: number } {
    return { x: ROW_X.down, y: this.positions.get(key) ?? -1 };
  }

  /** The "With the voice: ..." line of a game and how wide it is drawn, or null (public for tests). */
  voiceLine(key: string): { text: string; width: number } | null {
    const line = this.rowsLayer.getByName(`voice:${key}`) as Phaser.GameObjects.Text | null;
    return line ? { text: line.text, width: line.displayWidth } : null;
  }

  /** The note under the rows (public for tests). */
  get noteText(): string {
    return this.note.text;
  }

  private known(): string[] {
    return MINIGAMES.map((g) => g.key);
  }

  private change(doors: string[], message = ''): void {
    saveSettings({ doors });
    this.paint();
    this.note.setText(message);
  }

  private toggle(key: string, enabled: boolean): void {
    const doors = readSettings().doors;
    if (!enabled) {
      this.change(enableDoor(doors, key, this.known()));
    } else if (canDisable(doors, key, this.known())) {
      this.change(disableDoor(doors, key, this.known()));
    } else {
      this.change(doors, t('doors.keepOne'));
    }
  }

  /** Redraws every row from the saved settings. */
  private paint(): void {
    this.rowsLayer.removeAll(true);
    this.positions.clear();
    const settings = readSettings();
    const rows = doorRows(settings.doors, this.known());
    this.enabledKeys = rows.filter((r) => r.enabled).map((r) => r.key);
    const gifts = wrappedDoors(settings.doors, settings.openedDoors, this.known());
    const log = readLog();

    const gap = this.enabledKeys.length > 0 && this.enabledKeys.length < rows.length ? GROUP_GAP : 0;
    const pitch = Math.min(MAX_PITCH, Math.floor((ROWS_HEIGHT - gap) / Math.max(1, rows.length)));
    let y = ROWS_TOP + pitch / 2;
    rows.forEach((row, i) => {
      if (gap && !row.enabled && rows[i - 1]?.enabled) y += gap;
      this.positions.set(row.key, y);
      const usage = doorUsage(log, row.key);
      this.drawRow(row, y, pitch, i, gifts.includes(row.key), usageText(usage), usage.ms > 0 || usage.vocalizations > 0);
      y += pitch;
    });
  }

  private drawRow(row: DoorRow, y: number, pitch: number, index: number, gift: boolean, usage: string, played: boolean): void {
    const game = miniGame(row.key);
    const layer = this.rowsLayer;
    const h = pitch - 6;
    const dim = row.enabled ? 1 : 0.55;

    // A soft band for the row, a little warmer for the enabled ones.
    const band = this.add
      .rectangle(960, y, 1600, h, toNumber(row.enabled ? P.wall : P.path), row.enabled ? 0.7 : 0.45)
      .setRounded(Math.min(30, h / 2))
      .setName(`row:${row.key}`);
    layer.add(band);

    // The door's icon in a small frame of the door's own tone.
    if (game) {
      const size = Math.min(76, h - 6);
      const frameColor = doorFrame(P[game.doorColor]);
      const frame = this.add.rectangle(ROW_X.frame, y, size, size, toNumber(frameColor)).setRounded(18).setAlpha(dim);
      frame.setStrokeStyle(4, toNumber(outlineOf(frameColor)));
      const icon = this.add.image(ROW_X.frame, y, game.icon);
      game.hooks?.decorateIcon?.(icon);
      icon.setScale((size - 10) / Math.max(icon.width, icon.height)).setAlpha(dim);
      layer.add([frame, icon]);
    }

    // The name, and under it what the voice does in this game, if the game says it (D-57). One short line, so
    // the usage ("12 min · voz 3") stays where it was, on the row's middle.
    const voiceText = hasText(`voice.${row.key}`) ? t('voice.with', { what: t(`voice.${row.key}` as TextKey) }) : '';
    const name = this.add
      .text(ROW_X.name, voiceText ? y - 12 : y, gameName(row.key), { ...FONT, fontSize: voiceText ? '36px' : '40px', fontStyle: 'bold' })
      .setOrigin(0, 0.5)
      .setAlpha(dim)
      .setName(`name:${row.key}`);
    const used = this.add
      .text(ROW_X.usage, y, usage, { ...FONT, fontSize: '32px', color: played ? P.ink : P.slate })
      .setOrigin(0, 0.5)
      .setAlpha(row.enabled ? 1 : 0.7);
    if (voiceText) {
      const line = this.add
        .text(ROW_X.name, y + 19, voiceText, { ...FONT, fontSize: `${VOICE_LINE.size}px`, color: VOICE_LINE.color })
        .setOrigin(0, 0.5)
        .setAlpha(dim)
        .setName(`voice:${row.key}`);
      // A long line in the other language shrinks a little instead of running into the usage.
      if (line.width > VOICE_LINE.maxWidth) line.setScale(VOICE_LINE.maxWidth / line.width);
      layer.add(line);
    }
    layer.add([name, used]);

    if (gift) layer.add(this.giftTag(ROW_X.gift, y));
    layer.add(this.switchControl(row, y));
    if (row.enabled) {
      const last = this.enabledKeys.length - 1;
      layer.add(this.arrowControl(row.key, ROW_X.up, y, -1, index > 0));
      layer.add(this.arrowControl(row.key, ROW_X.down, y, 1, index < last));
    }
  }

  /** The small "gift" hint: this door will show wrapped in the house. */
  private giftTag(x: number, y: number): Phaser.GameObjects.Container {
    const fill = lighter(P.star, 0.55);
    const box = this.add.rectangle(0, 0, 150, 52, toNumber(fill)).setRounded(26).setStrokeStyle(4, toNumber(outlineOf(fill)));
    const label = this.add.text(0, 0, t('doors.gift'), { ...FONT, fontSize: '30px', fontStyle: 'bold' }).setOrigin(0.5);
    return this.add.container(x, y, [box, label]).setName('gift-tag');
  }

  /** A visible / hidden switch: a pill with a knob, green and to the right when the door shows. */
  private switchControl(row: DoorRow, y: number): Phaser.GameObjects.Container {
    const on = row.enabled;
    const track = on ? P.sage : P.woodDark;
    const { width, height } = SWITCH;
    const shadow = this.add.rectangle(0, 6, width, height, COLOR.shadow, SHADOW_ALPHA).setRounded(height / 2);
    const body = this.add.rectangle(0, 0, width, height, toNumber(track)).setRounded(height / 2).setStrokeStyle(5, toNumber(outlineOf(track)));
    const knob = this.add.circle(on ? width / 2 - height / 2 : -width / 2 + height / 2, 0, height / 2 - 9, toNumber(P.cream));
    knob.setStrokeStyle(4, toNumber(outlineOf(P.cream)));
    const container = this.add.container(ROW_X.switch, y, [shadow, body, knob]).setName(`switch:${row.key}`);
    container.setSize(width, height);
    // A container's hit area is measured from its corner; the touch area is a little bigger than the pill.
    container.setInteractive(new Phaser.Geom.Rectangle(-20, -26, width + 40, height + 52), Phaser.Geom.Rectangle.Contains);
    container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.toggle(row.key, on));
    return container;
  }

  /** An up (-1) or down (1) arrow that swaps the door with its neighbour. Faded and inert at the ends. */
  private arrowControl(key: string, x: number, y: number, step: -1 | 1, active: boolean): Phaser.GameObjects.Container {
    const { width, height } = ARROW;
    const fill = P.blueLight;
    const shadow = this.add.rectangle(0, 6, width, height, COLOR.shadow, SHADOW_ALPHA).setRounded(24);
    const body = this.add.rectangle(0, 0, width, height, toNumber(fill)).setRounded(24).setStrokeStyle(5, toNumber(outlineOf(fill)));
    const tip = step < 0 ? ([0, 22, 15, 0, 30, 22] as const) : ([0, 0, 15, 22, 30, 0] as const);
    const triangle = this.add.triangle(0, 0, ...tip, toNumber(P.blue)).setStrokeStyle(8, toNumber(P.blue));
    const container = this.add.container(x, y, [shadow, body, triangle]).setName(`${step < 0 ? 'up' : 'down'}:${key}`);
    container.setSize(width, height).setAlpha(active ? 1 : 0.28);
    if (active) {
      container.setInteractive(new Phaser.Geom.Rectangle(-14, -14, width + 28, height + 28), Phaser.Geom.Rectangle.Contains);
      container.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.change(moveDoor(readSettings().doors, key, step, this.known())));
    }
    return container;
  }
}
