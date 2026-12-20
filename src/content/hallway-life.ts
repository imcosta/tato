// The small things that change in the hallway from one day to the next (D-43),
// so the house feels alive. Pure data and arithmetic, no Phaser.
//
// What never changes: the doors, their order, the window and the rug. Each
// day brings at most two small details in fixed kinds of places (on the floor
// in front of a pair of doors, on the wall above it). They stay the same the
// whole day, and touching one makes it do its little gesture: nothing is won
// or lost. Adding a detail is one entry here plus its drawing in
// src/art/hallway-life.ts.

import { DOOR_GAP, FIRST_DOOR_X, FLOOR, PAIR_PITCH, type HallwayLayout } from '../game/hallway';

export type Place = 'floor' | 'wall';
/** What a detail does when it is touched. */
export type Gesture = 'roll' | 'peek' | 'shake' | 'hop' | 'tilt' | 'wave' | 'flutter' | 'spin';

export interface Detail {
  /** Texture key of its drawing. */
  key: string;
  place: Place;
  gesture: Gesture;
}

export const DETAILS: readonly Detail[] = [
  { key: 'life-yarn', place: 'floor', gesture: 'roll' },
  { key: 'life-mouse', place: 'floor', gesture: 'peek' },
  { key: 'life-plant', place: 'floor', gesture: 'shake' },
  { key: 'life-boots', place: 'floor', gesture: 'hop' },
  { key: 'life-snail', place: 'floor', gesture: 'peek' },
  { key: 'life-picture', place: 'wall', gesture: 'tilt' },
  { key: 'life-pennants', place: 'wall', gesture: 'wave' },
  { key: 'life-butterfly', place: 'wall', gesture: 'flutter' },
  { key: 'life-star', place: 'wall', gesture: 'spin' },
];

/** Height of the two kinds of places: on the floor in front of the doors, on the wall above them. */
export const PLACE_Y: Record<Place, number> = { floor: FLOOR + 150, wall: 190 };

export interface Placed extends Detail {
  /** Centre, in hallway coordinates. */
  x: number;
  y: number;
}

/** Days since 1970 in local time: the hallway changes at the family's midnight. */
export function dayNumber(date: Date): number {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
}

/** A stable pseudo-random integer from two numbers (no state, the same every time). */
function mix(a: number, b: number): number {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * The details of a day: one on the floor and one on the wall, and about one
 * day in four only one of them, so that some days are calmer. Each stands
 * by a pair of doors, on different pairs when the hallway has
 * more than one. The same detail never comes back the next day.
 */
export function detailsOfDay(day: number, layout: HallwayLayout): Placed[] {
  const pairs = Math.ceil(layout.doors.length / 2);
  if (pairs === 0) return [];
  // Each kind takes turns by day; the two pools have different sizes, so the pairs keep changing.
  const pick = (place: Place): Detail => {
    const pool = DETAILS.filter((d) => d.place === place);
    return pool[day % pool.length]!;
  };
  const centre = (pair: number): number => FIRST_DOOR_X + DOOR_GAP / 2 + pair * PAIR_PITCH;
  // On the wall the middle of a pair already has a picture: the free spot is above the door nearer the window.
  const wallSpot = (pair: number): number =>
    pair * PAIR_PITCH + (pair % 2 === 0 ? FIRST_DOOR_X + DOOR_GAP + 60 : FIRST_DOOR_X - 60);
  const floorPair = mix(day, 11) % pairs;
  const wallPair = pairs > 1 ? (floorPair + 1 + (mix(day, 23) % (pairs - 1))) % pairs : floorPair;
  const placed: Placed[] = [
    { ...pick('floor'), x: centre(floorPair), y: PLACE_Y.floor },
    { ...pick('wall'), x: wallSpot(wallPair), y: PLACE_Y.wall },
  ];
  const calm = mix(day, 37) % 4;
  return calm === 0 ? [placed[0]!] : calm === 1 && day % 2 === 0 ? [placed[1]!] : placed;
}
