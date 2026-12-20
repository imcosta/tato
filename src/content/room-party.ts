// The speaker's songs and the maths of the party: which songs there are, how Tato dances to each,
// where the soft spots of light glide, and the little tune that plays when a song file is missing.
// Data and pure functions only (no Phaser), so it can be tested.

import type { RoomSongFile } from '../audio/files';

export type SongKey = 'calm' | 'jolly' | 'disco' | 'lullaby';
export type Mood = 'calm' | 'jolly' | 'party' | 'sleepy';
export type Dance = 'rock' | 'hop' | 'party' | 'yawn';

export interface Song {
  key: SongKey;
  /** The loop (about 30 s, it must repeat without a gap). Without the file a small tune is synthesized. */
  file: RoomSongFile;
  bpm: number;
  mood: Mood;
  dance: Dance;
  /** A lively song wakes Tato up when he sleeps; the lullaby does not. */
  wakes: boolean;
  /** The song turns itself off after this long without a touch (a tablet left alone must not play for ever). */
  maxMs: number;
  /** The colour of this song's little light on the speaker. */
  color: number;
  /** Soft kick per beat of a bar of four ('x' = kick, 'h' = a soft hat, '.' = nothing). */
  rhythm: string;
  /** The tune of the synthesized fallback over `LOOP_BEATS` beats: [beat, frequency in Hz, beats it lasts]. */
  tune: Array<[beat: number, hz: number, beats: number]>;
}

/** The synthesized tunes loop every this many beats. */
export const LOOP_BEATS = 8;

export const SONGS: readonly Song[] = [
  {
    key: 'calm',
    file: 'music/room-calm',
    bpm: 90,
    mood: 'calm',
    dance: 'rock',
    wakes: true,
    maxMs: 150_000,
    color: 0x9cc7a0,
    rhythm: 'x...',
    tune: [[0, 523, 2], [2, 659, 2], [4, 784, 2], [6, 659, 2]],
  },
  {
    key: 'jolly',
    file: 'music/room-jolly',
    bpm: 120,
    mood: 'jolly',
    dance: 'hop',
    wakes: true,
    maxMs: 150_000,
    color: 0xf0cd62,
    rhythm: 'x.x.',
    tune: [[0, 523, 1], [1, 659, 1], [2, 784, 1], [3, 659, 1], [4, 880, 1], [5, 784, 1], [6, 659, 1], [7, 523, 1]],
  },
  {
    key: 'disco',
    file: 'music/room-disco',
    bpm: 118,
    mood: 'party',
    dance: 'party',
    wakes: true,
    maxMs: 150_000,
    color: 0xb2a3d6,
    rhythm: 'xhxh',
    tune: [[0, 440, 1.5], [2, 523, 1], [3, 659, 1], [4, 440, 1.5], [6, 587, 1], [7, 523, 1]],
  },
  {
    key: 'lullaby',
    file: 'music/room-lullaby',
    bpm: 70,
    mood: 'sleepy',
    dance: 'yawn',
    wakes: false,
    maxMs: 70_000,
    color: 0x77a9cf,
    rhythm: '....',
    tune: [[0, 659, 2], [2, 587, 2], [4, 523, 3], [7, 392, 1]],
  },
];

/** The room's veil while the disco plays: dim and cosy, not dark. */
export const PARTY_DIM = 0.45;

/** Which song a touch brings: the first when it is off, then the next ones, and off after the last. */
export function nextSong(current: number | null): number | null {
  if (current === null) return 0;
  return current + 1 < SONGS.length ? current + 1 : null;
}

/** How long one beat lasts, in ms. */
export function beatMs(bpm: number): number {
  return 60_000 / bpm;
}

/** How many beats begin in the time after `fromMs` up to and including `toMs` (the song starts with a beat at 0). */
export function beatsBetween(fromMs: number, toMs: number, bpm: number): number {
  const b = beatMs(bpm);
  return Math.floor(toMs / b + 1e-9) - Math.floor(fromMs / b + 1e-9);
}

/** 1 right on a beat, falling fast and smoothly to nearly 0 before the next one (a speaker cone's punch). */
export function beatPulse(elapsedMs: number, bpm: number): number {
  const b = beatMs(bpm);
  const phase = (((elapsedMs % b) + b) % b) / b;
  return Math.exp(-phase * 5.5);
}

/** What Tato does on a beat. */
export interface Moves {
  /** A little jump (it lands with a soft thud, so not on every beat). */
  hop: boolean;
  /** A quick turn around: only the party and the child's voice. */
  spin: boolean;
  face: 'happy' | 'yawning' | null;
  /** A note floats out of the speaker. */
  note: boolean;
  /** Some toys on the floor hop a little. */
  toys: boolean;
}

/** What happens on the beat number `beat` (0 is the first one of the song). Pure. */
export function movesOn(song: Song, beat: number): Moves {
  switch (song.dance) {
    case 'rock':
      return { hop: false, spin: false, face: beat % 8 === 4 ? 'happy' : null, note: beat % 2 === 0, toys: false };
    case 'hop':
      return { hop: beat % 4 === 2, spin: false, face: beat % 4 === 0 ? 'happy' : null, note: true, toys: false };
    case 'party':
      return { hop: beat % 4 === 2, spin: beat % 16 === 8, face: beat % 4 === 0 ? 'happy' : null, note: beat % 2 === 0, toys: beat % 2 === 1 };
    case 'yawn':
      return { hop: false, spin: false, face: beat % 16 === 6 ? 'yawning' : null, note: beat % 4 === 0, toys: false };
  }
}

/** How the body sways to a song. */
export interface Sway {
  lean: number;
  stretch: number;
  periodMs: number;
}

/** The sway at `elapsedMs` into the song (the lullaby slows down and quietens as it goes). Pure. */
export function swayFor(song: Song, elapsedMs: number): Sway {
  const period = 2 * beatMs(song.bpm);
  switch (song.dance) {
    case 'rock':
      return { lean: 0.07, stretch: 0.03, periodMs: period };
    case 'hop':
      return { lean: 0.13, stretch: 0.07, periodMs: period };
    case 'party':
      return { lean: 0.17, stretch: 0.1, periodMs: period };
    case 'yawn': {
      const slow = Math.min(1, elapsedMs / 40_000);
      return { lean: 0.06 * (1 - 0.6 * slow), stretch: 0.025 * (1 - 0.6 * slow), periodMs: period * (1 + 0.8 * slow) };
    }
  }
}

// --- The soft spots of light of the party --------------------------------------------------

/** How many spots glide over the room. */
export const SPOTS = 6;

/** One spot: its colour, size and the slow loops it follows. */
interface SpotPlan {
  color: number;
  scale: number;
  cx: number;
  cy: number;
  ax: number;
  ay: number;
  wx: number;
  wy: number;
  px: number;
  py: number;
}

// Soft but clear colours of light (they are ADDED to the dim room, so they must not be near white). Frequencies in radians per ms (a whole loop takes 30 to 60 s).
export const SPOT_PLANS: readonly SpotPlan[] = [
  { color: 0x8a5cf0, scale: 1.6, cx: 520, cy: 520, ax: 520, ay: 260, wx: 0.00013, wy: 0.00017, px: 0, py: 1 },
  { color: 0xffb84a, scale: 1.4, cx: 1500, cy: 420, ax: 380, ay: 200, wx: 0.00016, wy: 0.00011, px: 2, py: 0.5 },
  { color: 0x2fc4e6, scale: 1.7, cx: 1050, cy: 780, ax: 700, ay: 230, wx: 0.00011, wy: 0.00015, px: 4, py: 3 },
  { color: 0xff7ac0, scale: 1.5, cx: 400, cy: 900, ax: 330, ay: 180, wx: 0.00018, wy: 0.00013, px: 1, py: 5 },
  { color: 0x4fe0a0, scale: 1.4, cx: 1560, cy: 860, ax: 300, ay: 210, wx: 0.00014, wy: 0.00019, px: 5, py: 2 },
  { color: 0x6f8bff, scale: 1.6, cx: 1000, cy: 340, ax: 620, ay: 150, wx: 0.00012, wy: 0.00014, px: 3, py: 4 },
];

/** Where spot `index` is when its clock reads `phaseMs`. Writes into `out` so a frame allocates nothing. */
export function spotAt(index: number, phaseMs: number, out: { x: number; y: number }): void {
  const p = SPOT_PLANS[index % SPOTS]!;
  out.x = p.cx + p.ax * Math.sin(phaseMs * p.wx + p.px);
  out.y = p.cy + p.ay * Math.sin(phaseMs * p.wy + p.py);
}

/** How much faster the spots glide for a moment after the child's voice (1 = normal). */
export function spotSpeed(boost: number): number {
  return 1 + 1.5 * Math.min(1, Math.max(0, boost));
}

// --- The tune that plays when a song file is missing -----------------------------------------

/** What the synthesized song sounds on one beat. */
export interface SynthBeat {
  kick: boolean;
  hat: boolean;
  notes: Array<{ hz: number; beats: number }>;
}

export function synthBeat(song: Song, beat: number): SynthBeat {
  const mark = song.rhythm[((beat % 4) + 4) % 4];
  const inLoop = ((beat % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;
  return {
    kick: mark === 'x',
    hat: mark === 'h',
    notes: song.tune.filter(([at]) => at === inLoop).map(([, hz, beats]) => ({ hz, beats })),
  };
}

/** How often (in beats) the music takes a small breath so the microphone can hear a voice: see `src/audio/room-music.ts`. */
export const DIP_EVERY_BEATS = 4;
