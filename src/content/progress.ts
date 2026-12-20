// The level of a game goes up and down by itself, from how the child is doing
// (the adult no longer sets it in the panel). Slow on purpose: up only after
// three comfortable rounds in a row, down after two hard ones in a row, so a
// single good or bad round changes nothing.

export type Level = 1 | 2 | 3;
/** How a finished round went: comfortably, normally, or with a lot of trouble. */
export type Outcome = 'easy' | 'ok' | 'hard';

export interface Progress {
  level: Level;
  /** Comfortable rounds in a row at this level. */
  easy: number;
  /** Hard rounds in a row at this level. */
  hard: number;
}

export const EASY_TO_RISE = 3;
export const HARD_TO_DROP = 2;

export function advance(p: Progress, outcome: Outcome): Progress {
  const easy = outcome === 'easy' ? p.easy + 1 : outcome === 'hard' ? 0 : p.easy;
  const hard = outcome === 'hard' ? p.hard + 1 : 0;
  if (easy >= EASY_TO_RISE && p.level < 3) return { level: (p.level + 1) as Level, easy: 0, hard: 0 };
  if (hard >= HARD_TO_DROP && p.level > 1) return { level: (p.level - 1) as Level, easy: 0, hard: 0 };
  return { level: p.level, easy: Math.min(easy, EASY_TO_RISE), hard: Math.min(hard, HARD_TO_DROP) };
}

/** A maze: comfortable under `easySeconds` for its level, hard over three times that. */
export const MAZE_EASY_SECONDS: Record<Level, number> = { 1: 25, 2: 40, 3: 60 };
export function mazeOutcome(level: Level, seconds: number): Outcome {
  const easy = MAZE_EASY_SECONDS[level];
  return seconds <= easy ? 'easy' : seconds > easy * 3 ? 'hard' : 'ok';
}

/** A memory board: comfortable with at most one wrong pair per pair, hard over three per pair. */
export function memoryOutcome(pairs: number, wrongPairs: number): Outcome {
  return wrongPairs <= pairs ? 'easy' : wrongPairs > pairs * 3 ? 'hard' : 'ok';
}
