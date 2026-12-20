import { describe, expect, it } from 'vitest';
import { DRAW_SHEET } from '../src/art/draw';
import { MEMORY_SHEET } from '../src/art/memory';
import { CAT_SHEET } from '../src/art/cat';
import { toSvg } from '../src/art/svg';
import { StrokePainter } from '../src/game/draw/brushes';
import { PALETTE } from '../src/game/colors';
import {
  BRUSHES,
  DRAW_COLORS,
  MISCHIEFS,
  PAPER_BOX,
  PAPER_SCALE,
  SHEET_HEIGHT,
  SHEET_WIDTH,
  STICKERS,
  STICKER_MAX_SCALE,
  STICKER_MIN_SCALE,
  STICKER_SCALE_STEP,
  TRAY_COLUMNS,
  TRAY_ROWS,
  UNDO_STEPS,
  UndoLog,
  catAt,
  clampStickerScale,
  looseControls,
  markAmount,
  mulberry32,
  planMischief,
  rainbowColor,
  staticControls,
  stepStickerScale,
  toScreen,
  toSheet,
  trayControls,
  type Control,
} from '../src/content/draw';
import { WORDS } from '../src/content/words';

const HOME = { x: 0, y: 0, w: 230, h: 230 };
const CLOCK = { x: 1920 - 230, y: 0, w: 230, h: 230 };
const box = (c: Control): { l: number; t: number; r: number; b: number } => ({ l: c.x - c.w / 2, t: c.y - c.h / 2, r: c.x + c.w / 2, b: c.y + c.h / 2 });
const overlap = (a: Control, b: Control): boolean => {
  const p = box(a);
  const q = box(b);
  return p.l < q.r && q.l < p.r && p.t < q.b && q.t < p.b;
};
const touchesZone = (c: Control, z: { x: number; y: number; w: number; h: number }): boolean => {
  const p = box(c);
  return p.l < z.x + z.w && z.x < p.r && p.t < z.y + z.h && z.y < p.b;
};

describe('sticker size', () => {
  it('stays between the limits', () => {
    expect(clampStickerScale(0.01)).toBe(STICKER_MIN_SCALE);
    expect(clampStickerScale(99)).toBe(STICKER_MAX_SCALE);
    expect(clampStickerScale(1.7)).toBe(1.7);
  });

  it('each press of bigger and smaller changes it by one step and stops at the ends', () => {
    expect(stepStickerScale(1, 1)).toBeCloseTo(STICKER_SCALE_STEP, 10);
    expect(stepStickerScale(1, -1)).toBeCloseTo(1 / STICKER_SCALE_STEP, 10);
    let scale = 1;
    for (let i = 0; i < 50; i++) scale = stepStickerScale(scale, 1);
    expect(scale).toBe(STICKER_MAX_SCALE);
    for (let i = 0; i < 50; i++) scale = stepStickerScale(scale, -1);
    expect(scale).toBe(STICKER_MIN_SCALE);
  });

  it('from the start size, the buttons can reach both ends in a few presses', () => {
    let up = 1;
    let presses = 0;
    while (up < STICKER_MAX_SCALE) {
      up = stepStickerScale(up, 1);
      presses++;
    }
    let down = 1;
    let smaller = 0;
    while (down > STICKER_MIN_SCALE) {
      down = stepStickerScale(down, -1);
      smaller++;
    }
    expect(presses).toBeLessThanOrEqual(5);
    expect(smaller).toBeLessThanOrEqual(5);
  });
});

describe('the undo list', () => {
  it('keeps the last UNDO_STEPS operations and hands back the older ones, oldest first', () => {
    const log = new UndoLog<number>();
    const evicted: number[] = [];
    for (let i = 1; i <= UNDO_STEPS + 3; i++) evicted.push(...log.push(i));
    expect(evicted).toEqual([1, 2, 3]);
    expect(log.steps).toBe(UNDO_STEPS);
    expect(log.items[0]).toBe(4);
  });

  it('pops the newest first and is empty at the end', () => {
    const log = new UndoLog<string>(3);
    log.push('a');
    log.push('b');
    expect(log.pop()).toBe('b');
    expect(log.pop()).toBe('a');
    expect(log.pop()).toBeUndefined();
    expect(log.steps).toBe(0);
  });

  it('replaying what is left after undo gives what was there before the undone step', () => {
    // The sheet is (base + the operations): a model with numbers added in order.
    const log = new UndoLog<number>(4);
    let base = 0;
    const state = (): number => base + log.items.reduce((a, b) => a + b, 0);
    for (let i = 1; i <= 6; i++) for (const old of log.push(i)) base += old;
    const full = state();
    const last = log.pop()!;
    expect(state()).toBe(full - last);
    expect(base).toBe(1 + 2);
  });
});

describe('colours, brushes and stickers', () => {
  it('has the colours of a box of crayons, all different, and red is one of them', () => {
    expect(DRAW_COLORS).toHaveLength(9);
    expect(new Set(DRAW_COLORS.map((c) => c.hex)).size).toBe(9);
    expect(DRAW_COLORS.map((c) => c.key)).toContain('red');
    for (const c of DRAW_COLORS) expect(c.hex).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('says the colours that have a word, and every word is one the game has', () => {
    for (const c of DRAW_COLORS.filter((c) => c.word)) expect(WORDS[c.word!], c.key).toBeDefined();
    expect(DRAW_COLORS.find((c) => c.key === 'blue')!.word).toBe('color-blue');
    expect(DRAW_COLORS.find((c) => c.key === 'brown')!.word).toBeUndefined();
  });

  it('has six brushes and the eraser is the widest', () => {
    expect(BRUSHES.map((b) => b.kind)).toEqual(['marker', 'crayon', 'fat', 'rainbow', 'sparkle', 'eraser']);
    expect(BRUSHES.find((b) => b.kind === 'eraser')!.width).toBe(Math.max(...BRUSHES.map((b) => b.width)));
  });

  it('every sticker is a drawing the game already has, and its word exists', () => {
    const textures = new Set([...Object.keys(MEMORY_SHEET), ...Object.keys(CAT_SHEET)]);
    expect(STICKERS).toHaveLength(TRAY_COLUMNS * TRAY_ROWS);
    expect(new Set(STICKERS.map((s) => s.texture)).size).toBe(STICKERS.length);
    for (const s of STICKERS) {
      expect(textures.has(s.texture), s.texture).toBe(true);
      if (s.word) expect(WORDS[s.word], s.texture).toBeDefined();
    }
  });

  it('the rainbow starts at the colour picked and goes through the others', () => {
    const red = DRAW_COLORS.find((c) => c.key === 'red')!.hex;
    expect(rainbowColor(0, red)).toBe(red);
    const seen = new Set(Array.from({ length: 30 }, (_, i) => rainbowColor(i * 30, red)));
    expect(seen.size).toBeGreaterThan(10);
    for (const c of seen) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    // The same distance always gives the same colour.
    expect(rainbowColor(123, red)).toBe(rainbowColor(123, red));
  });

  it('the random generator is seeded', () => {
    const a = mulberry32(5);
    const b = mulberry32(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(mulberry32(6)()).not.toBe(mulberry32(5)());
  });
});

describe('the layout', () => {
  const fixed = staticControls();

  it('every control is at least 140 px and on the canvas', () => {
    const all = [...fixed, ...trayControls(), ...looseControls(960, 700), ...looseControls(100, 100), ...looseControls(1900, 1190)];
    for (const c of all) {
      expect(c.w, c.id).toBeGreaterThanOrEqual(140);
      expect(c.h, c.id).toBeGreaterThanOrEqual(140);
      const b = box(c);
      expect(b.l, c.id).toBeGreaterThanOrEqual(0);
      expect(b.t, c.id).toBeGreaterThanOrEqual(0);
      expect(b.r, c.id).toBeLessThanOrEqual(1920);
      expect(b.b, c.id).toBeLessThanOrEqual(1200);
    }
  });

  it('nothing touchable is under the home button or the clock', () => {
    for (const c of [...fixed, ...trayControls(), ...looseControls(960, 700), ...looseControls(0, 0), ...looseControls(1920, 1200)]) {
      expect(touchesZone(c, HOME), c.id).toBe(false);
      expect(touchesZone(c, CLOCK), c.id).toBe(false);
    }
  });

  it('controls that are on the screen together do not overlap', () => {
    for (const group of [fixed, trayControls(), looseControls(960, 700), looseControls(300, 900)]) {
      for (const [i, a] of group.entries()) for (const b of group.slice(i + 1)) expect(overlap(a, b), `${a.id} ${b.id}`).toBe(false);
    }
  });

  it('the fixed controls stay clear of the paper, and the tray and the loose buttons stay on it', () => {
    const paper: Control = { id: 'paper', x: PAPER_BOX.left + PAPER_BOX.width / 2, y: PAPER_BOX.top + PAPER_BOX.height / 2, w: PAPER_BOX.width + 34, h: PAPER_BOX.height + 34 };
    for (const c of fixed) expect(overlap(c, paper), c.id).toBe(false);
    for (const c of [...trayControls(), ...looseControls(100, 100), ...looseControls(1900, 1190)]) {
      const b = box(c);
      expect(b.l).toBeGreaterThanOrEqual(box(paper).l);
      expect(b.r).toBeLessThanOrEqual(box(paper).r);
      expect(b.t).toBeGreaterThanOrEqual(box(paper).t);
      expect(b.b).toBeLessThanOrEqual(box(paper).b);
    }
  });

  it('the paper is as big as the sheet times its scale and the two ways of converting agree', () => {
    expect(PAPER_BOX.width).toBeCloseTo(SHEET_WIDTH * PAPER_SCALE, 6);
    expect(PAPER_BOX.height).toBeCloseTo(SHEET_HEIGHT * PAPER_SCALE, 6);
    const back = toSheet(toScreen(300, 500).x, toScreen(300, 500).y);
    expect(back.x).toBeCloseTo(300, 6);
    expect(back.y).toBeCloseTo(500, 6);
  });

  it('the three buttons of a loose sticker are in the order smaller, stick, bigger', () => {
    expect(looseControls(960, 700).map((c) => c.id)).toEqual(['sticker-smaller', 'sticker-stick', 'sticker-bigger']);
  });

  it('the controls have unique ids', () => {
    const ids = [...fixed, ...trayControls()].map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("Tato's mischief", () => {
  const sheetBounds = (x: number, y: number, slack = 0): boolean => x >= -slack && x <= SHEET_WIDTH + slack && y >= -slack && y <= SHEET_HEIGHT + slack;

  it.each(MISCHIEFS)('%s is the same every time for the same seed, and another for another seed', (kind) => {
    expect(planMischief(kind, 42, false)).toEqual(planMischief(kind, 42, false));
    expect(planMischief(kind, 42, false)).not.toEqual(planMischief(kind, 43, false));
  });

  it.each(MISCHIEFS)('%s keeps its marks on the sheet and its times in order', (kind) => {
    for (const seed of [1, 7, 99, 12345, 777777]) {
      for (const big of [false, true]) {
        const plan = planMischief(kind, seed, big);
        expect(plan.marks.length).toBeGreaterThan(2);
        for (const mark of plan.marks) {
          expect(mark.t0).toBeGreaterThanOrEqual(0);
          expect(mark.t1).toBeLessThanOrEqual(1);
          expect(mark.t1).toBeGreaterThanOrEqual(mark.t0);
          if (mark.kind === 'scratch') {
            expect(sheetBounds(mark.x0, mark.y0, 40)).toBe(true);
            expect(sheetBounds(mark.x1, mark.y1, 40)).toBe(true);
          } else if (mark.kind === 'drip') {
            expect(mark.y + mark.length).toBeLessThanOrEqual(SHEET_HEIGHT);
            expect(sheetBounds(mark.x, mark.y)).toBe(true);
          } else {
            expect(sheetBounds(mark.x, mark.y, 20)).toBe(true);
          }
        }
        // Tato is always on the sheet and the clock goes from 0 to 1.
        expect(plan.cat[0]!.t).toBe(0);
        expect(plan.cat[plan.cat.length - 1]!.t).toBe(1);
        plan.cat.forEach((k, i) => {
          expect(sheetBounds(k.x, k.y)).toBe(true);
          if (i > 0) expect(k.t).toBeGreaterThanOrEqual(plan.cat[i - 1]!.t);
        });
        expect(plan.duration).toBeGreaterThan(2000);
        expect(plan.duration).toBeLessThan(5000);
      }
    }
  });

  it('the paw prints walk across the sheet, alternating sides, in step with Tato', () => {
    const plan = planMischief('paws', 3);
    const paws = plan.marks.filter((m) => m.kind === 'paw');
    expect(paws.length).toBeGreaterThanOrEqual(8);
    expect(paws.length).toBe(plan.marks.length);
    const xs = paws.map((p) => (p.kind === 'paw' ? p.x : 0));
    const direction = Math.sign(xs[xs.length - 1]! - xs[0]!);
    for (let i = 1; i < xs.length; i++) expect(Math.sign(xs[i]! - xs[i - 1]!)).toBe(direction);
    expect(Math.abs(xs[xs.length - 1]! - xs[0]!)).toBeGreaterThan(SHEET_WIDTH * 0.6);
    // Each print appears when Tato's feet get there.
    for (const p of paws) {
      if (p.kind !== 'paw') continue;
      const feet = catAt(plan.cat, p.t0);
      expect(Math.hypot(feet.x - p.x, feet.y - p.y)).toBeLessThan(110);
    }
  });

  it('the splash is a puddle, drops and drips, in that order, under the can', () => {
    const plan = planMischief('splash', 5);
    expect(plan.can).toBeDefined();
    const kinds = plan.marks.map((m) => m.kind);
    expect(kinds[0]).toBe('blob');
    expect(kinds.filter((k) => k === 'drop').length).toBeGreaterThanOrEqual(9);
    expect(kinds.filter((k) => k === 'drip').length).toBeGreaterThanOrEqual(4);
    const blob = plan.marks[0]!;
    expect(blob.t0).toBeGreaterThan(plan.can!.tip);
    for (const m of plan.marks) if (m.kind === 'drip') expect(m.t1).toBeGreaterThan(m.t0 + 0.2);
    // The drips grow from the puddle.
    if (blob.kind === 'blob') for (const m of plan.marks) if (m.kind === 'drip') expect(Math.abs(m.x - blob.x)).toBeLessThan(blob.radius);
  });

  it('the scratches come in sets of parallel claw marks, one set after the other', () => {
    const plan = planMischief('scratch', 8);
    const lines = plan.marks.filter((m) => m.kind === 'scratch');
    expect(lines.length).toBe(plan.marks.length);
    expect(lines.length).toBeGreaterThanOrEqual(9);
    const sets = new Map<number, typeof lines>();
    for (const l of lines) if (l.kind === 'scratch') sets.set(l.t1, [...(sets.get(l.t1) ?? []), l]);
    expect(sets.size).toBe(3);
    for (const set of sets.values()) {
      expect(set.length).toBeGreaterThanOrEqual(3);
      const angles = set.map((l) => (l.kind === 'scratch' ? Math.atan2(l.y1 - l.y0, l.x1 - l.x0) : 0));
      for (const a of angles) expect(a).toBeCloseTo(angles[0]!, 6);
    }
    expect(planMischief('scratch', 8, true).marks.length).toBeGreaterThan(plan.marks.length);
  });

  it('with the voice every mischief is a bit bigger', () => {
    const small = planMischief('paws', 4, false).marks.length;
    const big = planMischief('paws', 4, true).marks.length;
    expect(big).toBeLessThan(small + 1);
    const a = planMischief('paws', 4, false).marks[0]!;
    const b = planMischief('paws', 4, true).marks[0]!;
    if (a.kind === 'paw' && b.kind === 'paw') expect(b.size).toBeGreaterThan(a.size);
    const puddleA = planMischief('splash', 4, false).marks[0]!;
    const puddleB = planMischief('splash', 4, true).marks[0]!;
    if (puddleA.kind === 'blob' && puddleB.kind === 'blob') expect(puddleB.radius).toBeGreaterThan(puddleA.radius);
  });

  it('a mark is complete at its end time and nothing before its start', () => {
    const plan = planMischief('splash', 2);
    for (const m of plan.marks) {
      expect(markAmount(m, m.t0 - 0.01)).toBe(0);
      expect(markAmount(m, m.t1)).toBe(1);
      expect(markAmount(m, 1)).toBe(1);
      const mid = markAmount(m, (m.t0 + m.t1) / 2);
      expect(mid).toBeGreaterThanOrEqual(0);
      expect(mid).toBeLessThanOrEqual(1);
    }
  });

  it('Tato goes between his keys softly and stays at the ends', () => {
    const keys = [
      { t: 0, x: 100, y: 500 },
      { t: 0.5, x: 300, y: 500 },
      { t: 1, x: 300, y: 600 },
    ];
    expect(catAt(keys, -1)).toEqual({ x: 100, y: 500 });
    expect(catAt(keys, 0.25).x).toBeCloseTo(200, 6);
    expect(catAt(keys, 5)).toEqual({ x: 300, y: 600 });
  });
});

describe('the drawings of the sheet', () => {
  it('has the door icon and a drawing for every control and every brush', () => {
    expect(DRAW_SHEET['icon-draw']).toMatchObject({ width: 300, height: 300 });
    for (const b of BRUSHES) expect(DRAW_SHEET[`draw-tool-${b.kind}`], b.kind).toBeDefined();
    for (const c of DRAW_COLORS) expect(DRAW_SHEET[`draw-blob-${c.key}`], c.key).toBeDefined();
    for (const key of ['draw-undo', 'draw-stickers', 'draw-tray-close', 'draw-mischief', 'draw-hang', 'draw-bigger', 'draw-smaller', 'draw-stick', 'draw-tile', 'draw-tile-on', 'draw-ring', 'draw-cell']) {
      expect(DRAW_SHEET[key], key).toBeDefined();
    }
  });

  it.each(Object.entries(DRAW_SHEET))('%s does not repeat attributes in a tag and has no dark outline', (_key, drawing) => {
    const svg = toSvg(drawing);
    for (const tag of svg.match(/<[a-z][^>]*>/g) ?? []) {
      const names = [...tag.matchAll(/\s([a-z-]+)=/g)].map((m) => m[1]);
      expect(new Set(names).size, tag).toBe(names.length);
    }
    expect(svg).not.toMatch(/#3d405b|#2b2d42/i);
  });
});

// What the voice does to a brush (the show on the sheet, D-57, must show exactly this and nothing else).
describe('what the voice does to a line', () => {
  /** A 2D context that only counts: the outlined stars of the voice, and the widths the lines are stroked with. */
  function counting(): { ctx: CanvasRenderingContext2D; stars: () => number; widths: () => number[] } {
    let stars = 0;
    const widths = new Set<number>();
    const noop = (): void => {};
    const ctx = {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineCap: '',
      lineJoin: '',
      globalAlpha: 1,
      beginPath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      closePath: noop,
      arc: noop,
      ellipse: noop,
      fill: noop,
      stroke(this: { strokeStyle: string; lineWidth: number }) {
        if (this.strokeStyle === PALETTE.starLine) stars++;
        else widths.add(this.lineWidth);
      },
    };
    return { ctx: ctx as unknown as CanvasRenderingContext2D, stars: () => stars, widths: () => [...widths].sort((a, b) => a - b) };
  }

  function paint(kind: (typeof BRUSHES)[number]['kind'], voice: boolean): { stars: number; widths: number[] } {
    const count = counting();
    const painter = new StrokePainter(count.ctx, BRUSHES.find((b) => b.kind === kind)!, '#4f93d6', 7);
    for (let i = 0; i < 30; i++) painter.add(100 + i * 12, 300 + Math.sin(i / 3) * 30, voice);
    painter.end();
    return { stars: count.stars(), widths: count.widths() };
  }

  it('adds stars beside the line with every brush but the eraser, and never changes the width', () => {
    for (const brush of BRUSHES) {
      const plain = paint(brush.kind, false);
      const spoken = paint(brush.kind, true);
      expect(plain.stars, brush.kind).toBe(0);
      expect(spoken.widths, brush.kind).toEqual(plain.widths);
      if (brush.kind === 'eraser') expect(spoken.stars).toBe(0);
      else expect(spoken.stars, brush.kind).toBeGreaterThan(3);
    }
  });

  it('makes Tato\'s mischief bigger: bigger paws and puddle, one more set of scratches', () => {
    const size = (kind: (typeof MISCHIEFS)[number], big: boolean): number => {
      const marks = planMischief(kind, 11, big).marks;
      if (kind === 'scratch') return marks.length;
      return Math.max(...marks.map((m) => ('size' in m ? m.size : 'radius' in m ? m.radius : 0)));
    };
    for (const kind of MISCHIEFS) expect(size(kind, true), kind).toBeGreaterThan(size(kind, false));
  });
});
