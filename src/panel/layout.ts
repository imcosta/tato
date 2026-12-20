// Where things are on the adult panel, in design pixels (1920×1200). Kept
// apart from the scene so the browser tests touch the same spots it draws.
// Everything stays inside the 4:3 part of the screen (x from 160 to 1760).

import { placeInGroups } from '../content/groups';
import { LANGUAGES } from '../i18n/languages';

export const CARD = { width: 785, height: 450, left: 160, right: 975, top: 180, bottom: 660 } as const;

/** Vertical places of the rows inside a card, from its top. */
export const ROWS = [142, 222, 302, 394] as const;

/** A three-way choice: the centres of its options, right-aligned in a card. */
export function choiceSpots(cardX: number, y: number): Array<{ x: number; y: number }> {
  const right = cardX + CARD.width - 36;
  return [2, 1, 0].map((fromRight) => ({ x: right - CHOICE.width / 2 - fromRight * CHOICE.width, y }));
}

export const CHOICE = { width: 156, height: 66 } as const;

/** A − value + stepper: the centres of its two buttons, right-aligned in a card. */
export function stepperSpots(cardX: number, y: number): { minus: { x: number; y: number }; value: { x: number; y: number }; plus: { x: number; y: number } } {
  const right = cardX + CARD.width - 36;
  return { plus: { x: right - 36, y }, value: { x: right - 72 - 100, y }, minus: { x: right - 72 - 200 - 36, y } };
}

const games = { x: CARD.left, y: CARD.top };
const sessionCard = { x: CARD.right, y: CARD.top };
const mic = { x: CARD.left, y: CARD.bottom };

/** The choice of language, at the top between the title and the back button: its options side by side, ending just before the button. */
const languageSpots = LANGUAGES.map((_, i) => ({ x: 1362 - (LANGUAGES.length - i - 0.5) * CHOICE.width, y: 100 }));

export const SPOTS = {
  back: { x: 1570, y: 100 },
  language: languageSpots,
  setbacks: choiceSpots(games.x, games.y + ROWS[0]),
  drawings: { x: games.x + CARD.width / 2, y: games.y + ROWS[2] + 6 },
  doors: { x: games.x + CARD.width / 2, y: games.y + ROWS[3] },
  minutes: stepperSpots(sessionCard.x, sessionCard.y + ROWS[0]),
  playAgain: { x: sessionCard.x + 36 + 174, y: sessionCard.y + ROWS[2] },
  farewell: { x: sessionCard.x + CARD.width - 36 - 174, y: sessionCard.y + ROWS[2] },
  microphone: { x: mic.x + CARD.width - 36 - 48, y: mic.y + ROWS[0] },
  sensitivity: stepperSpots(mic.x, mic.y + ROWS[1]),
  /** Level with the title of its row, not between title and hint: the hint is long and would run into "Encendido". */
  voicePhrase: { x: mic.x + CARD.width - 36 - 48, y: mic.y + ROWS[2] - 16 },
  diagnostics: { x: mic.x + CARD.width / 2, y: mic.y + ROWS[3] },
  records: { x: CARD.right + CARD.width / 2, y: CARD.bottom + ROWS[3] },
  passcode: { x: 520, y: 1152 },
  update: { x: 1500, y: 1152 },
  version: { x: 1140, y: 1152 },
} as const;

// --- The first-run screens (src/panel/Welcome.ts) ---------------------------------

export const WELCOME = {
  card: { left: 620, right: 1760, top: 150, bottom: 1010 },
  next: { x: 1580, y: 1100 },
  back: { x: 300, y: 1100 },
  skip: { x: 960, y: 1148 },
  /** Step 1: the choice of language, in the top right corner of the card (one option per language, side by side). */
  language: LANGUAGES.map((_, i) => ({ x: 1760 - 48 - (LANGUAGES.length - i - 0.5) * 132, y: 204 })),
  languageSize: { width: 126, height: 54 },
  /** Step 1: with or without the microphone. */
  micOn: { x: 921, y: 880 },
  micOff: { x: 1453, y: 880 },
  /**
   * Step 2: the games in their groups (src/content/groups.ts): a title per group, then its cards in two
   * columns. They are a list that scrolls inside `list`; these are the places before any scrolling.
   */
  list: { left: 644, right: 1736, top: 322, bottom: 992, height: 912 },
  groupTitle: (group: number): { x: number; y: number } => ({ x: 668, y: 348 + group * 310 }),
  game: (key: string): { x: number; y: number } => {
    const place = placeInGroups(key) ?? { group: 2, index: 9 };
    return { x: place.index % 2 === 0 ? 923 : 1457, y: 436 + place.group * 310 + Math.floor(place.index / 2) * 112 };
  },
  /** Step 3: the keypad (1..9, then an empty place, 0 and erase). */
  key: (index: number): { x: number; y: number } => ({ x: 1286 + (index % 3) * 134, y: 480 + Math.floor(index / 3) * 106 }),
  /** Step 4: the session length and the install button. */
  minutes: { minus: { x: 1400, y: 522 }, value: { x: 1548, y: 522 }, plus: { x: 1676, y: 522 } },
  install: { x: 1560, y: 880 },
} as const;

// --- The records screen (src/panel/Records.ts) ------------------------------------

export const RECORDS = {
  back: { x: 1570, y: 100 },
  /** The three periods: 7 days, 30 days, everything. */
  period: [0, 1, 2].map((i) => ({ x: 258 + i * 200, y: 215 })),
  copy: { x: 1560, y: 215 },
  firstRow: 372,
  rowHeight: 66,
  columns: { name: 200, visits: 760, time: 960, voice: 1160, rounds: 1380, slips: 1600 },
} as const;
