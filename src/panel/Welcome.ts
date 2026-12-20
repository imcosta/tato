// The first time the game is opened, an adult sets it up in four short steps,
// with the cat as the guide: the microphone (what it is for, D-42), which doors
// to start with (D-39), a code for the panel, and a summary with the session
// length and installing it as an app. Every step can be skipped: skipping keeps
// what was chosen so far and the suggested values for the rest. Everything can
// be changed later in the panel. The texts are for adults and follow the language of
// the game (src/i18n); the first step has a switch to change it, which redraws the
// steps in the new language and keeps the step and what was chosen so far.
//
// It opens with the game's title alone, coming in with a bounce: that is how
// the game introduces itself. Then the title goes to its corner and the steps
// appear.

import * as Phaser from 'phaser';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { appleTouch, canPromptInstall, installed, promptInstall } from '../data/install';
import { SUGGESTED_DOORS, readSettings, saveSettings } from '../data/settings';
import { Cat } from '../game/Cat';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from '../game/colors';
import { MINIGAMES } from '../game/minigames';
import { CENTER_X, CENTER_Y, HEIGHT as HEIGHT_PX, WIDTH as WIDTH_PX, frameCamera, plainBackground } from '../game/screen';
import { GAME_GROUPS } from '../content/groups';
import { gameAbout, gameName } from '../content/names';
import { LANGUAGES, LANGUAGE_NAMES, language, setLanguage, t, type Language, type TextKey } from '../i18n';
import { WELCOME as W } from './layout';
import { FONT, digitOf } from './ui';

const MUTED = '#6b6257';
const CARD_FILL = '#fffaf1';
const LEFT = W.card.left + 48;
const WIDTH = W.card.right - W.card.left - 96;
const STEPS = 4;

/** What the cat says at each step. */
const LINES: TextKey[] = ['welcome.cat.0', 'welcome.cat.1', 'welcome.cat.2', 'welcome.cat.3'];

/** What a restart brings back: the step showing and the answers so far (the language switch restarts the scene). */
interface Resume {
  step: number;
  microphone: 'on' | 'off';
  doors: string[];
  code: string;
  minutes: number;
}

type Spot = { x: number; y: number };

export class Welcome extends Phaser.Scene {
  /** The step showing, 0 to 3; -1 while the title introduces the game (public for tests). */
  step = -1;
  microphone: 'on' | 'off' = 'on';
  doors: string[] = [];
  code = '';
  /** 0: no limit, the suggestion. */
  minutes = 0;
  /** How far the list of games is scrolled, px (public for tests). */
  gamesScroll = 0;

  private cat!: Cat;
  private bubble!: Phaser.GameObjects.Text;
  private pages: Phaser.GameObjects.Container[] = [];
  private chrome!: Phaser.GameObjects.Container;
  private dots: Phaser.GameObjects.Arc[] = [];
  private back!: Phaser.GameObjects.Container;
  private nextLabel!: Phaser.GameObjects.Text;
  private skip!: Phaser.GameObjects.Container;
  /** What repaints the controls after a change. */
  private painters: Array<() => void> = [];
  /** The games of step 2: a list with its own camera, so it scrolls inside the card. */
  private list!: Phaser.GameObjects.Container;
  private listCamera!: Phaser.Cameras.Scene2D.Camera;
  private thumb!: Phaser.GameObjects.Rectangle;
  /** When the step last changed: a second touch right after it is the same touch, not another step. */
  private movedAt = -Infinity;
  /** Set when the scene restarts after a change of language: the title does not introduce itself again. */
  private resume: Resume | null = null;

  constructor() {
    super('Welcome');
  }

  preload(): void {
    if (!this.textures.exists('logo')) this.load.image('logo', `${import.meta.env.BASE_URL}art/logo.png`);
  }

  init(data?: Partial<Resume>): void {
    this.resume = data && typeof data.step === 'number' ? (data as Resume) : null;
  }

  create(): void {
    frameCamera(this);
    this.input.enabled = true;
    plainBackground(this, COLOR.cream);
    const back = this.resume;
    this.step = -1;
    this.microphone = back?.microphone ?? 'on';
    this.doors = back?.doors ?? SUGGESTED_DOORS.filter((key) => MINIGAMES.some((g) => g.key === key));
    this.code = back?.code ?? '';
    this.minutes = back?.minutes ?? 0;
    this.gamesScroll = 0;
    this.movedAt = -Infinity;
    this.painters = [];
    this.pages = [];
    this.dots = [];

    this.chrome = this.add.container(0, 0).setAlpha(0);
    this.buildFrame();
    this.pages = [this.microphonePage(), this.gamesPage(), this.codePage(), this.donePage()];
    this.pages.forEach((page) => page.setVisible(false).setAlpha(0));
    this.frameList();
    if (back) this.comeBack(back.step);
    else this.introduce();
  }

  update(_time: number, delta: number): void {
    this.cat?.tick(delta);
  }

  /** After a change of language: the title is already in its corner and the step comes back at once. */
  private comeBack(step: number): void {
    if (this.textures.exists('logo')) {
      const logo = this.add.image(375 + 18, 112, 'logo').setName('logo');
      logo.setScale(150 / logo.height);
      this.listCamera.ignore(logo);
      this.tweens.add({ targets: logo, y: logo.y - 8, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    this.chrome.setAlpha(1);
    this.show(step);
  }

  // --- The introduction: the title by itself ------------------------------------------

  private introduce(): void {
    const logo = this.textures.exists('logo') ? this.add.image(CENTER_X + 40, CENTER_Y - 40, 'logo').setName('logo') : null;
    if (logo) this.listCamera.ignore(logo);
    const start = (): void => {
      if (this.step >= 0) return;
      this.tweens.add({ targets: this.chrome, alpha: 1, duration: 350 });
      this.show(0);
    };
    if (!logo) {
      start();
      return;
    }
    const big = 520 / logo.height;
    const small = 150 / logo.height;
    logo.setScale(0).setAngle(-8);
    sounds.pop();
    this.tweens.chain({
      targets: logo,
      tweens: [
        { scale: big, angle: 0, duration: 650, ease: 'Back.out' },
        { scaleX: big * 1.06, scaleY: big * 0.94, duration: 160, yoyo: true, ease: 'Sine.inOut' },
        { angle: 3, duration: 180, yoyo: true, repeat: 1, ease: 'Sine.inOut' },
        { x: 375 + 18, y: 112, scale: small, delay: 350, duration: 600, ease: 'Cubic.inOut', onComplete: start },
      ],
    });
    // After that it floats a little, for as long as the screens are up.
    this.time.delayedCall(2700, () => this.tweens.add({ targets: logo, y: logo.y - 8, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' }));
    // An adult in a hurry touches and the steps come at once.
    this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.step >= 0) return;
      this.tweens.killTweensOf(logo);
      logo.setPosition(375 + 18, 112).setScale(small).setAngle(0);
      start();
    });
  }

  // --- What stays through the steps: the cat, its words, the card and the buttons -------

  private buildFrame(): void {
    const { left, right, top, bottom } = W.card;
    const shadow = this.add.rectangle(left, top + 8, right - left, bottom - top, toNumber(P.woodDark), 0.28).setOrigin(0).setRounded(36);
    const card = this.add.rectangle(left, top, right - left, bottom - top, toNumber(CARD_FILL)).setOrigin(0).setRounded(36).setStrokeStyle(4, toNumber(P.wood));

    const bubbleBox = this.add.rectangle(375, 322, 432, 184, COLOR.white).setRounded(30).setStrokeStyle(4, toNumber(P.wood));
    const tip = this.add.triangle(375, 428, 0, 0, 44, 0, 22, 30, COLOR.white).setStrokeStyle(4, toNumber(P.wood));
    const cover = this.add.rectangle(375, 413, 36, 8, COLOR.white);
    this.bubble = this.add.text(375, 322, '', { ...FONT, fontSize: '28px', fontStyle: 'bold', align: 'center' }).setOrigin(0.5).setLineSpacing(8);
    const catShadow = this.add.ellipse(375, 968, 330, 44, COLOR.shadow, SHADOW_ALPHA);
    this.cat = new Cat(this, 375, 960).setScale(0.58);
    this.cat.state = 'awake';
    this.cat.wakeUp();
    // Touching the cat pets it: a small thing to find.
    const petZone = this.add.zone(375, 760, 380, 440).setInteractive();
    petZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.cat.pet();
      sounds.meow();
    });

    for (let i = 0; i < STEPS; i++) this.dots.push(this.add.circle(CENTER_X + (i - (STEPS - 1) / 2) * 36, 1088, 9, toNumber('#d9cdb8')));

    const next = this.button(W.next, 360, 92, t('welcome.next'), () => this.forward(), true);
    this.nextLabel = next.getAt(2) as Phaser.GameObjects.Text;
    next.setName('welcome-next');
    this.back = this.button(W.back, 260, 84, t('welcome.back'), () => this.backward(), false);
    const skipText = this.add.text(0, 0, t('welcome.skip'), { ...FONT, fontSize: '26px' }).setOrigin(0.5);
    const line = this.add.rectangle(0, 18, skipText.width, 3, toNumber(P.ink));
    const skipZone = this.add.zone(0, 0, skipText.width + 80, 64).setInteractive({ useHandCursor: true });
    skipZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.finish(true));
    this.skip = this.add.container(W.skip.x, W.skip.y, [skipText, line, skipZone]).setName('welcome-skip');

    this.chrome.add([shadow, card, bubbleBox, tip, cover, this.bubble, catShadow, this.cat, petZone, ...this.dots, next, this.back, this.skip]);
  }

  /** A rounded button: dark (the way forward) or outlined. */
  private button(at: Spot, width: number, height: number, label: string, action: () => void, solid: boolean): Phaser.GameObjects.Container {
    const shadow = this.add.rectangle(0, 7, width, height, COLOR.shadow, solid ? SHADOW_ALPHA : 0).setRounded(22);
    const box = this.add.rectangle(0, 0, width, height, solid ? toNumber(P.ink) : COLOR.white).setRounded(22).setStrokeStyle(4, toNumber(P.ink));
    const text = this.add.text(0, 0, label, { ...FONT, fontSize: solid ? '34px' : '30px', fontStyle: 'bold', color: solid ? P.cream : P.ink }).setOrigin(0.5);
    box.setInteractive({ useHandCursor: true });
    box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      // A second touch in the middle of the flash would leave the button half faded.
      this.tweens.killTweensOf(box);
      box.setAlpha(1);
      this.tweens.add({ targets: box, alpha: 0.6, duration: 80, yoyo: true });
      action();
    });
    return this.add.container(at.x, at.y, [shadow, box, text]);
  }

  private title(page: Phaser.GameObjects.Container, content: string): void {
    page.add(this.add.text(LEFT, W.card.top + 78, content, { ...FONT, fontSize: '50px', fontStyle: 'bold' }).setOrigin(0, 0.5));
  }

  private paragraph(page: Phaser.GameObjects.Container, y: number, content: string, size = 30, color: string = P.ink): Phaser.GameObjects.Text {
    const text = this.add.text(LEFT, y, content, { ...FONT, fontSize: `${size}px`, color }).setWordWrapWidth(WIDTH).setLineSpacing(8);
    page.add(text);
    return text;
  }

  // --- Step 1: the microphone -------------------------------------------------------------

  private microphonePage(): Phaser.GameObjects.Container {
    const page = this.add.container(0, 0);
    this.title(page, t('welcome.mic.title'));
    this.languageSwitch(page);
    const about = this.paragraph(
      page,
      W.card.top + 130,
      t('welcome.mic.about'),
    );
    const y = about.y + about.height + 34;
    page.add(this.add.text(LEFT, y, t('welcome.mic.question'), { ...FONT, fontSize: '36px', fontStyle: 'bold' }));
    this.paragraph(page, y + 62, t('welcome.mic.points'), 28).setLineSpacing(14);

    const option = (at: Spot, value: 'on' | 'off', name: string, detail: string): void => {
      const box = this.add.rectangle(at.x, at.y, 506, 170, COLOR.white).setRounded(26).setStrokeStyle(5, toNumber(P.ink)).setInteractive({ useHandCursor: true });
      const head = this.add.text(at.x - 225, at.y - 30, name, { ...FONT, fontSize: '34px', fontStyle: 'bold' }).setOrigin(0, 0.5);
      const sub = this.add.text(at.x - 225, at.y + 28, detail, { ...FONT, fontSize: '25px' }).setOrigin(0, 0.5);
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        this.microphone = value;
        this.repaint();
      });
      this.painters.push(() => {
        const chosen = this.microphone === value;
        box.setFillStyle(chosen ? toNumber(P.ink) : COLOR.white);
        head.setColor(chosen ? P.cream : P.ink);
        sub.setColor(chosen ? P.cream : P.ink);
      });
      page.add([box, head, sub]);
    };
    option(W.micOn, 'on', t('welcome.mic.on'), t('welcome.mic.on.detail'));
    option(W.micOff, 'off', t('welcome.mic.off'), t('welcome.mic.off.detail'));
    return page;
  }

  /** Two or more options, one per language, in the corner of the card: choosing one redraws the steps in it. */
  private languageSwitch(page: Phaser.GameObjects.Container): void {
    LANGUAGES.forEach((code, i) => {
      const at = W.language[i]!;
      const box = this.add.rectangle(at.x, at.y, W.languageSize.width, W.languageSize.height, COLOR.white).setRounded(18).setStrokeStyle(4, toNumber(P.ink)).setInteractive({ useHandCursor: true });
      const name = this.add.text(at.x, at.y, LANGUAGE_NAMES[code], { ...FONT, fontSize: '22px', fontStyle: 'bold' }).setOrigin(0.5);
      const chosen = language() === code;
      box.setFillStyle(chosen ? toNumber(P.ink) : COLOR.white);
      name.setColor(chosen ? P.cream : P.ink);
      box.setName(`language:${code}`);
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.chooseLanguage(code));
      page.add([box, name]);
    });
  }

  /** Saves the language at once and draws the same step again in it, with the answers so far. */
  private chooseLanguage(code: Language): void {
    if (code === language() || this.step < 0) return;
    setLanguage(code);
    this.scene.restart({ step: this.step, microphone: this.microphone, doors: [...this.doors], code: this.code, minutes: this.minutes } satisfies Resume);
  }

  // --- Step 2: the doors to start with ------------------------------------------------------

  private gamesPage(): Phaser.GameObjects.Container {
    const page = this.add.container(0, 0);
    this.title(page, t('welcome.games.title'));
    this.paragraph(page, W.card.top + 118, t('welcome.games.hint'), 26, MUTED);
    const L = W.list;
    page.add(this.add.rectangle(LEFT, L.top - 8, WIDTH, 2, toNumber('#efe2cb')).setOrigin(0, 0.5));
    // The mark of how far the list goes, on the right edge of the card.
    const track = this.add.rectangle(W.card.right - 16, L.top, 8, L.bottom - L.top, toNumber('#efe2cb')).setOrigin(0.5, 0).setRounded(4);
    this.thumb = this.add.rectangle(W.card.right - 16, L.top, 8, ((L.bottom - L.top) * (L.bottom - L.top)) / L.height, toNumber(P.wood)).setOrigin(0.5, 0).setRounded(4);
    page.add([track, this.thumb]);

    this.list = this.add.container(0, 0).setVisible(false);
    GAME_GROUPS.forEach((group, i) => {
      const at = W.groupTitle(i);
      const name = this.add.text(at.x, at.y, t(group.name), { ...FONT, fontSize: '32px', fontStyle: 'bold' }).setOrigin(0, 0.5);
      this.list.add([name, this.add.text(name.x + name.width + 16, at.y + 2, `· ${t(group.asks)}`, { ...FONT, fontSize: '25px', color: MUTED }).setOrigin(0, 0.5)]);
    });
    // A drag moves the list, so a card is switched when the finger lifts without having moved.
    let drag: { y: number; scroll: number; moved: boolean } | null = null;
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      // In design pixels by hand: with two cameras the pointer's world point belongs to whichever looked last.
      const x = pointer.x - (this.scale.gameSize.width - WIDTH_PX) / 2;
      const y = pointer.y - (this.scale.gameSize.height - HEIGHT_PX) / 2;
      const inside = x > L.left && x < L.right && y > L.top && y < L.bottom;
      drag = this.step === 1 && inside ? { y: pointer.y, scroll: this.gamesScroll, moved: false } : null;
    });
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer: Phaser.Input.Pointer) => {
      if (!drag || !pointer.isDown) return;
      if (Math.abs(pointer.y - drag.y) > 12) drag.moved = true;
      if (drag.moved) this.scrollGamesTo(drag.scroll - (pointer.y - drag.y));
    });
    this.input.on(Phaser.Input.Events.POINTER_WHEEL, (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.step === 1) this.scrollGamesTo(this.gamesScroll + dy);
    });
    MINIGAMES.forEach((game) => {
      const at = W.game(game.key);
      const box = this.add.rectangle(at.x, at.y, 510, 96, COLOR.white).setRounded(22).setStrokeStyle(4, toNumber(P.wood)).setInteractive({ useHandCursor: true });
      const icon = this.add.image(at.x - 204, at.y, game.icon);
      icon.setScale(68 / Math.max(icon.width, icon.height));
      const name = this.add.text(at.x - 154, at.y - 17, gameName(game.key), { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(0, 0.5);
      const about = this.add.text(at.x - 154, at.y + 20, gameAbout(game.key), { ...FONT, fontSize: '22px', color: MUTED }).setOrigin(0, 0.5);
      const track = this.add.rectangle(at.x + 196, at.y, 72, 40, COLOR.white).setRounded(20);
      const knob = this.add.circle(at.x + 196, at.y, 16, COLOR.white);
      this.list.add([box, icon, name, about, track, knob]);
      if (SUGGESTED_DOORS.includes(game.key)) {
        const tag = this.add.text(name.x + name.width + 12, at.y - 17, t('welcome.games.suggested'), { ...FONT, fontSize: '17px', fontStyle: 'bold', backgroundColor: P.sun, padding: { x: 8, y: 3 } }).setOrigin(0, 0.5);
        this.list.add(tag);
      }
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
        if (!drag || drag.moved) return;
        const on = this.doors.includes(game.key);
        // Never without a door: the last one stays.
        if (on && this.doors.length === 1) return;
        const wanted = on ? this.doors.filter((k) => k !== game.key) : [...this.doors, game.key];
        // Kept in the order of the list of games, whatever the order of the touches.
        // The hallway gets them in the order of this list (src/content/groups.ts), the one the adult is looking at.
        this.doors = GAME_GROUPS.flatMap((g) => g.keys).filter((k) => wanted.includes(k));
        this.repaint();
      });
      this.painters.push(() => {
        const on = this.doors.includes(game.key);
        track.setFillStyle(toNumber(on ? P.grassShade : '#b9b2a6'));
        knob.setX(at.x + 196 + (on ? 16 : -16));
        icon.setAlpha(on ? 1 : 0.45);
      });
    });
    return page;
  }

  /**
   * The list of games has a camera of its own, the size of its place in the card: what is
   * scrolled out of it is not drawn and cannot be touched. Everything else is the main camera's.
   */
  private frameList(): void {
    const L = W.list;
    this.listCamera = this.cameras.add(0, 0, L.right - L.left, L.bottom - L.top).setVisible(false);
    this.cameras.main.ignore(this.list);
    this.listCamera.ignore(this.children.list.filter((child) => child !== this.list));
    const place = (): void => {
      const { width, height } = this.scale.gameSize;
      this.listCamera.setPosition(L.left + (width - WIDTH_PX) / 2, L.top + (height - HEIGHT_PX) / 2);
      this.scrollGamesTo(this.gamesScroll);
    };
    place();
    this.scale.on(Phaser.Scale.Events.RESIZE, place);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, place));
  }

  /** Scrolls the list of games (public for tests). */
  scrollGamesTo(y: number): void {
    const L = W.list;
    const view = L.bottom - L.top;
    this.gamesScroll = Phaser.Math.Clamp(y, 0, L.height - view);
    this.listCamera.setScroll(L.left, L.top + this.gamesScroll);
    this.thumb.setY(L.top + (this.gamesScroll * view) / L.height);
  }

  // --- Step 3: the code of the panel ----------------------------------------------------------

  private codePage(): Phaser.GameObjects.Container {
    const page = this.add.container(0, 0);
    this.title(page, t('welcome.code.title'));
    this.paragraph(page, W.card.top + 124, t('welcome.code.about'), 28);
    const digits = [0, 1, 2, 3].map((i) => {
      const x = 750 + i * 100;
      page.add(this.add.rectangle(x, 620, 84, 100, COLOR.white).setRounded(20).setStrokeStyle(5, toNumber(P.ink)));
      const digit = this.add.text(x, 620, '', { ...FONT, fontSize: '54px', fontStyle: 'bold' }).setOrigin(0.5);
      page.add(digit);
      return digit;
    });
    const note = this.add.text(900, 712, '', { ...FONT, fontSize: '24px', color: MUTED, align: 'center' }).setOrigin(0.5, 0).setLineSpacing(6);
    page.add(note);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '←'].forEach((key, i) => {
      if (!key) return;
      const at = W.key(i);
      const box = this.add.rectangle(at.x, at.y, 120, 92, toNumber(P.blueLight)).setRounded(20).setStrokeStyle(4, toNumber(P.blueLine)).setInteractive({ useHandCursor: true });
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        this.tweens.add({ targets: box, alpha: 0.6, duration: 80, yoyo: true });
        this.code = key === '←' ? this.code.slice(0, -1) : (this.code + key).slice(0, 4);
        this.repaint();
      });
      page.add([box, this.add.text(at.x, at.y, key, { ...FONT, fontSize: '40px', fontStyle: 'bold' }).setOrigin(0.5)]);
    });
    // On a computer the code can be typed, with the row of numbers or the numeric keypad.
    const typedKey = (event: KeyboardEvent): void => {
      if (this.step !== 2) return;
      const digit = digitOf(event);
      if (digit) this.code = (this.code + digit).slice(0, 4);
      else if (event.key === 'Backspace' || event.key === 'Delete') this.code = this.code.slice(0, -1);
      else return;
      this.repaint();
    };
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, typedKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.keyboard?.off(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, typedKey));
    this.painters.push(() => {
      digits.forEach((digit, i) => digit.setText(this.code[i] ?? ''));
      note.setText(this.code.length === 4 ? t('welcome.code.noteSet') : t('welcome.code.noteEmpty'));
    });
    return page;
  }

  // --- Step 4: ready -----------------------------------------------------------------------------

  private donePage(): Phaser.GameObjects.Container {
    const page = this.add.container(0, 0);
    this.title(page, t('welcome.done.title'));
    const right = W.card.right - 48;
    const values: Phaser.GameObjects.Text[] = [];
    [t('welcome.done.microphone'), t('welcome.done.games'), t('welcome.done.code'), t('welcome.done.session')].forEach((label, i) => {
      const y = W.card.top + 150 + i * 74;
      page.add(this.add.rectangle(LEFT, y - 37, WIDTH, 2, toNumber('#efe2cb')).setOrigin(0, 0.5));
      page.add(this.add.text(LEFT, y, label, { ...FONT, fontSize: '28px', color: MUTED }).setOrigin(0, 0.5));
      const value = this.add.text(right, y, '', { ...FONT, fontSize: '28px', fontStyle: 'bold' }).setOrigin(1, 0.5);
      values.push(value);
      page.add(value);
    });
    // The session length is chosen right here: − and + around its value.
    values[3]!.setVisible(false);
    const length = this.add.text(W.minutes.value.x, W.minutes.value.y, '', { ...FONT, fontSize: '30px', fontStyle: 'bold' }).setOrigin(0.5);
    page.add(length);
    for (const [at, sign, step] of [[W.minutes.minus, '−', -1], [W.minutes.plus, '+', 1]] as const) {
      const box = this.add.rectangle(at.x, at.y, 68, 60, toNumber(P.blueLight)).setRounded(16).setStrokeStyle(4, toNumber(P.blueLine)).setInteractive({ useHandCursor: true });
      box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
        // Five minutes at a time, up to an hour; below five there is no limit.
        const now = this.minutes + step * 5;
        this.minutes = now < 5 ? 0 : Math.min(60, now);
        this.repaint();
      });
      page.add([box, this.add.text(at.x, at.y - 2, sign, { ...FONT, fontSize: '36px', fontStyle: 'bold' }).setOrigin(0.5)]);
    }
    this.painters.push(() => {
      values[0]!.setText(this.microphone === 'on' ? t('common.on') : t('common.off'));
      values[1]!.setText(t('welcome.done.gamesShown', { n: this.doors.length }));
      values[2]!.setText(this.code.length === 4 ? this.code : t('welcome.done.codeLater'));
      length.setText(this.minutes === 0 ? t('common.noLimit') : t('common.minutes', { n: this.minutes }));
    });

    // Installing it as an app, only where it makes sense and never as a must.
    if (!installed()) {
      const y = W.install.y;
      page.add(this.add.rectangle(LEFT, y, WIDTH, 170, toNumber(P.blueLight)).setOrigin(0, 0.5).setRounded(26).setStrokeStyle(4, toNumber(P.blueLine)));
      page.add(this.add.text(LEFT + 30, y - 38, t('welcome.install.title'), { ...FONT, fontSize: '32px', fontStyle: 'bold' }).setOrigin(0, 0.5));
      const how = canPromptInstall()
        ? t('welcome.install.prompt')
        : appleTouch()
          ? t('welcome.install.apple')
          : t('welcome.install.menu');
      page.add(this.add.text(LEFT + 30, y + 26, how, { ...FONT, fontSize: '25px' }).setOrigin(0, 0.5).setLineSpacing(6));
      if (canPromptInstall()) {
        const install = this.button(W.install, 250, 80, t('welcome.install.button'), () => void promptInstall().then((yes) => yes && install.setVisible(false)), false);
        page.add(install);
      }
    }
    return page;
  }

  // --- Moving through the steps --------------------------------------------------------------------

  private repaint(): void {
    this.painters.forEach((paint) => paint());
  }

  private show(step: number): void {
    const target = Phaser.Math.Clamp(step, 0, STEPS - 1);
    const from = this.pages[this.step];
    if (from && from !== this.pages[target]) {
      this.tweens.killTweensOf(from);
      from.setVisible(false).setAlpha(0);
    }
    this.step = target;
    this.movedAt = this.time.now;
    this.list.setVisible(target === 1);
    this.listCamera.setVisible(target === 1);
    const page = this.pages[target]!;
    page.setVisible(true);
    this.tweens.add({ targets: page, alpha: 1, duration: 220 });
    this.dots.forEach((dot, i) => dot.setFillStyle(toNumber(i === target ? P.ink : '#d9cdb8')).setScale(i === target ? 1.25 : 1));
    this.back.setVisible(target > 0);
    this.skip.setVisible(target < STEPS - 1);
    this.nextLabel.setText(t(target === STEPS - 1 ? 'welcome.play' : 'welcome.next'));
    // The cat says its line: the words pop in and its mouth moves for a moment.
    this.bubble.setText(t(LINES[target]!)).setScale(0.8);
    this.tweens.add({ targets: this.bubble, scale: 1, duration: 260, ease: 'Back.out' });
    this.cat.pet();
    this.cat.mouth(900);
    this.repaint();
  }

  private forward(): void {
    if (this.step < 0 || this.tooSoon()) return;
    if (this.step === 0) this.answerMicrophone();
    if (this.step === STEPS - 1) this.finish(false);
    else this.show(this.step + 1);
  }

  private backward(): void {
    if (this.step < 1 || this.tooSoon()) return;
    this.show(this.step - 1);
  }

  /** A double touch on a button is one touch: the step that just came stays for a moment. */
  private tooSoon(): boolean {
    return this.time.now - this.movedAt < 450;
  }

  /** The answer about the microphone is saved at once, and allowing it asks the browser right then, with the adult holding the device. */
  private answerMicrophone(): void {
    saveSettings({ microphone: this.microphone });
    if (this.microphone === 'on') void voice.start();
  }

  /**
   * Saves what was chosen and goes to the play button. Skipping before the
   * microphone was answered leaves it off: it is never turned on without having been explained.
   */
  private finish(skipped: boolean): void {
    if (this.step < 0) return;
    const answered = readSettings().microphone !== 'ask';
    const changes: Parameters<typeof saveSettings>[0] = {
      microphone: answered ? readSettings().microphone : 'off',
      doors: [...this.doors],
      // Nothing is wrapped the first time: gifts are for doors added later.
      openedDoors: [...this.doors],
    };
    if (!skipped) changes.minutes = this.minutes;
    if (this.code.length === 4) changes.passcode = this.code;
    saveSettings(changes);
    this.scene.start('Boot');
  }
}
