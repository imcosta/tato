// The mini games, in the order their doors stand along the house's hallway.
// This list is the single source of truth: main.ts registers the scenes from
// it, Boot loads their drawings, the house puts up one door per entry and
// the tests walk through it. Adding a game is its own files plus ONE entry
// here (AGENTS.md, "Adding a game").
//
// Which doors the house shows, and in which order, is the adult's choice
// (settings `doors`, D-39): the game never moves a door by itself. Add new
// games at the end of this list; a new game is hidden until the adult enables
// it in the panel. A door keeps its own colour (`doorColor`) wherever it stands.

import type * as Phaser from 'phaser';
import { BALLOON_SHEET } from '../art/balloon';
import { DRAW_SHEET } from '../art/draw';
import { DRAW_GALLERY_SHEET } from '../art/draw-gallery';
import { FIND_RED_SHEET } from '../art/find-red';
import { FLY_SHEET } from '../art/fly';
import type { DoorTone } from '../art/house';
import { LAVA_SHEET } from '../art/lava';
import { MAZE_SHEET } from '../art/maze';
import { MATCH_SHEET } from '../art/match';
import { MEMORY_SHEET } from '../art/memory';
import { NONSENSE_SHEET } from '../art/nonsense';
import { SEEK_SHEET } from '../art/seek';
import type { Sheet } from '../art/svg';
import { TOYS_SHEET } from '../art/toys';
import { DEFAULT_DOORS, readSettings } from '../data/settings';
import { Balloon } from './Balloon';
import { Draw } from './Draw';
import { FindRed, paintFindDoorIcon } from './FindRed';
import { Fly } from './Fly';
import { Lava } from './Lava';
import { Match } from './Match';
import { Maze } from './Maze';
import { Memory } from './Memory';
import { Nonsense } from './Nonsense';
import { Seek } from './Seek';
import { SleepingCat } from './SleepingCat';
import { ROOM_BATH_SHEET } from '../art/room-bath';
import { ROOM_BEDTIME_SHEET } from '../art/room-bedtime';
import { ROOM_PARTY_SHEET } from '../art/room-party';

export interface MiniGame {
  /** Scene key: the scene's own name, also the name the session log uses. */
  key: string;
  /** The Phaser scene class; its constructor must call super(key). */
  scene: new () => Phaser.Scene;
  /** Drawing sheets Boot loads for it (the cat and the house are always loaded). */
  sheets: Sheet[];
  /** Texture key of the icon on its door: 300×300, no text, clear at a glance. */
  icon: string;
  /** Scale of the icon on the door (0.8 for a 300×300 icon). */
  iconScale: number;
  /** Tone of its door: the next one in DOOR_TONES (src/art/house.ts) after the previous entry's. */
  doorColor: DoorTone;
  /** Name of a spoken prompt for the door, for a later feature. Optional. */
  promptKey?: string;
  hooks?: {
    /** Called when the house puts the icon on the door, to adjust it (the find door repaints it in the chosen colour). */
    decorateIcon?: (icon: Phaser.GameObjects.Image) => void;
  };
}

export const MINIGAMES: MiniGame[] = [
  { key: 'SleepingCat', scene: SleepingCat, sheets: [TOYS_SHEET, ROOM_PARTY_SHEET, ROOM_BATH_SHEET, ROOM_BEDTIME_SHEET], icon: 'cat-head-asleep', iconScale: 0.31, doorColor: 'lilac' },
  { key: 'Maze', scene: Maze, sheets: [MAZE_SHEET], icon: 'icon-maze', iconScale: 0.8, doorColor: 'blue' },
  {
    key: 'FindRed',
    scene: FindRed,
    sheets: [FIND_RED_SHEET],
    icon: 'icon-find-red',
    iconScale: 0.8,
    doorColor: 'sage',
    hooks: { decorateIcon: paintFindDoorIcon },
  },
  { key: 'Nonsense', scene: Nonsense, sheets: [NONSENSE_SHEET], icon: 'icon-nonsense', iconScale: 0.8, doorColor: 'yellow' },
  { key: 'Memory', scene: Memory, sheets: [MEMORY_SHEET], icon: 'icon-memory', iconScale: 0.8, doorColor: 'slate' },
  { key: 'Balloon', scene: Balloon, sheets: [BALLOON_SHEET], icon: 'icon-balloon', iconScale: 0.8, doorColor: 'teal' },
  { key: 'Lava', scene: Lava, sheets: [LAVA_SHEET], icon: 'icon-lava', iconScale: 0.8, doorColor: 'lilac' },
  { key: 'Match', scene: Match, sheets: [MATCH_SHEET], icon: 'icon-match', iconScale: 0.8, doorColor: 'blue' },
  { key: 'Seek', scene: Seek, sheets: [SEEK_SHEET], icon: 'icon-seek', iconScale: 0.8, doorColor: 'sage' },
  { key: 'Fly', scene: Fly, sheets: [FLY_SHEET], icon: 'icon-fly', iconScale: 0.8, doorColor: 'yellow' },
  { key: 'Draw', scene: Draw, sheets: [DRAW_SHEET, DRAW_GALLERY_SHEET], icon: 'icon-draw', iconScale: 0.8, doorColor: 'slate' },
  // ── New mini games go here, at the end, one entry each. ──
];

/** The mini game with a key, if there is one. */
export const miniGame = (key: string): MiniGame | undefined => MINIGAMES.find((g) => g.key === key);

/**
 * The doors the house shows: the ones the adult enabled, in the adult's order
 * (settings `doors`; keys of games that no longer exist are skipped). For
 * tests and for trying the hallway, `?doors=N` in the address ignores the
 * settings and repeats the whole registry until there are N doors (the copies
 * open the same games).
 */
export function houseDoors(search = typeof location === 'undefined' ? '' : location.search): MiniGame[] {
  const wanted = Number(new URLSearchParams(search).get('doors'));
  if (!Number.isInteger(wanted) || wanted < 1 || wanted > 40) {
    const enabled = readSettings().doors.map(miniGame).filter((g): g is MiniGame => g !== undefined);
    return enabled.length > 0 ? enabled : DEFAULT_DOORS.map(miniGame).filter((g): g is MiniGame => g !== undefined);
  }
  return Array.from({ length: wanted }, (_, i) => MINIGAMES[i % MINIGAMES.length]!);
}
