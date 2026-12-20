// Adult panel, in four cards so each thing has its place (the first version
// mixed everything in two columns):
//   Games: maze and memory level, how much a slip costs, the doors screen.
//   Session: how long it lasts, start again, say goodbye now.
//   Microphone: on or off, sensitivity, the test screen.
//   Records: the voice usage log and the screen that shows it by game.
// Choices with few values are shown whole (one touch sets them); only numbers
// use − and +. The texts follow the language of the game (src/i18n), which is
// chosen here too, at the top: choosing redraws the panel.

import * as Phaser from 'phaser';
import { voice } from '../audio/voice';
import { houseDoors, MINIGAMES } from '../game/minigames';
import { SETBACKS, saveSettings, readSettings } from '../data/settings';
import { countDrawings } from '../data/drawings';
import { MAX_DRAWINGS } from '../content/draw';
import { readLog } from '../data/log';
import { levelOf } from '../data/progress';
import { updates } from '../data/update';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from '../game/colors';
import { frameCamera, plainBackground } from '../game/screen';
import { githubMark } from '../art/panel';
import { loadSheets } from '../art/svg';
import { LANGUAGES, LANGUAGE_NAMES, decimal, language, setLanguage, t, tn, type Language, type TextKey } from '../i18n';
import { session } from '../game/session';
import { CARD, CHOICE, ROWS, SPOTS } from './layout';
import { FONT, text } from './ui';

/** Where the source of the game is published. */
const REPOSITORY_URL = 'https://github.com/imcosta/tato';
const MUTED = '#6b6257';
const CARD_FILL = '#fffaf1';
const PAD = 36;
/** Height of a link row: 68 so that the Games card holds two (Drawings and Doors) under its level. */
const LINK_HEIGHT = 68;


type Spot = { x: number; y: number };

export class Panel extends Phaser.Scene {
  private returnTo = 'House';
  /** What repaints each control after a change. */
  private painters: Array<() => void> = [];

  constructor() {
    super('Panel');
  }

  init(data: { returnTo?: string }): void {
    this.returnTo = data.returnTo ?? 'House';
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    this.painters = [];
    plainBackground(this, COLOR.cream);

    this.label(CARD.left, 86, t('panel.title'), 56, true);
    const subtitle = this.label(CARD.left, 140, `${t('panel.subtitle')}  ·  `, 28, false, MUTED);
    // The game is open source: the adult can go and see how it is made (a new tab; nothing is sent).
    const mark = { x: subtitle.x + subtitle.width + 15, size: 30 };
    void loadSheets(this.textures, githubMark(MUTED)).then(() => {
      if (this.scene.isActive()) this.add.image(mark.x, 140, 'panel-github').setDisplaySize(mark.size, mark.size);
    });
    const source = this.label(mark.x + mark.size / 2 + 10, 140, t('panel.openSource'), 28, false, MUTED).setName('button:source');
    this.add.rectangle(source.x, source.y + 18, source.width, 2, toNumber(MUTED)).setOrigin(0, 0.5);
    this.add
      .zone((mark.x - mark.size / 2 + source.x + source.width) / 2, source.y, source.x + source.width - mark.x + mark.size / 2 + 60, 60)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => window.open(REPOSITORY_URL, '_blank', 'noopener'));
    this.solidButton(SPOTS.back, 380, 92, t('panel.backToGame'), () => this.scene.start(this.returnTo));

    // The language: both names are always written in their own language, so an adult finds theirs.
    this.choice(SPOTS.language, LANGUAGES.map((l) => LANGUAGE_NAMES[l]), () => LANGUAGES.indexOf(language()), (i) => this.changeLanguage(LANGUAGES[i]!));

    // --- Games ---
    const games = this.card(CARD.left, CARD.top, t('panel.games'), P.hill, (g, x, y) => {
      g.strokeRoundedRect(x - 11, y - 16, 22, 32, 3);
      g.fillCircle(x + 5, y + 2, 2.5);
    });
    this.label(games.x, games.y + ROWS[0] - 14, t('panel.setbacks'));
    this.label(games.x, games.y + ROWS[0] + 22, t('panel.setbacks.hint'), 24, false, MUTED);
    // The level of the maze and of the memory game follows the child by itself (src/content/progress.ts): shown, not set.
    this.label(games.x, games.y + ROWS[1] - 12, t('panel.level'));
    this.label(games.x, games.y + ROWS[1] + 22, t('panel.level.hint'), 24, false, MUTED);
    const right = games.x + CARD.width - PAD * 2;
    this.label(right, games.y + ROWS[1] - 12, t('panel.level.maze', { level: t(`panel.level.${levelOf('Maze')}` as TextKey) }), 26).setOrigin(1, 0.5).setName('level:Maze');
    this.label(right, games.y + ROWS[1] + 22, t('panel.level.memory', { level: t(`panel.level.${levelOf('Memory')}` as TextKey) }), 26).setOrigin(1, 0.5).setName('level:Memory');
    this.choice(SPOTS.setbacks, SETBACKS.map((name) => t(`panel.setbacks.${name}`)), () => SETBACKS.indexOf(readSettings().setbacks), (i) => this.change({ setbacks: SETBACKS[i]! }));
    const drawings = this.link(SPOTS.drawings, t('panel.drawings'), '', () => this.scene.start('Drawings', { returnTo: this.returnTo }));
    // The count comes from IndexedDB, so it arrives a moment later. Without storage the link just has no count.
    void countDrawings().then(
      (n) => {
        if (this.scene.isActive() && drawings.active) drawings.setText(`· ${t('panel.drawings.count', { n, total: MAX_DRAWINGS })}`);
      },
      () => undefined,
    );
    this.link(SPOTS.doors, t('panel.doors'), t('panel.doors.shown', { n: houseDoors().length, total: MINIGAMES.length }), () => this.scene.start('Doors', { returnTo: this.returnTo }));

    // --- Session ---
    const play = this.card(CARD.right, CARD.top, t('panel.session'), P.sun, (g, x, y) => {
      g.strokeCircle(x, y, 15);
      g.lineBetween(x, y - 8, x, y);
      g.lineBetween(x, y, x + 6, y + 4);
    });
    this.label(play.x, play.y + ROWS[0] - 14, t('panel.length'));
    this.label(play.x, play.y + ROWS[0] + 22, t('panel.length.hint'), 24, false, MUTED);
    this.stepper(
      SPOTS.minutes,
      () => (readSettings().minutes === 0 ? t('common.noLimit') : t('common.minutes', { n: readSettings().minutes })),
      () => this.change({ minutes: readSettings().minutes <= 5 ? 0 : readSettings().minutes - 5 }),
      () => this.change({ minutes: readSettings().minutes === 0 ? 5 : readSettings().minutes + 5 }),
    );
    this.outlineButton(SPOTS.playAgain, 348, 76, t('panel.startOver'), () => {
      session.end();
      this.scene.start('House');
    });
    this.outlineButton(SPOTS.farewell, 348, 76, t('panel.sayGoodbye'), () => this.scene.start('Farewell'));

    // --- Microphone ---
    const mic = this.card(CARD.left, CARD.bottom, t('panel.microphone'), P.blueLight, (g, x, y) => {
      g.strokeRoundedRect(x - 6, y - 17, 12, 22, 6);
      g.beginPath();
      g.arc(x, y - 2, 13, 0, Math.PI, false);
      g.strokePath();
      g.lineBetween(x, y + 11, x, y + 17);
    });
    this.label(mic.x, mic.y + ROWS[0] - 14, t('panel.listen'));
    this.label(mic.x, mic.y + ROWS[0] + 22, t('panel.listen.hint'), 24, false, MUTED);
    this.toggle('microphone', SPOTS.microphone, () => readSettings().microphone !== 'off', (on) => {
      saveSettings({ microphone: on ? 'on' : 'off' });
      if (on) void voice.start();
      else voice.stop();
      this.repaint();
    });
    this.label(mic.x, mic.y + ROWS[1], t('panel.sensitivity'));
    this.stepper(
      SPOTS.sensitivity,
      () => decimal(readSettings().sensitivity),
      () => this.change({ sensitivity: readSettings().sensitivity - 0.1 }),
      () => this.change({ sensitivity: readSettings().sensitivity + 0.1 }),
    );
    // D-57: the sentence that tells what the voice does in a game; the show itself (Tato, the yellow waves) stays.
    this.label(mic.x, mic.y + ROWS[2] - 14, t('panel.voicePhrase'));
    this.label(mic.x, mic.y + ROWS[2] + 22, t('panel.voicePhrase.hint'), 24, false, MUTED);
    this.toggle('voicePhrase', SPOTS.voicePhrase, () => readSettings().voicePhrase, (on) => this.change({ voicePhrase: on }));
    this.link(SPOTS.diagnostics, t('panel.testMicrophone'), '', () => this.scene.start('Diagnostics', { returnTo: this.returnTo }));

    // --- Records ---
    const log = this.card(CARD.right, CARD.bottom, t('panel.records'), P.earInside, (g, x, y) => {
      for (const dy of [-10, 0, 10]) {
        g.fillCircle(x - 13, y + dy, 2.5);
        g.lineBetween(x - 6, y + dy, x + 15, y + dy);
      }
    });
    const columns = [log.x, log.x + 330, log.x + 500];
    [t('panel.records.session'), t('panel.records.played'), t('panel.records.voice')].forEach((title, i) => this.label(columns[i]!, log.y + 112, title, 22, true, MUTED));
    const records = readLog().slice(-4).reverse();
    if (records.length === 0) this.label(log.x, log.y + 190, t('panel.records.none'), 30, false, MUTED);
    records.forEach((s, i) => {
      const y = log.y + 158 + i * 50;
      this.add.rectangle(log.x, y - 25, CARD.width - PAD * 2, 2, toNumber('#efe2cb')).setOrigin(0, 0.5);
      const times = tn('panel.records.times', s.vocalizations);
      [s.start.slice(5, 16).replace('T', ' · '), t('common.minutes', { n: (s.durationMs / 60000).toFixed(0) }), times].forEach((cell, c) => this.label(columns[c]!, y, cell, 28));
    });
    this.link(SPOTS.records, t('panel.records.byGame'), '', () => this.scene.start('Records', { returnTo: this.returnTo }));

    const code = text(this, SPOTS.passcode.x, SPOTS.passcode.y, t('panel.changeCode'), 28).setName('button:passcode');
    this.add.rectangle(code.x, code.y + 20, code.width, 3, toNumber(P.ink));
    this.add
      .zone(code.x, code.y, code.width + 80, 70)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.scene.start('Passcode', { returnTo: this.returnTo, change: true }));

    // The version, and a way for the adult to bring a new one right now (src/data/update.ts).
    const version = this.label(SPOTS.version.x, SPOTS.version.y, t('panel.version', { version: updates.label }), 24, false, MUTED).setOrigin(0.5).setName('version');
    const update = text(this, SPOTS.update.x, SPOTS.update.y, t('panel.checkUpdate'), 28).setName('button:update');
    this.add.rectangle(update.x, update.y + 20, update.width, 3, toNumber(P.ink));
    let looking = false;
    this.add
      .zone(update.x, update.y, update.width + 80, 70)
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        if (looking) return;
        looking = true;
        version.setText(t('panel.checking'));
        void updates.checkNow().then((result) => {
          looking = false;
          if (!this.scene.isActive()) return;
          version.setText(result === 'updating' ? t('panel.updating') : result === 'offline' ? t('panel.offline') : t('panel.upToDate', { version: updates.label }));
        });
      });

    this.repaint();
  }

  // --- Pieces ---------------------------------------------------------------------

  /** Left-aligned text. */
  private label(x: number, y: number, content: string, size = 32, bold = false, color: string = P.ink): Phaser.GameObjects.Text {
    return this.add.text(x, y, content, { ...FONT, fontSize: `${size}px`, color, fontStyle: bold || size === 32 ? 'bold' : 'normal' }).setOrigin(0, 0.5);
  }

  /** A card with a coloured chip, a drawn glyph and a title. Returns where its content starts. */
  private card(x: number, y: number, title: string, chip: string, glyph: (g: Phaser.GameObjects.Graphics, x: number, y: number) => void): Spot {
    this.add.rectangle(x, y + 8, CARD.width, CARD.height, toNumber(P.woodDark), 0.28).setOrigin(0).setRounded(32);
    this.add.rectangle(x, y, CARD.width, CARD.height, toNumber(CARD_FILL)).setOrigin(0).setRounded(32).setStrokeStyle(4, toNumber(P.wood));
    const cx = x + PAD + 30;
    const cy = y + 58;
    this.add.rectangle(cx, cy, 60, 60, toNumber(chip)).setRounded(18);
    const g = this.add.graphics();
    g.lineStyle(4, toNumber(P.ink), 1);
    g.fillStyle(toNumber(P.ink), 1);
    glyph(g, cx, cy);
    this.label(cx + 48, cy, title, 38, true);
    return { x: x + PAD, y };
  }

  private press(box: Phaser.GameObjects.Rectangle, name: string, action: () => void): void {
    box.setInteractive({ useHandCursor: true }).setName(`button:${name}`);
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.tweens.add({ targets: box, alpha: 0.6, duration: 80, yoyo: true });
      action();
    });
  }

  /** The one dark button: the way back to the game. */
  private solidButton(at: Spot, width: number, height: number, label: string, action: () => void): void {
    this.add.rectangle(at.x, at.y + 7, width, height, COLOR.shadow, SHADOW_ALPHA).setRounded(26);
    this.press(this.add.rectangle(at.x, at.y, width, height, toNumber(P.ink)).setRounded(26), label, action);
    this.add.text(at.x, at.y, label, { ...FONT, fontSize: '36px', fontStyle: 'bold', color: P.cream }).setOrigin(0.5);
  }

  private outlineButton(at: Spot, width: number, height: number, label: string, action: () => void): void {
    this.press(this.add.rectangle(at.x, at.y, width, height, COLOR.white).setRounded(20).setStrokeStyle(4, toNumber(P.ink)), label, action);
    this.add.text(at.x, at.y, label, { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(0.5);
  }

  /** A wide pale-blue row that opens another screen (or does something), with a › at the end. */
  private link(at: Spot, label: string, detail: string, action: () => void): Phaser.GameObjects.Text {
    const width = CARD.width - PAD * 2;
    const box = this.add.rectangle(at.x, at.y, width, LINK_HEIGHT, toNumber(P.blueLight)).setRounded(20).setStrokeStyle(4, toNumber(P.blueLine));
    this.press(box, label, action);
    const title = this.add.text(at.x - width / 2 + 26, at.y, label, { ...FONT, fontSize: '30px', fontStyle: 'bold' }).setOrigin(0, 0.5);
    // The detail may be filled in later (the count of drawings), so it always exists.
    const more = this.add.text(title.x + title.width + 16, at.y, detail ? `· ${detail}` : '', { ...FONT, fontSize: '24px' }).setOrigin(0, 0.5);
    this.add.text(at.x + width / 2 - 30, at.y - 3, '›', { ...FONT, fontSize: '44px', fontStyle: 'bold' }).setOrigin(0.5);
    return more;
  }

  /** A choice shown whole: the chosen option is dark, the others white. One touch sets it. */
  private choice(spots: readonly Spot[], options: string[], chosen: () => number, pick: (index: number) => void): void {
    const boxes = options.map((option, i) => {
      const at = spots[i]!;
      const box = this.add.rectangle(at.x, at.y, CHOICE.width - 8, CHOICE.height, COLOR.white).setRounded(18).setStrokeStyle(4, toNumber(P.ink));
      this.press(box, option, () => pick(i));
      const word = this.add.text(at.x, at.y, option, { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(0.5);
      return { box, word };
    });
    this.painters.push(() =>
      boxes.forEach(({ box, word }, i) => {
        const on = i === chosen();
        box.setFillStyle(on ? toNumber(P.ink) : COLOR.white);
        word.setColor(on ? P.cream : P.ink);
      }),
    );
  }

  private stepper(spots: { minus: Spot; value: Spot; plus: Spot }, value: () => string, minus: () => void, plus: () => void): void {
    for (const [at, sign, action] of [[spots.minus, '−', minus], [spots.plus, '+', plus]] as const) {
      const box = this.add.rectangle(at.x, at.y, 72, 68, toNumber(P.blueLight)).setRounded(18).setStrokeStyle(4, toNumber(P.blueLine));
      this.press(box, sign, action);
      this.add.text(at.x, at.y - 2, sign, { ...FONT, fontSize: '40px', fontStyle: 'bold' }).setOrigin(0.5);
    }
    const shown = this.add.text(spots.value.x, spots.value.y, '', { ...FONT, fontSize: '34px', fontStyle: 'bold' }).setOrigin(0.5);
    this.painters.push(() => shown.setText(value()));
  }

  /** An on/off switch with its state in words beside it. */
  private toggle(name: string, at: Spot, isOn: () => boolean, set: (on: boolean) => void): void {
    const track = this.add.rectangle(at.x, at.y, 96, 52, COLOR.white).setRounded(26);
    const knob = this.add.circle(at.x, at.y, 21, COLOR.white);
    const word = this.add.text(at.x - 66, at.y, '', { ...FONT, fontSize: '30px', fontStyle: 'bold' }).setOrigin(1, 0.5);
    this.add
      .zone(at.x - 80, at.y, 300, 80)
      .setInteractive({ useHandCursor: true })
      .setName(`button:${name}`)
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => set(!isOn()));
    this.painters.push(() => {
      const on = isOn();
      track.setFillStyle(toNumber(on ? P.grassShade : '#b9b2a6'));
      knob.setX(at.x + (on ? 22 : -22));
      word.setText(on ? t('common.on') : t('common.off'));
    });
  }

  // --- State -----------------------------------------------------------------------

  private repaint(): void {
    this.painters.forEach((paint) => paint());
  }

  private changeLanguage(chosen: Language): void {
    if (chosen === language()) return;
    setLanguage(chosen);
    this.scene.restart({ returnTo: this.returnTo });
  }

  private change(changes: Parameters<typeof saveSettings>[0]): void {
    const settings = saveSettings(changes);
    voice.detector.sensitivity = settings.sensitivity;
    this.repaint();
  }

}
