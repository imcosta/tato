# Design decisions

These are the rules the original author followed while building the game. They explain why the game is the way it is. Contributions do not have to agree with every one of them, but a change that departs from a decision should say which one it departs from, and why.

The numbers are stable: code comments cite them ("D-24" and so on), so a decision keeps its number even when it is later replaced. Replaced or changed decisions are marked "Superseded by" or "Changed by". Where two decisions disagree, the later one (the higher number, unless noted) wins.

`E-xx` codes point to studies in [evidence.md](evidence.md). A decision with no direct support is marked **assumption**, with a note on how to check it.

The game is for young children who speak little or not yet. The voice is an optional extra and never a demand. It is not a treatment and it replaces no professional.

## Approach

### D-01 — The voice is an extra, never a condition for playing

- **Decided:** the game answers the voice with something funny on top. It never blocks the fun until the child "says it right", and it never asks the child to make a sound.
- **Why:** responding to each vocalisation increases how much a child vocalises (E-08, E-09). Frustration after repeated failures is the most cited barrier in speech games (E-06). Many young children with little speech resist activities that make demands, and asking for a sound raises the pressure.
- **Rejected:** requiring the right vowel to advance.
- **Revisit if:** a speech-language professional advises otherwise for a particular child.
- **Changed by D-24:** the voice is no longer the control either.
- **Refined by D-57:** it still never asks for a sound; it shows and describes what the voice does.

### D-02 — There is no "wrong"

- **Decided:** no sound, sign or animation says "error". If what the child did does not match what was expected, something neutral or different happens.
- **Why:** E-06 (frustration and self-esteem). The recogniser will also be wrong sometimes (E-03, E-15), and a child cannot be punished for a machine's mistakes.
- **Changed by D-34:** with the finger, a small slip is allowed in some games. With the voice there is never a failure.

### D-03 — Start with "any sound will do"

- **Decided:** the game only detects that there is a voice. It does not tell which sound it is.
- **Why:** for a child who uses their voice little on their own, the first need is for the voice to be good for something, before it needs to be accurate. It is also the only thing that can be detected reliably from day one. It aims at what has the best support, the amount of vocalisation (E-08). And it tests the essential thing: whether a child discovers that their voice makes things happen.

### D-04 — The cat repeats the child's voice

- **Decided:** from the first version, the character plays back what the child said, in a funny voice.
- **Why:** hearing your own voice played back in a silly way is often amusing, and tying the child's voice to something pleasant is the logic of E-09.
- **Assumption:** that the fun lasts. Check by watching whether children keep playing, not only the first time.

### D-05 — A mirror of sounds before any request

- **Decided:** before asking for a sound, the game reacts differently depending on the sound the child happened to make, so the child can explore which sound does what.
- **Why:** many children with little speech cannot produce a specific sound on request. With a request, the result would be close to chance and that leads to E-06.
- **Assumption:** this is the author's own idea, with no study behind it. Variety of practice and immediate feedback do have support (E-14).
- **Status:** not built (see D-35).

### D-06 — The game accompanies; it does not treat

- **Decided:** the game contributes the wish to use the voice, many repetitions and a record. It does not teach articulation.
- **Why:** the only study with a similar population gave a null result (E-01), and the general evidence is weak (E-10). Where there is a motor speech difficulty, a person who gives cues is needed (E-14).
- **Consequence:** any future target sounds should be chosen or validated by a speech-language professional.

## Sessions and motivation

### D-07 — Short sessions that end themselves, with an adult nearby

- **Decided:** levels of 20 to 30 seconds, sessions of 3 to 5 minutes, and a closing with a goodbye. Designed to be played together with an adult.
- **Why:** young children's attention is short. The guidelines limit screen time to an hour a day and ask for an accompanying adult (E-19). The response of a person is the thing that has evidence (E-08).
- **Note:** in E-02 the children played about 20 minutes a day, but they were 5 to 12 years old.
- **Changed by D-26 and D-55:** the session length is set by the adult and has no limit by default.

### D-08 — Fixed structure, changing content

- **Decided:** controls, flow and screen layout never change. What changes is the content: a level, a costume, a surprise sound.
- **Why:** young children are drawn to novelty and tire of repetition, while the design guidelines in E-18 ask for predictability, a stable layout and soft colours (E-18). Separating form from content satisfies both.
- **Rejected:** copying the over-stimulation tricks of commercial apps (flashing lights, constant sound, random rewards).

### D-09 — Difficulty the adult can adjust

- **Decided:** an adult panel sets sensitivity and difficulty.
- **Why:** adaptive difficulty (E-07), and badly tuned difficulty as a barrier (E-06).
- **Changed by D-49:** the level of mazes and memory now adjusts itself.

### D-10 — Theme: an original hero cat in mazes

- **Decided:** an original character and world, made with freely licensed art.
- **Why:** characters with copyright are not used because the game is meant to be shared.
- **Soft cat:** the character stretches and squashes as it moves, and the device vibrates at key moments. Stretch and squash give a visible, satisfying answer to touch. It is cheap to try, so it is kept as an assumption.
- **Colours as the game's code:** doors, paths and powers are told apart by colour, because colour is a signal that a child who does not read can use. In the sound mirror (D-05) each sound would have its own colour.

### D-23 — Onomatopoeia and find-it games before isolated vowels

- **Decided:** the first meaningful sounds of the game are onomatopoeia (something that falls, a meow, a thump), and the levels include finding things of a colour. Isolated vowels are left for later.
- **Why:** onomatopoeia are sounds with meaning that are easy to invite, and a shared game of finding objects invites naming without asking for it. A lone vowel has no meaning and cannot be asked for on demand (see D-05).
- **Weak assumption:** there is little direct support for onomatopoeia as a route to speech. They stay because they are sounds with sense that are easy to invite. If they do not catch on in play, drop them.
- **Actions already known:** levels use everyday actions young children know (sleeping, jumping, eating, taking a photo, throwing a ball). The first candidate is the sleeping cat that snores and wakes up with the voice, because snoring is a sound children readily make in pretend play.
- **Technical limit:** telling onomatopoeia apart depends on a sound classifier, which was never built.
- **Partly superseded by D-27:** the actions and the find-it games stay; onomatopoeia stop being a goal.

### D-11 — Body movement is a future input

- **Decided:** the architecture leaves room for using the accelerometer (jumping or running on the spot), but it is not built.
- **Why:** young children need to move, and the WHO guidance is against sedentary screen time (E-19).
- **Status:** not built.

## Recognition

D-12 to D-16 describe a sound classifier and imitation prompts. They were written for the first version of the game, in which the voice was the control. After D-24 they were put on hold and none of them is built. They are kept because they explain the reasoning behind D-35 and D-38 and may be picked up again.

### D-12 — A custom recogniser, not a generic one

- **Decided:** no commercial speech recognition and no large models. Classify against samples of the child's own voice.
- **Why:** generic models fail on small children and on atypical speech (E-15, E-16). Comparing against the child's own recordings worked in E-02.
- **Status:** on hold.

### D-13 — Band-based features, not formants

- **Decided:** use mel coefficients with a simple classifier (nearest neighbours at first).
- **Why:** formants are not reliable in high-pitched voices (E-17). Features of this kind are the most used in these games (E-06).
- **Assumption:** that it is enough to tell two vowels apart in a given child's voice. It should be checked before building anything on top.
- **Status:** on hold.

### D-14 — An adult in the loop

- **Decided:** an adult can approve by hand with a button and label recordings.
- **Why:** the recogniser disagrees with a human rater (E-03). In E-02 the caregiver's assessment gave results similar to the automatic one.
- **Risk:** caregivers tend to be lenient (E-02). That does not matter for motivation, but it does for training a classifier.
- **Status:** on hold.

### D-15 — Samples are gathered while playing

- **Decided:** the game keeps fragments of voice from the early versions to label later.
- **Why:** many children with little speech cannot be asked to record sounds on demand.
- **Status:** on hold. Today no audio is stored (D-17, D-35).

### D-16 — The model to imitate is a familiar voice

- **Decided:** spoken prompts are recorded with a parent's or caregiver's voice; no synthetic voice.
- **Assumption:** that a familiar voice works better. No evidence was found. It is also the simplest thing to build.
- **Changed by D-38:** a synthetic voice is now the fallback.

## Data

### D-17 — Everything stays on the device

- **Decided:** audio and logs do not leave the phone or tablet. There is no server and there are no accounts.
- **Why:** it is a young child's voice. Privacy appears as a limit of the field in E-06.

### D-18 — A log that adults can share with professionals

- **Decided:** the panel keeps a summary per session (amount of voice use, duration, rounds) that the adult can copy out.
- **Why:** the game is a complement (D-06); its greatest use may be giving information to whoever works with the child.
- **Note:** audio is neither stored nor exported (D-35).

### D-19 — Nothing about a particular child goes in the repository

- **Decided:** notes, observations or recordings about any child who plays are kept outside this repository, and recordings are git-ignored.
- **Why:** the game is public; information about a person is not.

## Technology

### D-20 — Web with TypeScript and Phaser, not Godot

- **Decided:** TypeScript, Phaser 4 and Vite; an installable web app.
- **Why:** the browser provides microphone capture and real-time audio processing. Godot has reports of audio problems on the web and ships no model inference (E-20). The author already knew JavaScript and not game engines. Phaser 4 is stable (E-21).
- **Revisit if:** microphone latency in the installed web app turns out to be unacceptable. Packaging as a native Android app (Capacitor) was considered and not needed.

### D-21 — Phone or tablet; television is out

- **Decided:** the first version targets Android phones and tablets (it also installs on iPad and iPhone through the Share menu).
- **Why:** those are the devices at hand. Televisions do not offer apps a usable microphone (unverified; it blocks nothing).

### D-22 — Measure before moving on

- **Decided:** each stage of the original plan had a criterion to move on and another to stop or change.
- **Why:** with no prior evidence that this works (E-01, E-10), the only way to know is to measure with the children who play.

## Redesign: touch first, voice as an extra

Where these decisions contradict earlier ones, these win.

### D-24 — The game is played with a finger; the voice adds extras

- **Decided:** the whole game can be completed by touching the screen. The microphone listens all the time and any sound the child makes produces an extra, funny effect.
- **Why:** a game that only works if the child vocalises is one more demand, and many children accept what they choose and refuse what is proposed to them. The bet is that a voice appears when it accompanies an action the child cares about, not when it is requested.
- **Supersedes:** the original idea of the voice as the control (the earlier D-01 and plan).
- **Assumption:** that a child discovers by themselves that the voice does things. If not, an adult playing alongside can show it without asking for it.

### D-25 — A house with doors: the child chooses

- **Decided:** the first screen offers games as doors with a picture, with no text and no required order.
- **Why:** children tend to engage more when they choose. Several options also spread out the wearing off of novelty.
- **Changed by D-39 and D-50:** there are more games now, and the adult enables and orders the doors.

### D-26 — Closing with a visual clock and a fixed goodbye

- **Decided:** a session has a length set by the adult. A visual clock empties, and at the end the cat always says goodbye in the same way, with the same music.
- **Why:** stopping something enjoyable is hard for many young children. Visual anticipation and fixed start and end routines are common supports, and predictability is recommended by E-18.
- **Supersedes:** the 3 to 5 minute closing of D-07 with an adjustable length. **Changed by D-55:** the default is no limit.

### D-27 — Four contents, and the absurd as a reward

- **Decided:** a free toy with the sleeping cat, mazes, finding red things, and nonsense. A short absurd surprise ends each maze or search.
- **Why:** each one is a simple, familiar kind of play for young children: pretend sleeping and things that fall, squeezing and stretching, mazes with a cat hero, finding objects of a colour, and silly humour as a reward.
- **Partly supersedes D-23:** the everyday actions and the find-it games stay; onomatopoeia stop being a goal.

### D-28 — An adult panel protected by a code

- **Decided:** the panel opens from a discreet button that shows a number pad; a 4-digit code that the adult picks the first time and that is kept only on the device. A wrong code closes the pad with no signal.
- **Why:** a hidden gesture can be found by a child who is exploring the screen.
- **Rejected:** holding down a corner.

### D-29 — Made for a tablet, adaptable to the rest

- **Decided:** the design canvas is 1920×1200 (16:10), the shape of common tablets. On other screens the whole canvas stays visible, scaled with its proportion, and whatever is left at the sides or top and bottom is filled with background; that is why backgrounds are drawn larger than the canvas. Always landscape.
- **Why:** the best experience should be on the target device, but the game is meant to be shared. Respecting both from the start is cheap; adding it later means redoing scenes.

### D-30 — Own vector art, with help from free packs

- **Decided:** the cat and the nonsense figures are drawn for the game as vector shapes made of pieces and animated by code. Backgrounds, effects and sounds may come from CC0 packs. AI-generated images remain an option for later.
- **Why:** separate pieces allow stretching, squashing and flying the characters; the style stays even; and there is no licence doubt when sharing. Red is reserved for the hero and for what must be found, on soft backgrounds.

### D-31 — In the maze the cat moves only by being dragged

- **Decided:** touching a spot in the maze no longer makes the cat walk there. It moves only while a finger leads it; if another place is touched, the ring under the cat pulses again to show where to grab.
- **Why:** the game is following the path with a finger. With tap-to-walk, the cat advanced without the child leading it.

### D-32 — The child picks the colour to find

- **Decided:** on entering the find door, six colour blobs appear and the child touches the one they want. The following scenes keep that colour until the child enters again from the house. The option was removed from the adult panel. The door in the house shows the last colour chosen.
- **Why:** children engage with what they choose themselves (as with the memory game's deck, see D-25).

### D-33 — The cat can be fed

- **Decided:** among the toys of the sleeping cat, a fish and a cookie appear. If the cat is awake and the food reaches its mouth (it falls, is thrown, or is carried there by a finger), the cat eats it. Asleep, it does not eat; food that falls on it wakes it, like any toy.
- **Open:** what else the cat can receive. For now, only food.

## New games and small slips

### D-34 — Small slips: with the finger a child may miss a little; with the voice, never

- **Decided:** refines D-02. In the games that allow it (Balloon up, The floor is lava) there can be a slip: it costs little and a retry is immediate. There are no lives, no game over, no scolding sound and no loss of what was won in earlier rounds. With the voice there is never a failure. The adult sets the intensity in the panel: no slips, gentle (the default), or normal.
- **Why:** avoiding all frustration does not teach how to tolerate it. What harms is failing at something the child does not control, and for many children with little speech the voice is not under reliable control. The finger is.
- **Assumption:** no study supports the dose chosen. It should be reviewed with a professional who knows the child and with what is seen in play.

### D-35 — The voice in the newer games, without recognising which sound it is

- **Decided:** a sustained voice is wind or flight; a burst of voice is a push. This comes from what is already measured (that there is a voice, how long it lasts, how loud it is). No audio is kept and no vowels are recognised for now.
- **Why:** the game reacts to the rhythm and length of vocalisations rather than to which sound they are. Asking for a particular vowel would make failure likely, because many children cannot produce a sound on request and recognisers are poor on young voices (E-15, E-16, E-17).

### D-36 — Balloon up

- **Decided:** keep a red balloon in the air by touching it, climbing from cloud to cloud up to a gift. If it touches the ground it pops and another comes out from the last cloud reached. The voice blows wind upwards.

### D-37 — The floor is lava

- **Decided:** a side-view platform game. The child touches a platform within reach and the cat jumps there; the goal is a flag. If the cat falls into the lava it goes back to the last firm platform. The bugs do not hurt. The voice makes the cat glide to far platforms with an extra prize; it is never needed to get there.
- **Why:** tapping a platform instead of aiming a jump leaves the challenge in choosing the route.

### D-38 — The game names what the child touches; synthetic voice as a fallback

- **Decided:** when the child picks a colour, finds a thing, makes a pair or feeds the cat, a single word sounds: the name of that thing. If there is a recording by a familiar voice it is used; otherwise the locally generated synthetic voice. This changes D-16, which excluded a synthetic voice.
- **Why:** hearing the word attached to what the child is looking at is language input that arrives without any demand. A synthetic voice is better than silence while there are no recordings.

### D-39 — The adult enables and orders the doors

- **Decided:** doors are not earned. In the panel the adult decides which are visible and in which order; the first four start visible. A newly enabled door appears at the end, wrapped like a gift that the child opens. The game never moves a door by itself, and each door keeps its colour.
- **Why:** the child chooses (D-25); new things are easier to take one at a time (assumption); a stable layout helps (E-18); and the per-door log shows what works.
- **Rejected:** unlocking by winning (puts what the child wants most behind a demand) and ordering by use (doors would move without warning).

### D-40 — Memory game by turns

- **Decided:** the memory game can be played by two, a child and an adult, taking turns. At the end both celebrate; there is no loser sign.
- **Why:** winning and losing are learned with another person beside you, and what has support is the adult's response (E-08). Turn-taking and waiting are also social skills worth practising.

### D-41 — The cat's food comes from a plate

- **Decided:** in The cat sleeps, a fixed plate gives food when touched; food no longer comes out at random among the toys.

### D-42 — A notice to adults before asking for the microphone

- **Decided:** the first time, before the play button, a notice for adults says what the microphone is for, that nothing is recorded or sent, and that the game can be played just as well without it. Two buttons: use the microphone, or play without it. If they allow it, the browser asks for permission at that touch, with the adult present, and not when the child taps play. It can be changed later in the panel.
- **Why:** a permission request with no explanation is refused out of distrust or accepted without knowing. Families who receive the game do not know how it works.
- **Changed by D-51:** the notice is now the first step of the first-run guide.

### D-43 — The hallway changes a little each day

- **Decided:** each day the hallway brings one or two small details (a ball of yarn, a mouse peeking, a picture, a pennant): one on the floor and one on the wall, always between the two doors of a pair. They last the whole day, do not change between games, and do not repeat the next day. Touching them makes a gesture; they give nothing and take nothing. The doors, their order, the window and the rug never change.
- **Why:** to make the house feel alive and worth looking at again without touching the stable layout (E-18). Few things, one at a time.
- **How to add one:** an entry in `src/content/hallway-life.ts` and its drawing in `src/art/hallway-life.ts`.

### D-44 — The cat is called Tato and the game carries its name

- **Decided:** the game is called "Tato, el gato". The title is thick cream letters with the cat peeking from behind the "o"; the icon is its face with the red cape.
- **Why:** it rhymes with "gato" (Spanish for cat), and the sounds are among the first to appear in speech (t, a, o). A first candidate was dropped because it is a well-known brand of children's clothing.
- **Open:** no trademark register was searched.

### D-45 — The entrance: the light comes on and the cat wakes up

- **Decided:** once per session the hallway appears dark with the title and the sleeping cat. A click sounds, the light comes on, and the cat wakes, yawns and waves. It lasts about three seconds and never blocks: any touch cuts it short and does what was touched.
- **Why:** a welcome that introduces the game's name and the cat, with no text and no instruction.

### D-46 — Balloon and Lava made harder; falling costs according to "Slips"

- **Decided:** the first versions were too easy to hold interest. Balloon: more wind from the first round, up to three balloons that must all arrive, birds that push, bad birds that are scared off by touching them, and clouds with spikes. Lava: moving stones (jumping to one that is far away drops the cat in the lava), lava jets, and platforms that sink sooner. On a fall: with "normal" slips the cat goes back to the first stone of the level; with "gentle" (the default) it goes back to the last firm stone; with "none" it does not fall.
- **Why:** without challenge a game bores, but going back to the start is a strong penalty for children with low tolerance for frustration, so it is kept for the most demanding setting.

### D-47 — Platforms that ask for the voice hint at it

- **Decided:** in Lava, when the child touches a platform that can only be reached by gliding with the voice, the cat looks at it, opens its mouth and waves come out. There is no sign and no instruction.
- **Why:** without a hint they looked unreachable. The voice is still not needed to reach the flag (D-24).
- **Refined by D-57:** every game now shows what its voice effect is, the same way.

### D-48 — Adult panel in cards, records apart, and a padlock

- **Decided:** the panel has four cards (Games, Session, Microphone, Records). The hallway button is a padlock. Records have their own screen: per game and per period (7 days, 30 days, everything), how many times it was entered, how long it was played, how much the voice was used, rounds finished and slips. Everything still stays on the device (D-17, D-18).
- **Why:** the earlier panel mixed everything. A game that is entered and left without finishing rounds, or with many slips, is the datum that says whether it frustrates.

### D-49 — The level of Mazes and Memory adjusts itself

- **Decided:** the adult no longer picks the difficulty. It goes up after three comfortable rounds in a row and down after two hard ones in a row (`src/content/progress.ts`). A maze is judged by time; a memory board by the pairs missed. With two players it is not adjusted. The panel shows the current level.
- **Why:** it depended on an adult remembering to change it. It is slow on purpose, so that one round alone changes nothing. The thresholds are assumptions, to be reviewed with use.
- **Changes D-09.**

### D-50 — Three new games: Match, Find Tato and Tato flies

- **Decided:** Match (join with an arrow what goes with what; a mistake makes a joke and the cat looks doubtful), Find Tato (dense maps generated from a seed, with zoom and drag) and Tato flies (side-scrolling flight where each tap is a flap, between obstacles, seen from the side like a superhero). They start switched off: the adult enables them (D-39).
- **Exception to red:** in Find Tato, from the second level there are red things and red capes that are not Tato. It is the only scene where red is not only the cat's, because the challenge is telling him apart; the star on his collar is what identifies him.

### D-51 — The first run is set up by an adult, with Tato as a guide

- **Decided:** the first time the game opens, the title appears and then four steps: microphone (replaces the notice of D-42), games, code, and a summary with duration and installation as an app. All of it can be skipped. Age is not asked: games are shown in three groups by what they ask ("To start", "A little more", "More challenge"), and the first three plus the memory game are suggested.
- **Why:** the first person to open it is an adult. Age is a poor guide for children whose development does not follow it, and asking for it breeds distrust where the game is explaining that nothing is stored.

### D-52 — The hallway opens where it was left, and new versions wait

- **Decided:** the game opens at the stretch of hallway where the cat was when it was closed (a gift door still takes priority). New versions download by themselves and are applied on the play button's screen, never in the middle of a game; the panel shows the version and can look for one.
- **Why:** a place that does not change by itself helps anyone who relies on routine. A child will not update the app, and whoever maintains the game must be able to ship fixes. See [technology.md](technology.md#updates).

### D-53 — Find Tato is a search: nothing points at him

- **Decided:** changes what D-50 said about aids. The yellow light on Tato and the lit zone are removed, and his portrait gives no hint. The only help is that the map drifts a little towards him: after 30 s without slips, 60 s with gentle slips, 120 s with normal slips. The voice barely helps: only a sustained voice longer than 2.5 s makes him tremble slightly, with no sparkles.
- **Why:** with the earlier aids the game solved itself and lost its charm.

### D-54 — Tato flies: failing costs sooner, and what bothers is touched away

- **Decided:**
  - With gentle slips, the second hit since the last ring sends Tato back (it used to be the third), and the ground counts as a hit. A player who does nothing does not advance by themselves.
  - Sent back to the ring, Tato waits still until a touch; the voice does not make him start again, so that a noise from the room cannot set him off.
  - Birds, hot-air balloons and birthday balloons (new, from level 2, placed on the path) go away when touched. That touch is not a flap.
  - From level 5 there are stretches of wind that push up or down, always weaker than gravity.
- **Changes D-50.**

### D-55 — Guide and session

- **Decided:**
  - The game list in the first-run guide scrolls inside its card, with more air between games.
  - A double tap on "Next" or "Back" counts as one.
  - The session has no limit by default; the adult changes it in steps of 5 minutes, up to 60.
- **Changes D-26** (the default length).

### D-56 — Draw: an activity, not a game

- **Decided:**
  - A door where the child draws: colours, a few brushes with clearly different lines, an eraser, stickers from the game's own pictures (which the child can make bigger or smaller), and an undo arrow.
  - It opens on a gallery: the child's drawings hang on a wall and an easel offers a new sheet. Touching a drawing goes on with it.
  - Saving is automatic. There is no save button and the child cannot delete a drawing; only an adult can, from the panel, where a drawing can also be shared or downloaded as a PNG.
  - Drawings are kept on the device (IndexedDB), up to 30. When the wall is full the easel offers no new sheet until an adult frees room; nothing is deleted by itself.
  - The voice adds sparkles and makes stickers wiggle. It is never needed.
  - The adult screens say "games and activities".
- **Why:** it is the one door where the child makes something instead of solving something, nothing can be failed, and a finished drawing is a natural reason to show something to someone. Deleting is the only destructive act, so it stays with the adult (D-02). Sharing is an explicit act of the adult, so D-17 holds: nothing leaves the device by itself.

### D-57 — What the voice does is shown, never asked for

- **Decided:** in every game the child can find out that the voice does something, in three layers that ask nothing of the child. They are built once in `src/game/voiceShow.ts` and every game uses them.
  - Tato shows it first: a moment after the game starts (and again after a long calm) he sings, yellow waves leave his mouth and the game's voice effect happens for about a second.
  - The same yellow waves appear each time the microphone hears the child, at the thing the voice moves.
  - After the first show of a game in a session, one short spoken sentence says what happens and gives no order ("With your voice, the wind blows!"). The adult can turn it off ("Say what the voice does" in the panel). The adult's Doors screen also says it in writing, under each game's name.
- **Why:** children did not find that their voice does things, and a feature nobody finds is the same as no feature. Showing it is a model to imitate, not a demand. The waves tie "my sound" to "what happened" (E-08). A sentence in the third person, with no verb in the imperative, tells it without pressure.
- **Relation:** D-01 said the game never asks the child to make a sound. It still does not: it shows and describes. D-24 stays: nothing needs the voice. D-47 hinted at the voice in one game; this does it in all. A show never counts as the child's voice, never costs anything (D-34), and only runs while the microphone is on and listening, so it never shows what nothing would hear.
- **Rejected:** a written text on the child's screen (the child's screens have no text, and many of these children do not read); "Now say something!" (an order, D-01).
- **Revisit if:** adults report that the shows or the sentence annoy, or a child seems to wait for the voice instead of playing.

### D-58 — The sleeping cat's room: Tato wants things, and the visit has an arc

- **Decided:** the room is no longer a box of toys. Tato thinks of something he feels like (a picture in a bubble, never text); each toy does its own thing with him; a speaker plays four songs he dances to, one of them a party with a mirror ball; he can be bathed by rubbing and tickled; and when he gets tired the child tucks him in and turns the lamp off, he dreams of the day, the prize comes and a new day starts. The room is built from independent features (`src/game/room/`) that the scene hosts.
- **Why:** things appeared but nothing asked to be done with them, and the visit had no beginning or end. A wish is a proposal, not a test: any other thing the child does still works, and nothing is ever wrong.
- **Limits kept:** no hunger or sleep meters and Tato is never sad for being left alone (it would turn play into a duty). The party's lights glide slowly and never flash (see "Deliberately out of scope" in the roadmap). The voice stays an extra: it makes each reaction bigger.

### D-59 — Three kinds of Spanish, one voice

- **Decided:** Spanish comes in three variants: `es` (neutral Latin American, the default for any Spanish browser), `es-AR` (Argentina and Uruguay: voseo and local words such as "colectivo", "torta", "barrilete") and `es-ES` (Spain: "coche", "tarta", "patinete"). Each has its own adult texts (the variants only replace what differs from `es`), its own word list and its own folder of recordings. The browser's country picks the variant; the adult can change it.
- **One voice for the three:** the speech model only gives a native-sounding accent when its invented voice is asked to be Castilian; asked for a Latin American or Rioplatense accent it sounded like an English speaker reading Spanish. So the three variants use the same Castilian reference voice, and the Latin American ones are fed a respelled text without the Castilian "z" ("manzana" is sent as "mansana"; `seseo` in `tools/words.py`). What tells the variants apart is the vocabulary and the voseo, not the accent.
- **Why:** the game is going to be shared beyond Argentina, where Rioplatense words and "vos" sound foreign; and in Argentina a game that says "autobús" sounds dubbed. No text of the game uses "vosotros": it speaks to one child or one adult.
- **Also:** the voice sentences say "con tu voz" ("with your voice"), not "con la voz".
- **Rejected:** cloning a real Argentine voice from another model (right accent, but it sounded like a formal announcer, not like something that belongs to a kitten); a pitch filter over the voice (not needed with this voice; `--pitch` stays in the tool, at 0).
- **Revisit if:** a model appears that designs a warm voice with a native Latin American accent, or a family offers a reference recording.

