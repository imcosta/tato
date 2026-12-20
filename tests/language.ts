// For the tests that read texts: an in-memory `localStorage` that holds the chosen language,
// so what they assert does not depend on the language of the machine running them.

import { vi } from 'vitest';
import type { Language } from '../src/i18n/languages';

/** Makes the game speak `choice` ('auto' follows `navigator`, which a test can stub too). Undone by vi.unstubAllGlobals(). */
export function pinLanguage(choice: Language | 'auto', extra: Record<string, unknown> = {}): Map<string, string> {
  const store = new Map<string, string>([['cat.settings', JSON.stringify({ ...extra, language: choice })]]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
  return store;
}
