// Generates the simulated microphone audio: silence, a voice-like sound of
// 0.8 s and silence. Chrome plays it in a loop.

import { writeFileSync } from 'node:fs';
import { FAKE_AUDIO } from '../playwright.config';

const SAMPLE_RATE = 48000;

export default function setup(): void {
  const parts: Array<[seconds: number, amplitude: number]> = [
    [2.0, 0],
    [0.8, 0.35],
    [2.2, 0],
  ];
  const total = Math.round(parts.reduce((n, [s]) => n + s, 0) * SAMPLE_RATE);
  const data = Buffer.alloc(44 + total * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + total * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); // PCM
  data.writeUInt16LE(1, 22); // mono
  data.writeUInt32LE(SAMPLE_RATE, 24);
  data.writeUInt32LE(SAMPLE_RATE * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(total * 2, 40);

  let i = 0;
  for (const [seconds, amplitude] of parts) {
    const n = Math.round(seconds * SAMPLE_RATE);
    for (let k = 0; k < n; k++, i++) {
      const t = k / SAMPLE_RATE;
      // A 300 Hz fundamental with harmonics, like a vowel.
      const wave = Math.sin(2 * Math.PI * 300 * t) + 0.5 * Math.sin(2 * Math.PI * 600 * t) + 0.3 * Math.sin(2 * Math.PI * 900 * t);
      data.writeInt16LE(Math.round((wave / 1.8) * amplitude * 32767), 44 + i * 2);
    }
  }
  writeFileSync(FAKE_AUDIO, data);
}
