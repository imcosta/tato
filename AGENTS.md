# AGENTS.md

Guidance for anyone changing this repository, whether a person or a coding agent. Most of this game was written by coding agents directed by one parent, so this file is what kept the work consistent. Read it before your first change.

## What this is

**Tato** is a game for tablets and phones for young children who speak little or not yet. A hero cat with a red cape lives in a house; behind each door of its hallway there is a small game. Everything is played with a finger. If the child uses their voice, funny extra things happen, and nobody ever asks for it.

It is not a treatment and it replaces no professional.

## The rules

These are the rules the author followed. The reasons are in [docs/decisions.md](docs/decisions.md), cited as `D-xx` here and in code comments. A contribution does not have to agree with all of them, but it should say which rule it departs from and why (see [CONTRIBUTING.md](CONTRIBUTING.md)).

1. **A finger is enough.** Every game can be finished without making a sound (D-24).
2. **The voice only adds.** A vocalisation makes something funny happen on top. The game never asks for a sound: not with text, not with a mouth or microphone icon, not by waiting (D-01). It shows what the voice does instead: Tato does it first, yellow waves answer the child, and one spoken sentence says what happens (D-57). The game does not judge which sound it was (D-35).
3. **No "wrong".** Touching the wrong thing gives a neutral or comic reaction: no buzzer, no cross, no shake of "no" (D-02).
4. **Small setbacks only, and only with the finger.** Some games can be failed a little: it costs little, the retry is immediate, nothing earned is lost, and the voice can never cause one (D-34). They read `readSettings().setbacks` (`'none'`, `'gentle'`, `'normal'`), and with `'none'` nothing is lost at all.
5. **No text on the child's screens.** Text exists only on the adult screens.
6. **No hurry.** No countdown of a game's own, no lives, no game over, no score. The only clock is the session's, which already exists.
7. **The child chooses.** Games are doors in a hallway, in an order that does not change by itself. An adult decides which doors exist and in which order (D-25, D-39).
8. **Red belongs to the hero.** The saturated red is Tato's (and, in the find game, the thing to find). Backgrounds are soft (see [docs/style.md](docs/style.md)).
9. **Big targets.** Nothing touchable is smaller than 140 px on the 1920×1200 canvas.
10. **Content is data.** Levels, scenes and pairs live in `src/content/`, so adding one is adding an entry (D-08).
11. **Everything stays on the device.** No accounts, no analytics, no network calls with data about play. The microphone signal is used to detect that there is a voice; it is not recorded or sent anywhere (D-17).
12. **Adults are told first.** The first run explains the microphone to an adult before the browser asks for permission, and the adult screens are behind a code (D-28, D-42, D-51).
13. **Original work only.** Do not recreate an existing game, character, series or brand: not its name, art, levels or look. Borrow a mechanic, never an identity.

## Languages

- The interface is in English and in three kinds of Spanish (D-59): `es` is neutral Latin American (tuteo: "toca", never voseo), and `es-AR` and `es-ES` only replace the texts and words that differ. Every adult-facing string goes through `t('key')` from `src/i18n/`, with an entry in **each** base dictionary (`src/i18n/es.ts`, `src/i18n/en.ts`) and, when Argentina or Spain say it differently, in `es-AR.ts` / `es-ES.ts`; a test fails if they differ. Never write user-visible text inline.
- The words the game says are one file per language: `public/sound/words/<lang>/<key>.mp3`, listed in `src/content/words.ts`. A missing file is not an error: that word is simply not said.
- Code, comments, commit messages and documentation are in English. `README.es.md` is the Spanish translation of the README.

## Where things are

```
src/
  audio/     microphone capture, voice detection, sounds, spoken words (knows nothing about Phaser)
  art/       every drawing, as SVG written in code, one sheet per game
  content/   levels, pairs, words, groups: data and pure functions, no Phaser
  data/      settings, session log, install and update (localStorage), the drawings (IndexedDB)
  game/      the Phaser scenes: the house, its hallway and one scene per game
  i18n/      the dictionaries and t()
  panel/     the adult screens: first run, code, settings, doors, records
tests/       unit tests (Vitest)
e2e/         browser tests (Playwright)
tools/       scripts that generate icons, the logo, music and spoken words
docs/        decisions, style, technology, evidence, roadmap
```

`src/audio/` emits events (`voiceStart`, `voiceEnd`) and the games listen. Keep that boundary.

### What already exists and must be reused

| What | Where | Notes |
|---|---|---|
| Canvas and framing | `src/game/screen.ts` | `WIDTH`, `HEIGHT`, `CENTER_X`, `CENTER_Y`, `OVERSCAN`, `plainBackground`, `vibrate`. Backgrounds are drawn `OVERSCAN` px past the canvas on each side, because other screens show more than 1920×1200 |
| Registry of games | `src/game/minigames.ts` | `MINIGAMES`: the ordered list of games and their doors |
| Common to every scene | `src/game/common.ts` | `mountCommon(this)` first thing in `create()`: framing, fade, the home button (top left), the session clock (top right), and the farewell when time is up. Put nothing touchable in `HOME_BUTTON_ZONE` or `CLOCK_ZONE`. Leave with `switchScene(this, 'Key')` |
| The cat | `src/game/Cat.ts` | `new Cat(this, x, y)`; call `cat.tick(delta)` in `update()`. `wakeUp()`, `sleep()`, `pet()`, `talk(on)`, `mouth(ms)`, `doubt(ms)` and more |
| Voice | `src/audio/voice.ts` | `voice.on('voiceStart', …)` and `voice.on('voiceEnd', …)` return an unsubscribe function: call it on the scene's `SHUTDOWN`. `voice.speaking` |
| Sounds | `src/audio/sounds.ts` | Made by code. A game that needs its own builds them in its own file with `tone` and `noise`, calling `voice.ignoreFor` so the game's own sound is not taken for the child's voice |
| Spoken words | `src/audio/words.ts` | `say('key')`. One word per action, never an instruction (D-38) |
| Showing the voice | `src/game/voiceShow.ts` | `VoiceShow`: Tato shows the voice effect, yellow waves answer the child, one sentence tells what happens (D-57) |
| Prize | `src/game/prize.ts` | `givePrize(this, onDone)` when a round is completed |
| Colours | `src/game/colors.ts` | `PALETTE` (text, for SVG) and `COLOR` (numbers, for Phaser); `outlineOf`, `ownLine`, `shadowOn` |
| Painted backgrounds | `src/game/backdrop.ts` | `paintedBackground(this, spec)`, `addGrain(this)` |
| Adult settings | `src/data/settings.ts` | `readSettings()`, `saveSettings()` |
| Session log | `src/game/session.ts` | Time, visits, rounds and setbacks per door are noted for the adult's records screen |

## Adding a game

A game is a door. Create its files and add **one** entry at the end of `MINIGAMES`.

1. `src/game/<Name>.ts`: a class extending `Phaser.Scene` with `super('<Name>')`. Scenes are restarted, so initialise all state in `create()`, not in the constructor. Expose as public fields what a test needs to read.
2. `src/art/<name>.ts`: its sheet (`<NAME>_SHEET`), including the door icon `icon-<name>` (300×300, no text, understood at a glance). **Never repeat an attribute in one SVG tag**: the browser will not load the drawing (a test checks it).
3. `src/content/<name>.ts`: its content as data.
4. `tests/<name>.test.ts` and `e2e/<name>.spec.ts`.
5. The registry entry:

   ```ts
   { key: 'Name', scene: Name, sheets: [NAME_SHEET], icon: 'icon-name', iconScale: 0.8, doorColor: 'teal' },
   ```

   `doorColor` is one of `DOOR_TONES` in `src/art/house.ts`; take the one after the previous game's. Never red.
6. Its name and one-line description in both dictionaries, and its place in `src/content/groups.ts` (which group of the first-run screen it belongs to, by what it asks of the child).
7. Every game creates a `VoiceShow` (`src/game/voiceShow.ts`) so its voice effect is shown (D-57), with a sentence `voice-<name>` in `src/content/words.ts` and the line `voice.<Key>` in both dictionaries.
8. An adult setting only if it truly needs one.

A new game starts hidden. An adult turns it on in the panel and it appears in the hallway wrapped as a gift (D-39). Do not reorder or remove existing entries: a child finds each door where it was.

Phaser is version 4. Its API is close to Phaser 3 but not equal: when in doubt read `node_modules/phaser/types/phaser.d.ts` instead of trusting memory. One difference that bit us: the hit area of a `Container` is measured from its top-left corner, not its centre.

## Checking your work

```sh
npm run typecheck      # no errors
npm test               # unit tests, including the SVG checks
npm run e2e            # browser tests (slow: software rendering)
```

- A game's own browser test must show it can be **finished with touches only**. Open it directly with `/?nomic&scene=<Name>` and one touch in the middle (the start button). Use `expect.poll` with generous timeouts, not short fixed waits.
- **Look at the result.** Take screenshots and read them: at 1920×1200, 2400×1080 (phone) and 1600×1200 (4:3). The background must cover the whole screen and nothing touchable may be cut.
- Text you add to an adult screen must fit in both languages: look at both.
- Report honestly what you did not verify. Nothing here can check how a game feels in a child's hands; say so instead of guessing.

## Working conventions

- Semantic commits in English: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, with a scope when it helps (`feat(maze): …`).
- One branch per change; the main branch always works.
- If a change departs from a decision, update `docs/decisions.md` in the same commit: add a new `D-xx` and mark the old one as changed.
- No new runtime dependencies without a strong reason. The game is one small bundle that works offline.
- Never commit recordings of anyone's voice, or any information about a child.
