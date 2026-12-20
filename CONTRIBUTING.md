# Contributing

Thank you for wanting to help. Tato is a small game made by a parent, mostly by directing coding agents, and it is shared in case it is useful to other families. Fixes, new games, translations, drawings and plain reports of how it went with a child are all welcome.

## Before you start

- Read [AGENTS.md](AGENTS.md). It holds the rules the game was built with, where things are, and how to add a game. If you work with a coding agent, point it there first.
- The reasons behind the rules are in [docs/decisions.md](docs/decisions.md). They are the author's, not a law. You may disagree with one: say which and why in your pull request, so the discussion is about the idea.
- For anything bigger than a fix, open an issue first and describe what you want to do.

## Ways to help

| I want to… | Start here |
|---|---|
| Report a bug | An issue with the device, the browser, what you did and what happened. A screenshot helps |
| Tell how it went with a child | An issue. **No names, ages, diagnoses, photos or recordings**: say what worked and what did not |
| Add a language | Copy `src/i18n/en.ts`, translate it and follow the steps at the top of `src/i18n/index.ts`. Spoken words go in `public/sound/words/<lang>/` (see the README) |
| Record the words with a real voice | Same folder. A warm human voice is better than the synthetic one |
| Add a game | "Adding a game" in AGENTS.md |
| Add levels, pairs, things to find | The data files in `src/content/` |
| Improve a drawing | `src/art/`, following [docs/style.md](docs/style.md) |

## Running it

```sh
npm install
npm run dev        # development server
npm run typecheck
npm test           # unit tests
npm run e2e        # browser tests (need Chromium)
npm run build      # the installable version, in dist/
```

The microphone needs a secure page: `localhost` works; from another device on your network use HTTPS (`DEV_HTTPS=1 npm run dev` with a certificate in `.cert/`).

## A pull request

- One change per pull request, on its own branch.
- `npm run typecheck`, `npm test` and the browser tests of what you touched pass.
- A new game comes with a browser test that finishes it with touches only.
- A new game creates a `VoiceShow` (`src/game/voiceShow.ts`) so its voice effect is shown, with its sentence in `src/content/words.ts` (D-57).
- Anything visual comes with screenshots, in both languages if it has text.
- Semantic commit messages in English (`feat(maze): …`, `fix: …`).
- Say what you checked and what you could not check. "Not tried on a real tablet" is a useful sentence.
- If it departs from a decision in `docs/decisions.md`, say which, and update that file.

## Privacy

This is a game for small children. Do not add analytics, accounts, advertising, or anything that sends data about play off the device. Do not commit recordings of anyone's voice or any information about a child, in code, issues or pull requests.

## Originality

Tato and its world are original. Contributions must be too: no characters, art, music, names or level designs taken from existing games, series or brands, and no assets without a licence that allows sharing them here. Record the source and licence of any sound or image you add in `public/sound/LICENSES.md` or next to the file.

## Licence

By contributing you agree that your contribution is shared under the licence of this repository (see [LICENSE](LICENSE)).
