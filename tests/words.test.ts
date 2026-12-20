import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findSheet, isTargetKey } from '../src/art/find-red';
import { FOODS } from '../src/art/toys';
import { SCENES } from '../src/content/find-red';
import { DECKS, PICTURES } from '../src/content/memory';
import { PAIRS } from '../src/content/match';
import { WORDS, WORDS_EN, WORDS_ES_AR, WORDS_ES_ES, WORD_LISTS, wordOfColor, wordOfFood, wordOfMatch, wordOfPicture, wordOfTarget } from '../src/content/words';
import { FIND_COLORS } from '../src/data/settings';
import { en } from '../src/i18n/en';
import { es } from '../src/i18n/es';
import { LANGUAGES } from '../src/i18n/languages';

/** The keys of the sentences that tell what the voice does in a game (D-57); every other key is a single word. */
const isSentence = (key: string): boolean => key.startsWith('voice-');
const words = (list: Record<string, string>): Array<[string, string]> => Object.entries(list).filter(([key]) => !isSentence(key));
/** The game keys of the registry (src/game/minigames.ts), read from its source: importing it would load Phaser. */
const GAME_KEYS = [...readFileSync(new URL('../src/game/minigames.ts', import.meta.url), 'utf8').matchAll(/^\s*(?:\{ )?key: '(\w+)'/gm)].map((m) => m[1]!);
/** `phraseKey` of src/game/voiceShow.ts (it cannot be imported here, for the same reason); the next test checks its source. */
const phraseKey = (game: string): string => `voice-${game.toLowerCase()}`;

const used = new Set<string>();
const resolved = (key: string | undefined): string => {
  expect(key).toBeDefined();
  expect(WORDS).toHaveProperty(key!);
  used.add(key!);
  return key!;
};

describe('the words the game says', () => {
  it('has a word for every colour of the find door', () => {
    for (const color of FIND_COLORS) resolved(wordOfColor(color));
  });

  it('has a word for every thing that can be found, in every scene and every colour', () => {
    const keys = new Set(SCENES.flatMap((scene) => scene.reds.map((r) => r.key)));
    for (const color of FIND_COLORS) for (const key of Object.keys(findSheet(color)).filter(isTargetKey)) keys.add(key);
    expect(keys.size).toBeGreaterThan(0);
    for (const key of keys) resolved(wordOfTarget(key));
  });

  it('has a word for every picture of every memory deck', () => {
    expect(PICTURES.length).toBeGreaterThan(0);
    for (const deck of DECKS) for (const face of deck.faces) resolved(wordOfPicture(face.key));
    for (const picture of PICTURES) {
      const key = resolved(wordOfPicture(picture.key));
      // The card's texture key resolves to the same word.
      expect(wordOfPicture(`memory-pic-${picture.key}`)).toBe(key);
    }
  });

  it('has a word for every picture of the match door', () => {
    for (const pair of PAIRS) {
      resolved(wordOfMatch(pair.a));
      expect(resolved(wordOfMatch(pair.b))).toBe(pair.word);
      resolved(pair.word);
    }
  });

  it('has a word for the foods of the cat', () => {
    const foods = FOODS;
    expect(foods.length).toBe(2);
    for (const food of foods) resolved(wordOfFood(food.key));
  });

  it('answers undefined for what has no word', () => {
    expect(wordOfColor('pink')).toBeUndefined();
    expect(wordOfTarget('tree-green')).toBeUndefined();
    expect(wordOfPicture('nothing')).toBeUndefined();
    expect(wordOfPicture('constructor')).toBeUndefined();
    expect(wordOfFood('toy-ball')).toBeUndefined();
  });

  it('uses every word, and every key is a valid file name', () => {
    for (const key of Object.keys(WORDS)) expect(key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const [key, word] of words(WORDS)) {
      expect(used.has(key), `${key} is not used by any helper`).toBe(true);
      expect(word.trim()).not.toBe('');
      expect(word).not.toMatch(/\s/); // one word, no article
    }
  });

  it('has one sentence per game that says what its voice does, never an order (D-57)', () => {
    expect(GAME_KEYS.length).toBeGreaterThan(0);
    // The key rule is the one of voiceShow.ts, and the adults' texts have a "voice.<Game>" line for the same games.
    expect(readFileSync(new URL('../src/game/voiceShow.ts', import.meta.url), 'utf8')).toContain('`voice-${game.toLowerCase()}`');
    const expected = GAME_KEYS.map(phraseKey).sort();
    for (const [name, list] of [['es', WORDS], ['en', WORDS_EN]] as const) {
      expect(Object.keys(list).filter(isSentence).sort(), name).toEqual(expected);
    }
    // Every sentence is said once per game, so the game's two texts exist and the sentence is not the empty string.
    for (const game of GAME_KEYS) {
      expect(es, game).toHaveProperty(`game.${game}`);
      expect(es, game).toHaveProperty(`voice.${game}`);
      expect(en, game).toHaveProperty(`voice.${game}`);
    }
    for (const [key, sentence] of Object.entries(WORDS).filter(([k]) => isSentence(k))) {
      expect(sentence.trim(), key).not.toBe('');
      expect(sentence.startsWith('¡Con tu voz'), key).toBe(true);
      expect(sentence.endsWith('!'), key).toBe(true); // a cheerful statement, not a question
      expect(sentence, key).not.toContain('?');
    }
    for (const [key, sentence] of Object.entries(WORDS_EN).filter(([k]) => isSentence(k))) {
      expect(sentence.startsWith('With your voice'), key).toBe(true);
      expect(sentence.endsWith('!'), key).toBe(true);
      expect(sentence, key).not.toContain('?');
    }
  });

  it('shares one key when two things have the same name', () => {
    expect(wordOfPicture('goal-ball')).toBe(wordOfTarget('red-ball'));
    expect(wordOfPicture('mem-tractor')).toBe(wordOfTarget('red-tractor'));
    expect(wordOfPicture('thing-car')).toBe(wordOfTarget('red-car'));
    expect(new Set(words(WORDS).map(([, word]) => word)).size).toBe(words(WORDS).length);
  });

  it('is mirrored in tools/words.json, which tools/words.py reads', () => {
    const json = JSON.parse(readFileSync(new URL('../tools/words.json', import.meta.url), 'utf8')) as Record<string, string>;
    expect(json).toEqual(WORDS);
  });

  it('has an Argentine and a Spanish variant, mirrored in their json files, with the same keys and sentences', () => {
    for (const [file, list] of [['words.es-AR.json', WORDS_ES_AR], ['words.es-ES.json', WORDS_ES_ES]] as const) {
      const json = JSON.parse(readFileSync(new URL(`../tools/${file}`, import.meta.url), 'utf8')) as Record<string, string>;
      expect(json, file).toEqual(list);
      expect(Object.keys(list), file).toEqual(Object.keys(WORDS));
      for (const key of Object.keys(WORDS).filter(isSentence)) expect(list[key], key).toBe(WORDS[key]);
    }
    expect(WORDS_ES_AR['vehicle-bus']).toBe('colectivo');
    expect(WORDS['vehicle-bus']).toBe('autobús');
    expect(WORDS_ES_ES['thing-car']).toBe('coche');
  });

  it('is mirrored in tools/words.en.json, with the same keys as the Spanish list', () => {
    const json = JSON.parse(readFileSync(new URL('../tools/words.en.json', import.meta.url), 'utf8')) as Record<string, string>;
    expect(json).toEqual(WORDS_EN);
    expect(Object.keys(WORDS_EN)).toEqual(Object.keys(WORDS));
    for (const [key, word] of Object.entries(WORDS_EN)) expect(word.trim(), key).not.toBe('');
  });

  it('has a list for every language', () => {
    expect(Object.keys(WORD_LISTS).sort()).toEqual([...LANGUAGES].sort());
  });

  it('has a folder of recordings per language, named by the same keys', () => {
    const folder = (code: string): string[] => {
      const path = new URL(`../public/sound/words/${code}/`, import.meta.url);
      return existsSync(path) ? readdirSync(path).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)) : [];
    };
    // Spanish is complete; another language may be missing files (a missing word is simply not said) but has no stray ones.
    for (const code of ['es', 'es-AR', 'es-ES']) expect(folder(code).sort(), code).toEqual(Object.keys(WORDS).sort());
    for (const code of LANGUAGES) for (const key of folder(code)) expect(WORD_LISTS[code], `${code}/${key}`).toHaveProperty(key);
  });
});
