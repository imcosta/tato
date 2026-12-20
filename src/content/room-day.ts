// The day of Tato's room, as plain numbers (no Phaser): how tired he gets from what the child does
// with him, and what he dreams of when he is put to bed. The bedtime feature (src/game/room/bedtime.ts)
// listens to the room and feeds it here. Nothing in it is ever shown as a bar or a score: it only
// decides when Tato yawns and when the blanket becomes the thing to touch.

import type { Did } from '../game/room/types';

/** Tiredness at which Tato is sleepy. */
export const SLEEPY_AT = 1;
/** What a thing done for the first time adds. About 11 different things make him sleepy. */
export const THING = 0.095;
/** Each repeat of the very same thing adds this fraction of the one before: the same thing over and over counts less and less. */
export const REPEAT_KEEPS = 0.5;
/** Time awake alone makes him sleepy after this long (ms), if little else happens. */
export const AWAKE_MS_TO_SLEEPY = 240_000;
/** In a dark room he gets sleepy this many times faster (by time). */
export const DARK_SPEEDUP = 2.5;
/** A nap on the cushion lowers tiredness by this much. */
export const NAP_REST = 0.15;
/** The most pictures a dream shows, and the most of them that are toys. */
export const DREAM_PICTURES = 5;
export const DREAM_TOYS = 2;

/** Whether something that happened in the room counts as "a thing done" for tiredness. */
export function isThing(what: Did): boolean {
  switch (what) {
    case 'fed':
    case 'petted':
    case 'tickled':
    case 'music':
    case 'party':
    case 'bathed':
      return true;
    default:
      return what.startsWith('toy:');
  }
}

export class Day {
  /** From 0 (rested) to 1 (sleepy). */
  tiredness = 0;
  /** Once sleepy he stays sleepy until the day ends (nothing nags, and nothing takes it back). */
  sleepy = false;
  /** How many times each thing happened today, in the order each first happened. */
  private done = new Map<Did, number>();

  /** Something happened in the room. True if this made him sleepy just now. */
  hear(what: Did): boolean {
    if (what === 'lullaby') return this.becomeSleepy();
    if (!isThing(what)) return false;
    const times = this.done.get(what) ?? 0;
    this.done.set(what, times + 1);
    return this.add(THING * REPEAT_KEEPS ** times);
  }

  /** Time passes. `awake` is whether Tato is awake; asleep nothing grows. True if this made him sleepy just now. */
  pass(ms: number, awake: boolean, dark: boolean): boolean {
    if (!awake) return false;
    return this.add((ms / AWAKE_MS_TO_SLEEPY) * (dark ? DARK_SPEEDUP : 1));
  }

  /** A nap: he rests a little. The day does not end and sleepy is not taken back. */
  napped(): void {
    this.tiredness = Math.max(0, this.tiredness - NAP_REST);
  }

  /** The day ends and a new one starts. */
  reset(): void {
    this.tiredness = 0;
    this.sleepy = false;
    this.done.clear();
  }

  /** What happened today, each thing once, in order. */
  today(): Did[] {
    return [...this.done.keys()];
  }

  private add(amount: number): boolean {
    this.tiredness = Math.min(1, this.tiredness + amount);
    return this.tiredness >= SLEEPY_AT ? this.becomeSleepy() : false;
  }

  private becomeSleepy(): boolean {
    this.tiredness = 1;
    if (this.sleepy) return false;
    this.sleepy = true;
    return true;
  }
}

/** Texture key of the little picture a thing leaves in a dream, or null if it leaves none. */
export function pictureOf(what: Did): string | null {
  switch (what) {
    case 'fed':
      return 'food-fish';
    case 'petted':
      return 'bed-heart';
    case 'tickled':
      return 'bed-feather';
    case 'music':
    case 'lullaby':
      return 'bed-note';
    case 'party':
      return 'bed-disco';
    case 'bathed':
      return 'bed-bubbles';
    default:
      // The blanket is the bed itself, not something to dream of.
      return what.startsWith('toy:') && what !== 'toy:blanket' ? `toy-${what.slice(4)}` : null;
  }
}

/**
 * The pictures of a dream, from what happened today: each different one once, in the order it happened,
 * few toys, at most `DREAM_PICTURES`. A day with nothing in it still dreams of the moon.
 */
export function dreamOf(today: Did[]): string[] {
  const pictures: string[] = [];
  let toys = 0;
  for (const what of today) {
    const key = pictureOf(what);
    if (!key || pictures.includes(key)) continue;
    if (what.startsWith('toy:')) {
      if (toys >= DREAM_TOYS) continue;
      toys++;
    }
    pictures.push(key);
    if (pictures.length >= DREAM_PICTURES) break;
  }
  return pictures.length > 0 ? pictures : ['bed-moon'];
}
