// The games in three groups, by what they ask of the child and not by age: age says little about
// what a child who speaks little is ready for, and the adult knows where the child stands.
// The first-run screens show them like this and suggest the first group plus the memory game,
// which an adult and the child can play together.

import type { TextKey } from '../i18n';

export interface GameGroup {
  /** The text of the group's name (src/i18n), shown to the adult. */
  name: TextKey;
  /** The text of what these games ask, in a few words. */
  asks: TextKey;
  keys: string[];
}

export const GAME_GROUPS: GameGroup[] = [
  { name: 'group.start.name', asks: 'group.start.asks', keys: ['SleepingCat', 'Draw', 'Nonsense', 'FindRed'] },
  { name: 'group.more.name', asks: 'group.more.asks', keys: ['Maze', 'Memory', 'Match'] },
  { name: 'group.challenge.name', asks: 'group.challenge.asks', keys: ['Balloon', 'Lava', 'Seek', 'Fly'] },
];

/** Where a game stands in the grouped list: its group, and its place inside it. */
export function placeInGroups(key: string): { group: number; index: number } | null {
  for (const [group, g] of GAME_GROUPS.entries()) {
    const index = g.keys.indexOf(key);
    if (index >= 0) return { group, index };
  }
  return null;
}
