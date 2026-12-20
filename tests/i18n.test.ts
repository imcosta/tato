import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_GROUPS } from '../src/content/groups';
import { gameAbout, gameName } from '../src/content/names';
import { hasText, language, setLanguage, t, tn, decimal, type TextKey } from '../src/i18n';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';
import { esAR } from '../src/i18n/es-AR';
import { esES } from '../src/i18n/es-ES';
import { LANGUAGES, LANGUAGE_NAMES, detectLanguage } from '../src/i18n/languages';
import { logSummary } from '../src/data/log';
import { readSettings, saveSettings } from '../src/data/settings';
import { pinLanguage } from './language';

afterEach(() => vi.unstubAllGlobals());

/** The keys of the registry of games, read from its source (the registry itself needs a browser to import). */
const GAME_KEYS = [...readFileSync(new URL('../src/game/minigames.ts', import.meta.url), 'utf8').matchAll(/^\s*(?:\{ )?key: '(\w+)'/gm)].map((m) => m[1]!);

const DICTIONARIES = { es, 'es-AR': esAR, 'es-ES': esES, en } as Record<string, Record<string, string>>;
const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe('the dictionaries', () => {
  it('have a dictionary for every language, and a name to choose it by', () => {
    expect(Object.keys(DICTIONARIES).sort()).toEqual([...LANGUAGES].sort());
    for (const code of LANGUAGES) expect(LANGUAGE_NAMES[code].trim()).not.toBe('');
  });

  it('all have the same keys, with no empty text', () => {
    const keys = Object.keys(es).sort();
    expect(keys.length).toBeGreaterThan(100);
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      expect(Object.keys(dictionary).sort(), code).toEqual(keys);
      for (const key of keys) expect(dictionary[key]!.trim(), `${code}: ${key}`).not.toBe('');
    }
  });

  it('all have the same placeholders in every text', () => {
    for (const [code, dictionary] of Object.entries(DICTIONARIES)) {
      for (const key of Object.keys(es)) expect(placeholders(dictionary[key]!), `${code}: ${key}`).toEqual(placeholders(es[key as TextKey]));
    }
  });

  it('come in pairs for the plurals', () => {
    for (const key of Object.keys(es)) {
      if (key.endsWith('.one')) expect(es, key).toHaveProperty(key.replace(/\.one$/, '.other'));
      if (key.endsWith('.other')) expect(es, key).toHaveProperty(key.replace(/\.other$/, '.one'));
    }
  });

  it('name every game of the registry, and say what it is about, in every language', () => {
    expect(GAME_KEYS.length).toBe(11);
    for (const code of LANGUAGES) {
      pinLanguage(code);
      for (const key of GAME_KEYS) {
        expect(hasText(`game.${key}`), `${code}: ${key}`).toBe(true);
        expect(gameAbout(key), `${code}: ${key}`).not.toBe('');
      }
      for (const group of GAME_GROUPS) {
        expect(hasText(group.name) && hasText(group.asks)).toBe(true);
        expect(t(group.name)).not.toBe('');
      }
    }
    pinLanguage('en');
    expect(GAME_KEYS.map(gameName)).toEqual(['Sleepy cat', 'Mazes', 'Find', 'Silly things', 'Memory', 'Balloon up', 'The floor is lava', 'Match', 'Find Tato', 'Tato flies', 'Draw']);
    expect(gameName('NoSuchGame')).toBe('NoSuchGame');
    expect(gameAbout('NoSuchGame')).toBe('');
  });
});

describe('which language is used', () => {
  it('follows the browser while the setting is "auto" (the default)', () => {
    pinLanguage('auto');
    vi.stubGlobal('navigator', { languages: ['es-AR', 'en'], language: 'es-AR' });
    expect(language()).toBe('es-AR');
    vi.stubGlobal('navigator', { languages: ['es-MX', 'en'], language: 'es-MX' });
    expect(language()).toBe('es');
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
    expect(language()).toBe('en');
    vi.stubGlobal('navigator', { languages: ['fr-FR'], language: 'fr-FR' });
    expect(language()).toBe('en');
    vi.stubGlobal('navigator', { language: 'es' });
    expect(language()).toBe('es');
    vi.stubGlobal('navigator', undefined);
    expect(language()).toBe('en');
  });

  it('is the setting when the adult chose one, whatever the browser says', () => {
    vi.stubGlobal('navigator', { languages: ['es-AR'], language: 'es-AR' });
    pinLanguage('en');
    expect(language()).toBe('en');
    pinLanguage('es');
    vi.stubGlobal('navigator', { languages: ['en-US'], language: 'en-US' });
    expect(language()).toBe('es');
  });

  it('picks the first preference that is supported', () => {
    expect(detectLanguage(['fr', 'es-ES', 'en'])).toBe('es-ES');
    // A country with its own variant gets it; Uruguay speaks like Argentina; any other Spanish is the neutral one.
    expect(detectLanguage(['es_ar'])).toBe('es-AR');
    expect(detectLanguage(['es-UY'])).toBe('es-AR');
    expect(detectLanguage(['es-419', 'en'])).toBe('es');
    expect(detectLanguage(['es-CO'])).toBe('es');
    expect(detectLanguage(['es'])).toBe('es');
    expect(detectLanguage(['EN_us'])).toBe('en');
    expect(detectLanguage([])).toBe('en');
    expect(detectLanguage(['de', 'ja'])).toBe('en');
  });

  it('is saved and validated like the other settings', () => {
    const store = pinLanguage('auto');
    expect(readSettings().language).toBe('auto');
    store.delete('cat.settings');
    expect(readSettings().language).toBe('auto');
    expect(saveSettings({ language: 'es' }).language).toBe('es');
    expect(JSON.parse(store.get('cat.settings')!).language).toBe('es');
    store.set('cat.settings', JSON.stringify({ language: 'klingon' }));
    expect(readSettings().language).toBe('auto');
    expect(saveSettings({ language: 'fr' as 'es' }).language).toBe('auto');
  });

  it('changes at once and tells whoever listens', () => {
    pinLanguage('es');
    expect(t('common.back')).toBe('Volver');
    setLanguage('en');
    expect(language()).toBe('en');
    expect(t('common.back')).toBe('Back');
    expect(readSettings().language).toBe('en');
  });
});

describe('t', () => {
  it('fills in the placeholders and leaves unknown ones as they are', () => {
    pinLanguage('es');
    expect(t('panel.doors.shown', { n: 4, total: 10 })).toBe('4 de 10 a la vista');
    expect(t('panel.doors.shown', { n: 4 })).toBe('4 de {total} a la vista');
    expect(t('common.back', { unused: 1 })).toBe('Volver');
    pinLanguage('en');
    expect(t('panel.doors.shown', { n: 4, total: 10 })).toBe('4 of 10 visible');
  });

  it('picks the singular or the plural', () => {
    pinLanguage('es');
    expect(tn('count.days', 1)).toBe('1 día');
    expect(tn('count.days', 0)).toBe('0 días');
    pinLanguage('en');
    expect(tn('count.days', 1)).toBe('1 day');
    expect(tn('count.sessions', 3)).toBe('3 sessions');
  });

  it('writes decimals as the language does', () => {
    pinLanguage('es');
    expect(decimal(0.5)).toBe('0,5');
    pinLanguage('en');
    expect(decimal(0.5)).toBe('0.5');
  });
});

describe('the copied summary of the log', () => {
  const record = { start: '2026-12-19T10:00:00', durationMs: 600_000, vocalizations: 3, doors: { Maze: { ms: 90_000, vocalizations: 3, visits: 2, rounds: 1, slips: 0 } } };

  it('follows the language', () => {
    pinLanguage('es');
    expect(logSummary([record]).split('\n')).toEqual(['fecha;minutos;vocalizaciones;detalle', '2026-12-19 10:00;10.0;3;Maze: 90 s, 3 voz, 2 entradas, 1 rondas, 0 tropiezos']);
    pinLanguage('en');
    expect(logSummary([record]).split('\n')).toEqual(['date;minutes;vocalizations;detail', '2026-12-19 10:00;10.0;3;Maze: 90 s, 3 voice, 2 visits, 1 rounds, 0 slips']);
  });
});
