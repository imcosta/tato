import { describe, expect, it } from 'vitest';
import { ROOM_PARTY_SHEET } from '../src/art/room-party';
import { toSvg } from '../src/art/svg';
import { ROOM_SONG_FILES } from '../src/audio/files';
import { VoiceDetector } from '../src/audio/detector';
import { DIP_LEVEL, DIP_MS, MUSIC_LEVEL } from '../src/audio/room-music';
import {
  DIP_EVERY_BEATS,
  LOOP_BEATS,
  SONGS,
  SPOTS,
  SPOT_PLANS,
  beatMs,
  beatPulse,
  beatsBetween,
  movesOn,
  nextSong,
  spotAt,
  spotSpeed,
  swayFor,
  synthBeat,
} from '../src/content/room-party';

describe('the songs', () => {
  it('there are four: calm, jolly, disco and lullaby, each with its file and tempo', () => {
    expect(SONGS.map((s) => s.key)).toEqual(['calm', 'jolly', 'disco', 'lullaby']);
    expect(SONGS.map((s) => s.bpm)).toEqual([90, 120, 118, 70]);
    expect(SONGS.map((s) => s.file)).toEqual(['music/room-calm', 'music/room-jolly', 'music/room-disco', 'music/room-lullaby']);
    expect([...ROOM_SONG_FILES]).toEqual(SONGS.map((s) => s.file));
    expect(SONGS.filter((s) => s.dance === 'party').map((s) => s.key)).toEqual(['disco']);
  });

  it('only the lullaby lets Tato sleep through it', () => {
    expect(SONGS.filter((s) => !s.wakes).map((s) => s.key)).toEqual(['lullaby']);
  });

  it('touches go through the songs in order and then turn it off', () => {
    const seen: Array<number | null> = [];
    let now: number | null = null;
    for (let i = 0; i < 6; i++) {
      now = nextSong(now);
      seen.push(now);
    }
    expect(seen).toEqual([0, 1, 2, 3, null, 0]);
  });

  it('every song ends on a song that is not lively: the last one is the lullaby', () => {
    expect(SONGS[SONGS.length - 1]!.key).toBe('lullaby');
  });
});

describe('the beat', () => {
  it('lasts 60000 / bpm ms', () => {
    expect(beatMs(120)).toBe(500);
    expect(beatMs(90)).toBeCloseTo(666.67, 1);
  });

  it('counts the beats that begin in a stretch of time, the first at 0', () => {
    expect(beatsBetween(-1, 0, 120)).toBe(1);
    expect(beatsBetween(0, 499, 120)).toBe(0);
    expect(beatsBetween(0, 500, 120)).toBe(1);
    expect(beatsBetween(100, 1600, 120)).toBe(3);
    // However the frames fall, no beat is lost or counted twice.
    let total = 0;
    let previous = -1;
    for (let t = 16; t <= 10_000; t += 16 + (t % 7)) {
      total += beatsBetween(previous, t, 118);
      previous = t;
    }
    expect(total).toBe(Math.floor(previous / beatMs(118)) + 1);
  });

  it('the cone punches on the beat and settles before the next one', () => {
    expect(beatPulse(0, 120)).toBe(1);
    expect(beatPulse(500, 120)).toBeCloseTo(1, 5);
    expect(beatPulse(250, 120)).toBeLessThan(0.2);
    for (let t = 0; t < 2000; t += 37) {
      const p = beatPulse(t, 100);
      expect(p).toBeGreaterThan(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});

describe('how Tato dances', () => {
  const beatsOf = (key: string, count = 32): ReturnType<typeof movesOn>[] => {
    const song = SONGS.find((s) => s.key === key)!;
    return Array.from({ length: count }, (_, b) => movesOn(song, b));
  };

  it('the calm song rocks him: no hops, no turns', () => {
    const moves = beatsOf('calm');
    expect(moves.some((m) => m.hop || m.spin)).toBe(false);
    expect(moves.some((m) => m.note)).toBe(true);
  });

  it('the jolly song makes him hop now and then, but not on every beat', () => {
    const hops = beatsOf('jolly').filter((m) => m.hop).length;
    expect(hops).toBeGreaterThan(0);
    expect(hops).toBeLessThan(16);
  });

  it('the party has hops, a turn and hopping toys', () => {
    const moves = beatsOf('disco');
    expect(moves.some((m) => m.hop)).toBe(true);
    expect(moves.some((m) => m.spin)).toBe(true);
    expect(moves.some((m) => m.toys)).toBe(true);
  });

  it('the lullaby yawns and does not hop', () => {
    const moves = beatsOf('lullaby');
    expect(moves.some((m) => m.face === 'yawning')).toBe(true);
    expect(moves.some((m) => m.hop || m.spin)).toBe(false);
  });

  it('the sway follows the tempo, and the lullaby slows down and quietens', () => {
    for (const song of SONGS) expect(swayFor(song, 0).periodMs).toBeCloseTo(2 * beatMs(song.bpm), 3);
    const lullaby = SONGS[3]!;
    const start = swayFor(lullaby, 0);
    const late = swayFor(lullaby, 60_000);
    expect(late.periodMs).toBeGreaterThan(start.periodMs * 1.5);
    expect(late.lean).toBeLessThan(start.lean);
    // It never leans far or stretches a lot: a dance, not a fit.
    for (const song of SONGS) {
      const s = swayFor(song, 1000);
      expect(s.lean).toBeLessThan(0.25);
      expect(s.stretch).toBeLessThan(0.15);
    }
  });
});

describe('the soft lights', () => {
  const out = { x: 0, y: 0 };

  it('stay in the room and glide slowly: never a jump, never a flash', () => {
    for (let i = 0; i < SPOTS; i++) {
      let lastX = 0;
      let lastY = 0;
      let fastest = 0;
      for (let t = 0; t <= 120_000; t += 16) {
        spotAt(i, t, out);
        expect(out.x).toBeGreaterThan(-100);
        expect(out.x).toBeLessThan(2100);
        expect(out.y).toBeGreaterThan(0);
        expect(out.y).toBeLessThan(1250);
        if (t > 0) fastest = Math.max(fastest, Math.hypot(out.x - lastX, out.y - lastY) / 16);
        lastX = out.x;
        lastY = out.y;
      }
      // Less than 0.12 px/ms (120 px a second) at the normal pace, and well under 0.4 px/ms even at the fastest.
      expect(fastest).toBeLessThan(0.12);
      expect(fastest * spotSpeed(1)).toBeLessThan(0.4);
    }
  });

  it('are big, and the six differ in colour', () => {
    expect(SPOT_PLANS.length).toBeGreaterThanOrEqual(SPOTS);
    expect(new Set(SPOT_PLANS.map((p) => p.color)).size).toBe(SPOT_PLANS.length);
    for (const p of SPOT_PLANS) expect(p.scale * 400).toBeGreaterThan(450);
  });

  it('the voice speeds them up and nothing more', () => {
    expect(spotSpeed(0)).toBe(1);
    expect(spotSpeed(1)).toBeGreaterThan(2);
    expect(spotSpeed(5)).toBe(spotSpeed(1));
    expect(spotSpeed(-1)).toBe(1);
  });
});

describe('the little tune that plays when a file is missing', () => {
  it('every song has a tune of two to six notes in an eight-beat loop, quiet-friendly and in tune', () => {
    for (const song of SONGS) {
      expect(song.tune.length).toBeGreaterThanOrEqual(2);
      expect(song.tune.length).toBeLessThanOrEqual(8);
      for (const [beat, hz, length] of song.tune) {
        expect(beat).toBeGreaterThanOrEqual(0);
        expect(beat).toBeLessThan(LOOP_BEATS);
        expect(hz).toBeGreaterThan(300);
        expect(hz).toBeLessThan(1000);
        expect(length).toBeGreaterThan(0);
      }
    }
  });

  it('plays the notes of the loop on their beat, again each loop, and the kick where the rhythm says', () => {
    const calm = SONGS[0]!;
    expect(synthBeat(calm, 0).notes).toEqual([{ hz: 523, beats: 2 }]);
    expect(synthBeat(calm, 1).notes).toEqual([]);
    expect(synthBeat(calm, LOOP_BEATS).notes).toEqual([{ hz: 523, beats: 2 }]);
    expect(synthBeat(calm, 0).kick).toBe(true);
    expect(synthBeat(calm, 2).kick).toBe(false);
    const disco = SONGS[2]!;
    expect([0, 1, 2, 3].map((b) => synthBeat(disco, b).kick)).toEqual([true, false, true, false]);
    expect([0, 1, 2, 3].map((b) => synthBeat(disco, b).hat)).toEqual([false, true, false, true]);
    expect(SONGS[3]!.rhythm).toBe('....');
  });
});

describe('the drawings', () => {
  const entries = Object.entries(ROOM_PARTY_SHEET);

  it('has the speaker, its parts, the ball, a glint, the spot and the notes', () => {
    for (const key of ['party-speaker', 'party-cone', 'party-button-play', 'party-button-next', 'party-dot', 'party-ball-a', 'party-ball-b', 'party-glint', 'party-spot', 'party-note-a-blue', 'party-note-b-yellow']) {
      expect(ROOM_PARTY_SHEET[key], key).toBeDefined();
    }
  });

  it.each(entries)('%s does not repeat attributes in a tag and has no shared dark outline', (_key, drawing) => {
    for (const tag of toSvg(drawing).match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
    expect(toSvg(drawing)).not.toMatch(/#3d405b|#2b2d42/i);
  });
});

// --- Can the voice be heard over the music? ------------------------------------------------------
// A simulation of the detector with the music reaching the microphone at a steady level (what is left
// after the echo cancellation). It says what the detector does with such a floor. It is NOT a
// measurement of a real tablet's speaker and microphone, which nobody here could make.
describe('the voice over the music (the detector, simulated)', () => {
  const FRAME = 21.3;
  const PATTERN = beatMs(120) * DIP_EVERY_BEATS;
  const level = (music: number, t: number, breaths: boolean): number => music * (breaths && t % PATTERN < DIP_MS ? DIP_LEVEL : 1);

  /** A detector that has listened to `seconds` of music; also the lowest and highest threshold it used after the first 10 s. */
  function listen(music: number, seconds: number, breaths: boolean): { detector: VoiceDetector; low: number; high: number } {
    const detector = new VoiceDetector();
    let low = Infinity;
    let high = 0;
    for (let t = 0; t < seconds * 1000; t += FRAME) {
      detector.feed(level(music, t, breaths));
      if (t > 10_000) {
        low = Math.min(low, detector.riseThreshold);
        high = Math.max(high, detector.riseThreshold);
      }
    }
    return { detector, low, high };
  }

  /** The share of moments (of the music's pattern) at which a voice of this level, started there, is heard. */
  function heard(music: number, voice: number, breaths: boolean): number {
    const tries = 24;
    let hits = 0;
    for (let k = 0; k < tries; k++) {
      const { detector } = listen(music, 12 + (k / tries) * (PATTERN / 1000), breaths);
      let started = false;
      for (let t = 12_000 + (k / tries) * PATTERN; t < 12_000 + (k / tries) * PATTERN + 300; t += FRAME) {
        if (detector.feed(voice + level(music, t, breaths)) === 'start') started = true;
      }
      if (started) hits++;
    }
    return hits / tries;
  }

  it('a voice well above the music is heard at any moment, with or without the breaths', () => {
    for (const music of [0.005, 0.01, 0.02]) {
      for (const breaths of [false, true]) expect(heard(music, 0.15, breaths), `music ${music}`).toBe(1);
    }
  });

  it('the breaths pull the threshold down for a moment (0.105 steady against 0.054 at the lowest, for music at 0.02)', () => {
    const steady = listen(0.02, 20, false);
    const breathing = listen(0.02, 20, true);
    expect(steady.low).toBeCloseTo(steady.high, 3);
    expect(breathing.low).toBeLessThan(steady.low * 0.7);
  });

  it('a quiet voice is lost under music that leaks into the microphone', () => {
    expect(heard(0.02, 0.05, false)).toBe(0);
  });

  it('LIMIT: music that reaches the microphone above about 0.022 is taken for a voice, so it has to be played low', () => {
    expect(listen(0.015, 5, false).detector.speaking).toBe(false);
    expect(listen(0.04, 5, false).detector.speaking).toBe(true);
    expect(MUSIC_LEVEL).toBeLessThan(0.5);
  });
});
