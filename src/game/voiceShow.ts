// What the voice does, shown and never asked for (D-57). Three layers, the same in every game:
//
//  1. Tato does it first. A moment after a game starts, and again after a long while without
//     a voice, Tato opens his mouth, sings, yellow waves leave his mouth and the game's voice
//     effect happens for about a second in front of the child. A model to imitate.
//  2. "I hear you". Each time the microphone hears the child, the same yellow waves appear at
//     the thing the voice moves, so "my sound" and "what happened" belong together.
//  3. One short spoken sentence after the first show of a game in a session, that tells what
//     happens and gives no order ("With the voice, the wind blows!"). The adult can turn it off.
//
// A show never counts as the child's voice (nothing is noted in the session) and must never
// cost the child anything: no slip, no lost turn, no touch ignored.

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { say } from '../audio/words';
import { readSettings } from '../data/settings';
import { PALETTE as P, toNumber } from './colors';

export interface Point {
  x: number;
  y: number;
}

/** How long the pretended voice of a show lasts. */
export const SHOW_MS = 1100;
/** The first show comes after this much calm time in the game. */
export const FIRST_SHOW_AFTER_MS = 3500;
/** Another show comes after this much calm time without a voice. */
export const SHOW_AGAIN_AFTER_MS = 40_000;
/** A show never starts sooner than this after the game stopped being calm. */
export const REST_BEFORE_SHOW_MS = 1500;
/** No more shows than this in one visit to a game. */
export const MAX_SHOWS = 3;

/** The word key of a game's sentence (src/content/words.ts): 'voice-<game key in lowercase>'. */
export const phraseKey = (game: string): string => `voice-${game.toLowerCase()}`;

/** The games whose sentence was already said since the page loaded: once per session each. */
const said = new Set<string>();

/** For the tests: forget which sentences were said. */
export function forgetPhrases(): void {
  said.clear();
}

/**
 * Whether shows run at all. They need a microphone that is listening: showing what the voice
 * does when nothing listens would be a lie. Under an automated browser they stay off, so the
 * other tests are not disturbed, unless the address has ?voiceshow (which also skips the
 * microphone check).
 */
export function showsEnabled(): boolean {
  const forced = new URLSearchParams(location.search).has('voiceshow');
  if (forced) return true;
  if (navigator.webdriver) return false;
  return voice.state === 'listening';
}

/** The waves go in front of the game's things unless the caller says otherwise. */
export const WAVES_DEPTH = 900;

export interface WaveOptions {
  /** 1 = towards the right (the default), -1 = towards the left. */
  dir?: number;
  /** A container the waves are added to (a scrolling world); the points are then in its coordinates. */
  layer?: Phaser.GameObjects.Container;
  depth?: number;
  /** 1 by default. */
  scale?: number;
}

/**
 * The sign of the voice, the same everywhere: three yellow arcs that leave a point and fade,
 * like the lines of sound in a comic.
 */
export function voiceWaves(scene: Phaser.Scene, x: number, y: number, options: WaveOptions = {}): void {
  const dir = Math.sign(options.dir ?? 1) || 1;
  const size = options.scale ?? 1;
  for (let k = 0; k < 3; k++) {
    // A dark line under a bright one: it reads on a light wall and on Tato's dark fur alike.
    const arcs = [
      { width: 16, color: P.starLine },
      { width: 9, color: P.sun },
    ].map(({ width, color }) => {
      const arc = scene.add
        .arc(x, y, 26, -50, 50, false)
        .setStrokeStyle(width, toNumber(color))
        .setClosePath(false)
        .setScale(dir * 0.5 * size, 0.5 * size)
        .setAlpha(0)
        .setDepth(options.depth ?? WAVES_DEPTH);
      options.layer?.add(arc);
      return arc;
    });
    scene.tweens.add({
      targets: arcs,
      x: x + dir * (70 + k * 40) * size,
      y: y - (50 + k * 26) * size,
      scaleX: dir * (1 + k * 0.5) * size,
      scaleY: (1 + k * 0.5) * size,
      alpha: { from: 1, to: 0 },
      delay: k * 130,
      duration: 620,
      ease: 'Sine.out',
      onComplete: () => arcs.forEach((arc) => arc.destroy()),
    });
  }
}

export interface VoiceShowOptions {
  /** The mini-game key (src/game/minigames.ts): it picks the sentence, 'voice-<game>'. */
  game: string;
  /**
   * Whether a show may start now: the game is at rest, nothing is animating that the show would
   * break, the child is not in the middle of a move. Asked every frame while waiting.
   */
  calm: () => boolean;
  /**
   * Where Tato's mouth is now, for the waves of the show. null when Tato is not on the screen:
   * the waves then come from `effectAt`.
   */
  mouth: () => Point | null;
  /** Where the thing the voice moves is now: the waves of "I hear you" appear there. null = no waves. */
  effectAt: () => Point | null;
  /**
   * Shows the voice effect for about SHOW_MS, exactly as a real voice would look, without noting
   * anything in the session and without any cost for the child. Games that read `voice.speaking`
   * every frame can instead read `voice.speaking || show.pretending` and leave this empty.
   */
  demo: () => void;
  /** Called when the pretended voice ends (to undo what `demo` started, if needed). */
  demoEnd?: () => void;
  /** Opens Tato's mouth for the show (usually `(ms) => cat.mouth(ms)`). */
  openMouth?: (ms: number) => void;
  /** Passed on to the waves. */
  waves?: Omit<WaveOptions, 'dir'>;
  /** True for a show that never says the sentence (a side screen of a game, where the sentence would not be true). */
  silent?: boolean;
  /** The side the waves of the show go to: 1 or -1 (default 1). */
  dir?: () => number;
}

/**
 * One per game scene. Create it in `create()` once the scene's things exist; it follows the
 * scene's clock and cleans up on shutdown by itself.
 */
export class VoiceShow {
  /** True while a show pretends there is a voice (about SHOW_MS). */
  pretending = false;
  /** For the tests: shows done, sentences said and times the child's voice drew its waves. */
  shows = 0;
  phrases = 0;
  heard = 0;

  private calmMs = 0;
  private pretendLeft = 0;
  private phraseIn = 0;
  private waitFor = FIRST_SHOW_AFTER_MS;
  private readonly off: Array<() => void>;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly options: VoiceShowOptions,
  ) {
    this.off = [voice.on('voiceStart', () => this.onVoice())];
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.onFrame, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.off.forEach((off) => off());
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.onFrame, this);
      this.pretending = false;
    });
  }

  /** The child's voice: its waves, and the wait for another show starts again. */
  private onVoice(): void {
    this.calmMs = 0;
    this.waitFor = SHOW_AGAIN_AFTER_MS;
    const at = this.options.effectAt();
    if (!at) return;
    this.heard++;
    voiceWaves(this.scene, at.x, at.y, { ...this.options.waves, dir: this.options.dir?.() ?? 1 });
  }

  /** Real time, not the smoothed frame time: on a slow tablet the show must not come late. */
  private onFrame(): void {
    this.tick(0, Math.min(this.scene.game.loop.rawDelta, 100));
  }

  /** Moves the show's clock on by `delta` ms (the tests call it to skip the wait). */
  tick(_time: number, delta: number): void {
    // The show's own clock, counted here: a scene may clear its timers between rounds.
    if (this.pretending) {
      this.pretendLeft -= delta;
      if (this.pretendLeft <= 0) {
        this.pretending = false;
        this.options.demoEnd?.();
      }
    }
    if (this.phraseIn > 0) {
      this.phraseIn -= delta;
      if (this.phraseIn <= 0) this.sayPhrase();
    }
    // Asked each time: the microphone may start listening after the scene began.
    if (this.pretending || this.shows >= MAX_SHOWS || !showsEnabled()) return;
    if (voice.speaking) return;
    if (!this.options.calm()) {
      // After something happened, a show waits for a real rest again.
      this.calmMs = Math.min(this.calmMs, this.waitFor - REST_BEFORE_SHOW_MS);
      return;
    }
    this.calmMs += delta;
    if (this.calmMs >= this.waitFor) this.showNow();
  }

  /** Does a show right away (the scene decides nothing: also used by the tests). */
  showNow(): void {
    if (this.pretending) return;
    this.shows++;
    this.calmMs = 0;
    this.waitFor = SHOW_AGAIN_AFTER_MS;
    this.pretending = true;
    const sung = sounds.sing();
    this.options.openMouth?.(SHOW_MS);
    const from = this.options.mouth() ?? this.options.effectAt();
    if (from) voiceWaves(this.scene, from.x, from.y, { ...this.options.waves, dir: this.options.dir?.() ?? 1 });
    this.options.demo();
    this.pretendLeft = SHOW_MS;
    this.phraseIn = Math.max(SHOW_MS, sung) + 150;
  }

  private sayPhrase(): void {
    if (this.options.silent || said.has(this.options.game) || !readSettings().voicePhrase) return;
    said.add(this.options.game);
    if (say(phraseKey(this.options.game)) > 0) this.phrases++;
  }
}
