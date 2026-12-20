// Spoken words (D-38): one word for what the child just touched. The file of a
// word is public/sound/words/<language>/<key>.mp3: the synthetic voice by default,
// or a recording of the family that overwrites it. Each language has its own
// folder and only the folder of the current language is loaded. A missing file
// is not an error: that word is simply not said.

import { WORD_LISTS } from '../content/words';
import { language, onLanguageChange } from '../i18n';
import type { Language } from '../i18n/languages';
import { destination } from './sounds';
import { voice } from './voice';

const buffers = new Map<string, AudioBuffer>();
/** The language the buffers belong to, and the context that decoded them (to load another language later). */
let loaded: Language | null = null;
let decoder: AudioContext | null = null;

/** The word that is sounding now, if any. */
let current: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

/**
 * Loads the word recordings of the current language. Never rejects: a missing file is simply not said.
 * If the words of another language were loaded before, they are dropped.
 */
export async function preloadWords(context: AudioContext): Promise<void> {
  decoder = context;
  const lang = language();
  if (loaded !== lang) {
    buffers.clear();
    loaded = lang;
  }
  await Promise.all(
    Object.keys(WORD_LISTS[lang]).map(async (key) => {
      if (buffers.has(key)) return;
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}sound/words/${lang}/${key}.mp3`);
        if (!response.ok) return;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        // The adult may have changed the language while this was loading: those words are not for now.
        if (loaded === lang) buffers.set(key, buffer);
      } catch {
        // Without the file, that word is not said.
      }
    }),
  );
}

// When the language changes at run time the old words go and the new ones load (if they were loaded at all).
onLanguageChange(() => {
  if (loaded === language()) return;
  stopCurrent();
  buffers.clear();
  loaded = null;
  if (decoder) void preloadWords(decoder);
});

/** Stops the word that is sounding, with a very short fade so it does not click. */
function stopCurrent(): void {
  if (!current) return;
  const { source, gain } = current;
  current = null;
  try {
    const now = gain.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.04);
    source.stop(now + 0.05);
  } catch {
    // It had already ended.
  }
}

/**
 * Says one word (a key of the lists in src/content/words.ts): the family's
 * recording if there is one, else the synthetic voice (D-38). Returns how long
 * it lasts in ms, or 0 if there is nothing to play. It is never an instruction:
 * one word for what the child just touched. A word that is still sounding is
 * stopped first: words never pile up.
 */
export function say(key: string): number {
  const buffer = buffers.get(key);
  if (!buffer) return 0;
  const output = destination();
  const context = output.context as AudioContext;
  stopCurrent();
  const source = context.createBufferSource();
  source.buffer = buffer;
  const gain = context.createGain();
  gain.gain.value = 1;
  source.connect(gain).connect(output);
  const playing = { source, gain };
  current = playing;
  source.onended = () => {
    if (current === playing) current = null;
  };
  source.start();
  const ms = buffer.duration * 1000;
  // The speaker must not count as the child's voice.
  voice.ignoreFor(ms + 250);
  return ms;
}
