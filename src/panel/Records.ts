// The records, for the adults: what happened behind each door over a period.
// How many times the child went in, for how long, how much he used his voice,
// how many rounds he finished and how many slips he had. A game he enters and
// leaves without finishing rounds, or one with many slips, is one to look at.
// Everything stays on the device (D-17, D-18); "Copiar todo" puts the whole
// log on the clipboard to share with a professional. The texts follow the
// language of the game (src/i18n).

import * as Phaser from 'phaser';
import { gameName } from '../content/names';
import { t, tn } from '../i18n';
import { doorTotals, logSummary, readLog, recent } from '../data/log';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from '../game/colors';
import { MINIGAMES } from '../game/minigames';
import { frameCamera, plainBackground } from '../game/screen';
import { RECORDS as R } from './layout';
import { FONT } from './ui';

const MUTED = '#6b6257';
const PERIODS = [
  { name: 'records.period.week', days: 7 },
  { name: 'records.period.month', days: 30 },
  { name: 'records.period.all', days: 100_000 },
] as const;

export class Records extends Phaser.Scene {
  private returnTo = 'House';
  /** Which period shows (public for tests). */
  period = 0;
  /** The rows showing, as text (public for tests). */
  rows: string[][] = [];
  private table!: Phaser.GameObjects.Container;
  private painters: Array<() => void> = [];

  constructor() {
    super('Records');
  }

  init(data: { returnTo?: string }): void {
    this.returnTo = data.returnTo ?? 'House';
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    plainBackground(this, COLOR.cream);
    this.period = 0;
    this.painters = [];

    this.label(160, 86, t('records.title'), 56, true);
    this.label(160, 140, t('records.subtitle'), 28, false, MUTED);
    this.add.rectangle(R.back.x, R.back.y + 7, 380, 92, COLOR.shadow, SHADOW_ALPHA).setRounded(26);
    const back = this.add.rectangle(R.back.x, R.back.y, 380, 92, toNumber(P.ink)).setRounded(26).setInteractive({ useHandCursor: true });
    back.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.scene.start('Panel', { returnTo: this.returnTo }));
    this.add.text(R.back.x, R.back.y, t('common.back'), { ...FONT, fontSize: '36px', fontStyle: 'bold', color: P.cream }).setOrigin(0.5);

    PERIODS.forEach((period, i) => {
      const at = R.period[i]!;
      const box = this.add.rectangle(at.x, at.y, 190, 66, COLOR.white).setRounded(18).setStrokeStyle(4, toNumber(P.ink)).setInteractive({ useHandCursor: true });
      const name = this.add.text(at.x, at.y, t(period.name), { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(0.5);
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        this.period = i;
        this.paint();
      });
      this.painters.push(() => {
        box.setFillStyle(this.period === i ? toNumber(P.ink) : COLOR.white);
        name.setColor(this.period === i ? P.cream : P.ink);
      });
    });

    const copy = this.add.rectangle(R.copy.x, R.copy.y, 400, 66, toNumber(P.blueLight)).setRounded(18).setStrokeStyle(4, toNumber(P.blueLine)).setInteractive({ useHandCursor: true });
    const copyText = this.add.text(R.copy.x, R.copy.y, t('records.copyAll'), { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(0.5);
    copy.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      void navigator.clipboard.writeText(logSummary()).then(
        () => copyText.setText(t('records.copied')),
        () => copyText.setText(t('records.copyFailed')),
      );
    });

    this.add.rectangle(160, 280, 1600, 780, toNumber('#fffaf1')).setOrigin(0).setRounded(32).setStrokeStyle(4, toNumber(P.wood));
    const c = R.columns;
    this.label(c.name, 322, t('records.game'), 24, true, MUTED);
    for (const [x, title] of [[c.visits, t('records.visits')], [c.time, t('records.played')], [c.voice, t('records.voice')], [c.rounds, t('records.rounds')], [c.slips, t('records.slips')]] as const)
      this.label(x, 322, title, 24, true, MUTED).setOrigin(1, 0.5);
    this.table = this.add.container(0, 0);
    this.paint();
  }

  private label(x: number, y: number, content: string, size = 30, bold = false, color: string = P.ink): Phaser.GameObjects.Text {
    return this.add.text(x, y, content, { ...FONT, fontSize: `${size}px`, color, fontStyle: bold ? 'bold' : 'normal' }).setOrigin(0, 0.5);
  }

  private paint(): void {
    this.painters.forEach((paint) => paint());
    this.table.removeAll(true);
    const records = recent(readLog(), PERIODS[this.period]!.days);
    const totals = doorTotals(records);
    const c = R.columns;
    // Only the games: the hallway and the adults' screens are not shown.
    const played = MINIGAMES.filter((g) => totals[g.key]);
    this.rows = played.map((g) => {
      const door = totals[g.key]!;
      const minutes = door.ms / 60_000;
      return [gameName(g.key), `${door.visits}`, minutes < 1 ? t('common.lessThanAMinute') : t('common.minutes', { n: Math.round(minutes) }), `${door.vocalizations}`, `${door.rounds}`, `${door.slips}`];
    });
    if (this.rows.length === 0) {
      this.table.add(this.label(c.name, R.firstRow + 20, t(records.length ? 'records.noGames' : 'records.noSessions'), 30, false, MUTED));
      return;
    }
    this.rows.forEach((row, i) => {
      const y = R.firstRow + i * R.rowHeight;
      this.table.add(this.add.rectangle(c.name, y - R.rowHeight / 2, 1520, 2, toNumber('#efe2cb')).setOrigin(0, 0.5));
      this.table.add(this.label(c.name, y, row[0]!, 30, true));
      [c.visits, c.time, c.voice, c.rounds, c.slips].forEach((x, k) => this.table.add(this.label(x, y, row[k + 1]!, 30).setOrigin(1, 0.5)));
    });
    const days = new Set(records.map((s) => s.start.slice(0, 10))).size;
    const total = records.reduce((sum, s) => sum + s.durationMs, 0) / 60_000;
    this.table.add(
      this.label(c.name, 1022, t('records.summary', { sessions: tn('count.sessions', records.length), days: tn('count.days', days), minutes: Math.round(total) }), 26, false, MUTED),
    );
  }
}
