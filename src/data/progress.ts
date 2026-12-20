// Keeps each game's level and its run of comfortable or hard rounds (src/content/progress.ts).
// The level itself lives in the settings, where the games already read it.

import { advance, type Level, type Outcome, type Progress } from '../content/progress';
import { readSettings, saveSettings } from './settings';

const KEY = 'cat.progress';
const FIELD = { Maze: 'difficulty', Memory: 'memoryLevel' } as const;
export type LeveledGame = keyof typeof FIELD;

function runs(): Record<string, { easy: number; hard: number }> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, { easy: number; hard: number }>;
  } catch {
    return {};
  }
}

export function levelOf(game: LeveledGame): Level {
  return Math.min(3, Math.max(1, Math.round(readSettings()[FIELD[game]]))) as Level;
}

/** Notes how a round went and returns the level to play next. */
export function noteOutcome(game: LeveledGame, outcome: Outcome): Level {
  const all = runs();
  const before: Progress = { level: levelOf(game), easy: all[game]?.easy ?? 0, hard: all[game]?.hard ?? 0 };
  const after = advance(before, outcome);
  all[game] = { easy: after.easy, hard: after.hard };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // No storage: the level still changes for this visit.
  }
  if (after.level !== before.level) saveSettings({ [FIELD[game]]: after.level });
  return after.level;
}
