import { describe, expect, it } from 'vitest';
import { HALLWAY_LIFE_SHEET } from '../src/art/hallway-life';
import { toSvg } from '../src/art/svg';
import { DETAILS, PLACE_Y, dayNumber, detailsOfDay } from '../src/content/hallway-life';
import { DOOR_WIDTH, FLOOR, hallwayLayout } from '../src/game/hallway';

const DAYS = Array.from({ length: 400 }, (_, i) => 20_000 + i);

describe('the small things of the hallway', () => {
  it('every detail has its drawing, without repeated attributes and without the hero red', () => {
    for (const d of DETAILS) {
      const drawing = HALLWAY_LIFE_SHEET[d.key];
      expect(drawing, d.key).toBeDefined();
      const svg = toSvg(drawing!);
      expect(svg.toLowerCase()).not.toContain('#e8');
      for (const tag of svg.match(/<[a-z][^>]*>/g) ?? []) {
        const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
        expect(new Set(names).size, tag).toBe(names.length);
      }
    }
    expect(Object.keys(HALLWAY_LIFE_SHEET).sort()).toEqual(DETAILS.map((d) => d.key).sort());
  });

  it.each([1, 2, 4, 5, 7, 12])('with %i doors, a day brings one or two details that cover no door', (count) => {
    const layout = hallwayLayout(count);
    for (const day of DAYS) {
      const details = detailsOfDay(day, layout);
      expect(details.length).toBeGreaterThanOrEqual(1);
      expect(details.length).toBeLessThanOrEqual(2);
      for (const d of details) {
        expect(d.x).toBeGreaterThan(0);
        expect(d.x).toBeLessThan(layout.width);
        const drawing = HALLWAY_LIFE_SHEET[d.key]!;
        // Above the doors or on the floor below them: never over a door's touch area.
        if (d.place === 'wall') expect(d.y + drawing.height / 2).toBeLessThanOrEqual(FLOOR - 530);
        else expect(d.y - drawing.height / 2).toBeGreaterThanOrEqual(FLOOR);
        expect(d.y).toBe(PLACE_Y[d.place]);
      }
      expect(DOOR_WIDTH).toBeGreaterThan(0);
    }
  });

  it('is the same all day and never repeats a detail the next day', () => {
    const layout = hallwayLayout(6);
    for (const day of DAYS) {
      expect(detailsOfDay(day, layout)).toEqual(detailsOfDay(day, layout));
      const today = detailsOfDay(day, layout).map((d) => d.key);
      const tomorrow = detailsOfDay(day + 1, layout).map((d) => d.key);
      for (const key of today) expect(tomorrow, `day ${day}`).not.toContain(key);
    }
  });

  it('every detail shows up within a month, and some days are calmer', () => {
    const layout = hallwayLayout(4);
    const seen = new Set<string>();
    let calm = 0;
    for (const day of DAYS.slice(0, 30)) {
      const details = detailsOfDay(day, layout);
      details.forEach((d) => seen.add(d.key));
      if (details.length === 1) calm++;
    }
    expect([...seen].sort()).toEqual(DETAILS.map((d) => d.key).sort());
    expect(calm).toBeGreaterThan(0);
    expect(calm).toBeLessThan(20);
  });

  it('the day changes at local midnight', () => {
    const noon = new Date(2026, 11, 19, 12, 0);
    expect(dayNumber(new Date(2026, 11, 19, 23, 59))).toBe(dayNumber(noon));
    expect(dayNumber(new Date(2026, 11, 20, 0, 1))).toBe(dayNumber(noon) + 1);
  });
});
