// The texts of the adults' screens, in every language the game speaks. The child's
// screens have no text at all, so this is only the wizard, the panel, the doors, the
// records, the code keypad, the microphone test and the summary that gets copied.
//
// To add a language (say Portuguese, "pt"):
//   1. write src/i18n/pt.ts, a copy of en.ts translated (the type demands every key);
//   2. add its code and its name to LANGUAGES / LANGUAGE_NAMES in src/i18n/languages.ts;
//   3. add it to DICTIONARIES below;
//   4. drop its spoken words in public/sound/words/pt/ (see src/audio/words.ts) and add
//      its list of words to WORDS_PT in src/content/words.ts.
// The tests check that every dictionary has the same keys and placeholders.

import { readSettings, saveSettings } from '../data/settings';
import { en } from './en';
import { es } from './es';
import { esAR } from './es-AR';
import { esES } from './es-ES';
import { LANGUAGES, LANGUAGE_NAMES, detectLanguage, type Language } from './languages';

export { LANGUAGES, LANGUAGE_NAMES, type Language };

/** A key of the dictionaries. A key that does not exist is an error when compiling. */
export type TextKey = keyof typeof es;

/** The base of every pair "<base>.one" / "<base>.other" (see `tn`). */
export type PluralKey = TextKey extends infer K ? (K extends `${infer Base}.one` ? Base : never) : never;

type Dictionary = Record<TextKey, string>;
type Params = Record<string, string | number>;

const DICTIONARIES: Record<Language, Dictionary> = { es, 'es-AR': esAR, 'es-ES': esES, en };

/** The language the adult chose, or, with the setting on 'auto' (the default), the one the browser prefers. */
export function language(): Language {
  const chosen = readSettings().language;
  if (chosen !== 'auto') return chosen;
  if (typeof navigator === 'undefined') return detectLanguage([]);
  return detectLanguage(navigator.languages?.length ? navigator.languages : [navigator.language ?? '']);
}

/** The text of a key in the current language, with each "{name}" replaced by its value in `params`. */
export function t(key: TextKey, params?: Params): string {
  const text = DICTIONARIES[language()][key];
  return params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in params ? String(params[name]) : whole)) : text;
}

/** The text for a count: the "<base>.one" text when it is 1, else "<base>.other". `{n}` is the count. */
export function tn(base: PluralKey, n: number, params?: Params): string {
  return t(`${base}.${n === 1 ? 'one' : 'other'}` as TextKey, { ...params, n });
}

/** Whether a text exists under this key, for keys built at run time (the name of a game, say). */
export const hasText = (key: string): key is TextKey => Object.hasOwn(es, key);

/** A number with one decimal, written the way the current language writes it (0,5 or 0.5). */
export function decimal(value: number): string {
  return new Intl.NumberFormat(language(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
}

// --- Changing the language -----------------------------------------------------------

const listeners = new Set<() => void>();

/** Calls `listener` after the language changes (the spoken words load the new language's folder). */
export function onLanguageChange(listener: () => void): void {
  listeners.add(listener);
}

/** Puts the language in the page itself: the `lang` of the document, the tab's title and the hint for the screen reader. */
export function applyLanguage(): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language();
  // The tab's title follows the language, except on a page written in one language for the search engines (es/).
  if (!document.documentElement.dataset.pageLanguage) document.title = t('page.title');
  document.getElementById('rotate')?.setAttribute('aria-label', t('rotate.hint'));
}

/** Saves the adult's choice and puts it into effect; the scene that asked redraws itself. */
export function setLanguage(chosen: Language | 'auto'): void {
  saveSettings({ language: chosen });
  applyLanguage();
  listeners.forEach((listener) => listener());
}
