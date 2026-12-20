# Recorded sounds

Silences were trimmed, everything was mixed down to mono and the loudness was evened out.

| File | What it is | Source | Author | Licence |
|---|---|---|---|---|
| `cat/meow-1.mp3` | Short meow | https://bigsoundbank.com/little-meow-of-a-cat-10-s1480.html | Joseph Sardin | CC0 |
| `cat/meow-2.mp3` | Adult cat's meow | https://bigsoundbank.com/meow-cat-3-s1891.html | Joseph Sardin | CC0 |
| `cat/meow-3.mp3` | Very short meow | https://bigsoundbank.com/little-meow-of-a-cat-s0494.html | Joseph Sardin | CC0 |
| `cat/meow-4.mp3` | Young cat's meow | https://commons.wikimedia.org/wiki/File:Maullido_de_gata_hembra_joven.ogg | George Miquilena | CC0 |
| `cat/purr.mp3` | Soft purr, looped | https://opengameart.org/content/cat-purr-meow | Kerzoven | CC0 |
| `music/welcome.mp3`, `music/farewell.mp3` | Welcome and farewell music | Generated locally with `tools/music.py` | ACE-Step 1.5 Turbo (an AI model) | See the note |
| `music/room-calm.mp3`, `room-jolly.mp3`, `room-disco.mp3`, `room-lullaby.mp3` | The songs of the speaker in the sleeping cat's room (loops) | Generated locally with `tools/music.py` | ACE-Step 1.5 Turbo (an AI model) | See the note |
| `words/es/*.mp3` | The single words the game says, in Spanish (D-38), and one short sentence per game about what the voice does there (`voice-*`, D-57) | Generated locally with `tools/words.py` | Qwen3-TTS (an AI model) | See the note |
| `words/en/*.mp3` | The same words and sentences in English | Generated locally with `tools/words.py --lang en` | Qwen3-TTS (an AI model) | See the note |

CC0: https://creativecommons.org/publicdomain/zero/1.0/

Every other sound of the game is made by code (`src/audio/sounds.ts`).

**Music.** Made with ACE-Step 1.5, whose code is MIT and whose model card says the generated music may be used, also commercially. The files are distributed under this repository's licence.

**Words.** Made with Qwen3-TTS (`Qwen3-TTS-12Hz-1.7B-VoiceDesign` and `Qwen3-TTS-12Hz-0.6B-Base`, Apache-2.0 according to their model cards). Each voice was invented by the model from a written description and then cloned for every word and every sentence (the `voice-*` files are the same voice and the same model): it is not a real person's voice. A speech recogniser checked that each file says its word or sentence; it does not judge accent or tone. The word "bee" has no English file yet. Any word can be replaced by a family's own recording by overwriting its file (see the README).
