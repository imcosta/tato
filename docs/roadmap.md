# Roadmap

What exists, what has been thought of and not built, and what the game deliberately does not do. For the reasoning behind each point, see [decisions.md](decisions.md).

## What exists

The game is a hallway of doors; each door opens one game. The cat, Tato, is in all of them. Every game can be completed with a finger alone, and the voice only adds extras (D-24). The adult enables and orders the doors (D-39).

| Game | What the child does |
|---|---|
| The cat sleeps (`SleepingCat`) | A free toy with no goal: touch, stretch and drag the sleeping cat, stack and throw things, feed it from a plate. |
| Mazes (`Maze`) | Lead the cat along a short path to a prize by dragging a finger. The cat moves only while it is dragged. |
| Find the red things (`FindRed`) | Pick a colour from six blobs, then find the things of that colour hidden in a painted scene. |
| Nonsense (`Nonsense`) | Drag one thing onto another and something absurd happens. Every pair does something, always the same thing. |
| Memory (`Memory`) | A memory card game with a choice of deck, played alone or in turns with an adult. |
| Balloon up (`Balloon`) | Keep a red balloon in the air by touching it, climbing from cloud to cloud up to a gift. |
| The floor is lava (`Lava`) | A side-view platform game: touch a platform and the cat jumps there, on the way to a flag. |
| Match (`Match`) | Join two things that go together by dragging an arrow between them; a mismatch makes a joke. |
| Find Tato (`Seek`) | A find-the-character map: a big, busy scene with pan and zoom, and Tato somewhere in it. |
| Tato flies (`Fly`) | A side-scrolling flight where each tap is a flap, through gaps between obstacles. |

Around the games:

- A first-run guide for the adult (microphone choice, which games to enable, passcode, install).
- An adult panel behind a passcode: session length, microphone sensitivity, how much a slip costs, which doors are enabled and in what order, and records per game and per period.
- Records, settings and progress stored only on the device.
- A hallway that changes a little each day, and a fixed goodbye at the end of a session.
- Spoken words for what the child touches, with a synthetic voice that a recording can replace.
- Automatic updates that wait for a safe moment.

## Ideas not built yet

- **Other things for the cat to receive.** The cat can be fed (D-33); what else it could be given is open.
- **Numbers with the cat's plate.**
- **Dressing the cat.**
- **More for the sleeping cat's room.** A trunk of clothes to dress him; a mirror where he makes faces and the reflection opens its mouth wide with the voice; a window whose weather changes and lets a bird or a butterfly in for him to chase; hide and seek under the blanket; a photo at the end of the day that hangs in the room on the next visit.
- **Pauses that invite a request for "more".** This would need to be validated with a speech-language professional before building.
- **A sound mirror.** The game reacts differently to different sounds, so a child can explore which sound does what (D-05). It needs a sound classifier that does not exist yet.
- **Body movement as an input**, through the accelerometer (D-11).
- **More content in the existing games.** A new level, scene, pair or nonsense effect is one entry in a data file under `src/content/` (D-08); that is the easiest way to contribute.
- **Voice recordings and translations.** Replacing the spoken words with recordings of a familiar voice needs no code. Another language needs a word list and its audio.

## Deliberately out of scope

- Treatment claims. The game is not a treatment and replaces no professional (D-06). It does not teach articulation.
- Asking for a sound. The voice is never required, never prompted with text or a microphone icon, and never judged (D-01, D-02, D-24).
- Servers, accounts, analytics or any upload of audio or records (D-17).
- Scores, lives, game over, countdowns and error sounds (D-02, D-34).
- Text that the child has to read.
- Characters, places or objects taken from other works (D-10, [style.md](style.md)).
- Over-stimulation: flashing lights, constant sound, random rewards (D-08).
- Unlocking games by winning, or reordering doors without the adult (D-39).
