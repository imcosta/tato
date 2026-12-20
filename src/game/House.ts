// The cat's house: one door per mini game, no text. The child chooses what to
// play (D-25). The cat waits in the middle and responds to the voice here too.
//
// The doors stand along a hallway (layout in hallway.ts), always in the same
// order and places. Up to four fit on one screen, as the house always was.
// With more, big arrows at the bottom corners (and a swipe) walk the cat one
// stretch along the hallway; the hallway scrolls with it and the fixed parts
// of the screen (clock, arrows, adults button) stay put. The stretch is
// remembered: back from a game, and the next day too, the child is where he left.

import * as Phaser from 'phaser';
import { ARROW_SIZE, BOW_SIZE, GIFT_KNOT, SPARK_KEY, bowKey, doorKey, giftKey, scrapKey } from '../art/house';
import { hallwaySpec } from '../art/hallway';
import { sounds } from '../audio/sounds';
import { voice } from '../audio/voice';
import { openDoor, wrappedDoors } from '../content/doors';
import { readSettings, saveSettings } from '../data/settings';
import { COLOR, PALETTE as P, SHADOW_ALPHA, toNumber } from './colors';
import { paintedBackground } from './backdrop';
import { switchScene, mountCommon } from './common';
import { Cat } from './Cat';
import { DOOR_WIDTH, FLOOR, hallwayLayout, scrollOf, stretchShowing, type HallwayLayout } from './hallway';
import { mountHallwayLife } from './hallway-life';
import { houseDoors, type MiniGame } from './minigames';
import { HEIGHT, WIDTH, vibrate } from './screen';
import { session } from './session';

const CAT_Y = HEIGHT - 110;
/** The arrows: on the floor at the bottom corners, inside the 4:3 part of the screen (x 160..1760). */
export const ARROW_Y = 1010;
export const ARROW_LEFT_X = 300;
export const ARROW_RIGHT_X = 1620;
/** How long the cat walks from one rug to the next; the hallway follows a little behind. */
const WALK_MS = 1000;
const FOLLOW_DELAY_MS = 150;
const HOPS = 5;
const HOP_HEIGHT = 34;
/** A horizontal drag this long (design px) moves one stretch. */
const SWIPE = 160;
/** Moving the finger less than this is still a tap on a door. */
const TAP_SLOP = 40;
/** How long a door being unwrapped ignores touches, so the unwrapping is seen before the game opens. */
const UNWRAP_MS = 900;

/** The pieces that cover a wrapped door. */
interface GiftParts {
  paper: Phaser.GameObjects.Image;
  bow: Phaser.GameObjects.Image;
  twinkle: Phaser.GameObjects.Image;
}

/** True when the address has `?doors=N` (trying the hallway with a repeated list): nothing is wrapped then. */
function hallwayTest(search = location.search): boolean {
  const wanted = Number(new URLSearchParams(search).get('doors'));
  return Number.isInteger(wanted) && wanted >= 1 && wanted <= 40;
}

/** Where the child was in the hallway, for the rest of the session. */
let remembered: { stretch: number; door: number } | null = null;

/** Where the place in the hallway is kept between visits to the game. */
const PLACE_KEY = 'cat.hallway';

/**
 * The place is kept between one day and the next too: the
 * game opens where the cat was when it was left. By door key, because the adult
 * may reorder the doors. Not while trying the hallway with `?doors=N`.
 */
function keepPlace(stretch: number, door: string | null): void {
  if (hallwayTest()) return;
  try {
    localStorage.setItem(PLACE_KEY, JSON.stringify({ stretch, door }));
  } catch {
    // No storage: the place is simply not kept.
  }
}

function keptPlace(doors: string[]): { stretch: number; door: number } | null {
  if (hallwayTest()) return null;
  try {
    const place = JSON.parse(localStorage.getItem(PLACE_KEY) ?? 'null') as { stretch?: unknown; door?: unknown } | null;
    if (!place || typeof place.stretch !== 'number' || !Number.isInteger(place.stretch) || place.stretch < 0) return null;
    return { stretch: place.stretch, door: typeof place.door === 'string' ? doors.indexOf(place.door) : -1 };
  } catch {
    return null;
  }
}

export class House extends Phaser.Scene {
  cat!: Cat;
  /** Current stretch of the hallway (public for tests). */
  stretch = 0;
  /** The cat is walking and the hallway scrolling (public for tests). */
  walking = false;
  layout!: HallwayLayout;
  games!: MiniGame[];
  /**
   * The keys of the doors that are still wrapped as a gift, in hallway order
   * (public for tests). A door the adult enabled and the child has not
   * opened is wrapped; touching it unwraps it instead of entering (D-39).
   */
  wrapped: string[] = [];
  private world!: Phaser.GameObjects.Container;
  private catShadow!: Phaser.GameObjects.Ellipse;
  private catZone!: Phaser.GameObjects.Zone;
  private arrows!: { left: Phaser.GameObjects.Image; right: Phaser.GameObjects.Image };
  private icons: Phaser.GameObjects.Image[] = [];
  /** The doors being unwrapped right now, by key. */
  private unwrapping = new Set<string>();
  /** True while the way in is playing (public for tests). */
  arriving = false;
  /** Today's small details in the hallway, by drawing (public for tests). */
  details: string[] = [];
  /** How far the hallway is scrolled, in design px. */
  private hall = 0;

  constructor() {
    super('House');
  }

  /** The icon on a game's first door (public for tests). */
  doorIcon(key: string): Phaser.GameObjects.Image | undefined {
    const i = this.games.findIndex((g) => g.key === key);
    return this.icons[i];
  }

  /** Where a door is on the screen now, in design coordinates (public for tests). */
  doorOnScreen(door: number): number {
    return this.layout.doors[door]! - this.hall;
  }

  get scrolls(): boolean {
    return this.layout.stretches > 1;
  }

  /** The stretch for a remembered place: the one that shows its door, or the stretch itself if no door was entered. */
  private placeOf(place: { stretch: number; door: number }): number {
    const stretch = Math.max(0, Math.min(this.layout.stretches - 1, place.stretch));
    return place.door >= 0 ? stretchShowing(this.layout, place.door, stretch) : stretch;
  }

  create(): void {
    const newSession = !session.active;
    session.start();
    if (newSession) {
      sounds.welcome();
    }
    mountCommon(this, { homeButton: false });
    this.games = houseDoors();
    if (newSession) remembered = keptPlace(this.games.map((g) => g.key));
    this.layout = hallwayLayout(this.games.length);
    this.icons = [];
    this.unwrapping = new Set();
    this.walking = false;
    // With `?doors=N` (trying the hallway) nothing is wrapped.
    this.wrapped = hallwayTest() ? [] : wrappedDoors(this.games.map((g) => g.key), readSettings().openedDoors);
    // A gift is never left out of sight: the house starts on the stretch that shows the first one.
    const gift = this.games.findIndex((g) => g.key === this.wrapped[0]);
    this.stretch =
      gift >= 0 ? stretchShowing(this.layout, gift, 0) : remembered ? this.placeOf(remembered) : 0;
    this.hall = scrollOf(this.stretch);

    // Everything that scrolls lives in one container, moved as a whole.
    this.world = this.add.container(0, 0).setName('hallway');
    this.world.add(paintedBackground(this, hallwaySpec(this.layout)));
    this.games.forEach((game, i) => this.world.add(this.door(game, i)));
    // Today's small details (D-43): they change from one day to the next, never the doors.
    this.details = mountHallwayLife(this, this.world, this.layout).map((d) => d.key);

    const spot = this.layout.spots[this.stretch]!;
    this.catShadow = this.add.ellipse(spot, HEIGHT - 116, 480, 60, COLOR.shadow, SHADOW_ALPHA);
    this.cat = new Cat(this, spot, CAT_Y);
    // At the start of a session the cat is asleep in the dark until the light comes on (see arrive).
    if (!newSession) this.cat.state = 'awake';
    this.cat.onLand = (force) => {
      if (force > 0.15) sounds.thud(force * 0.7);
    };
    this.cat.onTakeoff = () => sounds.takeoff();

    this.catZone = this.add.zone(spot, HEIGHT - 380, 440, 640).setInteractive();
    this.catZone.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
    });
    this.world.add([this.catShadow, this.cat, this.catZone]);
    this.world.x = -this.hall;

    this.arrows = { left: this.arrow(-1), right: this.arrow(1) };
    this.showArrows(false);
    if (this.scrolls) this.input.on(Phaser.Input.Events.POINTER_UP, this.swipe, this);

    // Entrance to the adult panel: discreet and protected with a passcode (D-28).
    const adults = this.add.image(WIDTH - 60, HEIGHT - 60, 'adults-button').setInteractive().setName('adults-button');
    adults.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => this.scene.start('Passcode', { returnTo: 'House' }));

    this.arriving = false;
    if (newSession) this.arrive();

    const unsubscribers = [
      voice.on('voiceStart', () => this.cat.talk(true)),
      voice.on('voiceEnd', (v) => {
        this.cat.talk(false);
        this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribers.forEach((off) => off());
      this.input.off(Phaser.Input.Events.POINTER_UP, this.swipe, this);
      sounds.stopMusic();
    });
  }

  /** One door: its tone's drawing, the game's icon swaying in its round window; wrapped as a gift if it is new. */
  private door(game: MiniGame, i: number): Phaser.GameObjects.Container {
    const leaf = this.add.image(0, 0, doorKey(game.doorColor)).setOrigin(0.5, 1);
    const icon = this.add.image(0, -290, game.icon).setScale(game.iconScale);
    game.hooks?.decorateIcon?.(icon);
    this.icons.push(icon);
    const group = this.add.container(this.layout.doors[i]!, FLOOR, [leaf, icon]).setName(`door-${i}`);
    group.setData('game', game.key);
    group.setSize(DOOR_WIDTH, 530);
    // A container's hit area is measured from its corner, not from its centre.
    group.setInteractive(new Phaser.Geom.Rectangle(0, -265, DOOR_WIDTH, 530), Phaser.Geom.Rectangle.Contains);
    // A slight, uneven sway, so it is clear they can be touched.
    this.tweens.add({ targets: icon, y: -305, duration: 1100 + (i % 4) * 170, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    const wrapping = this.wrapped.includes(game.key) ? this.wrap(group, game, icon) : null;
    const open = (): void => {
      if (this.walking || this.unwrapping.has(game.key)) return;
      if (wrapping && this.wrapped.includes(game.key)) {
        // A gift: the touch unwraps it; the next touch opens the game.
        this.unwrap(group, game, icon, wrapping);
        return;
      }
      remembered = { stretch: this.stretch, door: i };
      keepPlace(this.stretch, game.key);
      sounds.pop();
      vibrate(25);
      this.tweens.add({ targets: group, scaleX: 1.08, scaleY: 1.08, duration: 120, yoyo: true });
      switchScene(this, game.key);
    };
    if (!this.scrolls) {
      // On one screen, as always: the door opens at the touch.
      group.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, open);
    } else {
      // In a hallway that can be swiped, a door opens when the finger lifts without having dragged.
      group.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer: Phaser.Input.Pointer) => {
        if (pointer.getDistance() < TAP_SLOP) open();
      });
    }
    return group;
  }

  /**
   * Covers a door with its wrapping paper and a bow, and hides the icon until
   * it is unwrapped. The bow rocks a little and a sparkle twinkles on it, so
   * it reads as something to touch.
   */
  private wrap(group: Phaser.GameObjects.Container, game: MiniGame, icon: Phaser.GameObjects.Image): GiftParts {
    icon.setAlpha(0);
    const paper = this.add.image(0, 0, giftKey(game.doorColor)).setOrigin(0.5, 1);
    const bow = this.add
      .image(0, GIFT_KNOT.y - 530, bowKey(game.doorColor))
      .setOrigin(BOW_SIZE.knotX / BOW_SIZE.width, BOW_SIZE.knotY / BOW_SIZE.height);
    const twinkle = this.add.image(78, -430, SPARK_KEY).setScale(0.5).setAlpha(0);
    group.add([paper, bow, twinkle]);
    this.tweens.add({ targets: bow, angle: { from: -5, to: 5 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({ targets: bow, scale: { from: 1, to: 1.06 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.tweens.add({
      targets: twinkle,
      alpha: { from: 0, to: 1 },
      scale: { from: 0.3, to: 0.65 },
      angle: 40,
      duration: 700,
      yoyo: true,
      repeat: -1,
      repeatDelay: 900,
      ease: 'Sine.inOut',
    });
    return { paper, bow, twinkle };
  }

  /**
   * The happy unwrapping: the bow pops up, the paper tears off in scraps, the
   * sparkles burst, the icon appears and the cat cheers. The door is now a
   * normal one and is remembered as opened.
   */
  private unwrap(group: Phaser.GameObjects.Container, game: MiniGame, icon: Phaser.GameObjects.Image, parts: GiftParts): void {
    const key = game.key;
    this.wrapped = this.wrapped.filter((k) => k !== key);
    this.unwrapping.add(key);
    this.time.delayedCall(UNWRAP_MS, () => this.unwrapping.delete(key));
    saveSettings({ openedDoors: openDoor(readSettings().openedDoors, key) });
    sounds.fanfare();
    vibrate([30, 40, 30]);
    this.cat.pet();

    const { paper, bow, twinkle } = parts;
    this.tweens.killTweensOf([bow, twinkle]);
    twinkle.destroy();
    this.tweens.add({ targets: group, scaleX: 1.07, scaleY: 1.07, duration: 140, yoyo: true });
    this.tweens.add({
      targets: bow,
      y: bow.y - 190,
      angle: 400,
      alpha: 0,
      scale: 1.5,
      duration: 750,
      ease: 'Cubic.out',
      onComplete: () => bow.destroy(),
    });
    this.tweens.add({
      targets: paper,
      scaleX: 1.14,
      scaleY: 1.05,
      alpha: 0,
      duration: 380,
      ease: 'Quad.out',
      onComplete: () => paper.destroy(),
    });
    this.tweens.add({ targets: icon, alpha: 1, scale: { from: icon.scale * 0.4, to: icon.scale }, duration: 520, delay: 160, ease: 'Back.out' });

    // Scraps of paper and sparkles, thrown out from where the ribbons cross, in the hallway's coordinates.
    const cx = group.x + (GIFT_KNOT.x - 170);
    const cy = group.y - 530 + GIFT_KNOT.y;
    const burst = (count: number, make: (angle: number) => Phaser.GameObjects.Image, reach: number, gravity: number, ms: number): void => {
      for (let n = 0; n < count; n++) {
        const angle = (n / count) * Math.PI * 2 + (n % 3) * 0.2;
        const piece = make(angle).setPosition(cx, cy).setDepth(50);
        this.world.add(piece);
        const speed = reach * (0.6 + ((n * 37) % 10) / 14);
        const spin = (n % 2 ? 1 : -1) * (180 + (n % 4) * 90);
        const startScale = piece.scale;
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: ms,
          ease: 'Linear',
          onUpdate: (tween) => {
            const t = tween.getValue() ?? 0;
            piece.x = cx + Math.cos(angle) * speed * t;
            piece.y = cy + Math.sin(angle) * speed * t * 0.8 + gravity * t * t - reach * 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.3));
            piece.angle = spin * t;
            piece.alpha = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
            piece.setScale(startScale * (t < 0.15 ? 0.6 + t * 2.7 : 1));
          },
          onComplete: () => piece.destroy(),
        });
      }
    };
    burst(14, (a) => this.add.image(0, 0, scrapKey(game.doorColor)).setScale(0.8 + (Math.round(a * 10) % 3) * 0.15), 330, 520, 1100);
    burst(10, () => this.add.image(0, 0, SPARK_KEY).setScale(0.55), 260, 60, 800);
  }

  /** A big round arrow fixed to the screen; `direction` -1 is left, 1 is right. */
  /**
   * The way in, once per session (D-45): the hallway is dark with the game's
   * title, the light clicks on, and the cat wakes up, yawns and says hello.
   * It never blocks: any touch ends it at once and does what it touched.
   */
  private arrive(): void {
    this.arriving = true;
    const dark = this.add
      .rectangle(WIDTH / 2, HEIGHT / 2, WIDTH + 800, HEIGHT + 800, toNumber(P.nightTop), 0.78)
      .setDepth(900);
    const title = this.textures.exists('logo') ? this.add.image(WIDTH / 2 + 40, 330, 'logo').setDepth(901) : null;
    title?.setScale(360 / title.height);
    const timers: Phaser.Time.TimerEvent[] = [];
    const later = (ms: number, action: () => void): void => void timers.push(this.time.delayedCall(ms, action));
    const finish = (): void => {
      if (!this.arriving) return;
      this.arriving = false;
      timers.forEach((t) => t.remove());
      this.tweens.killTweensOf([dark, ...(title ? [title] : [])]);
      dark.destroy();
      title?.destroy();
      this.cat.wakeUp();
      this.input.off(Phaser.Input.Events.POINTER_DOWN, finish);
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, finish);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.input.off(Phaser.Input.Events.POINTER_DOWN, finish));

    // The switch: a click, a flicker, and the light stays on.
    later(1300, () => {
      sounds.step(true);
      this.tweens.chain({
        targets: dark,
        tweens: [
          { alpha: 0.25, duration: 70 },
          { alpha: 0.6, duration: 90 },
          { alpha: 0, duration: 420, ease: 'Sine.out' },
        ],
      });
      if (title) this.tweens.add({ targets: title, y: 250, alpha: 0, duration: 700, delay: 300, ease: 'Sine.in' });
    });
    // The cat wakes up with the light, yawns, and then says hello.
    later(1900, () => {
      this.cat.wakeUp();
      sounds.yawn();
    });
    later(2900, () => {
      this.cat.pet();
      sounds.meow();
      finish();
    });
  }

  private arrow(direction: -1 | 1): Phaser.GameObjects.Image {
    const x = direction < 0 ? ARROW_LEFT_X : ARROW_RIGHT_X;
    const image = this.add.image(x, ARROW_Y, 'hall-arrow').setFlipX(direction < 0).setDepth(800);
    image.setName(direction < 0 ? 'arrow-left' : 'arrow-right');
    image.setInteractive(new Phaser.Geom.Circle(ARROW_SIZE / 2, ARROW_SIZE / 2, ARROW_SIZE / 2), Phaser.Geom.Circle.Contains);
    image.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (!image.visible || image.alpha < 0.5) return;
      this.tweens.add({ targets: image, scale: 0.86, duration: 90, yoyo: true });
      this.go(direction);
    });
    // A little nudge in the direction it points, so it invites a touch.
    this.tweens.add({ targets: image, x: x + direction * 14, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return image;
  }

  /** Shows only the arrows that lead somewhere. */
  private showArrows(fade: boolean): void {
    const wanted = { left: this.scrolls && this.stretch > 0, right: this.scrolls && this.stretch < this.layout.stretches - 1 };
    for (const side of ['left', 'right'] as const) {
      const image = this.arrows[side];
      if (image.visible === wanted[side] && image.alpha === (wanted[side] ? 1 : 0)) continue;
      if (!fade) {
        image.setVisible(wanted[side]).setAlpha(wanted[side] ? 1 : 0);
        continue;
      }
      image.setVisible(true);
      this.tweens.add({
        targets: image,
        alpha: wanted[side] ? 1 : 0,
        duration: 250,
        onComplete: () => image.setVisible(wanted[side]),
      });
    }
  }

  /** A horizontal swipe on the hallway walks one stretch, like the arrows. */
  private swipe(pointer: Phaser.Input.Pointer): void {
    const dx = pointer.upX - pointer.downX;
    const dy = pointer.upY - pointer.downY;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    this.go(dx < 0 ? 1 : -1);
  }

  /** The cat walks to the next rug in a direction and the hallway follows. Nothing happens at the ends. */
  private go(direction: -1 | 1): void {
    const target = Phaser.Math.Clamp(this.stretch + direction, 0, this.layout.stretches - 1);
    if (this.walking || target === this.stretch) return;
    this.walking = true;
    this.stretch = target;
    remembered = { stretch: target, door: -1 };
    keepPlace(target, null);
    this.showArrows(true);
    sounds.pop();
    vibrate(20);

    // Facing where it goes: the tail trails behind, the body leans forward a little.
    this.cat.setScale(direction > 0 ? -1 : 1, 1);
    const from = this.cat.x;
    const to = this.layout.spots[target]!;
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: WALK_MS,
      ease: 'Sine.inOut',
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 0;
        const hop = Math.abs(Math.sin(t * Math.PI * HOPS));
        this.cat.x = from + (to - from) * t;
        this.cat.y = CAT_Y - hop * HOP_HEIGHT;
        this.cat.rotation = direction * 0.08 * Math.sin(Math.PI * t);
        this.catShadow.setScale(1 - hop * 0.25, 1);
      },
      onComplete: () => {
        this.cat.setPosition(to, CAT_Y).setRotation(0);
        this.catShadow.setScale(1);
        // A small happy reaction on arriving.
        this.cat.pet();
        sounds.meow();
      },
    });
    const start = this.hall;
    const end = scrollOf(target);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      delay: FOLLOW_DELAY_MS,
      duration: WALK_MS,
      ease: 'Sine.inOut',
      onUpdate: (tween) => this.scrollTo(start + (end - start) * (tween.getValue() ?? 0)),
      onComplete: () => {
        this.scrollTo(end);
        this.walking = false;
      },
    });
  }

  private scrollTo(x: number): void {
    this.hall = x;
    this.world.x = -x;
  }

  update(_t: number, delta: number): void {
    this.cat.tick(delta);
    this.catShadow.x = this.cat.x;
    this.catZone.x = this.cat.x;
  }
}
