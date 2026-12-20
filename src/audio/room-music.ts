// The speaker's music in the sleeping cat's room: a loop from a file, or, when the file is missing,
// a small quiet tune made on the spot, so the game works either way.
//
// The voice: ordinary game sounds call `voice.ignoreFor(ms)` so the detector does not take them for
// the child. Music cannot do that for its whole length (the voice would be deaf for as long as it
// plays), so a song from a file does NOT: it plays quietly (below the effects), the detector learns
// its level as "background noise" and a voice has to rise above that, and every few beats the music
// takes a small breath (a dip) so the detector's estimate can come down and a voice can start.
// The synthesized fallback is made of short notes, so it does ignore the voice for each note.

import { DIP_EVERY_BEATS, beatMs, synthBeat, type Song } from '../content/room-party';
import { ROOM_SONG_FILES, bufferOf, loadFiles } from './files';
import { destination, noise, tone } from './sounds';
import { voice } from './voice';

/** How loud a song from a file is: well under the effects (the shared output is already at 0.9). */
export const MUSIC_LEVEL = 0.38;
/** During a breath the music is this much of its level, for `DIP_MS`. */
export const DIP_LEVEL = 0.5;
export const DIP_MS = 350;

export interface RoomMusic {
  /** Where the sound comes from. */
  readonly mode: 'file' | 'synth';
  /** Beat number `index` (0 is the first of the song) is coming in `inMs` ms. Call it a little ahead of time. */
  beat(index: number, inMs: number): void;
  /** Fades out and stops. */
  stop(fadeMs?: number): void;
}

let loading: Promise<void> | null = null;

function context(): AudioContext {
  return destination().context as AudioContext;
}

/**
 * Loads the four songs, one after the other so the first is ready soonest. They are loaded when the
 * room opens, not when the game starts; asking again does nothing. A song that is not there is left out.
 */
export function loadRoomSongs(): Promise<void> {
  loading ??= (async () => {
    const c = context();
    for (const file of ROOM_SONG_FILES) await loadFiles(c, [file]);
  })().catch(() => undefined);
  return loading;
}

/** Whether this song would play from its file now. */
export function songLoaded(song: Song): boolean {
  return bufferOf(song.file) !== undefined;
}

/** Starts a song: from its file if it is loaded, otherwise the small tune. */
export function startRoomSong(song: Song): RoomMusic {
  const buffer = bufferOf(song.file);
  return buffer ? fromFile(buffer) : synthesized(song);
}

function fromFile(buffer: AudioBuffer): RoomMusic {
  const c = context();
  const source = c.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const breath = c.createGain();
  const level = c.createGain();
  const now = c.currentTime;
  level.gain.setValueAtTime(0.0001, now);
  level.gain.linearRampToValueAtTime(MUSIC_LEVEL, now + 0.15);
  source.connect(breath).connect(level).connect(destination());
  source.start();
  // The first moment (the sound coming in) is not the child.
  voice.ignoreFor(450);
  let stopped = false;
  return {
    mode: 'file',
    beat(index, inMs) {
      if (stopped || index === 0 || index % DIP_EVERY_BEATS !== 0) return;
      const at = c.currentTime + inMs / 1000;
      breath.gain.setTargetAtTime(DIP_LEVEL, at, 0.03);
      breath.gain.setTargetAtTime(1, at + DIP_MS / 1000, 0.06);
    },
    stop(fadeMs = 500) {
      if (stopped) return;
      stopped = true;
      const end = c.currentTime + fadeMs / 1000;
      level.gain.cancelScheduledValues(c.currentTime);
      level.gain.setValueAtTime(level.gain.value, c.currentTime);
      level.gain.linearRampToValueAtTime(0.0001, end);
      source.stop(end + 0.05);
    },
  };
}

function synthesized(song: Song): RoomMusic {
  const bm = beatMs(song.bpm);
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let stopped = false;
  voice.ignoreFor(300);
  /** Runs `action` when the beat arrives (timers are cleared when the song stops). */
  const at = (inMs: number, action: () => void): void => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!stopped) action();
    }, inMs);
    timers.add(timer);
  };
  return {
    mode: 'synth',
    beat(index, inMs) {
      if (stopped) return;
      const now = synthBeat(song, index);
      if (now.kick) tone({ from: 160, to: 55, ms: 150, volume: 0.15, delay: inMs });
      if (now.hat) at(inMs, () => noise(60, 6000, 0.03, 2));
      for (const note of now.notes) {
        const ms = Math.min(1500, Math.max(260, note.beats * bm * 0.9));
        tone({ from: note.hz, to: note.hz, ms, volume: 0.07, wave: 'triangle', delay: inMs });
        tone({ from: note.hz * 2, to: note.hz * 2, ms: ms * 0.5, volume: 0.02, delay: inMs });
      }
      // The detector is deaf only while the sound begins (a short moment on each beat), not between beats.
      if (now.kick || now.hat || now.notes.length > 0) at(inMs, () => voice.ignoreFor(now.notes.length > 0 ? 260 : 170));
    },
    stop() {
      stopped = true;
      timers.forEach(clearTimeout);
      timers.clear();
    },
  };
}
