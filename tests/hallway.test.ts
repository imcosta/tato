import { describe, expect, it } from 'vitest';
import { DOOR_TONES } from '../src/art/house';
import { PALETTE } from '../src/game/colors';
import { doorInView, hallwayLayout, scrollOf, stretchShowing } from '../src/game/hallway';

describe('hallway layout', () => {
  it('with up to four doors everything is on one screen, as the house always was', () => {
    const layout = hallwayLayout(4);
    expect(layout.doors).toEqual([230, 590, 1330, 1690]);
    expect(layout.stretches).toBe(1);
    expect(layout.width).toBe(1920);
    expect(layout.spots).toEqual([960]);
    expect(hallwayLayout(3).stretches).toBe(1);
  });

  it('every two more doors add one stretch', () => {
    expect([5, 6, 7, 8, 9].map((n) => hallwayLayout(n).stretches)).toEqual([2, 2, 3, 3, 4]);
    expect(hallwayLayout(9).width).toBe(1920 + 3 * 1100);
  });

  it('every door can be seen whole at some stretch, and each step keeps a door already seen', () => {
    for (let n = 5; n <= 12; n++) {
      const layout = hallwayLayout(n);
      for (let d = 0; d < n; d++) {
        expect(layout.spots.some((_, k) => doorInView(layout, d, k)), `door ${d} of ${n}`).toBe(true);
      }
      for (let k = 0; k + 1 < layout.stretches; k++) {
        const shared = layout.doors.filter((_, d) => doorInView(layout, d, k) && doorInView(layout, d, k + 1));
        expect(shared.length, `stretches ${k} and ${k + 1} of ${n}`).toBeGreaterThan(0);
      }
      // The last stretch does not run past the end of the hallway.
      expect(scrollOf(layout.stretches - 1) + 1920).toBe(layout.width);
    }
  });

  it('coming back from a door shows the stretch where that door is', () => {
    const layout = hallwayLayout(9);
    expect(stretchShowing(layout, 8, 3)).toBe(3);
    expect(stretchShowing(layout, 2, 1)).toBe(1); // in view on stretch 1: stay there
    expect(stretchShowing(layout, 2, 0)).toBe(0);
    expect(stretchShowing(layout, 8, 0)).toBe(3); // not in view: the first stretch that shows it
    expect(stretchShowing(layout, -1, 2)).toBe(2); // no door: just the stretch
    expect(stretchShowing(hallwayLayout(5), 0, 7)).toBe(0); // fewer stretches now: clamped
  });

  it('a gift in any place of the hallway has a stretch that shows it whole (the house starts there)', () => {
    for (let n = 1; n <= 10; n++) {
      const layout = hallwayLayout(n);
      for (let d = 0; d < n; d++) {
        const stretch = stretchShowing(layout, d, 0);
        expect(doorInView(layout, d, stretch), `door ${d} of ${n}`).toBe(true);
        // The first stretch that shows it, so the cat's rug is as far left as it can be.
        expect(stretch === 0 || !doorInView(layout, d, stretch - 1)).toBe(true);
      }
    }
  });

  it('the layout depends only on the number of doors, never on which game stands where', () => {
    // The tone of a door comes from its registry entry (doorColor), not from its place: the layout has no tone.
    expect(Object.keys(hallwayLayout(5)).sort()).toEqual(['doors', 'spots', 'stretches', 'width']);
  });

  it('door tones are soft palette colours, never the hero red', () => {
    for (const tone of DOOR_TONES) expect(PALETTE[tone]).not.toBe(PALETTE.red);
    expect(new Set(DOOR_TONES).size).toBe(DOOR_TONES.length);
  });
});
