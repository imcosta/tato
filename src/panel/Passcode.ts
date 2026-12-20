// Keypad to enter the adult panel (D-28). The first time it asks to choose a
// 4-digit passcode. A wrong passcode closes the keypad without a message.

import * as Phaser from 'phaser';
import { saveSettings, readSettings } from '../data/settings';
import { COLOR } from '../game/colors';
import { t } from '../i18n';
import { CENTER_X, frameCamera, plainBackground } from '../game/screen';
import { button, digitOf, text } from './ui';

type Step = 'enter' | 'choose' | 'repeat';

/** The ids of the two keys that are not digits. */
const EXIT = 'exit';
const ERASE = 'erase';

export class Passcode extends Phaser.Scene {
  private returnTo = 'House';
  private change = false;
  private step: Step = 'enter';
  private typed = '';
  private chosen = '';
  private title!: Phaser.GameObjects.Text;
  private dots: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super('Passcode');
  }

  init(data: { returnTo?: string; change?: boolean }): void {
    this.returnTo = data.returnTo ?? 'House';
    this.change = data.change ?? false;
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    plainBackground(this, COLOR.cream);
    this.typed = '';
    this.chosen = '';
    this.step = this.change || readSettings().passcode === null ? 'choose' : 'enter';

    this.title = text(this, CENTER_X, 120, '', 56).setFontStyle('bold');
    this.dots = [0, 1, 2, 3].map((i) => this.add.circle(CENTER_X - 135 + i * 90, 240, 26, COLOR.blue, 0.25));

    // The two keys that are not digits have their own ids; their labels follow the language.
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', EXIT, '0', ERASE];
    const labels: Record<string, string> = { [EXIT]: t('passcode.exit'), [ERASE]: t('passcode.erase') };
    keys.forEach((key, i) => {
      const x = CENTER_X - 290 + (i % 3) * 290;
      const y = 420 + Math.floor(i / 3) * 190;
      button(this, x, y, labels[key] ?? key, () => this.press(key), 260, 160);
    });
    // On a computer the code can be typed, with the row of numbers or the numeric keypad.
    const typedKey = (event: KeyboardEvent): void => {
      const digit = digitOf(event);
      if (digit) this.press(digit);
      else if (event.key === 'Backspace' || event.key === 'Delete') this.press(ERASE);
      else if (event.key === 'Escape') this.press(EXIT);
    };
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, typedKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, typedKey));
    this.paint();
  }

  private press(key: string): void {
    // Four digits are in and being checked: nothing more is taken.
    if (this.typed.length >= 4 && key !== EXIT) return;
    if (key === EXIT) return void this.scene.start(this.change ? 'Panel' : this.returnTo, { returnTo: this.returnTo });
    if (key === ERASE) {
      this.typed = this.typed.slice(0, -1);
      return this.paint();
    }
    this.typed += key;
    this.paint();
    if (this.typed.length === 4) this.time.delayedCall(150, () => this.complete());
  }

  private complete(): void {
    const passcode = this.typed;
    this.typed = '';
    if (this.step === 'enter') {
      const target = passcode === readSettings().passcode ? 'Panel' : this.returnTo;
      return void this.scene.start(target, { returnTo: this.returnTo });
    }
    if (this.step === 'choose') {
      this.chosen = passcode;
      this.step = 'repeat';
      return this.paint();
    }
    if (passcode === this.chosen) {
      saveSettings({ passcode });
      return void this.scene.start('Panel', { returnTo: this.returnTo });
    }
    this.step = 'choose';
    this.paint();
  }

  private paint(): void {
    const titles: Record<Step, string> = {
      enter: t('passcode.enter'),
      choose: t('passcode.choose'),
      repeat: t('passcode.repeat'),
    };
    this.title.setText(titles[this.step]);
    this.dots.forEach((p, i) => p.setFillStyle(COLOR.blue, i < this.typed.length ? 1 : 0.25));
  }
}
