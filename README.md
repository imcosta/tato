<p align="center">
  <img src="public/art/logo.png" alt="Tato" width="420">
</p>

<p align="center">
  <b>🐱 A hero cat, a house full of doors, and small games and activities for children who speak little.</b><br>
  Played with a finger. The voice is welcome, and never asked for.
</p>

<p align="center">
  <a href="https://tatocat.com"><b>▶ Play it: tatocat.com</b></a>
</p>

<p align="center">
  <a href="README.es.md">Español</a> · <a href="AGENTS.md">Rules of the project</a> · <a href="CONTRIBUTING.md">Contributing</a> · <a href="docs/decisions.md">Why it is the way it is</a>
</p>

---

<p align="center">
  <img src="docs/media/hallway.jpg" alt="Tato in the hallway of his house, with four doors" width="820">
</p>

## 🧶 What is this?

**Tato** is a game for tablets and phones, made for young children who speak little or not yet.

Tato is a cat with a red cape. In the hallway of his house every door leads to a small game or activity: a maze, a memory game, a balloon that must not touch the ground, a crowded map where he is hiding. The child picks the door.

Everything is played with a finger. If the child makes a sound, something funny happens on top: the cat wakes up with a jump, the balloon gets a puff of wind, Tato glides a little further. **No screen ever asks the child to speak**, and nothing is lost by staying silent.

It started as a family project and is shared here in case it is useful to someone else.

> ⚠️ **This is not a treatment and it replaces no professional.** It is a game. It aims for a child to have fun and to find out, in their own time, that their voice makes things happen.

## 🎮 Games and activities

<p align="center">
  <img src="docs/media/games.jpg" alt="Nine of the games and activities: the sleepy cat, mazes, find, memory, balloon up, the floor is lava, find Tato, Tato flies and draw" width="820">
</p>

| | Game | What the child does |
|---|---|---|
| 😴 | **Sleepy cat** | Looks after Tato: wakes him, feeds him, plays, puts music on, bathes him and tucks him in |
| 🤪 | **Silly things** | Touches things and something absurd happens |
| 🔍 | **Find** | Picks a colour and finds the things of that colour |
| 🧩 | **Mazes** | Drags Tato through a maze |
| 🃏 | **Memory** | Finds the pairs, alone or taking turns with someone |
| 🔗 | **Match** | Joins what goes with what |
| 🎈 | **Balloon up** | Keeps a balloon in the air up to a gift |
| 🌋 | **The floor is lava** | Jumps from stone to stone to a flag |
| 🗺️ | **Find Tato** | Looks for him in a big map full of cats |
| 🦸 | **Tato flies** | Taps to flap between clouds, kites and lighthouses |
| 🎨 | **Draw** | Colours, brushes and stickers; the drawings hang in a gallery, and an adult can share them |

They are grouped by what they ask of the child: *to start with* (touch and see what happens, no way to fail), *a bit more* (drag, remember, associate) and *more of a challenge* (reflexes, patience, coping with a small setback).

## 👨‍👩‍👧 For the adult

<p align="center">
  <img src="docs/media/welcome.png" alt="The first-run screen, where Tato guides an adult through the set-up" width="820">
</p>

- **First run.** Tato walks an adult through four short steps: what the microphone is for, which games to start with, a code for the adult screens, and installing it as an app.
- **You choose the doors.** Which games exist and in which order. A game you add later shows up wrapped as a gift.
- **How much a mistake costs.** Three settings, from "nothing is ever lost" to "back to the last checkpoint".
- **Session length.** No limit by default, or 5 to 60 minutes; when time is up, Tato says goodbye.
- **Records.** Per game: how many times the child went in, for how long, how often the voice was used, rounds finished and setbacks. You can copy it as text to share with whoever you want.
- **What the voice does.** In every game Tato shows his voice effect first, yellow waves answer the child's voice, and one short sentence says what happens ("With your voice, the wind blows!"). You can turn the sentence off, and the Doors screen says it in writing under each game.
- **Languages.** English and three kinds of Spanish (neutral Latin American, Argentina, Spain), for the screens and for the words the game says. The browser's language picks one; an adult can change it.

### 🔒 Privacy

- Nothing leaves the device: no accounts, no analytics, no advertising.
- The microphone is only used to detect *that there is* a voice. Nothing is recorded, stored or sent.
- It works without the microphone too, and without internet once installed.

## 🚀 Try it

You need [Node](https://nodejs.org) 22 or newer.

```sh
npm install
npm run dev
```

Open the address it prints. On a tablet in the same network the microphone needs HTTPS: see [CONTRIBUTING.md](CONTRIBUTING.md).

```sh
npm run build      # the installable version, in dist/: static files for any web server
                   # (SITE_URL=https://your.address npm run build adds what search engines need)
npm test           # unit tests
npm run e2e        # browser tests
```

It is an installable web app (PWA): from the browser's menu, "Add to home screen". It then opens full screen, works offline, and picks up new versions by itself the next time it is opened.

## 🛠️ How it is made

| | |
|---|---|
| Language | TypeScript, strict |
| Game engine | [Phaser 4](https://phaser.io) |
| Build | [Vite](https://vite.dev), with a service worker to work offline |
| Drawings | SVG written as code in `src/art/`: no image files, sharp at any size |
| Sounds | Mostly generated by code with the Web Audio API |
| Voice detection | An AudioWorklet that measures energy against the room's noise; it tells voice from silence, not one sound from another |
| Spoken words | One short file per word and language, made with a local open speech model, replaceable with your own recordings |
| Storage | `localStorage` and IndexedDB (the drawings), on the device |
| Tests | [Vitest](https://vitest.dev) and [Playwright](https://playwright.dev), including simulated children that play every level |

Almost all of the code was written by AI coding agents ("vibe coding") directed by one person, with a written set of rules and a test for nearly everything. The rules are in [AGENTS.md](AGENTS.md); more detail in [docs/technology.md](docs/technology.md).

## 📐 The rules it was built with

These are the ones the author followed. They are not a requirement for every contribution, but they explain why the game is the way it is.

1. 👆 **A finger is enough.** Every game can be finished without a sound.
2. 🗣️ **The voice only adds.** It makes extra funny things happen. The game never asks for it and never judges what sound it was.
3. 🙅 **No "wrong".** No buzzers, no crosses. A wrong touch gets a neutral or silly reaction.
4. 🩹 **Small setbacks.** Where a game can be failed, it costs little, the retry is immediate, and nothing earned is lost.
5. 🔤 **No text for the child.** Only the adult screens have words.
6. ⏳ **No hurry.** No lives, no game over, no score, no countdown.
7. 🚪 **The child chooses.** Doors stay where they are; an adult decides which exist.
8. 🟥 **Red belongs to the hero.** Everything else is soft, so Tato is always easy to find.
9. 🎯 **Big targets** for small fingers.
10. 🏠 **Everything stays on the device.**
11. 🧑‍🏫 **Adults are told first** what the microphone is for, before the browser asks.
12. ✏️ **Original work only.** Mechanics can be borrowed; characters, art and names cannot.

Each has a reason, and some changed along the way: [docs/decisions.md](docs/decisions.md). The studies that were consulted are in [docs/evidence.md](docs/evidence.md), with their limits: none of them shows that a game like this improves speech.

## 🎙️ Your own voice

The game says one word when the child picks a colour, finds a thing or makes a pair. By default it is a synthetic voice. A familiar voice is better: record the words and put them in `public/sound/words/<language>/<key>.mp3`. The language folders are `en`, `es` (neutral Spanish), `es-AR` and `es-ES`, each with its own words. The keys and words are listed in `src/content/words.ts`.

MP3, mono, 0.3 to 1.5 seconds, only the word, no article. A missing file is not an error: that word is simply not said.

```sh
ffmpeg -i recording.m4a -ac 1 -ar 44100 \
  -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-18:TP=-1.5" \
  -c:a libmp3lame -q:a 2 public/sound/words/en/color-red.mp3
```

## 🤝 Contributing

New games, levels, languages, drawings, recordings and reports of how it went are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md); if you work with a coding agent, point it at [AGENTS.md](AGENTS.md).

Ideas that are not built yet are in [docs/roadmap.md](docs/roadmap.md).

## 📄 Licence

[GNU General Public License v3.0 or later](LICENSE): you may use, change and share it, keeping the authors' notices and sharing your changes under the same licence. Recorded sounds and their sources are listed in [public/sound/LICENSES.md](public/sound/LICENSES.md); the music and the spoken words were generated with open models.

<p align="center">
  <img src="public/icons/icon-192.png" alt="" width="96"><br>
  <i>Made with care, for whoever needs it.</i>
</p>
