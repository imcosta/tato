// The game's own sounds, built with `tone` and `noise`. Each one tells the
// microphone to ignore the speaker for a moment, so it is not counted as voice.
// None of them scolds: a bump is a comic "boing", never a buzzer.

import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';

export const flySounds = {
  /** A flap: a soft "fwip" of air with a small rising note. */
  flap(): void {
    voice.ignoreFor(160);
    noise(150, 1500, 0.05, 0.9);
    tone({ from: 300, to: 480, ms: 110, volume: 0.08, wave: 'triangle' });
  },

  /** A star: two quick bright notes, higher each time (the pitch rises with the tail). */
  star(step = 0): void {
    voice.ignoreFor(260);
    const base = 880 * Math.pow(1.0595, Math.min(step, 9));
    tone({ from: base, to: base * 1.02, ms: 120, volume: 0.1, wave: 'triangle' });
    tone({ from: base * 1.5, to: base * 1.5, ms: 160, volume: 0.09, wave: 'triangle', delay: 70 });
  },

  /** A fish: a happy "blub-blub". */
  fish(): void {
    voice.ignoreFor(380);
    tone({ from: 300, to: 620, ms: 110, volume: 0.14, wave: 'sine' });
    tone({ from: 360, to: 760, ms: 130, volume: 0.14, wave: 'sine', delay: 110 });
    tone({ from: 1200, to: 1500, ms: 120, volume: 0.06, wave: 'triangle', delay: 230 });
  },

  /** A bump: a comic wobbly "boing", low and soft. */
  boing(): void {
    voice.ignoreFor(520);
    tone({ from: 190, to: 520, ms: 160, volume: 0.18, wave: 'triangle' });
    tone({ from: 520, to: 220, ms: 240, volume: 0.14, wave: 'triangle', delay: 150 });
    tone({ from: 260, to: 420, ms: 140, volume: 0.08, wave: 'sine', delay: 330 });
  },

  /** A softer one for 'none': a bubble pop. */
  pop(): void {
    voice.ignoreFor(200);
    tone({ from: 600, to: 300, ms: 120, volume: 0.12, wave: 'sine' });
  },

  /** The soft ground or sky throws him back: a spring. */
  spring(): void {
    voice.ignoreFor(260);
    tone({ from: 220, to: 440, ms: 140, volume: 0.1, wave: 'triangle' });
  },

  /** A checkpoint ring lights up: a bell. */
  bell(): void {
    voice.ignoreFor(700);
    [784, 1047, 1319].forEach((note, i) => tone({ from: note, to: note, ms: 340, volume: 0.1, wave: 'triangle', delay: i * 90 }));
  },

  /** The swirl back to a checkpoint: a whirl that goes round and round. */
  swirl(): void {
    voice.ignoreFor(1100);
    noise(900, 900, 0.07, 0.7);
    tone({ from: 700, to: 250, ms: 450, volume: 0.1, wave: 'sine' });
    tone({ from: 250, to: 800, ms: 450, volume: 0.1, wave: 'sine', delay: 450 });
  },

  /** The goal: a short shower of chimes. */
  chimes(): void {
    voice.ignoreFor(900);
    [1047, 1319, 1568, 2093].forEach((note, i) => tone({ from: note, to: note, ms: 260, volume: 0.12, wave: 'triangle', delay: i * 90 }));
  },
};
