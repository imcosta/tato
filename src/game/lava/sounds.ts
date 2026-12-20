// Sounds of "Piso es lava", built from the shared generators. Each one tells
// the voice detector to ignore the speaker while it plays. None of them is a
// scolding sound: a slip is comic (a sizzle and a "pfff" of smoke).

import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';

export const lavaSounds = {
  /** The cat jumps: a quick rising whistle. */
  jump(): void {
    voice.ignoreFor(220);
    tone({ from: 300, to: 760, ms: 170, volume: 0.18, wave: 'triangle' });
  },

  /** A long floaty glide while the child's voice lasts. */
  glide(): void {
    voice.ignoreFor(700);
    tone({ from: 520, to: 880, ms: 600, volume: 0.1, wave: 'sine' });
    tone({ from: 780, to: 1320, ms: 600, volume: 0.05, wave: 'sine', delay: 60 });
  },

  /** Soft landing on a platform. */
  land(): void {
    voice.ignoreFor(140);
    tone({ from: 200, to: 90, ms: 110, volume: 0.18 });
    noise(50, 700, 0.05);
  },

  /** The lava bubbles where it was touched: "blub blub". */
  blub(): void {
    voice.ignoreFor(420);
    tone({ from: 140, to: 320, ms: 120, volume: 0.2, wave: 'sine' });
    tone({ from: 180, to: 420, ms: 110, volume: 0.16, wave: 'sine', delay: 170 });
    noise(80, 400, 0.04, 3);
  },

  /** The cat looks at something out of reach: a curious little "hm?". */
  wonder(): void {
    voice.ignoreFor(300);
    tone({ from: 420, to: 380, ms: 110, volume: 0.1, wave: 'triangle' });
    tone({ from: 380, to: 560, ms: 150, volume: 0.1, wave: 'triangle', delay: 120 });
  },

  /** A raft starts to wobble: a wooden creak. */
  creak(): void {
    voice.ignoreFor(320);
    tone({ from: 180, to: 140, ms: 260, volume: 0.08, wave: 'sawtooth' });
  },

  /** A slug puffs up before pushing: a rising "fuuu". */
  puff(ms = 800): void {
    voice.ignoreFor(ms + 100);
    tone({ from: 260, to: 520, ms, volume: 0.1, wave: 'square' });
  },

  /** A slug nuzzles the cat (setbacks 'none'): a tiny happy trill. */
  nuzzle(): void {
    voice.ignoreFor(260);
    tone({ from: 900, to: 1100, ms: 80, volume: 0.08, wave: 'triangle' });
    tone({ from: 1000, to: 1250, ms: 90, volume: 0.08, wave: 'triangle', delay: 100 });
  },

  /** The cat lands on a slug: a springy "boiiing". */
  squash(): void {
    voice.ignoreFor(600);
    tone({ from: 160, to: 90, ms: 90, volume: 0.25, wave: 'triangle' });
    for (let i = 0; i < 4; i++) tone({ from: 260 + i * 30, to: 620 - i * 60, ms: 110, volume: 0.18 - i * 0.03, wave: 'triangle', delay: 90 + i * 110 });
  },

  /** The cat dips into the lava: a comic sizzle. */
  sizzle(): void {
    voice.ignoreFor(700);
    noise(600, 3200, 0.12, 0.8);
    tone({ from: 600, to: 200, ms: 300, volume: 0.12, wave: 'triangle' });
  },

  /** And pops out with a smoking tail: "fwoop!" and a puff. */
  popOut(): void {
    voice.ignoreFor(700);
    tone({ from: 220, to: 900, ms: 260, volume: 0.22, wave: 'triangle' });
    noise(400, 1500, 0.08, 0.7);
  },
};
