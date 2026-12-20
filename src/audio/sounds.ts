// Game sounds, mostly generated on the spot; only the meows and the purr are
// recorded files. Loud sounds freeze voice detection while they last, so that
// the speaker does not count as voice.

import { preloadFiles, playFile, playMusic, type Playing } from './files';
import { voice, type Vocalization } from './voice';
import { preloadWords } from './words';

let ownContext: AudioContext | null = null;
let output: GainNode | null = null;

function context(): AudioContext {
  const c = voice.context ?? (ownContext ??= new AudioContext());
  if (!output || output.context !== c) {
    output = c.createGain();
    output.gain.value = 0.9;
    output.connect(c.destination);
  }
  return c;
}

/** The output every sound goes through (words.ts plays through it too). */
export function destination(): AudioNode {
  context();
  return output!;
}

export interface Tone {
  from: number;
  to: number;
  ms: number;
  volume?: number;
  wave?: OscillatorType;
  delay?: number;
}

/** A short synthesized tone. Exported so a game can build its own sounds in its own file. */
export function tone({ from, to, ms, volume = 0.3, wave = 'sine', delay = 0 }: Tone): void {
  const c = context();
  const t = c.currentTime + delay / 1000;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + ms / 1000);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  osc.connect(gain).connect(destination());
  osc.start(t);
  osc.stop(t + ms / 1000 + 0.02);
}

/** A burst of filtered noise. Exported so a game can build its own sounds in its own file. */
export function noise(ms: number, frequency: number, volume: number, q = 1): void {
  const c = context();
  const n = Math.round((c.sampleRate * ms) / 1000);
  const buffer = c.createBuffer(1, n, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = c.createGain();
  const t = c.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + ms / 3000);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  source.connect(filter).connect(gain).connect(destination());
  source.start();
}

/** The music that is playing now, if any. */
let music: Playing | null = null;

export const sounds = {
  /** Something appears. */
  pop(): void {
    voice.ignoreFor(140);
    tone({ from: 420, to: 980, ms: 110, volume: 0.28 });
  },

  /** Elastic bounce. */
  boing(): void {
    voice.ignoreFor(360);
    tone({ from: 180, to: 520, ms: 140, volume: 0.3, wave: 'triangle' });
    tone({ from: 520, to: 240, ms: 220, volume: 0.22, wave: 'triangle', delay: 120 });
  },

  /** Something falls or bumps. The force goes from 0 to 1. */
  thud(force = 0.6): void {
    voice.ignoreFor(160);
    tone({ from: 170 + force * 60, to: 55, ms: 130, volume: 0.2 + force * 0.3 });
    noise(70, 900, 0.08 + force * 0.12);
  },

  /**
   * Loads the recorded sounds and the spoken words. Must be called after the
   * first touch. The words are not waited for more than a moment: if they are
   * slow they keep loading and the start is not delayed.
   */
  preload(): Promise<void> {
    const c = context();
    const words = preloadWords(c);
    const soon = new Promise<void>((resolve) => setTimeout(resolve, 2500));
    return Promise.all([preloadFiles(c), Promise.race([words, soon])]).then(() => undefined);
  },

  /** The happy cat: a recorded meow, a different one each time. */
  meow(): void {
    const which = (['cat/meow-1', 'cat/meow-2', 'cat/meow-3', 'cat/meow-4'] as const)[Math.floor(Math.random() * 4)]!;
    const ms = playFile(context(), destination(), which, { volume: 0.9, speed: 0.95 + Math.random() * 0.2 });
    if (ms !== null) return voice.ignoreFor(ms + 80);
    voice.ignoreFor(380);
    tone({ from: 620, to: 1080, ms: 150, volume: 0.22, wave: 'triangle' });
    tone({ from: 1080, to: 700, ms: 230, volume: 0.2, wave: 'triangle', delay: 140 });
  },

  /**
   * Tato sings to show what the voice does (D-57): a long, slow meow. Returns how long it lasts in ms.
   */
  sing(): number {
    const ms = playFile(context(), destination(), 'cat/meow-2', { volume: 0.9, speed: 0.8 });
    if (ms !== null) {
      voice.ignoreFor(ms + 120);
      return ms;
    }
    voice.ignoreFor(900);
    tone({ from: 520, to: 880, ms: 260, volume: 0.22, wave: 'triangle' });
    tone({ from: 880, to: 820, ms: 420, volume: 0.22, wave: 'triangle', delay: 250 });
    return 700;
  },

  /** Surprise on waking up. */
  surprise(): void {
    voice.ignoreFor(420);
    tone({ from: 500, to: 1500, ms: 260, volume: 0.25, wave: 'triangle' });
    tone({ from: 1500, to: 1900, ms: 130, volume: 0.18, delay: 250 });
  },

  /** Snore: soft and low, so it neither covers the child's voice nor triggers the microphone. */
  snore(breathingIn: boolean): void {
    noise(breathingIn ? 900 : 1100, breathingIn ? 190 : 130, breathingIn ? 0.16 : 0.1, 3);
  },

  /** Soft recorded purr. Returns how long it lasts, in ms (0 if it is not loaded). */
  purr(ms = 5000): number {
    return playFile(context(), destination(), 'cat/purr', { volume: 0.8, cutAt: ms }) ?? 0;
  },

  yawn(): void {
    voice.ignoreFor(700);
    tone({ from: 520, to: 260, ms: 650, volume: 0.16, wave: 'triangle' });
  },

  /** Flight: a short rising whistle. */
  takeoff(): void {
    voice.ignoreFor(200);
    noise(260, 1600, 0.1, 0.8);
  },

  /** Something went well: three rising notes. */
  fanfare(): void {
    voice.ignoreFor(520);
    [523, 659, 784].forEach((note, i) => tone({ from: note, to: note, ms: 190, volume: 0.22, wave: 'triangle', delay: i * 130 }));
  },

  /**
   * The welcome tune, played once when a session starts. The microphone is
   * ignored while it plays; `stopMusic` gives it back. Returns its length in
   * ms (0 if the file is not loaded).
   */
  welcome(): number {
    sounds.stopMusic(0);
    const playing = playMusic(context(), destination(), 'music/welcome', 0.55);
    if (!playing) return 0;
    music = playing;
    voice.ignoreFor(playing.ms + 200);
    return playing.ms;
  },

  /** Fades out whatever music is playing and listens to the microphone again. */
  stopMusic(fadeMs = 400): void {
    if (!music) return;
    music.stop(fadeMs);
    music = null;
    voice.listenAgain(fadeMs + 100);
  },

  /**
   * The farewell melody, music-box style. Always the same one (D-26).
   * Returns how long it lasts, in ms.
   */
  farewell(): number {
    sounds.stopMusic(0);
    const playing = playMusic(context(), destination(), 'music/farewell', 0.8);
    if (playing) {
      music = playing;
      voice.ignoreFor(playing.ms + 200);
      return playing.ms;
    }
    // Without the file: a short music-box tune generated by code.
    // C major, slow, ending on the tonic.
    const notes: Array<[note: number, beats: number]> = [
      [659, 1], [784, 1], [1047, 2], [880, 1], [784, 1], [659, 2],
      [587, 1], [659, 1], [784, 2], [659, 1], [587, 1], [523, 4],
    ];
    const beat = 330;
    let when = 0;
    for (const [note, beats] of notes) {
      tone({ from: note, to: note, ms: beat * beats + 500, volume: 0.2, delay: when });
      tone({ from: note * 2, to: note * 2, ms: 260, volume: 0.05, delay: when });
      when += beat * beats;
    }
    voice.ignoreFor(when + 600);
    return when + 600;
  },

  /**
   * Repeats the child's vocalization in a high pitch. Returns how long it lasts, in ms.
   */
  echo(v: Vocalization): number {
    // The tail is the 250 ms of silence the detector waited for before ending the voice.
    const useful = Math.max(0, v.samples.length - Math.round(v.sampleRate * 0.2));
    if (useful < v.sampleRate * 0.08) return 0;
    const c = context();
    const buffer = c.createBuffer(1, useful, v.sampleRate);
    const data = buffer.getChannelData(0);
    let peak = 0.0001;
    for (let i = 0; i < useful; i++) peak = Math.max(peak, Math.abs(v.samples[i]!));
    const gain = Math.min(0.7 / peak, 12);
    const edge = Math.min(useful / 2, Math.round(v.sampleRate * 0.015));
    for (let i = 0; i < useful; i++) {
      const ramp = Math.min(1, i / edge, (useful - 1 - i) / edge);
      data[i] = v.samples[i]! * gain * ramp;
    }
    const source = c.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 1.5;
    source.connect(destination());
    source.start(c.currentTime + 0.12);
    const ms = (buffer.duration / 1.5) * 1000 + 120;
    voice.ignoreFor(ms + 250);
    return ms;
  },

  /** The cat picks up a crumb: a short "ting" that climbs a pentatonic scale with each one. */
  crumb(count = 0): void {
    voice.ignoreFor(140);
    const scale = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3];
    const note = 784 * (scale[count % 5] ?? 1) * 2 ** (Math.floor(count / 5) % 2);
    tone({ from: note, to: note * 1.02, ms: 90, volume: 0.16, wave: 'triangle' });
  },

  // --- Sounds for the Nonsense scene ------------------------------------------

  /** Something inflating like a balloon: a wobbly rising tone. */
  inflate(ms = 900): void {
    voice.ignoreFor(ms + 100);
    const steps = 4;
    for (let i = 0; i < steps; i++) {
      const from = 220 + i * 90;
      tone({ from, to: from + 120, ms: ms / steps, volume: 0.14, wave: 'square', delay: (i * ms) / steps });
    }
  },

  /** A big pop. */
  explode(): void {
    voice.ignoreFor(380);
    noise(320, 700, 0.35, 0.6);
    tone({ from: 300, to: 60, ms: 260, volume: 0.3 });
  },

  /** One wing flap. */
  flap(): void {
    voice.ignoreFor(120);
    noise(90, 500, 0.09, 1.5);
  },

  /** One little step. Alternate `high` for a left-right feel. */
  step(high = false): void {
    voice.ignoreFor(90);
    tone({ from: high ? 900 : 700, to: high ? 760 : 560, ms: 60, volume: 0.14, wave: 'triangle' });
  },

  /** Rain falling for a while. */
  rain(ms = 1800): void {
    voice.ignoreFor(ms + 100);
    noise(ms, 2600, 0.12, 0.7);
  },

  /** Spinning like a top: a tone wobbling faster and higher. */
  whirl(ms = 1500): void {
    voice.ignoreFor(ms + 100);
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const f = 300 + i * 60;
      tone({ from: f, to: f * 1.5, ms: ms / steps, volume: 0.12, wave: 'triangle', delay: (i * ms) / steps });
    }
  },

  /** Someone blowing out candles. */
  blow(): void {
    voice.ignoreFor(650);
    noise(600, 900, 0.22, 0.5);
  },

  /** Sliding down: a long falling whistle. */
  slide(ms = 900): void {
    voice.ignoreFor(ms + 100);
    tone({ from: 1400, to: 300, ms, volume: 0.16 });
  },

  /** A car horn: two short beeps. */
  honk(): void {
    voice.ignoreFor(560);
    tone({ from: 392, to: 392, ms: 170, volume: 0.1, wave: 'square' });
    tone({ from: 392, to: 392, ms: 200, volume: 0.1, wave: 'square', delay: 230 });
  },

  /** A little bird: three quick chirps going up. */
  tweet(): void {
    voice.ignoreFor(420);
    [0, 110, 220].forEach((delay, i) => tone({ from: 2600 + i * 250, to: 3400 + i * 250, ms: 80, volume: 0.1, delay }));
  },

  // --- Sounds for the Memory scene -------------------------------------------

  /** A card turns over: a soft papery "fwip" with a tiny lift. */
  cardFlip(): void {
    voice.ignoreFor(160);
    noise(110, 2600, 0.07, 1.1);
    tone({ from: 520, to: 780, ms: 80, volume: 0.06, wave: 'triangle' });
  },

  /** Found one: a bright rising "ta-da-ding". */
  found(): void {
    voice.ignoreFor(620);
    [659, 880, 1319].forEach((note, i) => tone({ from: note, to: note, ms: 220, volume: 0.2, wave: 'triangle', delay: i * 90 }));
    tone({ from: 2637, to: 2637, ms: 260, volume: 0.05, delay: 180 });
  },
};
