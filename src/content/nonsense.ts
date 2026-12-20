// Content for the Nonsense scene: the things that can be combined and
// what happens when they are. There is no right combination: every pair gives
// an effect, always the same one for the same pair, so the child can repeat
// the one he liked. Adding a thing means adding an entry here and its drawing
// in src/art/nonsense.ts.

export type EffectId =
  | 'fly'
  | 'confetti'
  | 'hat'
  | 'giant'
  | 'rain'
  | 'spin'
  | 'legs'
  | 'bounce'
  // Only used by special combinations.
  | 'moon'
  | 'stroll';

export interface Thing {
  id: string;
  /** Texture key. Its base (bottom center) is the resting point. */
  texture: string;
  width: number;
  height: number;
}

export const THINGS: Thing[] = [
  { id: 'fish', texture: 'thing-fish', width: 260, height: 170 },
  { id: 'shoe', texture: 'thing-shoe', width: 250, height: 160 },
  { id: 'cake', texture: 'thing-cake', width: 240, height: 250 },
  { id: 'ball', texture: 'thing-ball', width: 200, height: 200 },
  { id: 'cloud', texture: 'thing-cloud', width: 280, height: 192 },
  { id: 'car', texture: 'thing-car', width: 280, height: 190 },
  { id: 'hat', texture: 'thing-hat', width: 240, height: 170 },
  { id: 'banana', texture: 'thing-banana', width: 250, height: 170 },
  { id: 'baby', texture: 'thing-baby', width: 210, height: 250 },
  { id: 'duck', texture: 'thing-duck', width: 220, height: 210 },
];

/** The cat is also a target: anything can be dropped on it. */
export const CAT = 'cat';

/** Effects handed out among ordinary pairs. */
export const COMMON_EFFECTS: EffectId[] = ['fly', 'confetti', 'hat', 'giant', 'rain', 'spin', 'legs', 'bounce'];

/** With the cat as target: no extra legs (it has its own) and it never explodes (it is the hero). */
export const CAT_EFFECTS: EffectId[] = ['fly', 'confetti', 'hat', 'giant', 'rain', 'spin', 'bounce'];

export interface Special {
  /** The one playing "a" in the effect (the one that jumps, flies, etc.). */
  a: string;
  /** The one playing "b" (the one that receives). */
  b: string;
  effect: EffectId;
}

/**
 * Combinations with something of their own. They work both ways: if the child
 * drags the cake onto the baby, the one flying to the moon is still the baby.
 */
export const SPECIALS: Special[] = [
  // The joke he made up: the baby gets blown out like the candles and ends up on the moon.
  { a: 'baby', b: 'cake', effect: 'moon' },
  // The fish with a hat walks away.
  { a: 'hat', b: 'fish', effect: 'stroll' },
  // A cloud grows over the cake and rains on the candles.
  { a: 'cloud', b: 'cake', effect: 'rain' },
  // The car grows wings.
  { a: 'ball', b: 'car', effect: 'fly' },
  // The cat with a shoe on its head dances.
  { a: 'shoe', b: CAT, effect: 'hat' },
  { a: 'ball', b: CAT, effect: 'bounce' },
  { a: 'cloud', b: CAT, effect: 'rain' },
  { a: 'duck', b: 'banana', effect: 'spin' },
];

/** Short, stable hash (FNV-1a) of a string. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

export interface Outcome {
  effect: EffectId;
  /** When true, the effect plays with roles swapped: the dropped thing plays "b". */
  swapped: boolean;
}

/**
 * What happens when `dragged` is dropped on `target`. Always something, and
 * always the same thing for the same pair.
 */
export function outcomeFor(dragged: string, target: string): Outcome {
  for (const s of SPECIALS) {
    if (s.a === dragged && s.b === target) return { effect: s.effect, swapped: false };
    // The cat is never dragged, so specials with it only match one way.
    if (s.b === dragged && s.a === target) return { effect: s.effect, swapped: true };
  }
  const list = target === CAT ? CAT_EFFECTS : COMMON_EFFECTS;
  return { effect: list[hash(`${dragged}>${target}`) % list.length]!, swapped: false };
}
