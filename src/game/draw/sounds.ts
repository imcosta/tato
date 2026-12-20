// The sounds of the drawing sheet: soft and short, made on the spot with tone and noise. Each
// one tells the voice detector to ignore it, so the game's own sound is never taken for the
// child's voice. None of them is a buzzer or a descending "no": everything is a pop, a tick or a swish.

import { noise, tone } from '../../audio/sounds';
import { voice } from '../../audio/voice';

/** A pentatonic scale, so any colours picked one after the other sound nice together. */
const NOTES = [392, 440, 523, 587, 659, 784, 880, 1047, 1175];

export const drawSounds = {
  /** A colour was picked: a soft note, higher for each colour along the row. */
  color(index: number): void {
    voice.ignoreFor(150);
    const f = NOTES[Math.max(0, Math.min(NOTES.length - 1, index))]!;
    tone({ from: f, to: f * 1.02, ms: 160, volume: 0.16, wave: 'triangle' });
  },

  /** A brush was picked. */
  brush(): void {
    voice.ignoreFor(120);
    tone({ from: 520, to: 700, ms: 90, volume: 0.14, wave: 'triangle' });
    noise(70, 2200, 0.05);
  },

  /** A line starts: a tiny swish. */
  stroke(): void {
    voice.ignoreFor(80);
    noise(60, 1800, 0.035, 0.8);
  },

  /** A sparkle brush starts: a little chime. */
  chime(): void {
    voice.ignoreFor(220);
    tone({ from: 1318, to: 1318, ms: 140, volume: 0.07 });
    tone({ from: 1760, to: 1760, ms: 160, volume: 0.06, delay: 70 });
  },

  /** The eraser is picked: a soft rubbing. */
  rub(): void {
    voice.ignoreFor(160);
    noise(140, 1200, 0.06, 0.6);
  },

  /** A sticker comes onto the sheet. */
  place(): void {
    voice.ignoreFor(140);
    tone({ from: 380, to: 900, ms: 110, volume: 0.18 });
  },

  /** A sticker is stuck: a small pop. */
  stick(): void {
    voice.ignoreFor(160);
    tone({ from: 300, to: 620, ms: 90, volume: 0.2 });
    noise(50, 900, 0.1);
  },

  /** Bigger, and smaller. */
  bigger(): void {
    voice.ignoreFor(120);
    tone({ from: 440, to: 740, ms: 120, volume: 0.15, wave: 'triangle' });
  },

  smaller(): void {
    voice.ignoreFor(120);
    tone({ from: 600, to: 480, ms: 120, volume: 0.1, wave: 'triangle' });
  },

  /** The tray opens and closes. */
  tray(): void {
    voice.ignoreFor(120);
    tone({ from: 500, to: 800, ms: 100, volume: 0.12, wave: 'triangle' });
  },

  /** One step back: a light swish up. */
  undo(): void {
    voice.ignoreFor(180);
    noise(120, 1500, 0.07, 0.7);
    tone({ from: 420, to: 760, ms: 130, volume: 0.13, wave: 'triangle' });
  },

  /** The picture goes on the wall. */
  hang(): void {
    voice.ignoreFor(260);
    tone({ from: 523, to: 523, ms: 130, volume: 0.15 });
    tone({ from: 659, to: 659, ms: 130, volume: 0.15, delay: 100 });
    tone({ from: 784, to: 784, ms: 220, volume: 0.15, delay: 200 });
  },

  /** A paw lands. */
  pat(): void {
    voice.ignoreFor(100);
    tone({ from: 190, to: 110, ms: 90, volume: 0.1 });
    noise(40, 700, 0.04);
  },

  /** The can falls and the paint splashes. */
  splash(): void {
    voice.ignoreFor(420);
    tone({ from: 160, to: 330, ms: 140, volume: 0.2, wave: 'triangle' });
    noise(320, 900, 0.16, 0.5);
    tone({ from: 700, to: 1000, ms: 120, volume: 0.1, delay: 160 });
  },

  /** Claws on paper. */
  scratch(): void {
    voice.ignoreFor(260);
    noise(110, 3200, 0.09, 1.4);
    noise(110, 2800, 0.08, 1.4);
    // Three quick scrapes.
    setTimeout(() => noise(90, 3000, 0.07, 1.4), 120);
  },

  /** Tato pops in and out. */
  sneak(): void {
    voice.ignoreFor(140);
    tone({ from: 300, to: 800, ms: 100, volume: 0.16, wave: 'triangle' });
  },
};
