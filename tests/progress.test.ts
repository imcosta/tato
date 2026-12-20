import { describe, expect, it } from 'vitest';
import { advance, mazeOutcome, memoryOutcome, type Outcome, type Progress } from '../src/content/progress';

const play = (start: Progress, outcomes: Outcome[]): Progress => outcomes.reduce(advance, start);
const fresh = (level: 1 | 2 | 3): Progress => ({ level, easy: 0, hard: 0 });

describe('the level follows the child', () => {
  it('goes up only after three comfortable rounds in a row', () => {
    expect(play(fresh(1), ['easy', 'easy']).level).toBe(1);
    expect(play(fresh(1), ['easy', 'easy', 'easy'])).toEqual(fresh(2));
    expect(play(fresh(1), ['easy', 'easy', 'hard', 'easy', 'easy']).level).toBe(1);
  });
  it('a normal round does not break a comfortable run, but does break a hard one', () => {
    expect(play(fresh(1), ['easy', 'ok', 'easy', 'easy']).level).toBe(2);
    expect(play(fresh(2), ['hard', 'ok', 'hard']).level).toBe(2);
  });
  it('goes down after two hard rounds in a row', () => {
    expect(play(fresh(3), ['hard']).level).toBe(3);
    expect(play(fresh(3), ['hard', 'hard'])).toEqual(fresh(2));
  });
  it('stays inside 1..3', () => {
    expect(play(fresh(3), Array(9).fill('easy')).level).toBe(3);
    expect(play(fresh(1), Array(9).fill('hard')).level).toBe(1);
  });
  it('judges a maze by its time and a memory board by its wrong pairs', () => {
    expect([mazeOutcome(1, 20), mazeOutcome(1, 50), mazeOutcome(1, 80)]).toEqual(['easy', 'ok', 'hard']);
    expect([memoryOutcome(4, 4), memoryOutcome(4, 9), memoryOutcome(4, 13)]).toEqual(['easy', 'ok', 'hard']);
  });
});
