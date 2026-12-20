// Memory ("memotest"): first the child picks a deck (things, cats,
// vehicles, animals), shown as piles of cards with a few faces fanned on top;
// he accepts what he picks himself. Then a grid of face-down cards on a
// picnic blanket. A tap
// turns a card over; a second tap turns another. The same picture twice: both
// stay up, hop and sparkle, a little chime climbs and the cat cheers.
// Different pictures are never a mistake: after a calm pause to look at both
// they simply turn back. When every pair is found there is a prize and the
// next round deals itself, a little bigger until the level's top size.
//
// The voice is an extra: when the child makes a sound every face-down card
// peeks for a moment (it shows its picture and turns back), the cards wobble
// while the voice lasts, and the cat repeats it. A peek is not a move. Tato
// shows it first (D-57): at a calm moment he sings, waves leave his mouth and
// the same peek and wobble happen by themselves (`show`), without counting as
// the child's voice and without touching whose turn it is.
//
// Two players (D-40): a big button with one face or two on the chooser
// switches the mode. The child and an adult take turns: the cat sits on the
// side of whoever's turn it is and that side's little face is lit; a found
// pair flies to a small pile on its finder's side and the finder goes on. At
// the end both piles hop, the cat cheers for both and nobody is singled out.
//
// The rules live in src/content/memory.ts (pure and tested); this file only
// shows them. A small stack-of-cards button, bottom right, goes back to the
// piles at any time; nothing is lost.

import { session } from './session';
import { memoryOutcome } from '../content/progress';
import { noteOutcome } from '../data/progress';
import * as Phaser from 'phaser';
import { BADGE_SIZE, CARD_HEIGHT, CARD_WIDTH, MEMORY_SHEET, pictureKey } from '../art/memory';
import { loadSheets } from '../art/svg';
import { sounds } from '../audio/sounds';
import { say } from '../audio/words';
import { wordOfPicture } from '../content/words';
import { voice } from '../audio/voice';
import {
  BADGE_Y,
  CAT_SEATS,
  CAT_ZONES,
  DECKS,
  PILE_BASE_Y,
  PILE_CARD_WIDTH,
  PILE_STEP,
  SIDE_X,
  ZONE_PILES,
  ZONES_PLAYERS,
  deckByKey,
  pileBox,
  pileSlots,
  buildDeck,
  cardBox,
  isWaiting,
  layoutFor,
  newGame,
  newTurns,
  nextStarter,
  pairsFor,
  partnerOf,
  peek,
  pickPictures,
  seededRandom,
  settle,
  settleTurns,
  taller,
  tap,
  tapTurns,
  type Face,
  type GridLayout,
  type MemoryLevel,
  type MemoryState,
  type Player,
  type Turns,
} from '../content/memory';
import { readSettings } from '../data/settings';
import { paintedBackground } from './backdrop';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, lighter, toNumber } from './colors';
import { CLOCK_ZONE, HOME_BUTTON_ZONE, mountCommon } from './common';
import { Cat } from './Cat';
import { givePrize } from './prize';
import { CENTER_X, CENTER_Y, plainBackground, vibrate } from './screen';
import { VoiceShow, type Point } from './voiceShow';
import { roundRect, seeded, type BackgroundSpec } from '../art/paint';

/** How long two different cards stay up before turning back, once both are turned. */
const MISMATCH_PAUSE = 1350;
/** Half a turn (to edge-on), in ms. */
const HALF_TURN = 150;
/** How long a voice peek shows the picture. */
const PEEK_MS = 600;
const DEFAULT_MS_UNTIL_HINT = 20_000;
const MS_BETWEEN_HINTS = 12_000;
/** The picture fills this much of the card face. */
const PICTURE_BOX = { w: CARD_WIDTH * 0.76, h: CARD_HEIGHT * 0.68 };
const CARD_DEPTH = 10;
const LIFTED_DEPTH = 40;

interface CardView {
  root: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Graphics;
  /** What turns over: its scaleX goes to 0 and back. */
  flipper: Phaser.GameObjects.Container;
  back: Phaser.GameObjects.Image;
  face: Phaser.GameObjects.Image;
  picture: Phaser.GameObjects.Image;
  /** Is the face showing right now (whatever the rules say)? */
  showing: boolean;
  turning: boolean;
  peeking: boolean;
  peekTimer: Phaser.Time.TimerEvent | null;
  wobble: Phaser.Tweens.Tween | null;
}

/** The blanket the cards lie on: soft yellow gingham over a lawn seen from above. */
const BLANKET = { x: 200, y: 18, w: 1520, h: 1164, r: 70 };
const PICNIC: BackgroundSpec = {
  key: 'bg-memory-picnic',
  sky: [lighter(P.grass, 0.12), P.grass, darker(P.grass, 0.04)],
  skyEnd: 1200,
  washes: [
    { seed: 5, count: 26, area: [-600, -360, 3120, 1920], color: P.grassShade, alpha: 0.28, radius: [90, 240] },
    { seed: 11, count: 18, area: [-600, -360, 3120, 1920], color: P.leafLight, alpha: 0.35, radius: [80, 200] },
  ],
  paint: (ctx) => {
    const { x, y, w, h, r } = BLANKET;
    // A tinted shadow on the grass, a darker hem of its own tone, then the cloth.
    ctx.globalAlpha = 0.22;
    roundRect(ctx, x + 10, y + 16, w, h, r, P.shadow);
    ctx.globalAlpha = 1;
    roundRect(ctx, x, y, w, h, r, darker(P.wall, 0.1));
    roundRect(ctx, x + 10, y + 10, w - 20, h - 20, r - 10, P.cream);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 10, y + 10, w - 20, h - 20, r - 10);
    ctx.clip();
    // Gingham: crossing bands of a soft yellow; where they cross it is twice as deep.
    const band = 64;
    ctx.fillStyle = P.yellow;
    ctx.globalAlpha = 0.2;
    for (let bx = x + 10 + band / 2; bx < x + w; bx += band * 2) ctx.fillRect(bx, y, band, h);
    for (let by = y + 10 + band / 2; by < y + h; by += band * 2) ctx.fillRect(x, by, w, band);
    // Soft folds: a couple of long gentle shades across the cloth.
    const random = seeded(4);
    ctx.fillStyle = darker(P.wall, 0.2);
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.06;
      const fy = y + 200 + random() * (h - 400);
      ctx.beginPath();
      ctx.ellipse(x + w / 2, fy, w * 0.6, 26, (random() - 0.5) * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  },
};

/** The pictures of the last round of each deck, so the next one shows others (kept between visits). */
const lastPictures = new Map<string, string[]>();

/** One or two players, kept between visits (not a setting: it is the child's and the adult's choice of the day). */
let lastPlayers: 1 | 2 = 1;

/** The two buttons of the chooser (one player, two players), at the middle of their zones. */
const PLAYERS_BUTTONS = ZONES_PLAYERS.map((z) => ({ x: z.x + z.w / 2, y: z.y + z.h / 2 }));
/** The chosen button is bigger and lit with a soft ring of its own tone; the other is smaller and softer, but still touchable. */
const CHOSEN = { scale: 1.12, alpha: 1 };
const OTHER = { scale: 0.86, alpha: 0.62 };
const RING_TONES = [toNumber(P.teal), COLOR.lilac];
/** A found card in a side's pile is this much of a full card. */
const PILE_CARD_SCALE = 112 / CARD_WIDTH;
/** A side's face when it is its turn, and when it is not. */
const BADGE_LIT = 1;
const BADGE_DIM = 0.78;

/** Where the k-th card of a side's pile lies (a little askew, so it looks tossed on). */
const pileCardAt = (side: Player, k: number): { x: number; y: number; angle: number } => ({
  x: SIDE_X[side] + (((k * 53) % 9) - 4) * 2,
  y: PILE_BASE_Y - k * PILE_STEP,
  angle: (((k * 37) % 11) - 5) * 0.8,
});

/** Where the button back to the piles is (inside ZONE_PILES). */
const PILES_BUTTON = { x: ZONE_PILES.x + ZONE_PILES.w / 2 + 6, y: ZONE_PILES.y + ZONE_PILES.h / 2 + 6 };

interface PileView {
  key: string;
  x: number;
  y: number;
  root: Phaser.GameObjects.Container;
}

export class Memory extends Phaser.Scene {
  /** Choosing a deck among the piles, or playing a round. */
  mode: 'choose' | 'play' = 'choose';
  /** The deck being played (null while choosing). */
  deck: string | null = null;
  /** How many times the child chose a deck in this visit. */
  choices = 0;
  /** Level chosen by the adult: 1 easy, 2 medium, 3 hard. */
  level: MemoryLevel = 2;
  /** Which round of this visit is being played (0 = the first one). */
  round = 0;
  /** Wrong pairs turned on this board. */
  wrongPairs = 0;
  /** Rounds completed in this visit. */
  completed = 0;
  /** The rules' state of the round: the deck, which cards are up, the pairs found. */
  play!: MemoryState;
  layout!: GridLayout;
  /** True from the last pair until the next round is dealt. */
  finished = false;
  /** True while the cards are being dealt. */
  dealing = false;
  /** How many times the cards peeked because of the child's voice (a show of Tato does not count). */
  voicePeeks = 0;
  /** Tato shows what the voice does (D-57); the tests read it. */
  show!: VoiceShow;
  hints = 0;
  /** Taps on cards already matched (a tiny wiggle each). */
  wiggles = 0;
  /** How long without a tap before a hint. Public so a test can shorten it. */
  msUntilHint = DEFAULT_MS_UNTIL_HINT;
  /** The seed the current deck was built with. */
  seed = 0;
  /** One or two players (chosen on the chooser, kept between visits). */
  players: 1 | 2 = 1;
  /** Whose turn it is and how many pairs each one has found (always player 0 with one player). */
  turns: Turns = newTurns(0);
  /** Who started the round being played: the other one starts the next. */
  starter: Player = 0;

  private views: CardView[] = [];
  private pileViews: PileView[] = [];
  private pilesButton!: Phaser.GameObjects.Image;
  private playerButtons: Phaser.GameObjects.Image[] = [];
  private playerRings: Phaser.GameObjects.Arc[] = [];
  private catShadow!: Phaser.GameObjects.Ellipse;
  /** Which seat the cat is on (0 is its corner, the only one with one player). */
  private catSide: Player = 0;
  private badges: Phaser.GameObjects.Image[] = [];
  private halos: Phaser.GameObjects.Arc[] = [];
  /** The cards each side has found (they are the round's own cards, flown to the pile). */
  private pileCards: [CardView[], CardView[]] = [[], []];
  /** Grows every time the child chooses a deck or goes back to the piles: late callbacks of before are ignored. */
  private generation = 0;
  private cat!: Cat;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private waitTimer: Phaser.Time.TimerEvent | null = null;
  private lastProgress = 0;
  private ready = false;
  /** No show before this time: the piles or the cards are still settling. */
  private restAt = 0;
  private unsubscribe: Array<() => void> = [];

  constructor() {
    super('Memory');
  }

  // --- For tests ---------------------------------------------------------------

  /** Every card: its picture, what the rules say, whether its face shows, and where to touch it. */
  get cards(): Array<{ picture: string; face: Face; showing: boolean; x: number; y: number }> {
    if (!this.play) return [];
    return this.play.cards.map((c, i) => ({
      picture: c.picture,
      face: c.face,
      showing: this.views[i]?.showing ?? false,
      x: this.layout.slots[i]!.x,
      y: this.layout.slots[i]!.y,
    }));
  }

  /** The piles of the chooser, with where to touch each one. */
  get piles(): Array<{ key: string; x: number; y: number }> {
    return this.pileViews.map((p) => ({ key: p.key, x: p.x, y: p.y }));
  }

  /** Where the button back to the piles is, and whether it shows. */
  get pilesButtonAt(): { x: number; y: number; visible: boolean } {
    return { x: PILES_BUTTON.x, y: PILES_BUTTON.y, visible: this.pilesButton?.visible ?? false };
  }

  /** Where the two buttons of the chooser are (one player, two players), whether they show and which one is chosen. */
  get playersButtonsAt(): Array<{ x: number; y: number; visible: boolean; chosen: boolean }> {
    return PLAYERS_BUTTONS.map((b, i) => ({ x: b.x, y: b.y, visible: !!this.playerButtons[i]?.visible && this.playerButtons[i]!.alpha > 0.5, chosen: this.players === i + 1 }));
  }

  /** Whose turn it is: 0 (left) or 1 (right). */
  get turn(): Player {
    return this.turns.turn;
  }

  /** Pairs found by each player in this round. */
  get pairsOf(): [number, number] {
    return [this.turns.pairs[0], this.turns.pairs[1]];
  }

  get pairs(): number {
    return this.play ? this.play.cards.length / 2 : 0;
  }

  // --- Building the scene ------------------------------------------------------------

  create(): void {
    // The card drawings are loaded by Boot through the registry; if they are
    // not there yet (a scene opened directly), load them and start again.
    this.ready = Object.keys(MEMORY_SHEET).every((k) => this.textures.exists(k));
    if (!this.ready) {
      this.play = undefined as unknown as MemoryState;
      plainBackground(this, COLOR.grass);
      void loadSheets(this.textures, MEMORY_SHEET).then(() => this.scene.restart());
      return;
    }

    mountCommon(this);
    this.level = Phaser.Math.Clamp(Math.round(readSettings().memoryLevel), 1, 3) as MemoryLevel;
    this.round = 0;
    this.completed = 0;
    this.finished = false;
    this.dealing = false;
    this.voicePeeks = 0;
    this.hints = 0;
    this.wiggles = 0;
    this.msUntilHint = DEFAULT_MS_UNTIL_HINT;
    this.views = [];
    this.pileViews = [];
    this.waitTimer = null;
    this.mode = 'choose';
    this.deck = null;
    this.choices = 0;
    this.generation = 0;
    this.players = lastPlayers;
    this.turns = newTurns(0);
    this.starter = 0;
    this.catSide = 0;
    this.pileCards = [[], []];
    this.badges = [];
    this.halos = [];

    paintedBackground(this, PICNIC);
    this.buildCat();
    this.buildSides();
    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 160, max: 480 },
        lifespan: 800,
        gravityY: 380,
        scale: { start: 0.85, end: 0 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(1400);

    this.pilesButton = this.add.image(PILES_BUTTON.x, PILES_BUTTON.y, 'memory-piles-button').setDepth(900).setVisible(false);
    this.playerRings = PLAYERS_BUTTONS.map((b, i) => this.add.circle(b.x, b.y - 2, 118, RING_TONES[i]!, 0.35).setStrokeStyle(12, RING_TONES[i]!, 0.8).setDepth(895).setVisible(false));
    this.playerButtons = PLAYERS_BUTTONS.map((b, i) => this.add.image(b.x, b.y, `memory-players-${i + 1}`).setDepth(900).setVisible(false));
    this.showChooser();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onTouch, this);
    this.show = new VoiceShow(this, {
      game: 'Memory',
      calm: () => this.calm(),
      mouth: () => this.mouthAt(),
      effectAt: () => this.effectAt(),
      demo: () => {
        // The same as a real voice: the piles hop, or every face-down card peeks and wobbles.
        this.reactToVoice(false);
      },
      demoEnd: () => {
        // A real voice that began meanwhile keeps its own wobble.
        if (!voice.speaking) this.wobble(false);
      },
      openMouth: (ms) => this.cat.mouth(ms),
      dir: () => (this.catSide === 1 ? -1 : 1),
      waves: { depth: 1450, scale: 1.4 },
    });
    this.unsubscribe = [
      voice.on('voiceStart', () => {
        this.reactToVoice(true);
        this.cat.talk(true);
      }),
      voice.on('voiceEnd', (v) => {
        this.wobble(false);
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribe.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_DOWN, this.onTouch, this);
    });
  }

  private buildCat(): void {
    this.catShadow = this.add.ellipse(150, 1160, 250, 40, COLOR.shadow, SHADOW_ALPHA + 0.04).setDepth(1205);
    this.cat = new Cat(this, 150, 1150).setScale(0.4).setDepth(1210);
    this.cat.wakeUp();
  }

  /** The two little faces (one per side) and the soft light behind the one whose turn it is. They show only with two players. */
  private buildSides(): void {
    for (const side of [0, 1] as const) {
      this.halos.push(this.add.circle(SIDE_X[side], BADGE_Y, BADGE_SIZE * 0.66, COLOR.star, 0.55).setDepth(880).setVisible(false));
      this.badges.push(this.add.image(SIDE_X[side], BADGE_Y, `memory-badge-${side}`).setDepth(890).setVisible(false));
    }
  }

  /** The cat goes to a side's seat (with a hop), or is put there at once. */
  private seatCat(side: Player, animate = true): void {
    this.catSide = side;
    this.restAt = Math.max(this.restAt, this.time.now + 800);
    const seat = CAT_SEATS[side];
    this.tweens.killTweensOf([this.cat, this.catShadow]);
    if (!animate) {
      this.cat.setPosition(seat.x, seat.y);
      this.catShadow.setPosition(seat.x, seat.y + 10);
      return;
    }
    this.cat.pet();
    this.tweens.add({ targets: this.cat, x: seat.x, y: seat.y, duration: 650, ease: 'Sine.inOut' });
    this.tweens.add({ targets: this.catShadow, x: seat.x, y: seat.y + 10, duration: 650, ease: 'Sine.inOut' });
  }

  /** Shows the two faces (two players) or hides them (one player, or the chooser). */
  private showSides(on: boolean): void {
    this.badges.forEach((b, side) => {
      this.tweens.killTweensOf([b, this.halos[side]!]);
      this.halos[side]!.setVisible(false);
      if (!on) {
        b.setVisible(false);
        return;
      }
      b.setVisible(true).setScale(0).setAlpha(1);
      this.tweens.add({ targets: b, scale: side === this.turns.turn ? BADGE_LIT : BADGE_DIM, duration: 380, delay: 150 + side * 90, ease: 'Back.out' });
    });
    if (on) this.time.delayedCall(450, () => this.lightTurn());
  }

  /** The face of whoever's turn it is gets bigger and lit; the other is smaller and softer. No words. */
  private lightTurn(): void {
    if (this.players !== 2 || this.mode !== 'play') return;
    this.badges.forEach((b, side) => {
      const lit = side === this.turns.turn;
      const halo = this.halos[side]!;
      this.tweens.killTweensOf([b, halo]);
      this.tweens.add({ targets: b, scale: lit ? BADGE_LIT : BADGE_DIM, alpha: lit ? 1 : 0.85, duration: 320, ease: 'Back.out' });
      halo.setVisible(lit).setScale(lit ? 0.6 : 1).setAlpha(lit ? 0.5 : 0);
      if (lit) this.tweens.add({ targets: halo, scale: 1, alpha: 0.4, duration: 600, ease: 'Sine.out' });
    });
  }

  /** The turn passed: the face lights up on the other side and the cat goes there. */
  private turnPassed(): void {
    if (this.players !== 2) return;
    this.lightTurn();
    this.seatCat(this.turns.turn);
  }

  /** Deals a new round: new pictures, a grid of its size, cards flying in from the middle. */
  private startRound(): void {
    const pairs = pairsFor(this.level, this.round);
    this.wrongPairs = 0;
    this.seed = Math.floor(Math.random() * 2 ** 31);
    const random = seededRandom(this.seed);
    const deck = deckByKey(this.deck ?? '') ?? DECKS[0]!;
    const pool = deck.faces.filter((p) => this.textures.exists(pictureKey(p.key)));
    const pictures = pickPictures(pairs, random, lastPictures.get(deck.key) ?? [], pool);
    lastPictures.set(deck.key, pictures);
    this.play = newGame(buildDeck(pictures, random));
    this.layout = layoutFor(pairs, this.players);
    this.turns = newTurns(this.players === 2 ? this.starter : 0);
    this.pileCards = [[], []];
    if (this.players === 2) {
      this.showSides(true);
      this.seatCat(this.turns.turn);
    }
    this.finished = false;
    this.dealing = true;
    this.views = this.play.cards.map((c, i) => this.makeCard(c.picture, i));
    this.lastProgress = this.time.now;
  }

  private makeCard(picture: string, i: number): CardView {
    const slot = this.layout.slots[i]!;
    const scale = this.layout.cardWidth / CARD_WIDTH;
    const shadow = this.add.graphics();
    shadow.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillRoundedRect(-CARD_WIDTH / 2 + 8, -CARD_HEIGHT / 2 + 14, CARD_WIDTH, CARD_HEIGHT, 46);
    const back = this.add.image(0, 0, 'memory-card-back');
    const face = this.add.image(0, 0, 'memory-card-face').setVisible(false);
    const texture = pictureKey(picture);
    const frame = this.textures.getFrame(texture);
    const fit = Math.min(PICTURE_BOX.w / frame.width, PICTURE_BOX.h / frame.height);
    const image = this.add.image(0, 6, texture).setScale(fit).setVisible(false);
    // The shadow turns with the card, so an edge-on card leaves no dark gap.
    const flipper = this.add.container(0, 0, [shadow, back, face, image]);
    const root = this.add.container(slot.x, slot.y, [flipper]).setDepth(CARD_DEPTH).setScale(scale);

    // Dealt from a pile in the middle, one after the other.
    root.setPosition(CENTER_X, CENTER_Y + 40).setScale(scale * 0.3).setAlpha(0).setAngle(Phaser.Math.Between(-20, 20));
    const delay = 120 + i * 70;
    this.tweens.add({
      targets: root,
      x: slot.x,
      y: slot.y,
      scale,
      alpha: 1,
      angle: 0,
      delay,
      duration: 420,
      ease: 'Back.out',
      onStart: () => {
        if (i % 2 === 0) sounds.cardFlip();
      },
      onComplete: () => {
        if (i === this.play.cards.length - 1) {
          this.dealing = false;
          this.restAt = this.time.now + 600;
        }
      },
    });
    return { root, shadow, flipper, back, face, picture: image, showing: false, turning: false, peeking: false, peekTimer: null, wobble: null };
  }

  // --- Turning a card --------------------------------------------------------------------

  private setFace(v: CardView, up: boolean): void {
    v.showing = up;
    v.back.setVisible(!up);
    v.face.setVisible(up);
    v.picture.setVisible(up);
  }

  /**
   * Turns a card to show its face (or its back). It goes edge-on, swaps and
   * opens again, lifted a little. Works from any point of another turn.
   */
  private turnCard(v: CardView, up: boolean, half = HALF_TURN, onDone?: () => void): void {
    if (!v.root.active) return;
    this.tweens.killTweensOf(v.flipper);
    v.root.setDepth(LIFTED_DEPTH);
    const land = (): void => {
      v.turning = false;
      v.root.setDepth(CARD_DEPTH);
      onDone?.();
    };
    v.turning = true;
    if (v.showing === up) {
      this.tweens.add({ targets: v.flipper, scaleX: 1, scaleY: 1, y: 0, duration: half, ease: 'Sine.out', onComplete: land });
      return;
    }
    this.tweens.add({
      targets: v.flipper,
      scaleX: 0,
      scaleY: 1.06,
      y: -16,
      duration: Math.max(30, half * Math.abs(v.flipper.scaleX)),
      ease: 'Sine.in',
      onComplete: () => {
        this.setFace(v, up);
        this.tweens.add({ targets: v.flipper, scaleX: 1, scaleY: 1, y: 0, duration: half * 1.3, ease: 'Back.out', onComplete: land });
      },
    });
  }

  private cancelPeek(v: CardView): void {
    v.peekTimer?.remove();
    v.peekTimer = null;
    v.peeking = false;
  }

  // --- Touch ---------------------------------------------------------------------------------

  private cardAt(x: number, y: number): number {
    const margin = this.layout.cardWidth * 0.05;
    return this.layout.slots.findIndex((s) => {
      const b = cardBox(s, this.layout);
      return x >= b.x - margin && x <= b.x + b.w + margin && y >= b.y - margin && y <= b.y + b.h + margin;
    });
  }

  private onTouch(pointer: Phaser.Input.Pointer): void {
    if (!this.ready || this.data.get('leaving')) return;
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    const catZone = CAT_ZONES[this.catSide];
    if (x >= catZone.x && x <= catZone.x + catZone.w && y >= catZone.y && y <= catZone.y + catZone.h) {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
      return;
    }
    if (this.mode === 'choose') {
      const buttons = this.playersButtonsAt;
      const which = ZONES_PLAYERS.findIndex((z, i) => buttons[i]!.visible && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);
      if (which >= 0) {
        this.selectPlayers((which + 1) as 1 | 2);
        return;
      }
      const pile = this.pileViews.find((p) => {
        const b = pileBox(p);
        return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      });
      if (pile) this.choose(pile);
      return;
    }
    if (this.finished || this.dealing) return;
    if (this.pilesButton.visible && Phaser.Math.Distance.Between(x, y, PILES_BUTTON.x, PILES_BUTTON.y) < 110) {
      this.backToPiles();
      return;
    }
    const index = this.cardAt(x, y);
    if (index < 0) return;
    this.lastProgress = this.time.now;

    const before = this.turns.turn;
    const { result, finder } = this.doTap(index);
    if (result.closed.length) {
      this.waitTimer?.remove();
      this.waitTimer = null;
      for (const c of result.closed) this.turnCard(this.views[c]!, false);
      sounds.cardFlip();
      if (this.turns.turn !== before) this.turnPassed();
    }
    const v = this.views[index]!;
    switch (result.kind) {
      case 'flip':
        this.cancelPeek(v);
        sounds.cardFlip();
        vibrate(10);
        this.turnCard(v, true);
        break;
      case 'mismatch':
        this.wrongPairs++;
        session.note('slips');
        this.cancelPeek(v);
        sounds.cardFlip();
        vibrate(10);
        this.turnCard(v, true, HALF_TURN, () => {
          // A calm look at both, then they turn back by themselves.
          this.waitTimer?.remove();
          this.waitTimer = this.time.delayedCall(MISMATCH_PAUSE, () => this.turnBack());
        });
        break;
      case 'match': {
        this.cancelPeek(v);
        sounds.cardFlip();
        const count = this.play.matched - 1;
        const done = result.done;
        this.turnCard(v, true, HALF_TURN, () => this.celebrateMatch(result.pair, count, done, finder));
        break;
      }
      case 'wiggle':
        // With two players a found card is already on its pile: its place is empty.
        if (this.players === 2) break;
        this.wiggles++;
        this.wiggle(v);
        break;
      case 'none':
        if (!result.closed.includes(index)) this.wiggle(v);
        break;
    }
  }

  /** A tap, by the rules of one or of two players. */
  private doTap(index: number): { result: ReturnType<typeof tap>['result']; finder: Player } {
    if (this.players === 2) {
      const r = tapTurns(this.play, this.turns, index);
      this.play = r.state;
      this.turns = r.turns;
      return { result: r.result, finder: r.finder };
    }
    const { state, result } = tap(this.play, index);
    this.play = state;
    this.turns = { turn: 0, pairs: [state.matched, 0] };
    return { result, finder: 0 };
  }

  /** The two different cards turn face down again, with the same sound as turning up. */
  private turnBack(): void {
    this.waitTimer = null;
    const before = this.turns.turn;
    const { state, turns, closed } = this.players === 2 ? settleTurns(this.play, this.turns) : { ...settle(this.play), turns: this.turns };
    this.play = state;
    this.turns = turns;
    if (!closed.length) return;
    sounds.cardFlip();
    for (const c of closed) this.turnCard(this.views[c]!, false);
    if (this.turns.turn !== before) this.turnPassed();
  }

  /** A tiny neutral wiggle: nothing happens, nothing is wrong. */
  private wiggle(v: CardView): void {
    if (v.turning) return;
    this.tweens.killTweensOf(v.flipper);
    v.flipper.setAngle(0);
    this.tweens.chain({
      targets: v.flipper,
      tweens: [
        { angle: -3, duration: 60, ease: 'Sine.out' },
        { angle: 3, duration: 100, ease: 'Sine.inOut' },
        { angle: 0, duration: 70, ease: 'Sine.in' },
      ],
    });
  }

  // --- A pair is found ----------------------------------------------------------------------

  private celebrateMatch(pair: [number, number], count: number, done: boolean, finder: Player): void {
    // A chime that climbs with every pair, as the maze crumbs do.
    sounds.crumb(count * 2);
    this.time.delayedCall(110, () => sounds.crumb(count * 2 + 1));
    // The game names the pair just found: one word (D-38).
    const word = wordOfPicture(this.cards[pair[0]]?.picture ?? '');
    if (word) this.time.delayedCall(380, () => say(word));
    vibrate([20, 30, 20]);
    this.cat.pet();
    pair.forEach((i, n) => {
      const v = this.views[i]!;
      v.face.setTexture('memory-card-matched');
      v.root.setDepth(LIFTED_DEPTH);
      this.tweens.chain({
        targets: v.flipper,
        tweens: [
          { y: -40, scaleX: 1.12, scaleY: 1.12, duration: 170, delay: n * 70, ease: 'Quad.out' },
          { y: 0, scaleX: 1, scaleY: 1, duration: 260, ease: 'Bounce.out' },
        ],
        onComplete: () => v.root.setDepth(CARD_DEPTH),
      });
      this.glow(v.root.x, v.root.y);
      this.sparks.explode(12, v.root.x, v.root.y - this.layout.cardHeight * 0.2);
    });
    if (this.players === 2) {
      // The pair flies to its finder's pile; the round ends once it has landed.
      if (done) this.finished = true;
      const generation = this.generation;
      this.time.delayedCall(560, () => {
        if (generation !== this.generation) return;
        this.flyToPile(pair, finder);
        if (done) this.time.delayedCall(900, () => generation === this.generation && this.endRound());
      });
      return;
    }
    if (done) this.endRound();
  }

  /** The two cards of a found pair fly to the small pile on their finder's side. */
  private flyToPile(pair: [number, number], side: Player): void {
    sounds.pop();
    pair.forEach((i, n) => {
      const v = this.views[i];
      if (!v || !v.root.active) return;
      const k = this.pileCards[side].length;
      this.pileCards[side].push(v);
      const to = pileCardAt(side, k);
      this.tweens.killTweensOf([v.root]);
      v.root.setDepth(LIFTED_DEPTH + k);
      this.tweens.add({
        targets: v.root,
        x: to.x,
        y: to.y,
        scale: PILE_CARD_SCALE,
        angle: to.angle,
        duration: 560,
        delay: n * 110,
        ease: 'Cubic.inOut',
        onComplete: () => v.root.setDepth(CARD_DEPTH + 1 + k),
      });
    });
  }

  /** A ring of light that grows and fades. */
  private glow(x: number, y: number): void {
    const ring = this.add.circle(x, y, this.layout.cardWidth * 0.3, 0xffffff, 0).setStrokeStyle(12, COLOR.star).setDepth(1350);
    this.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 600, ease: 'Cubic.out', onComplete: () => ring.destroy() });
  }

  // --- End of a round ----------------------------------------------------------------------

  private endRound(): void {
    this.finished = true;
    this.wobble(false);
    this.completed++;
    const two = this.players === 2;
    if (two) this.celebrateTogether();
    else {
      this.time.delayedCall(550, () => {
        this.cat.pet();
        // A wave of hops across the grid.
        this.views.forEach((v, i) => {
          this.tweens.add({ targets: v.flipper, y: -30, duration: 150, delay: i * 45, yoyo: true, ease: 'Quad.out' });
        });
      });
    }
    const generation = this.generation;
    this.time.delayedCall(two ? 2000 : 550 + this.views.length * 45 + 400, () => {
      if (generation !== this.generation) return;
      givePrize(this, () => {
        if (generation === this.generation) this.nextRound();
      });
    });
  }

  /**
   * Two players: both piles hop and sparkle and the cat cheers for both. The
   * taller pile sparkles a little more (a tie: the same). Nobody is singled
   * out: no sign, no sad sound, no crown.
   */
  private celebrateTogether(): void {
    const generation = this.generation;
    const more = taller(this.turns);
    // Both faces are lit, both a little bigger for a moment.
    this.badges.forEach((b, side) => {
      this.tweens.killTweensOf([b, this.halos[side]!]);
      this.halos[side]!.setVisible(true).setAlpha(0.45).setScale(1);
      this.tweens.add({ targets: b, scale: BADGE_LIT * 1.18, alpha: 1, duration: 260, yoyo: true, ease: 'Quad.out' });
    });
    this.time.delayedCall(450, () => {
      if (generation !== this.generation) return;
      this.cat.pet();
      sounds.crumb(8);
      this.time.delayedCall(140, () => sounds.crumb(10));
      for (const side of [0, 1] as const) {
        const pile = this.pileCards[side];
        pile.forEach((v, k) => {
          this.tweens.add({ targets: v.root, y: v.root.y - 44, duration: 170, delay: k * 35, yoyo: true, ease: 'Quad.out' });
        });
        const top = pileCardAt(side, Math.max(0, pile.length - 1));
        this.sparks.explode(more === side ? 26 : 16, top.x, top.y - 30);
      }
    });
  }

  private nextRound(): void {
    const generation = this.generation;
    this.clearCards(() => {
      if (generation !== this.generation) return;
      this.round++;
      // One player: the level follows how the board went (two players choose their own pace).
      if (this.players === 1) this.level = noteOutcome('Memory', memoryOutcome(pairsFor(this.level, this.round - 1), this.wrongPairs));
      // The one who did not start this round starts the next.
      this.starter = nextStarter(this.starter);
      this.startRound();
    });
  }

  /** The cards fly away; then `onGone`. */
  private clearCards(onGone: () => void): void {
    this.wobble(false);
    this.waitTimer?.remove();
    this.waitTimer = null;
    const old = this.views;
    old.forEach((v) => this.cancelPeek(v));
    this.views = [];
    if (!old.length) {
      onGone();
      return;
    }
    old.forEach((v) => this.tweens.killTweensOf([v.root, v.flipper]));
    this.tweens.add({
      targets: old.map((v) => v.root),
      scale: 0,
      alpha: 0,
      angle: () => Phaser.Math.Between(-30, 30),
      duration: 300,
      ease: 'Back.in',
      onComplete: () => {
        old.forEach((v) => v.root.destroy());
        onGone();
      },
    });
  }

  // --- Choosing a deck -----------------------------------------------------------------------

  /** The decks as piles of cards in a row, each with three of its faces fanned on top. */
  private showChooser(): void {
    this.mode = 'choose';
    this.deck = null;
    this.finished = false;
    this.dealing = false;
    this.play = undefined as unknown as MemoryState;
    this.pilesButton.setVisible(false);
    this.showSides(false);
    this.seatCat(0, false);
    this.playerButtons.forEach((b, i) => {
      const chosen = this.players === i + 1;
      const target = chosen ? CHOSEN : OTHER;
      this.tweens.killTweensOf(b);
      b.setVisible(true).setAlpha(target.alpha).setScale(0);
      this.tweens.add({ targets: b, scale: target.scale, duration: 420, delay: 100 + DECKS.length * 110 + i * 90, ease: 'Back.out' });
      this.playerRings[i]!.setVisible(chosen).setScale(0);
      if (chosen) this.tweens.add({ targets: this.playerRings[i], scale: 1, duration: 420, delay: 100 + DECKS.length * 110 + i * 90, ease: 'Back.out' });
    });
    this.lastProgress = this.time.now;
    this.restAt = this.time.now + 1800;
    const slots = pileSlots(DECKS.length);
    this.pileViews = DECKS.map((deck, i) => {
      const { x, y } = slots[i]!;
      const scale = PILE_CARD_WIDTH / CARD_WIDTH;
      const parts: Phaser.GameObjects.GameObject[] = [];
      // The pile: a few cards under, slightly askew, with their shadow.
      const shadow = this.add.graphics();
      shadow.fillStyle(COLOR.shadow, SHADOW_ALPHA).fillRoundedRect(-CARD_WIDTH / 2 + 10, -CARD_HEIGHT / 2 + 22, CARD_WIDTH, CARD_HEIGHT, 46);
      parts.push(shadow);
      for (const [dx, dy, a] of [[6, 18, 3], [-4, 12, -2], [2, 6, 1]] as const) parts.push(this.add.image(dx, dy, 'memory-card-back').setAngle(a));
      // Three faces fanned on top.
      // The middle one last, on top and a little higher.
      [0, 2, 1].forEach((n) => {
        const key = deck.sample[n]!;
        const card = this.add.container((n - 1) * 100, n === 1 ? -16 : 4).setAngle((n - 1) * 16);
        const frame = this.textures.getFrame(pictureKey(key));
        const fit = Math.min(PICTURE_BOX.w / frame.width, PICTURE_BOX.h / frame.height);
        // The cards behind show their picture smaller and to the outer side, where it is not covered.
        const side = n - 1;
        card.add([this.add.image(0, 0, 'memory-card-face'), this.add.image(side * 78, side ? -40 : 6, pictureKey(key)).setScale(side ? fit * 0.55 : fit)]);
        parts.push(card);
      });
      const root = this.add.container(x, y, parts).setScale(0).setDepth(CARD_DEPTH);
      this.tweens.add({ targets: root, scale, duration: 420, delay: 100 + i * 110, ease: 'Back.out', onStart: () => sounds.pop() });
      return { key: deck.key, x, y, root };
    });
  }

  /** The child picks a deck: the other piles go, this one goes to the middle and deals. */
  private choose(pile: PileView): void {
    this.generation++;
    const generation = this.generation;
    this.mode = 'play';
    this.deck = pile.key;
    this.choices++;
    this.dealing = true;
    sounds.cardFlip();
    vibrate(20);
    this.cat.pet();
    for (const o of [...this.playerButtons, ...this.playerRings]) {
      this.tweens.killTweensOf(o);
      this.tweens.add({ targets: o, scale: 0, alpha: 0, duration: 260, ease: 'Back.in', onComplete: () => o.setVisible(false) });
    }
    const piles = this.pileViews;
    this.pileViews = [];
    for (const p of piles) {
      this.tweens.killTweensOf(p.root);
      if (p === pile) {
        p.root.setDepth(LIFTED_DEPTH);
        this.tweens.chain({
          targets: p.root,
          tweens: [
            { scale: p.root.scale * 1.12, duration: 140, ease: 'Quad.out' },
            { x: CENTER_X, y: CENTER_Y + 40, scale: p.root.scale * 0.5, alpha: 0, duration: 420, ease: 'Cubic.in' },
          ],
          onComplete: () => {
            p.root.destroy();
            if (generation !== this.generation) return;
            this.startRound();
            this.pilesButton.setVisible(true).setScale(0);
            this.tweens.add({ targets: this.pilesButton, scale: 1, duration: 300, ease: 'Back.out' });
          },
        });
      } else {
        this.tweens.add({ targets: p.root, y: p.y + 700, alpha: 0, angle: Phaser.Math.Between(-20, 20), duration: 450, ease: 'Cubic.in', onComplete: () => p.root.destroy() });
      }
    }
  }

  /** One of the two big buttons of the chooser. Touching the chosen one again changes nothing. The choice is kept between visits. */
  private selectPlayers(players: 1 | 2): void {
    if (players === this.players) return;
    this.players = players;
    lastPlayers = players;
    this.playerButtons.forEach((b, i) => {
      const chosen = players === i + 1;
      const target = chosen ? CHOSEN : OTHER;
      const ring = this.playerRings[i]!;
      this.tweens.killTweensOf([b, ring]);
      this.tweens.add({ targets: b, scale: target.scale, alpha: target.alpha, duration: 320, ease: 'Back.out' });
      ring.setVisible(chosen).setAlpha(chosen ? 1 : 0).setScale(chosen ? 0.7 : 1);
      if (chosen) this.tweens.add({ targets: ring, scale: 1, duration: 320, ease: 'Back.out' });
    });
    sounds.pop();
    vibrate(20);
    this.cat.pet();
    this.lastProgress = this.time.now;
  }

  /** Back to the piles, at any moment of a round: nothing is lost, nothing is said. */
  private backToPiles(): void {
    this.generation++;
    const generation = this.generation;
    sounds.pop();
    vibrate(20);
    this.tweens.add({ targets: this.pilesButton, scale: 0.8, duration: 90, yoyo: true });
    this.mode = 'choose';
    this.dealing = true;
    this.showSides(false);
    if (this.players === 2) this.seatCat(0);
    this.clearCards(() => {
      if (generation !== this.generation) return;
      this.showChooser();
    });
  }

  /** What a voice does: the piles hop in the chooser, the face-down cards peek and wobble in play. `real` is false for a show of Tato. */
  private reactToVoice(real: boolean): void {
    if (this.mode === 'choose') this.hopPiles(real);
    else this.peekAll(real);
    this.wobble(true);
  }

  /** A restful moment for Tato to show the voice: nothing is turning, flying or waiting for the child. */
  private calm(): boolean {
    if (!this.ready || this.data.get('leaving') || this.time.now < this.restAt) return false;
    if (this.mode === 'choose') return this.pileViews.length > 0 && !this.dealing;
    if (this.finished || this.dealing || !this.play) return false;
    // No card face up in the middle of a turn, no mismatch about to turn back.
    if (this.play.open.length > 0 || this.waitTimer) return false;
    return this.views.every((v) => !v.turning && !v.peeking);
  }

  /** Where Tato's mouth is: his head, a little to the side the waves go to. */
  private mouthAt(): Point {
    const head = this.cat.headPosition;
    const side = this.catSide === 1 ? -1 : 1;
    return { x: head.x + side * 60 * this.cat.scaleX / 0.4, y: head.y + 14 };
  }

  /** What the voice moves now, for the waves of "I hear you": the piles, or the cards. null when a voice moves nothing. */
  private effectAt(): Point | null {
    if (!this.ready) return null;
    if (this.mode === 'choose') {
      if (!this.pileViews.length) return null;
      const mid = this.pileViews[Math.floor(this.pileViews.length / 2)]!;
      return { x: mid.x, y: mid.y - 280 };
    }
    if (this.finished || this.dealing || !this.play || !peek(this.play).length) return null;
    const slots = this.layout.slots;
    const x = slots.reduce((sum, s) => sum + s.x, 0) / slots.length;
    const top = Math.min(...slots.map((s) => s.y));
    return { x, y: top + this.layout.cardHeight * 0.1 };
  }

  /** The voice on the chooser: every pile hops. */
  private hopPiles(real = true): void {
    if (real) this.voicePeeks++;
    this.pileViews.forEach((p, i) => {
      this.tweens.add({ targets: p.root, y: p.y - 60, duration: 160, delay: i * 60, yoyo: true, ease: 'Quad.out' });
    });
  }

  // --- Voice, an extra -------------------------------------------------------------------------

  /** Every face-down card shows its picture for a moment. Not a move: the rules do not change. */
  private peekAll(real = true): void {
    if (this.mode !== 'play' || this.finished || this.dealing) return;
    const down = peek(this.play);
    if (!down.length) return;
    if (real) this.voicePeeks++;
    down.forEach((i, n) => {
      const v = this.views[i]!;
      if (v.turning || v.peeking) return;
      v.peeking = true;
      this.time.delayedCall(n * 25, () => {
        if (!v.peeking) return;
        this.turnCard(v, true, 110);
        v.peekTimer = this.time.delayedCall(PEEK_MS + 150, () => {
          v.peekTimer = null;
          v.peeking = false;
          if (this.play.cards[i]?.face === 'down' && !this.play.open.includes(i)) this.turnCard(v, false, 110);
        });
      });
    });
  }

  /** While the voice lasts, the cards still face down wobble. */
  private wobble(on: boolean): void {
    for (const v of this.views) {
      v.wobble?.remove();
      v.wobble = null;
      v.root.setAngle(0);
    }
    if (!on || this.mode !== 'play' || this.finished || this.dealing) return;
    peek(this.play).forEach((i) => {
      const v = this.views[i]!;
      v.root.setAngle(-2.5);
      v.wobble = this.tweens.add({ targets: v.root, angle: 2.5, duration: 140 + (i % 3) * 20, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
  }

  // --- A soft hint ------------------------------------------------------------------------------

  /** One face-down card hops (the partner of an open card, if there is one). Never an instruction. */
  private hint(): void {
    if (this.mode === 'choose') {
      // One pile hops a little.
      const p = this.pileViews[Math.floor(Math.random() * this.pileViews.length)];
      if (!p) return;
      this.hints++;
      this.tweens.add({ targets: p.root, y: p.y - 34, duration: 150, yoyo: true, repeat: 1, ease: 'Quad.out' });
      this.lastProgress = this.time.now - this.msUntilHint + Math.min(MS_BETWEEN_HINTS, this.msUntilHint);
      return;
    }
    const down = peek(this.play);
    if (!down.length) return;
    const open = this.play.open.length === 1 ? partnerOf(this.play, this.play.open[0]!) : -1;
    const i = open >= 0 ? open : down[Math.floor(Math.random() * down.length)]!;
    const v = this.views[i]!;
    if (v.turning) return;
    this.hints++;
    this.tweens.chain({
      targets: v.flipper,
      tweens: [
        { y: -34, duration: 150, ease: 'Quad.out' },
        { y: 0, duration: 150, ease: 'Quad.in' },
        { y: -20, duration: 130, ease: 'Quad.out' },
        { y: 0, duration: 130, ease: 'Quad.in' },
      ],
    });
    this.sparks.explode(3, v.root.x, v.root.y - this.layout.cardHeight / 2);
    // The next one, if nothing happens, comes sooner than the first.
    this.lastProgress = this.time.now - this.msUntilHint + Math.min(MS_BETWEEN_HINTS, this.msUntilHint);
  }

  // --- Every frame --------------------------------------------------------------------------------

  update(_time: number, delta: number): void {
    if (!this.ready) return;
    this.cat.tick(delta);
    if (this.finished || this.dealing || this.time.now - this.lastProgress < this.msUntilHint) return;
    if (this.mode === 'choose' || !isWaiting(this.play)) this.hint();
  }
}
