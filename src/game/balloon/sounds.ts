// The game's own sounds, built with `tone` and `noise`. Each one tells the
// microphone to ignore the speaker for a moment, so it is not counted as voice.

import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';

export const balloonSounds = {
  /** A touch lifts the balloon: a soft rubbery "boop". */
  boop(): void {
    voice.ignoreFor(150);
    tone({ from: 380, to: 720, ms: 120, volume: 0.2, wave: 'triangle' });
  },

  /** The balloon bounces on the cloud: low and gentle, never a thud. */
  bounce(): void {
    voice.ignoreFor(300);
    tone({ from: 240, to: 400, ms: 110, volume: 0.2, wave: 'triangle' });
    tone({ from: 400, to: 270, ms: 150, volume: 0.15, wave: 'triangle', delay: 100 });
  },

  /** The cat heads the balloon: a hop, then a bright boing. */
  header(): void {
    voice.ignoreFor(420);
    tone({ from: 190, to: 110, ms: 110, volume: 0.22 });
    tone({ from: 320, to: 820, ms: 190, volume: 0.22, wave: 'triangle', delay: 70 });
  },

  /** A leaf twirls. */
  swish(): void {
    voice.ignoreFor(420);
    noise(300, 1900, 0.07, 1.2);
    tone({ from: 600, to: 1200, ms: 300, volume: 0.07, wave: 'triangle' });
  },

  /** A feather is tickled: three tiny rising notes. */
  tickle(): void {
    voice.ignoreFor(300);
    [1500, 1800, 2200].forEach((note, i) => tone({ from: note, to: note * 1.05, ms: 70, volume: 0.06, delay: i * 70 }));
  },

  /** The gift opens: a little shower of chimes. */
  chimes(): void {
    voice.ignoreFor(800);
    [1047, 1319, 1568, 2093].forEach((note, i) => tone({ from: note, to: note, ms: 260, volume: 0.12, wave: 'triangle', delay: i * 90 }));
  },

  /** A new balloon is blown up: a short wobble going up. */
  blow(): void {
    voice.ignoreFor(520);
    tone({ from: 260, to: 560, ms: 380, volume: 0.12, wave: 'triangle' });
    noise(380, 1200, 0.05, 0.8);
  },
};
