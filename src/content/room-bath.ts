// The bath and the tickles, as data and pure functions (no Phaser): when Tato gets dirty, how much
// rubbing a bath needs, how much foam and how many bubbles there are, where on him a tap tickles.

import type { Did } from '../game/room/types';

// --- Getting dirty ---------------------------------------------------------------------

/** A bath is wished for after this many things (4 to 6), counted from the last bath. */
export const THINGS_MIN = 4;
export const THINGS_MAX = 6;
/** The same kind of toy touching him again this soon (ms) does not count as another thing. */
export const SAME_TOY_GAP_MS = 800;

export interface Mess {
  /** Things that happened since the last bath. */
  things: number;
  /** How many of them make him dirty. */
  need: number;
  dirty: boolean;
  /** The last toy kind that counted and when, so a toy rolling on him is one thing, not twenty. */
  lastToy: string | null;
  lastToyAt: number;
}

/** `roll` is a number from 0 to 1 (Math.random()). */
export function needFor(roll: number): number {
  return THINGS_MIN + Math.min(THINGS_MAX - THINGS_MIN, Math.floor(roll * (THINGS_MAX - THINGS_MIN + 1)));
}

export function freshMess(roll: number): Mess {
  return { things: 0, need: needFor(roll), dirty: false, lastToy: null, lastToyAt: -Infinity };
}

/** How dirty a thing makes him: eating and playing, a party most. Everything else, nothing. */
export function weightOf(what: Did): number {
  if (what === 'fed') return 1;
  if (what === 'party') return 2;
  if (what.startsWith('toy:')) return 1;
  return 0;
}

/** Counts a thing that happened at `now` (ms). Once dirty he stays dirty until the bath. */
export function addThing(mess: Mess, what: Did, now: number): Mess {
  const weight = weightOf(what);
  if (weight === 0 || mess.dirty) return mess;
  if (what.startsWith('toy:') && what === mess.lastToy && now - mess.lastToyAt < SAME_TOY_GAP_MS) return mess;
  const things = mess.things + weight;
  return {
    ...mess,
    things,
    dirty: things >= mess.need,
    lastToy: what.startsWith('toy:') ? what : mess.lastToy,
    lastToyAt: what.startsWith('toy:') ? now : mess.lastToyAt,
  };
}

/** After a bath he starts clean, and it takes a whole new count to get dirty again. */
export function afterBath(roll: number): Mess {
  return freshMess(roll);
}

// --- The bath ---------------------------------------------------------------------------

/** How far a finger has to travel over Tato (canvas px) to wash him: about four good strokes of his height. */
export const RUB_GOAL = 2000;
/** A single move of the finger counts at most this much (a finger that jumps across the screen is not a long rub). */
export const RUB_STEP_MAX = 160;
/** One puff of foam for this much finger travel, and no more than this many on him. */
export const FOAM_EVERY = 62;
export const FOAM_CAP = 26;
/** With no rubbing for this long (ms) the bath ends by itself. */
export const IDLE_END_MS = 12_000;

/** Adds a finger's travel to what has been rubbed. */
export function rubbed(total: number, travel: number): number {
  return total + Math.max(0, Math.min(travel, RUB_STEP_MAX));
}

/** How washed he is, from 0 to 1. */
export function rubProgress(total: number): number {
  return Math.min(1, total / RUB_GOAL);
}

/** How many puffs of foam the rubbing so far has made (a puff more is made when the rubbing earns one). */
export function foamMade(total: number): number {
  return Math.floor(total / FOAM_EVERY);
}

/** How much of the dirt still shows under the foam: gone a little before the end. */
export function dirtShown(progress: number): number {
  return Math.max(0, 1 - progress / 0.7);
}

/** Soap bubbles floating in the tub: how many may be alive, and how often a new one comes (ms). */
export function bubbleCap(voiceOn: boolean): number {
  return voiceOn ? 10 : 8;
}
export function bubbleEvery(voiceOn: boolean): number {
  return voiceOn ? 420 : 1300;
}

// --- Tickles ----------------------------------------------------------------------------

export type Tickle = 'belly' | 'ears' | 'face';

/**
 * Where a tap on the awake Tato lands. `dx` and `dy` are the tap's distance from the centre of his
 * head (canvas px, y down), `scale` is his size (1 = as he is drawn at 1.15). The lower body is the
 * belly (he laughs); above the eyes is the top of the head and the ears (he purrs); the face and the
 * neck in between keep the usual hop and meow.
 */
export function tickleAt(dx: number, dy: number, scale = 1): Tickle {
  const u = dy / scale;
  if (u > 230) return 'belly';
  if (u < -12 && Math.abs(dx / scale) < 250) return 'ears';
  return 'face';
}

/** A fit of laughter lasts longer with each tap, up to a limit (ms). */
export const LAUGH_STEP_MS = 900;
export const LAUGH_MAX_MS = 3200;
export function laughLeft(left: number): number {
  return Math.min(LAUGH_MAX_MS, Math.max(0, left) + LAUGH_STEP_MS);
}

/** The same for purring. */
export const PURR_STEP_MS = 1500;
export const PURR_MAX_MS = 4500;
export function purrLeft(left: number): number {
  return Math.min(PURR_MAX_MS, Math.max(0, left) + PURR_STEP_MS);
}
