// "The cat is asleep": a free toy, with no goal. The cat snores; it wakes up
// when touched or when it hears a voice; it stretches like a rubber band; it
// flies while the voice lasts and then repeats it. There are toys to stack
// and throw, and a plate that gives food (a fish, a cookie): when a piece of food
// reaches the cat's mouth while it is awake, the cat eats it. Asleep, it does
// not: the food waits (and falling on it wakes it up, like any toy).

import * as Phaser from 'phaser';
import { FOODS, TOYS, type Toy } from '../art/toys';
import { sounds } from '../audio/sounds';
import { say } from '../audio/words';
import { wordOfFood } from '../content/words';
import { voice } from '../audio/voice';
import { COLOR, PALETTE as P, SHADOW_ALPHA, darker, lighter } from './colors';
import { HOME_BUTTON_ZONE, CLOCK_ZONE, mountCommon } from './common';
import { Cat } from './Cat';
import { HEIGHT, WIDTH, CENTER_X, OVERSCAN, vibrate } from './screen';
import { paintedBackground } from './backdrop';
import { VoiceShow, voiceWaves } from './voiceShow';
import { createBath } from './room/bath';
import { createBedtime } from './room/bedtime';
import { createParty } from './room/party';
import { createTickles } from './room/tickles';
import { createToys } from './room/toys';
import { BASKET_X, CAT_X, FLOOR, PLATE_X, type Did, type Feature, type Room } from './room/types';
import { createWishes } from './room/wishes';
import { paintGlow, roundRect, type BackgroundSpec } from '../art/paint';

const MAX_TOYS = 12;
const MS_TO_FALL_ASLEEP = 15_000;
/** A piece of food this close to the cat's mouth (canvas px) gets eaten. */
const BITE_DISTANCE = 210;
/** The yellow waves of a show and of "I hear you": big, so they leave the face and show on the dim room. */
const SHOW_WAVES = { depth: 30, scale: 2 };
/** A show waits until the child has not touched anything for this long (ms). */
const QUIET_BEFORE_SHOW = 2000;

type Body = MatterJS.BodyType;

/** The room: a warm wall lit from the window, a wooden floor and the cat's cushion. */
const ROOM: BackgroundSpec = {
  key: 'bg-sleeping-cat',
  sky: ['#f0dcc0', P.wall, P.wallLow],
  skyEnd: FLOOR,
  glows: [{ x: 1410, y: 390, r: 620, squash: 0.8, color: P.sunGlow, alpha: 0.7 }],
  layers: [{ y: FLOOR, color: ['#d4ab7f', '#e2bd92'] }],
  washes: [{ seed: 4, count: 9, area: [-300, 80, 2500, 820], color: P.wallLow, alpha: 0.5, radius: [160, 320] }],
  paint: (ctx) => {
    const left = -800;
    const width = 3600;
    // Planks: thin darker lines, closer together far away.
    ctx.fillStyle = P.woodDark;
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = 0.35 + i * 0.04;
      ctx.fillRect(left, FLOOR + 30 + i * i * 6 + i * 26, width, 4);
    }
    ctx.globalAlpha = 1;
    // Skirting board.
    ctx.fillStyle = P.cream;
    ctx.fillRect(left, FLOOR - 26, width, 26);
    ctx.fillStyle = darker(P.wood, 0.1);
    ctx.fillRect(left, FLOOR, width, 8);

    // Window: a cream frame, the garden outside, and the sun coming in.
    roundRect(ctx, 1122, 150, 576, 486, 60, darker(P.wall, 0.06));
    roundRect(ctx, 1130, 142, 560, 470, 56, P.cream);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(1158, 170, 504, 414, 34);
    ctx.clip();
    const sky = ctx.createLinearGradient(0, 170, 0, 584);
    sky.addColorStop(0, P.skyTop);
    sky.addColorStop(1, P.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(1158, 170, 504, 414);
    paintGlow(ctx, { x: 1570, y: 260, r: 150, color: P.sunGlow, alpha: 0.9 });
    ctx.fillStyle = P.sun;
    ctx.beginPath();
    ctx.arc(1570, 260, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.cloud;
    for (const [x, y, r] of [[1260, 330, 40], [1310, 306, 54], [1368, 332, 40], [1312, 342, 38]] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = P.farHill;
    ctx.beginPath();
    ctx.ellipse(1300, 600, 300, 130, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.hill;
    ctx.beginPath();
    ctx.ellipse(1600, 620, 320, 120, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = P.cream;
    ctx.fillRect(1398, 170, 24, 414);
    ctx.fillRect(1158, 366, 504, 24);
    roundRect(ctx, 1100, 596, 620, 34, 17, lighter(P.cream, 0.3));
    roundRect(ctx, 1100, 622, 620, 10, 5, darker(P.wall, 0.1));

    // A patch of sunlight on the floor.
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = P.sunGlow;
    ctx.beginPath();
    ctx.moveTo(1200, FLOOR + 8);
    ctx.lineTo(1640, FLOOR + 8);
    ctx.lineTo(1880, HEIGHT);
    ctx.lineTo(1080, HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // The cat's cushion, with its tinted shadow.
    ctx.save();
    ctx.globalAlpha = SHADOW_ALPHA;
    ctx.fillStyle = P.shadow;
    ctx.beginPath();
    ctx.ellipse(CAT_X, FLOOR + 30, 340, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    roundRect(ctx, CAT_X - 320, FLOOR - 40, 640, 76, 38, darker(P.lilac, 0.12));
    roundRect(ctx, CAT_X - 310, FLOOR - 50, 620, 66, 33, P.lilac);
    roundRect(ctx, CAT_X - 270, FLOOR - 44, 540, 14, 7, lighter(P.lilac, 0.35));
  },
};

export class SleepingCat extends Phaser.Scene {
  cat!: Cat;
  toys: Phaser.Physics.Matter.Image[] = [];
  /** How many pieces of food the cat ate since entering the scene. */
  eaten = 0;
  /** What the voice does, shown by Tato himself (D-57). Public so a test can read it. */
  show!: VoiceShow;
  /** The room as its features see it, and the features (public for the tests). */
  room!: Room;
  features: Record<string, Feature> = {};
  /** Everything that happened in the room since entering, in order (for the tests). */
  happened: Did[] = [];
  private order: Feature[] = [];
  private holder: string | null = null;
  private listeners = new Set<(what: Did) => void>();
  /** The feature that took each finger, by pointer id. */
  private takers = new Map<number, Feature>();

  private night!: Phaser.GameObjects.Rectangle;
  private catBody!: Body;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private lastActivity = 0;
  private lastThud = 0;
  private nextSnore = 0;
  private snoreIn = true;
  private draggingCat = false;
  private touchStart = new Phaser.Math.Vector2();
  private unsubscribers: Array<() => void> = [];

  constructor() {
    super({ key: 'SleepingCat', physics: { default: 'matter', matter: { gravity: { x: 0, y: 1.7 } } } });
  }

  create(): void {
    mountCommon(this);
    this.toys = [];
    this.eaten = 0;
    this.draggingCat = false;
    this.drawRoom();

    this.cat = new Cat(this, CAT_X, FLOOR - 18).setDepth(10).setScale(1.15);
    this.cat.onTakeoff = () => {
      sounds.takeoff();
      this.shakeToys(0.5);
    };
    this.cat.onLand = (force) => {
      if (force < 0.15) return;
      sounds.thud(force);
      vibrate(20 + force * 40);
      this.shakeToys(force);
      this.cameras.main.shake(120, 0.004 * force);
    };
    this.cat.onRelease = (amount) => {
      if (amount > 0.25) {
        sounds.boing();
        vibrate(25);
      }
    };

    // The cat is an obstacle for the toys: they bounce off it and wake it up.
    this.catBody = this.matter.add.rectangle(CAT_X, FLOOR - 170, 300, 320, { isStatic: true, chamfer: { radius: 120 } });

    this.sparks = this.add
      .particles(0, 0, 'spark-star', {
        speed: { min: 250, max: 620 },
        angle: { min: 200, max: 340 },
        gravityY: 900,
        lifespan: 900,
        scale: { start: 1, end: 0.2 },
        rotate: { min: 0, max: 360 },
        emitting: false,
      })
      .setDepth(30);

    this.night = this.add
      .rectangle(CENTER_X, HEIGHT / 2, WIDTH + OVERSCAN * 2, HEIGHT + OVERSCAN * 2, COLOR.nightSky, 0.36)
      .setDepth(20);

    this.placeWalls();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.placeWalls, this);
    this.matter.add.mouseSpring({ stiffness: 0.25, damping: 0.3 });

    this.buildRoom();

    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    this.matter.world.on('collisionstart', this.onCollision, this);

    this.unsubscribers = [
      voice.on('voiceStart', () => {
        this.onVoiceStart();
        this.order.forEach((f) => f.voice?.(true));
      }),
      voice.on('voiceEnd', (v) => {
        this.order.forEach((f) => f.voice?.(false));
        this.cat.talk(false);
        if (this.cat.state === 'awake') this.cat.mouth(sounds.echo(v));
      }),
    ];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribers.forEach((off) => off());
      this.order.forEach((f) => f.destroy?.());
      this.scale.off(Phaser.Scale.Events.RESIZE, this.placeWalls, this);
    });

    this.lastActivity = this.time.now;
    this.nextSnore = this.time.now + 600;

    this.show = new VoiceShow(this, {
      game: 'SleepingCat',
      calm: () => this.restful(),
      mouth: () => this.singingMouth(),
      effectAt: () => this.singingMouth(),
      demo: () => this.showDemo(),
      demoEnd: () => this.showDemoEnd(),
      waves: SHOW_WAVES,
    });
  }

  // --- Showing what the voice does -----------------------------------------------

  /** A restful moment: nobody is dragging the cat, nothing was touched for a while, the cat is on the floor. */
  private restful(): boolean {
    return !this.draggingCat && !this.occupied() && this.cat.altitude < 5 && this.time.now - this.lastActivity > QUIET_BEFORE_SHOW;
  }

  /** Where the cat's mouth is now (asleep, its head hangs a little lower). */
  private singingMouth(): Phaser.Math.Vector2 {
    const drop = this.cat.state === 'asleep' ? 26 : 0;
    return this.cat.headPosition.add(new Phaser.Math.Vector2(0, (100 + drop) * this.cat.scaleY));
  }

  /**
   * Awake, Tato does what the voice does: he talks and flies. Asleep, he sings in his sleep and
   * stirs for a moment, but does not wake up: waking up is the child's to cause. Nothing else changes.
   */
  private showDemo(): void {
    this.singMore();
    if (this.cat.state === 'awake') {
      this.cat.talk(true);
      return;
    }
    const scaleY = this.cat.scaleY;
    this.tweens.add({
      targets: this.cat,
      scaleY: scaleY * 1.07,
      angle: 2.5,
      duration: 280,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.inOut',
      onComplete: () => this.cat.setScale(this.cat.scaleX, scaleY).setAngle(0),
    });
  }

  /** More waves while the song lasts: he rises into the air, and the waves keep leaving his mouth. */
  private singMore(): void {
    for (const ms of [380, 760]) {
      this.time.delayedCall(ms, () => {
        if (!this.show.pretending) return;
        const at = this.singingMouth();
        voiceWaves(this, at.x, at.y, SHOW_WAVES);
      });
    }
  }

  private showDemoEnd(): void {
    // A real voice that started in the meantime is not cut short.
    if (!voice.speaking) this.cat.talk(false);
  }

  // --- The room and its features ----------------------------------------------

  /** Builds what the features see of the room, and the features, in the order they are asked about a touch. */
  private buildRoom(): void {
    this.holder = null;
    this.happened = [];
    this.listeners.clear();
    this.takers.clear();
    const scene = this;
    this.room = {
      scene,
      cat: this.cat,
      state: { sleepy: false, dirty: false, music: false, dark: false },
      awake: () => this.cat.state === 'awake',
      hold: (name) => {
        if (this.holder !== null && this.holder !== name) return false;
        if (this.draggingCat) {
          this.draggingCat = false;
          this.cat.release();
        }
        this.holder = name;
        return true;
      },
      release: (name) => {
        if (this.holder === name) this.holder = null;
      },
      get holder() {
        return scene.holder;
      },
      touched: () => {
        this.lastActivity = this.time.now;
      },
      toys: () => this.toys,
      spawnToy: (kind, x, y, vx = 0, vy = 0) => this.spawnToy(x, y, vx, vy, kind),
      takeToy: (toy) => {
        this.toys = this.toys.filter((t) => t !== toy);
        if (toy.body) this.matter.world.remove(toy.body as Body);
      },
      head: () => this.cat.headPosition,
      mouth: () => this.mouthPosition,
      sparkle: (x, y, count = 10) => {
        this.sparks.explode(count, x, y);
      },
      wakeUp: () => this.wakeUp(),
      fallAsleep: () => this.fallAsleep(),
      dim: (alpha, ms) => {
        this.tweens.killTweensOf(this.night);
        this.tweens.add({ targets: this.night, alpha, duration: ms });
      },
      did: (what) => {
        this.happened.push(what);
        this.lastActivity = this.time.now;
        [...this.listeners].forEach((listener) => listener(what));
      },
      on: (listener) => {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
      },
    };
    this.features = {
      bath: createBath(this.room),
      tickles: createTickles(this.room),
      party: createParty(this.room),
      bedtime: createBedtime(this.room),
      toys: createToys(this.room),
      wishes: createWishes(this.room),
    };
    this.order = Object.values(this.features);
  }

  /** Tato is held by a feature, or one of them is in the middle of something. */
  private occupied(): boolean {
    return this.holder !== null || this.order.some((f) => f.busy?.() === true);
  }


  private drawRoom(): void {
    paintedBackground(this, ROOM);
    this.add.image(BASKET_X, FLOOR - 100, 'basket').setDepth(12).setName('basket');
    this.add.image(PLATE_X, FLOOR - 52, 'food-plate').setDepth(12).setName('food-plate');
  }

  private placeWalls(): void {
    const { width } = this.scale.gameSize;
    const left = -(width - WIDTH) / 2;
    this.matter.world.setBounds(left, -2400, width, FLOOR + 2400, 200);
  }

  // --- Touches ---------------------------------------------------------------

  private overCat(x: number, y: number): boolean {
    const head = this.cat.headPosition;
    const onHead = Phaser.Math.Distance.Between(x, y, head.x, head.y) < 210;
    const onBody = Math.abs(x - this.cat.x) < 210 && y > head.y && y < FLOOR + 20 - this.cat.altitude;
    return onHead || onBody;
  }

  private overBasket(x: number, y: number): boolean {
    return Math.abs(x - BASKET_X) < 200 && y > FLOOR - 260;
  }

  private overPlate(x: number, y: number): boolean {
    return Math.abs(x - PLATE_X) < 170 && y > FLOOR - 190;
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    const { worldX: x, worldY: y } = pointer;
    if (HOME_BUTTON_ZONE.contains(x, y) || CLOCK_ZONE.contains(x, y)) return;
    this.lastActivity = this.time.now;
    this.touchStart.set(x, y);

    const taker = this.order.find((f) => f.down?.(x, y, pointer) === true);
    if (taker) {
      this.takers.set(pointer.id, taker);
      return;
    }
    // While a feature has Tato, he is not stretched nor woken by a touch.
    if (this.holder !== null && this.overCat(x, y)) return;

    if (this.overCat(x, y)) {
      if (this.cat.state === 'asleep') {
        this.wakeUp();
      } else {
        this.draggingCat = true;
      }
      return;
    }
    if (this.overBasket(x, y)) {
      this.spawnToy(BASKET_X + Phaser.Math.Between(-60, 60), FLOOR - 230, Phaser.Math.Between(-9, 3), -Phaser.Math.Between(22, 30));
      return;
    }
    if (this.overPlate(x, y)) {
      // The plate gives one piece of food, which hops out towards the cat's side.
      sounds.pop();
      this.spawnToy(PLATE_X + Phaser.Math.Between(-30, 30), FLOOR - 210, -Phaser.Math.Between(2, 6), -Phaser.Math.Between(12, 16), Phaser.Utils.Array.GetRandom(FOODS));
      return;
    }
    const onToy = this.matter.intersectPoint(x, y).some((b) => b !== this.catBody && !(b as Body).isStatic);
    if (!onToy && y < FLOOR - 60) this.spawnToy(x, y, 0, 0);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const taker = this.takers.get(pointer.id);
    if (taker) {
      this.lastActivity = this.time.now;
      taker.move?.(pointer.worldX, pointer.worldY, pointer);
      return;
    }
    if (!this.draggingCat || !pointer.isDown) return;
    this.lastActivity = this.time.now;
    if (Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, this.touchStart.x, this.touchStart.y) > 24) {
      this.cat.stretchTowards(pointer.worldX, pointer.worldY);
    }
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    const taker = this.takers.get(pointer.id);
    if (taker) {
      this.takers.delete(pointer.id);
      taker.up?.(pointer.worldX, pointer.worldY, pointer);
      return;
    }
    if (!this.draggingCat) return;
    this.draggingCat = false;
    const moved = Phaser.Math.Distance.Between(pointer.worldX, pointer.worldY, this.touchStart.x, this.touchStart.y);
    if (moved > 24) {
      this.cat.release();
    } else if (!this.order.some((f) => f.tapCat?.(pointer.worldX, pointer.worldY) === true)) {
      this.cat.pet();
      sounds.meow();
      vibrate(20);
      this.room.did('petted');
    }
  }

  // --- The cat ---------------------------------------------------------------

  /** Deep in the night's sleep: the dream is not to be broken by a noise or a bump. */
  private deepAsleep(): boolean {
    return this.order.some((f) => f.deepSleep?.() === true);
  }

  private wakeUp(): void {
    if (this.cat.state === 'awake') return;
    this.cat.wakeUp();
    sounds.surprise();
    vibrate([30, 40, 30]);
    const head = this.cat.headPosition;
    this.sparks.explode(14, head.x, head.y - 60);
    if (!this.room.state.dark) this.room.dim(0, 350);
    this.lastActivity = this.time.now;
    this.room.did('woke');
  }

  private fallAsleep(): void {
    this.cat.sleep();
    sounds.yawn();
    this.room.dim(1, 1600);
    this.room.did('napped');
    this.nextSnore = this.time.now + 1800;
    this.snoreIn = true;
  }

  private onVoiceStart(): void {
    this.lastActivity = this.time.now;
    if (this.cat.state === 'asleep') {
      if (!this.deepAsleep()) this.wakeUp();
    } else {
      this.cat.talk(true);
    }
  }

  private snore(): void {
    sounds.snore(this.snoreIn);
    if (this.snoreIn) {
      const head = this.cat.headPosition;
      const z = this.add.image(head.x + 150, head.y - 120, 'sleep-z').setDepth(25).setScale(0.5).setAlpha(0);
      this.tweens.add({
        targets: z,
        x: z.x + 130,
        y: z.y - 260,
        scale: 1.3,
        alpha: { from: 1, to: 0 },
        angle: 20,
        duration: 2600,
        ease: 'Sine.out',
        onComplete: () => z.destroy(),
      });
    }
    this.snoreIn = !this.snoreIn;
    this.nextSnore = this.time.now + 1650;
  }

  // --- Toys ----------------------------------------------------------------

  private spawnToy(x: number, y: number, vx: number, vy: number, kind: Toy = Phaser.Utils.Array.GetRandom(TOYS)): Phaser.Physics.Matter.Image {
    const toy = this.matter.add.image(x, y, kind.key, undefined, {
      shape: kind.shape === 'circle' ? { type: 'circle', radius: kind.width / 2 - 4 } : { type: 'rectangle', width: kind.width - 8, height: kind.height - 8 },
      chamfer: kind.shape === 'box' ? { radius: 22 } : undefined,
      restitution: kind.bounce,
      friction: 0.6,
      frictionAir: 0.012,
      density: 0.0016,
    });
    toy.setData('food', kind.food === true);
    toy.setData('kind', kind.key.replace(/^(toy|food)-/, ''));
    toy.setDepth(11).setVelocity(vx, vy).setAngularVelocity(Phaser.Math.FloatBetween(-0.08, 0.08));
    toy.setScale(0.2);
    this.tweens.add({ targets: toy, scale: 1, duration: 220, ease: 'Back.out' });
    this.toys.push(toy);
    sounds.pop();
    vibrate(15);

    if (this.toys.length > MAX_TOYS) {
      const oldest = this.toys.shift()!;
      this.tweens.add({ targets: oldest, alpha: 0, scale: 0.2, duration: 250, onComplete: () => oldest.destroy() });
    }
    return toy;
  }

  /** The mouth of the cat, a little below the centre of its head. */
  private get mouthPosition(): Phaser.Math.Vector2 {
    return this.cat.headPosition.add(new Phaser.Math.Vector2(0, 60));
  }

  /** Awake, the cat eats the food that reaches its mouth (dropped on it, thrown or carried with the finger). */
  private eatWhatIsNear(): void {
    if (this.cat.state !== 'awake') return;
    const mouth = this.mouthPosition;
    const food = this.toys.find((t) => t.getData('food') && t.body && Phaser.Math.Distance.Between(t.x, t.y, mouth.x, mouth.y) < BITE_DISTANCE);
    if (food) this.eat(food);
  }

  private eat(food: Phaser.Physics.Matter.Image): void {
    this.toys = this.toys.filter((t) => t !== food);
    this.eaten++;
    this.room.did('fed');
    this.lastActivity = this.time.now;
    // The game names what the cat is eating: one word (D-38).
    const word = wordOfFood(food.texture.key);
    if (word) this.time.delayedCall(350, () => say(word));
    // Out of the physics world: it no longer falls nor can be grabbed.
    this.matter.world.remove(food.body as Body);
    food.setDepth(15);
    this.cat.mouth(900);
    vibrate([20, 60, 20]);
    for (let bite = 0; bite < 3; bite++) this.time.delayedCall(bite * 260, () => sounds.crumb(bite));
    const mouth = this.mouthPosition;
    this.tweens.add({
      targets: food,
      x: mouth.x,
      y: mouth.y,
      scale: 0,
      angle: food.angle + 90,
      duration: 780,
      ease: 'Cubic.in',
      onComplete: () => {
        food.destroy();
        if (this.cat.state !== 'awake') return;
        this.cat.pet();
        sounds.purr(1800);
        const head = this.cat.headPosition;
        this.sparks.explode(8, head.x, head.y - 60);
      },
    });
  }

  /** The cat's jump or landing makes everything bounce. */
  private shakeToys(force: number): void {
    for (const t of this.toys) {
      if (!t.body) continue;
      const near = Phaser.Math.Clamp(1 - Math.abs(t.x - this.cat.x) / 1500, 0.25, 1);
      t.setVelocity(t.getVelocity().x + Phaser.Math.FloatBetween(-5, 5) * force, -(10 + 16 * force) * near);
      t.setAngularVelocity(Phaser.Math.FloatBetween(-0.2, 0.2) * force);
    }
  }

  private onCollision(event: Phaser.Physics.Matter.Events.CollisionStartEvent): void {
    let strongest = 0;
    let hitCat = false;
    const onCat: Body[] = [];
    for (const pair of event.pairs) {
      const a = pair.bodyA as Body;
      const b = pair.bodyB as Body;
      const speed = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      strongest = Math.max(strongest, speed);
      if (a === this.catBody || b === this.catBody) {
        onCat.push(a === this.catBody ? b : a);
        if (speed > 4) hitCat = true;
      }
    }
    if (strongest > 5 && this.time.now - this.lastThud > 90) {
      this.lastThud = this.time.now;
      const force = Phaser.Math.Clamp(strongest / 30, 0.1, 1);
      sounds.thud(force);
      if (force > 0.4) vibrate(15);
    }
    if (hitCat && this.cat.state === 'asleep') {
      if (!this.deepAsleep()) this.wakeUp();
    }
    else if (this.cat.state === 'awake' && this.holder === null) {
      for (const body of onCat) {
        const toy = this.toys.find((t) => t.body === body);
        if (toy && !toy.getData('food')) this.order.some((f) => f.toyHitCat?.(toy) === true);
      }
    }
  }

  // --- Every frame -----------------------------------------------------------

  update(_time: number, delta: number): void {
    this.cat.tick(delta);
    this.matter.body.setPosition(this.catBody, { x: CAT_X, y: FLOOR - 170 - this.cat.altitude }, false);

    this.order.forEach((f) => f.update?.(delta));
    this.eatWhatIsNear();
    if (this.cat.state === 'asleep') {
      if (this.time.now >= this.nextSnore) this.snore();
    } else if (!voice.speaking && !this.show.pretending && !this.draggingCat && !this.occupied() && this.time.now - this.lastActivity > MS_TO_FALL_ASLEEP) {
      this.fallAsleep();
    }
  }
}
