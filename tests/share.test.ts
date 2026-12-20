import { describe, expect, it } from 'vitest';
import { drawingFileNames } from '../src/data/share';

const at = (y: number, m: number, d: number, h = 10, min = 0): number => new Date(y, m - 1, d, h, min).getTime();

describe('the file names of the drawings', () => {
  it('uses the day, in the device time zone', () => {
    expect(drawingFileNames([at(2026, 12, 19)])).toEqual(['tato-2026-12-19.png']);
    expect(drawingFileNames([at(2026, 1, 5, 23, 59)])).toEqual(['tato-2026-01-05.png']);
  });

  it('numbers the later drawings of a day, by the order they were drawn, whatever the order given', () => {
    const names = drawingFileNames([at(2026, 12, 19, 15), at(2026, 12, 19, 9), at(2026, 12, 20), at(2026, 12, 19, 12)]);
    expect(names).toEqual(['tato-2026-12-19-3.png', 'tato-2026-12-19.png', 'tato-2026-12-20.png', 'tato-2026-12-19-2.png']);
  });

  it('never repeats a name, even for the same instant', () => {
    const same = at(2026, 12, 19);
    expect(new Set(drawingFileNames([same, same, same])).size).toBe(3);
  });
});
