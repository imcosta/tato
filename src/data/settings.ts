// Settings chosen by the adult (and the colour the child picked last in the
// find door). They are stored only on the device.

import { isLanguage, type Language } from '../i18n/languages';

/** The colours the "find the things" door can ask for. Red is the default. */
export const FIND_COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'] as const;
export type FindColor = (typeof FIND_COLORS)[number];

const isFindColor = (value: unknown): value is FindColor => (FIND_COLORS as readonly unknown[]).includes(value);

/**
 * How much a slip costs in the games that have slips (the balloon touching
 * the floor, the cat falling into the lava): never with the voice, only with
 * the finger (D-34). 'none' = nothing is ever lost; 'gentle' = more warnings
 * and second chances; 'normal' = the slip happens at once. A slip never ends
 * the game: the child goes back a little and tries again.
 */
export const SETBACKS = ['none', 'gentle', 'normal'] as const;
export type Setbacks = (typeof SETBACKS)[number];
const isSetbacks = (value: unknown): value is Setbacks => (SETBACKS as readonly unknown[]).includes(value);

/**
 * Whether the game listens: 'ask' until an adult answers the notice of the
 * first screen (D-42), then 'on' or 'off'. The adult can change it later in
 * the microphone screen of the panel.
 */
export const MICROPHONE_CHOICES = ['ask', 'on', 'off'] as const;
export type MicrophoneChoice = (typeof MICROPHONE_CHOICES)[number];

/** The language of the adults' screens and of the spoken words: one of the supported ones, or 'auto' (the browser's). */
export type LanguageChoice = 'auto' | Language;
const isLanguageChoice = (value: unknown): value is LanguageChoice => value === 'auto' || isLanguage(value);

/** The doors the house shows until the adult enables others (D-39): the four first games. */
export const DEFAULT_DOORS: readonly string[] = ['SleepingCat', 'Maze', 'FindRed', 'Nonsense'];

/**
 * The doors the first-run screens suggest to the adult: the three that only ask to touch
 * (src/content/groups.ts) and one that an adult and the child can play together (the memory game).
 */
export const SUGGESTED_DOORS = ['SleepingCat', 'Draw', 'Nonsense', 'FindRed', 'Memory'];

/** A list of distinct non-empty strings, or null. */
function keyList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const keys = value.filter((k): k is string => typeof k === 'string' && k.length > 0);
  return [...new Set(keys)];
}

/** A level of 1, 2 or 3 (the memory door's). */
const isLevel = (value: unknown): value is number => value === 1 || value === 2 || value === 3;

export interface Settings {
  /** Length of the play session, in minutes, in steps of five up to an hour. 0 = no limit (the default). */
  minutes: number;
  /** Microphone sensitivity, from 0 to 1. */
  sensitivity: number;
  /** Maze difficulty: 1 (easy), 2 (medium) or 3 (hard). */
  difficulty: number;
  /** 4-digit passcode for the adult panel; null until one is chosen. */
  passcode: string | null;
  /** The colour the child picked last in the FindRed door (its icon in the house shows it). */
  findColor: FindColor;
  /**
   * Memory (memotest) level: 1 (easy), 2 (medium) or 3 (hard). It decides how
   * many pairs the first round has and how far the rounds grow (LADDERS in
   * src/content/memory.ts).
   */
  memoryLevel: number;
  /** Whether an adult allowed the microphone (see MICROPHONE_CHOICES). */
  microphone: MicrophoneChoice;
  /** How much a slip costs in the games that have slips (see SETBACKS). */
  setbacks: Setbacks;
  /**
   * The doors of the house, as mini-game keys (src/game/minigames.ts), in the
   * order they stand along the hallway. The adult enables and orders them in
   * the panel; a new one goes at the end. Never empty.
   */
  doors: string[];
  /** The doors the child already unwrapped: an enabled door that is not here shows up as a gift. */
  openedDoors: string[];
  /** The language of the adults' screens and of the spoken words; 'auto' (the default) follows the browser. */
  language: LanguageChoice;
  /** Whether a short sentence tells what the voice does, after Tato shows it (D-57). On by default. */
  voicePhrase: boolean;
}

const KEY = 'cat.settings';
const DEFAULTS: Settings = {
  minutes: 0,
  sensitivity: 0.5,
  difficulty: 2,
  passcode: null,
  findColor: 'red',
  memoryLevel: 2,
  microphone: 'ask',
  setbacks: 'gentle',
  doors: [...DEFAULT_DOORS],
  openedDoors: [...DEFAULT_DOORS],
  language: 'auto',
  voicePhrase: true,
};

/** Puts the fields that hold a choice (and the door lists) in a valid state. */
function tidy(settings: Settings): void {
  if (!isSetbacks(settings.setbacks)) settings.setbacks = DEFAULTS.setbacks;
  if (!(MICROPHONE_CHOICES as readonly unknown[]).includes(settings.microphone)) settings.microphone = DEFAULTS.microphone;
  if (!isLanguageChoice(settings.language)) settings.language = DEFAULTS.language;
  if (typeof settings.voicePhrase !== 'boolean') settings.voicePhrase = DEFAULTS.voicePhrase;
  const doors = keyList(settings.doors);
  settings.doors = doors && doors.length > 0 ? doors : [...DEFAULT_DOORS];
  settings.openedDoors = keyList(settings.openedDoors) ?? [...DEFAULT_DOORS];
}

export function readSettings(): Settings {
  try {
    const settings: Settings = { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
    if (!isFindColor(settings.findColor)) settings.findColor = DEFAULTS.findColor;
    if (!isLevel(settings.memoryLevel)) settings.memoryLevel = DEFAULTS.memoryLevel;
    tidy(settings);
    return settings;
  } catch {
    return { ...DEFAULTS, doors: [...DEFAULT_DOORS], openedDoors: [...DEFAULT_DOORS] };
  }
}

export function saveSettings(changes: Partial<Settings>): Settings {
  const updated = { ...readSettings(), ...changes };
  updated.minutes = updated.minutes <= 0 ? 0 : Math.min(60, Math.max(5, Math.round(updated.minutes / 5) * 5));
  updated.sensitivity = Math.min(1, Math.max(0, Math.round(updated.sensitivity * 10) / 10));
  updated.difficulty = Math.min(3, Math.max(1, Math.round(updated.difficulty)));
  if (!isFindColor(updated.findColor)) updated.findColor = DEFAULTS.findColor;
  updated.memoryLevel = Number.isFinite(updated.memoryLevel) ? Math.min(3, Math.max(1, Math.round(updated.memoryLevel))) : DEFAULTS.memoryLevel;
  tidy(updated);
  localStorage.setItem(KEY, JSON.stringify(updated));
  return updated;
}
