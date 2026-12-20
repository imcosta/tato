// Adult screen: shows what the microphone hears and when the detector
// considers that someone is speaking. It opens from the adult panel, or with
// ?diag in the address.

import * as Phaser from 'phaser';
import { voice, type MicrophoneState } from '../audio/voice';
import { readSettings, saveSettings } from '../data/settings';
import { COLOR, PALETTE as P, toNumber } from './colors';
import { WIDTH, CENTER_X, frameCamera } from './screen';
import { paintedBackground } from './backdrop';
import { t } from '../i18n';

const BAR_X = 260;
const BAR_WIDTH = WIDTH - 520;
const BAR_Y = 520;
const BAR_HEIGHT = 90;

/** The texts of the microphone states, as they are shown (in the current language). */
const STATE_LABELS: Record<MicrophoneState, () => string> = {
  off: () => t('diagnostics.state.off'),
  requesting: () => t('diagnostics.state.requesting'),
  listening: () => t('diagnostics.state.listening'),
  denied: () => t('diagnostics.state.denied'),
};

/** Maps the energy to a position from 0 to 1, on a logarithmic scale (-60 to 0 dB). */
function toPosition(rms: number): number {
  const db = 20 * Math.log10(Math.max(rms, 1e-6));
  return Phaser.Math.Clamp((db + 60) / 60, 0, 1);
}

export class Diagnostics extends Phaser.Scene {
  private level!: Phaser.GameObjects.Rectangle;
  private rise!: Phaser.GameObjects.Rectangle;
  private fall!: Phaser.GameObjects.Rectangle;
  private light!: Phaser.GameObjects.Arc;
  private info!: Phaser.GameObjects.Text;
  private lastStart = 0;
  private lastDuration = 0;
  private unsubscribers: Array<() => void> = [];
  private returnTo = 'House';

  constructor() {
    super('Diagnostics');
  }

  init(data: { returnTo?: string }): void {
    this.returnTo = data.returnTo ?? 'House';
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    paintedBackground(this, { key: 'bg-adults', sky: [P.cream, P.wall] }, { grain: 0.3 });

    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '44px', color: P.ink };
    this.add.text(CENTER_X, 130, t('diagnostics.title'), { ...style, fontSize: '72px' }).setOrigin(0.5);

    this.light = this.add.circle(CENTER_X, 320, 80, COLOR.shadow, 0.15);

    this.add.rectangle(BAR_X, BAR_Y, BAR_WIDTH, BAR_HEIGHT, COLOR.shadow, 0.12).setOrigin(0, 0.5);
    this.level = this.add.rectangle(BAR_X, BAR_Y, 1, BAR_HEIGHT, COLOR.grass).setOrigin(0, 0.5);
    this.rise = this.add.rectangle(BAR_X, BAR_Y, 6, BAR_HEIGHT + 50, COLOR.red);
    this.fall = this.add.rectangle(BAR_X, BAR_Y, 6, BAR_HEIGHT + 50, toNumber(P.yellowLine));

    this.info = this.add.text(CENTER_X, 640, '', { ...style, align: 'center', lineSpacing: 14 }).setOrigin(0.5, 0);

    const nudge = (amount: number): void => {
      voice.detector.sensitivity = saveSettings({ sensitivity: voice.detector.sensitivity + amount }).sensitivity;
    };
    // The adult's choice of the first screen can be changed here (D-42).
    const label = (): string => (readSettings().microphone === 'off' ? t('diagnostics.off') : t('diagnostics.on'));
    const toggle = this.button(CENTER_X, 940, label(), () => {
      if (readSettings().microphone === 'off') {
        saveSettings({ microphone: 'on' });
        void voice.start();
      } else {
        saveSettings({ microphone: 'off' });
        voice.stop();
      }
      toggle.setText(label());
    });
    this.button(CENTER_X - 560, 1085, t('diagnostics.less'), () => nudge(-0.1));
    this.button(CENTER_X, 1085, t('diagnostics.more'), () => nudge(0.1));
    this.button(CENTER_X + 560, 1085, t('common.back'), () => this.scene.start('Panel', { returnTo: this.returnTo }));

    this.unsubscribers = [
      voice.on('voiceStart', () => (this.lastStart = performance.now())),
      voice.on('voiceEnd', (v) => (this.lastDuration = v.durationMs)),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.unsubscribers.forEach((off) => off()));
  }

  private button(x: number, y: number, label: string, action: () => void): Phaser.GameObjects.Text {
    this.add
      .graphics()
      .fillStyle(toNumber(P.slateLine))
      .fillRoundedRect(x - 260, y - 54, 520, 120, 40)
      .fillStyle(toNumber(P.slate))
      .fillRoundedRect(x - 260, y - 60, 520, 120, 40);
    const box = this.add.zone(x, y, 520, 120).setInteractive({ useHandCursor: true });
    const text = this.add
      .text(x, y, label, { fontFamily: 'system-ui, sans-serif', fontSize: '48px', color: '#ffffff' })
      .setOrigin(0.5);
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, action);
    return text;
  }

  update(): void {
    const d = voice.detector;
    this.level.width = Math.max(1, toPosition(voice.level) * BAR_WIDTH);
    this.level.fillColor = voice.speaking ? COLOR.red : COLOR.grass;
    this.rise.x = BAR_X + toPosition(d.riseThreshold) * BAR_WIDTH;
    this.fall.x = BAR_X + toPosition(d.fallThreshold) * BAR_WIDTH;
    this.light.setFillStyle(voice.speaking ? COLOR.red : COLOR.shadow, voice.speaking ? 1 : 0.15);

    const ongoing = voice.speaking ? performance.now() - this.lastStart : this.lastDuration;
    this.info.setText(
      [
        t('diagnostics.state', { state: STATE_LABELS[voice.state]() }),
        t('diagnostics.voices', { count: voice.count, last: (ongoing / 1000).toFixed(1) }),
        t('diagnostics.levels', { sensitivity: d.sensitivity.toFixed(1), noise: (20 * Math.log10(Math.max(d.backgroundNoise, 1e-6))).toFixed(0) }),
        t('diagnostics.legend'),
      ].join('\n'),
    );
  }
}
