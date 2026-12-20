// What Tato feels like, as pictures in a thought bubble: which wish comes next, how long it
// stays and what fulfils it. Pure logic, no Phaser. A wish is only a proposal: nothing is ever
// wrong, nothing is counted against the child.

export type WishKind = 'food' | 'ball' | 'yarn' | 'caress' | 'music' | 'bath' | 'bed';

/** The wishes that are not caused by a state of the room, in the order they rotate. */
export const ROTATION: readonly WishKind[] = ['food', 'ball', 'caress', 'yarn', 'music'];

/** Milliseconds: the first wish after he wakes up, how long one stays and the pause between two. */
export const WISH_TIMING = { first: 6000, stay: 20000, pause: 8000 } as const;

export interface NextWishInput {
  sleepy: boolean;
  dirty: boolean;
  /** The wish before this one, so it is never the same twice in a row. */
  last: WishKind | null;
  /** Where the rotation stands (the index of the next wish of ROTATION). */
  cursor: number;
}

/** The next wish: sleepy beats dirty beats the rest, which rotate; never the one he just had. */
export function nextWish({ sleepy, dirty, last, cursor }: NextWishInput): { kind: WishKind; cursor: number } {
  const stateDriven: WishKind[] = [];
  if (sleepy) stateDriven.push('bed');
  if (dirty) stateDriven.push('bath');
  const urgent = stateDriven.find((kind) => kind !== last);
  if (urgent) return { kind: urgent, cursor };
  let at = ((cursor % ROTATION.length) + ROTATION.length) % ROTATION.length;
  if (ROTATION[at] === last) at = (at + 1) % ROTATION.length;
  return { kind: ROTATION[at]!, cursor: (at + 1) % ROTATION.length };
}

/** Which things that happen in the room give Tato what he wished for. */
const FULFILLED_BY: Record<WishKind, readonly string[]> = {
  food: ['fed'],
  ball: ['toy:ball'],
  yarn: ['toy:yarn'],
  caress: ['petted', 'tickled'],
  music: ['music', 'party', 'lullaby'],
  bath: ['bathed'],
  bed: ['covered', 'slept'],
};

export function fulfils(wish: WishKind, what: string): boolean {
  return FULFILLED_BY[wish].includes(what);
}

/** The wishes that only make sense while a state of the room holds. */
export function stillWanted(wish: WishKind, state: { sleepy: boolean; dirty: boolean }): boolean {
  if (wish === 'bed') return state.sleepy;
  if (wish === 'bath') return state.dirty;
  return true;
}

export type ClockEvent = 'show' | 'expire' | null;

/**
 * The timing of the wishes. It only counts while Tato is free to wish (awake, nobody holds him, no
 * party music); while he is asleep it starts over, so the first wish comes `first` ms after he wakes.
 */
export class WishClock {
  /** True while a wish is showing. */
  showing = false;
  private left: number = WISH_TIMING.first;

  /** Tato fell asleep (or the room is not his): everything starts over. */
  reset(): void {
    this.showing = false;
    this.left = WISH_TIMING.first;
  }

  /** The wish is over (fulfilled, faded or hidden): a pause, then the next. */
  rest(): void {
    this.showing = false;
    this.left = WISH_TIMING.pause;
  }

  /** Brings the next wish forward (for a test or a forced wish): it counts as shown now. */
  startShowing(): void {
    this.showing = true;
    this.left = WISH_TIMING.stay;
  }

  /** Advances the clock; `free` says Tato may wish now. Returns what is due. */
  tick(deltaMs: number, free: boolean): ClockEvent {
    if (!free) return null;
    this.left -= deltaMs;
    if (this.left > 0) return null;
    if (this.showing) {
      this.rest();
      return 'expire';
    }
    this.startShowing();
    return 'show';
  }
}
