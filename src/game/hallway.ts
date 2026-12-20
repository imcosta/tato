// Where things stand along the house's hallway. Pure numbers, no Phaser, so
// the layout can be unit tested and the painting (src/art/hallway.ts) and the
// scene (House.ts) agree.
//
// The first screen is the house as it always was: two doors, the window with
// the cat's rug below it, two doors. With more doors the same pattern goes on
// to the right: a pair of doors every PAIR_PITCH, and between two pairs a
// landmark (a window) with a rug where the cat rests. One "stretch" is one
// step of PAIR_PITCH: it brings one new pair into view and keeps the pair
// that was on the right, now on the left, as an anchor.

/** Design width of the screen (as screen.ts; repeated so this file has no Phaser). */
const SCREEN = 1920;

/** Where the wall meets the floor; doors stand on it. */
export const FLOOR = 850;
/** Centre of the first door. */
export const FIRST_DOOR_X = 230;
/** Between the centres of the two doors of a pair. */
export const DOOR_GAP = 360;
/** From one pair to the next: also how far one stretch scrolls. */
export const PAIR_PITCH = 1100;
/** Width of a door, and its touch area. */
export const DOOR_WIDTH = 340;
/** Doors that fit on the first screen; with more, the hallway scrolls. */
export const SCREEN_DOORS = 4;

export interface HallwayLayout {
  /** Centre x of each door, in hallway coordinates (the first screen is x 0..1920). */
  doors: number[];
  /** How many scroll positions there are (1: no scrolling, no arrows). */
  stretches: number;
  /** Total design width of the hallway. */
  width: number;
  /** For each stretch, where the cat rests: the middle of the screen, under a window. */
  spots: number[];
}

export function hallwayLayout(count: number): HallwayLayout {
  const doors = Array.from({ length: count }, (_, i) => FIRST_DOOR_X + Math.floor(i / 2) * PAIR_PITCH + (i % 2) * DOOR_GAP);
  const stretches = count <= SCREEN_DOORS ? 1 : 1 + Math.ceil((count - SCREEN_DOORS) / 2);
  const spots = Array.from({ length: stretches }, (_, k) => SCREEN / 2 + k * PAIR_PITCH);
  return { doors, stretches, width: SCREEN + (stretches - 1) * PAIR_PITCH, spots };
}

/** How far the hallway is scrolled at a stretch. */
export const scrollOf = (stretch: number): number => stretch * PAIR_PITCH;

/** Whether a door is wholly on the 1920-wide screen at a stretch. */
export function doorInView(layout: HallwayLayout, door: number, stretch: number): boolean {
  const x = layout.doors[door]! - scrollOf(stretch);
  return x - DOOR_WIDTH / 2 >= 0 && x + DOOR_WIDTH / 2 <= SCREEN;
}

/**
 * The stretch to show for a door: `preferred` if the door is in view there
 * (the stretch the child was on), otherwise the first one that shows it.
 */
export function stretchShowing(layout: HallwayLayout, door: number, preferred: number): number {
  const clamped = Math.max(0, Math.min(layout.stretches - 1, preferred));
  if (door < 0 || door >= layout.doors.length || doorInView(layout, door, clamped)) return clamped;
  for (let k = 0; k < layout.stretches; k++) if (doorInView(layout, door, k)) return k;
  return clamped;
}
