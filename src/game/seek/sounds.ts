// Sounds of "Buscar a Tato", built from the shared generators. None of them
// is a scolding sound: touching someone who is not Tato gets a little giggle.

import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';

export const seekSounds = {
  /** Someone who is not Tato is touched: a short, soft "hihi". */
  giggle(): void {
    voice.ignoreFor(300);
    const base = 700 + Math.random() * 300;
    tone({ from: base, to: base * 1.2, ms: 80, volume: 0.1, wave: 'triangle' });
    tone({ from: base * 1.1, to: base * 1.35, ms: 90, volume: 0.09, wave: 'triangle', delay: 110 });
  },

  /** A bush or a tree is touched: leaves rustle. */
  rustle(): void {
    voice.ignoreFor(260);
    noise(240, 2400, 0.06, 0.8);
  },

  /** An extra flies to the tray. */
  whoosh(): void {
    voice.ignoreFor(420);
    noise(380, 1200, 0.05, 1.5);
    tone({ from: 500, to: 1200, ms: 360, volume: 0.08 });
  },

  /** The map zooms in or out with a button. */
  zoom(closer: boolean): void {
    voice.ignoreFor(180);
    tone({ from: closer ? 420 : 640, to: closer ? 640 : 420, ms: 140, volume: 0.1, wave: 'sine' });
  },

  /** A hint: a soft twinkle. */
  twinkle(): void {
    voice.ignoreFor(520);
    for (let i = 0; i < 4; i++) tone({ from: 1300 + i * 180, to: 1500 + i * 180, ms: 110, volume: 0.06, delay: i * 110 });
  },
};
