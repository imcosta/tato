// The words the game can say (D-38). When the child picks a colour, finds a
// thing, matches a pair or feeds the cat, the game says ONE word: the name of
// that thing, without an article, as it is said in Latin American Spanish.
//
// A key is also the file name: public/sound/words/<language>/<key>.mp3 (lowercase
// ascii, digits and dashes), one folder per language. Two things with the same
// name share one key. A family replaces a word by overwriting its file (see README.md).
//
// The exception: the keys "voice-<game>" are short SENTENCES, not words. Each says what the voice does in
// that game ("With your voice, the wind blows!"), is said once per game and session after Tato shows it, and
// gives no order (D-57, src/game/voiceShow.ts). Only those keys have spaces and no helper below.
//
// tools/words.json (Spanish) and tools/words.en.json (English) mirror these tables for
// tools/words.py (a test keeps them equal). To add a word: add it to every list here and to
// a helper below, mirror it in the json files, and generate its files with tools/words.py.

import type { Language } from '../i18n/languages';

/** Every word the game can say: its key (also its file name) and the word in neutral Latin American Spanish. */
export const WORDS: Record<string, string> = {
  // The colours of the find door.
  'color-red': 'rojo',
  'color-blue': 'azul',
  'color-yellow': 'amarillo',
  'color-green': 'verde',
  'color-orange': 'naranja',
  'color-purple': 'violeta',

  // Food for the cat.
  'food-fish': 'pescado',
  'food-cookie': 'galleta',

  // Things (find door and memory).
  'thing-car': 'auto',
  'thing-minicar': 'carrito',
  'thing-tractor': 'tractor',
  'thing-ball': 'pelota',
  'thing-apple': 'manzana',
  'thing-balloon': 'globo',
  'thing-mailbox': 'buzón',
  'thing-kite': 'cometa',
  'thing-yarn': 'ovillo',
  'thing-cloud': 'nube',
  'thing-cube': 'cubo',
  'thing-can': 'lata',
  'thing-bucket': 'balde',
  'thing-tree': 'árbol',
  'thing-pine': 'pino',
  'thing-shoe': 'zapato',
  'thing-cake': 'pastel',
  'thing-hat': 'sombrero',
  'thing-banana': 'banana',
  'thing-baby': 'bebé',
  'thing-star': 'estrella',
  'thing-gift': 'regalo',
  'thing-teddy': 'osito',
  'thing-sun': 'sol',
  'thing-umbrella': 'paraguas',
  'thing-plant': 'planta',

  // Vehicles (memory).
  'vehicle-boat': 'barco',
  'vehicle-bus': 'autobús',
  'vehicle-truck': 'camión',
  'vehicle-train': 'tren',
  'vehicle-plane': 'avión',
  'vehicle-bike': 'bici',
  'vehicle-rocket': 'cohete',
  'vehicle-helicopter': 'helicóptero',
  'vehicle-scooter': 'monopatín',

  // Animals (memory).
  'animal-cat': 'gato',
  'animal-fish': 'pez',
  'animal-duck': 'pato',
  'animal-mouse': 'ratón',
  'animal-bird': 'pájaro',
  'animal-cow': 'vaca',
  'animal-sheep': 'oveja',
  'animal-frog': 'rana',
  'animal-bee': 'abeja',
  'animal-snail': 'caracol',
  'animal-turtle': 'tortuga',
  'animal-rabbit': 'conejo',
  'animal-owl': 'búho',

  // Unir (match): the new ones; the rest of its pictures use the words above.
  'animal-dog': 'perro',
  'animal-monkey': 'mono',
  'thing-carrot': 'zanahoria',
  'thing-flower': 'flor',
  'thing-water': 'agua',
  'thing-bone': 'hueso',
  'thing-cheese': 'queso',
  'thing-moon': 'luna',
  'thing-leaf': 'hoja',
  'thing-sock': 'calcetín',
  'thing-milk': 'leche',
  // What the voice does in each game, said after Tato shows it (D-57): a sentence, never an order.
  'voice-sleepingcat': '¡Con tu voz, Tato se despierta!',
  'voice-maze': '¡Con tu voz, Tato vuela!',
  'voice-findred': '¡Con tu voz, todo salta!',
  'voice-nonsense': '¡Con tu voz, Tato vuela y todo salta!',
  'voice-memory': '¡Con tu voz, las cartas espían!',
  'voice-balloon': '¡Con tu voz, sopla viento!',
  'voice-lava': '¡Con tu voz, Tato llega más lejos!',
  'voice-match': '¡Con tu voz, se mueven!',
  'voice-seek': '¡Con tu voz, Tato se mueve!',
  'voice-fly': '¡Con tu voz, Tato sube!',
  'voice-draw': '¡Con tu voz, salen estrellitas!',
};

/**
 * The same words in English, for the English folder (public/sound/words/en/). Same keys as WORDS
 * (a test checks it); a word can be the same one or differ ('autito' is a 'toy car').
 */
/** Argentina: the words that differ from the neutral list. */
export const WORDS_ES_AR: Record<string, string> = {
  ...WORDS,
  'thing-minicar': 'autito',
  'thing-kite': 'barrilete',
  'thing-cake': 'torta',
  'vehicle-bus': 'colectivo',
  'animal-owl': 'lechuza',
  'thing-sock': 'media',
};

/** Spain: the words that differ from the neutral list. */
export const WORDS_ES_ES: Record<string, string> = {
  ...WORDS,
  'thing-car': 'coche',
  'thing-minicar': 'cochecito',
  'thing-cake': 'tarta',
  'thing-banana': 'plátano',
  'vehicle-scooter': 'patinete',
};

export const WORDS_EN: Record<string, string> = {
  // The colours of the find door.
  'color-red': 'red',
  'color-blue': 'blue',
  'color-yellow': 'yellow',
  'color-green': 'green',
  'color-orange': 'orange',
  'color-purple': 'purple',

  // Food for the cat.
  'food-fish': 'fish',
  'food-cookie': 'cookie',

  // Things (find door and memory).
  'thing-car': 'car',
  'thing-minicar': 'toy car',
  'thing-tractor': 'tractor',
  'thing-ball': 'ball',
  'thing-apple': 'apple',
  'thing-balloon': 'balloon',
  'thing-mailbox': 'mailbox',
  'thing-kite': 'kite',
  'thing-yarn': 'yarn',
  'thing-cloud': 'cloud',
  'thing-cube': 'cube',
  'thing-can': 'can',
  'thing-bucket': 'bucket',
  'thing-tree': 'tree',
  'thing-pine': 'pine tree',
  'thing-shoe': 'shoe',
  'thing-cake': 'cake',
  'thing-hat': 'hat',
  'thing-banana': 'banana',
  'thing-baby': 'baby',
  'thing-star': 'star',
  'thing-gift': 'gift',
  'thing-teddy': 'teddy bear',
  'thing-sun': 'sun',
  'thing-umbrella': 'umbrella',
  'thing-plant': 'plant',

  // Vehicles (memory).
  'vehicle-boat': 'boat',
  'vehicle-bus': 'bus',
  'vehicle-truck': 'truck',
  'vehicle-train': 'train',
  'vehicle-plane': 'plane',
  'vehicle-bike': 'bike',
  'vehicle-rocket': 'rocket',
  'vehicle-helicopter': 'helicopter',
  'vehicle-scooter': 'scooter',

  // Animals (memory).
  'animal-cat': 'cat',
  'animal-fish': 'fish',
  'animal-duck': 'duck',
  'animal-mouse': 'mouse',
  'animal-bird': 'bird',
  'animal-cow': 'cow',
  'animal-sheep': 'sheep',
  'animal-frog': 'frog',
  'animal-bee': 'bee',
  'animal-snail': 'snail',
  'animal-turtle': 'turtle',
  'animal-rabbit': 'rabbit',
  'animal-owl': 'owl',

  // Unir (match): the new ones; the rest of its pictures use the words above.
  'animal-dog': 'dog',
  'animal-monkey': 'monkey',
  'thing-carrot': 'carrot',
  'thing-flower': 'flower',
  'thing-water': 'water',
  'thing-bone': 'bone',
  'thing-cheese': 'cheese',
  'thing-moon': 'moon',
  'thing-leaf': 'leaf',
  'thing-sock': 'sock',
  'thing-milk': 'milk',
  // What the voice does in each game, said after Tato shows it (D-57): a sentence, never an order.
  'voice-sleepingcat': 'With your voice, Tato wakes up!',
  'voice-maze': 'With your voice, Tato flies!',
  'voice-findred': 'With your voice, everything jumps!',
  'voice-nonsense': 'With your voice, Tato flies and everything jumps!',
  'voice-memory': 'With your voice, the cards peek!',
  'voice-balloon': 'With your voice, the wind blows!',
  'voice-lava': 'With your voice, Tato reaches farther!',
  'voice-match': 'With your voice, they wiggle!',
  'voice-seek': 'With your voice, Tato moves!',
  'voice-fly': 'With your voice, Tato goes up!',
  'voice-draw': 'With your voice, stars come out!',
};

/** The key of the word for a texture key, from a table; undefined if the thing has no word. */
const lookup = (table: Readonly<Record<string, string>>, key: string): string | undefined =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** The colours of the find door (FIND_COLORS in src/data/settings.ts). */
const COLOR_WORD: Record<string, string> = {
  red: 'color-red',
  blue: 'color-blue',
  yellow: 'color-yellow',
  green: 'color-green',
  orange: 'color-orange',
  purple: 'color-purple',
};

/** The things to find (texture keys "red-*", the same for every colour), by their name. */
const TARGET_WORD: Record<string, string> = {
  'red-car': 'thing-car',
  'red-minicar': 'thing-minicar',
  'red-tractor': 'thing-tractor',
  'red-ball': 'thing-ball',
  'red-apple': 'thing-apple',
  'red-balloon': 'thing-balloon',
  'red-mailbox': 'thing-mailbox',
  'red-kite': 'thing-kite',
};

/** The foods of the cat (texture keys). */
const FOOD_WORD: Record<string, string> = {
  'food-fish': 'food-fish',
  'food-cookie': 'food-cookie',
};

/** The memory pictures (texture keys of the drawings the decks use). */
const PICTURE_WORD: Record<string, string> = {
  // Deck "things"
  'thing-ball': 'thing-ball',
  'goal-ball': 'thing-ball',
  'toy-ball': 'thing-ball',
  'goal-yarn': 'thing-yarn',
  'thing-cloud': 'thing-cloud',
  'toy-cube-blue': 'thing-cube',
  'toy-cube-yellow': 'thing-cube',
  'toy-cube-green': 'thing-cube',
  'toy-can': 'thing-can',
  bucket: 'thing-bucket',
  'tree-green': 'thing-tree',
  pine: 'thing-pine',
  'thing-shoe': 'thing-shoe',
  'thing-cake': 'thing-cake',
  'thing-hat': 'thing-hat',
  'thing-banana': 'thing-banana',
  'thing-baby': 'thing-baby',
  'goal-star': 'thing-star',
  'goal-gift': 'thing-gift',
  teddy: 'thing-teddy',
  sun: 'thing-sun',
  'umbrella-yellow': 'thing-umbrella',
  plant: 'thing-plant',
  // Deck "vehicles"
  'thing-car': 'thing-car',
  sailboat: 'vehicle-boat',
  'mem-bus': 'vehicle-bus',
  'mem-truck': 'vehicle-truck',
  'mem-train': 'vehicle-train',
  'mem-plane': 'vehicle-plane',
  'mem-bike': 'vehicle-bike',
  'mem-rocket': 'vehicle-rocket',
  'mem-helicopter': 'vehicle-helicopter',
  'mem-scooter': 'vehicle-scooter',
  'mem-tractor': 'thing-tractor',
  // Deck "animals"
  'thing-fish': 'animal-fish',
  'goal-fish': 'animal-fish',
  'thing-duck': 'animal-duck',
  'goal-mouse': 'animal-mouse',
  bird: 'animal-bird',
  cow: 'animal-cow',
  sheep: 'animal-sheep',
  'mem-frog': 'animal-frog',
  'mem-bee': 'animal-bee',
  'mem-snail': 'animal-snail',
  'mem-turtle': 'animal-turtle',
  'mem-rabbit': 'animal-rabbit',
  'mem-owl': 'animal-owl',
  // (Deck "cats": every mem-cat-* is a cat; see wordOfPicture.)
};

/** The word of a find colour ('red', 'blue'...), a key of WORDS. */
export const wordOfColor = (color: string): string | undefined => lookup(COLOR_WORD, color);

/** The word of a thing to find in the find door (its texture key, e.g. 'red-car'). */
export const wordOfTarget = (textureKey: string): string | undefined => lookup(TARGET_WORD, textureKey);

/** The word of a memory picture: its key ('mem-bus') or the card's texture key ('memory-pic-mem-bus'). */
export function wordOfPicture(pictureKey: string): string | undefined {
  const key = pictureKey.startsWith('memory-pic-') ? pictureKey.slice('memory-pic-'.length) : pictureKey;
  if (key.startsWith('mem-cat-')) return 'animal-cat';
  return lookup(PICTURE_WORD, key);
}

/** The list of words of each language. */
export const WORD_LISTS: Record<Language, Record<string, string>> = { es: WORDS, 'es-AR': WORDS_ES_AR, 'es-ES': WORDS_ES_ES, en: WORDS_EN };

/** The pictures only the Unir door has (their ids are the "match-*" drawings of src/art/match.ts). */
const MATCH_WORD: Record<string, string> = {
  'match-dog': 'animal-dog',
  'match-monkey': 'animal-monkey',
  'match-carrot': 'thing-carrot',
  'match-flower': 'thing-flower',
  'match-water': 'thing-water',
  'match-bone': 'thing-bone',
  'match-cheese': 'thing-cheese',
  'match-moon': 'thing-moon',
  'match-leaf': 'thing-leaf',
  'match-sock': 'thing-sock',
  'match-milk': 'thing-milk',
  // Pictures of other doors that Unir uses under another name than the memory one.
  'gray-cloud': 'thing-cloud',
};

/**
 * The word of a picture of the Unir door: its id ('match-carrot', 'mem-rabbit'...)
 * or its texture key ('match-pic-match-carrot'). The ones of other doors speak as
 * they do in memory.
 */
export function wordOfMatch(pictureId: string): string | undefined {
  const id = pictureId.startsWith('match-pic-') ? pictureId.slice('match-pic-'.length) : pictureId;
  return lookup(MATCH_WORD, id) ?? wordOfPicture(id);
}

/** The word of the food the cat eats (its texture key: 'food-fish', 'food-cookie'). */
export const wordOfFood = (textureKey: string): string | undefined => lookup(FOOD_WORD, textureKey);
