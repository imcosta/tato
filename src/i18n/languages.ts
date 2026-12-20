// The languages the interface and the spoken words come in. Kept apart from
// src/i18n/index.ts (which reads the settings) so that the settings can
// validate a language without importing the module that reads them.

/**
 * Every supported language: a two-letter code, or code and country for a variant. 'es' is neutral Latin
 * American Spanish; 'es-AR' (voseo, local words) and 'es-ES' are its variants (D-59).
 */
export const LANGUAGES = ['es', 'es-AR', 'es-ES', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

/** Each language written in itself: what the adult sees when choosing. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  es: 'Español',
  'es-AR': 'Argentina',
  'es-ES': 'España',
  en: 'English',
};

/** The language used when the browser asks for one that is not supported. */
export const FALLBACK_LANGUAGE: Language = 'en';

export const isLanguage = (value: unknown): value is Language => (LANGUAGES as readonly unknown[]).includes(value);

/** Countries that get a variant other than their own: Uruguay speaks like Argentina (voseo). */
const REGION_ALIAS: Record<string, string> = { 'es-uy': 'es-ar' };

const byLowerCase = new Map<string, Language>(LANGUAGES.map((l) => [l.toLowerCase(), l]));

/**
 * The language that best matches what the browser prefers (`navigator.languages`, most wanted first):
 * the first preference that is a supported variant ("es-AR") or whose code before the "-" is a supported
 * language ("es-MX" -> "es"), else the fallback.
 */
export function detectLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const [code = '', region] = tag.toLowerCase().split(/[-_]/);
    const full = region ? `${code}-${region}` : code;
    const match = byLowerCase.get(REGION_ALIAS[full] ?? full) ?? byLowerCase.get(code);
    if (match) return match;
  }
  return FALLBACK_LANGUAGE;
}
