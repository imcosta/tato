// Where things hang in the gallery of the Draw door (D-56): pure geometry and rules, no Phaser,
// so it can be tested. The wall shows six frames at a time (three by two) and the child walks
// along it page by page; the newest drawing is the last frame, and the wall opens on its page.

import { FRAME_TONES, type FrameTone } from '../../art/draw-gallery';

export const COLUMNS = 3;
export const ROWS = 2;
export const PER_PAGE = COLUMNS * ROWS;

/** Centres of the frame columns and rows, in the 1920×1200 canvas (all inside the 1600×1200 and 2400×1080 framings). */
export const COLUMN_X = [840, 1180, 1520] as const;
export const ROW_Y = [365, 665] as const;

/** The easel stands on the floor at the left; Tato next to it. */
export const EASEL_AT = { x: 330, bottom: 1066 } as const;
/** The easel is drawn at 380×700; it stands a little bigger than that. */
export const EASEL_SCALE = 1.12;
export const CAT_AT = { x: 590, y: 1072 } as const;
export const CAT_SCALE = 0.46;

/** Where the arrows and the page dots are: on the floor under the wall. */
export const ARROW_Y = 1046;
export const ARROW_X = { left: 900, right: 1460 } as const;
export const DOTS_Y = ARROW_Y;
export const DOTS_CENTER_X = 1180;
export const DOT_GAP = 46;

/** How many pages the wall has for a number of drawings (always at least one: the empty wall). */
export function pagesFor(count: number): number {
  return Math.max(1, Math.ceil(count / PER_PAGE));
}

/** The page a drawing (by its place in the oldest-first list) hangs on. */
export function pageOf(index: number): number {
  return Math.floor(index / PER_PAGE);
}

export interface Slot {
  x: number;
  y: number;
  page: number;
  column: number;
  row: number;
}

/** The place of the n-th drawing, counted from the oldest. */
export function slotOf(index: number): Slot {
  const inPage = index % PER_PAGE;
  const column = inPage % COLUMNS;
  const row = Math.floor(inPage / COLUMNS);
  return { x: COLUMN_X[column]!, y: ROW_Y[row]!, page: pageOf(index), column, row };
}

/** A hand-hung look: each frame leans a little, never the same way twice in a row. Degrees. */
export function tiltOf(index: number): number {
  const lean = [-1.4, 0.9, -0.6, 1.3, -1, 0.5];
  return lean[index % lean.length]!;
}

/** The frame's tone: they cycle along the wall. */
export function toneOf(index: number): FrameTone {
  return FRAME_TONES[index % FRAME_TONES.length]!;
}

/** The empty places of a page (the pale shapes): only on the last page, and only while there is room to hang more. */
export function ghostSlots(count: number, page: number, room: boolean): number[] {
  if (!room || page !== pagesFor(count) - 1) return [];
  const hung = count - page * PER_PAGE;
  return Array.from({ length: PER_PAGE - hung }, (_, i) => page * PER_PAGE + hung + i);
}

/** The page to open on: the one with the newest drawing (the last one). */
export function openingPage(count: number): number {
  return pagesFor(count) - 1;
}

/** The page after a step, held between the first and the last. */
export function stepPage(page: number, direction: -1 | 1, count: number): number {
  return Math.min(pagesFor(count) - 1, Math.max(0, page + direction));
}

/** x of the n-th page dot of a row of `pages` dots. */
export function dotX(i: number, pages: number): number {
  return DOTS_CENTER_X + (i - (pages - 1) / 2) * DOT_GAP;
}

/** Key of a drawing's thumbnail texture: it changes when the drawing is saved again. */
export function thumbKey(info: { id: string; updated: number }): string {
  return `draw-gallery-thumb-${info.id}-${info.updated}`;
}
