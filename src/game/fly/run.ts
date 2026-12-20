// The rules of one flight through a level, with no drawing: where Tato is,
// what he touched, what he collected, where the checkpoint is. The scene
// (src/game/Fly.ts) only draws it and plays sounds for the events it leaves;
// the tests play it with a simulated child (tests/fly.test.ts).

import {
  COLLECT_RADIUS,
  GOAL_SECONDS,
  GOAL_SLOW_SECONDS,
  GOAL_SPOTS,
  PUSH_BACK,
  REWIND_LEAD,
  RESTART_SAFE_SECONDS,
  SAFE_SECONDS,
  SWIRL_SECONDS,
  START_Y,
  BUMP_HOP,
  TATO_X,
  VOICE_FLAP,
  bounceOffCeiling,
  bounceOffGround,
  bumpOutcome,
  findHit,
  windAt,
  type HazardKind,
  flap,
  groundOutcome,
  newBody,
  stepBody,
  type Body,
  type BumpOutcome,
  type Item,
  type Level,
} from '../../content/fly';
import type { Setbacks } from '../../data/settings';

export type FlyPhase = 'ready' | 'fly' | 'swirl' | 'goal' | 'won';

export type FlyEvent =
  | { type: 'start' }
  | { type: 'flap'; by: 'tap' | 'voice' }
  | { type: 'bump'; outcome: BumpOutcome; what: 'gate' | 'hazard' | 'ground' }
  | { type: 'ground' }
  | { type: 'ceiling' }
  | { type: 'collect'; item: Item }
  | { type: 'pop'; index: number; kind: HazardKind }
  | { type: 'checkpoint'; index: number }
  | { type: 'swirl' }
  | { type: 'respawn' }
  | { type: 'goal' }
  | { type: 'won' };

/** Seconds of the physics in one step, so a slow frame does not skip through anything. */
const STEP = 1 / 60;

const ease = (t: number): number => t * t * (3 - 2 * t);

export class Run {
  phase: FlyPhase = 'ready';
  /** How far the world has scrolled, px. */
  distance = 0;
  /** Seconds the moving things have moved (it only runs while Tato flies). */
  clock = 0;
  body: Body = newBody();
  /** Bumps since the last checkpoint, and in all. */
  bumps = 0;
  totalBumps = 0;
  /** Times Tato was sent back to a checkpoint (or the start). */
  rewinds = 0;
  /** Flaps the child made with the finger and with the voice. */
  taps = 0;
  voiceFlaps = 0;
  /** Index of the last checkpoint passed, -1 before the first. */
  checkpoint = -1;
  collected = new Set<number>();
  /** The birds and balloons the child touched away: they do not come back. */
  gone = new Set<number>();
  stars = 0;
  fish = 0;
  events: FlyEvent[] = [];
  private immuneUntil = 0;
  private swirl: { t: number; from: number; to: number; y0: number; y1: number; ox0: number } | null = null;
  private goal: { t: number; from: number; y0: number; ox0: number } | null = null;
  private leftover = 0;

  constructor(
    readonly level: Level,
    readonly setbacks: Setbacks,
  ) {}

  /** Tato is safe for a moment after a bump (the scene makes him blink). */
  get immune(): boolean {
    return this.clock < this.immuneUntil;
  }

  /** Where Tato is on the screen, x. */
  get tatoX(): number {
    return TATO_X + this.body.ox;
  }

  /** A flap: the first one after a wait sets the world going. */
  tap(strength = 1, by: 'tap' | 'voice' = 'tap'): void {
    if (this.phase === 'ready') {
      this.phase = 'fly';
      this.immuneUntil = Math.max(this.immuneUntil, this.clock + (this.rewinds > 0 ? RESTART_SAFE_SECONDS : 0));
      this.events.push({ type: 'start' });
    }
    if (this.phase !== 'fly') return;
    flap(this.body, strength);
    if (by === 'tap') this.taps++;
    else this.voiceFlaps++;
    this.events.push({ type: 'flap', by });
  }

  /**
   * A short burst of voice: a flap. It starts a level like a tap, but after Tato was
   * sent back he waits for a finger: a noise in the room must not set him off again.
   */
  voiceBurst(): void {
    if (this.phase === 'ready' && this.rewinds > 0) return;
    this.tap(VOICE_FLAP, 'voice');
  }

  /** The child touched a bird or a balloon: it goes away. */
  pop(index: number): void {
    const h = this.level.hazards[index];
    if (!h || this.gone.has(index)) return;
    this.gone.add(index);
    this.events.push({ type: 'pop', index, kind: h.kind });
  }

  /** Moves the whole flight `dt` seconds; `lift` is the voice holding Tato up. */
  step(dt: number, lift: boolean): void {
    this.leftover += Math.min(dt, 0.25);
    while (this.leftover >= STEP) {
      this.leftover -= STEP;
      this.stepOnce(STEP, lift);
    }
  }

  private stepOnce(h: number, lift: boolean): void {
    switch (this.phase) {
      case 'fly':
        this.fly(h, lift);
        break;
      case 'swirl':
        this.swirling(h);
        break;
      case 'goal':
        this.arriving(h);
        break;
      default:
        break;
    }
  }

  private fly(h: number, lift: boolean): void {
    const { level } = this;
    this.clock += h;
    this.distance += level.speed * h;
    this.body.vy += windAt(level, this.distance + this.tatoX) * h;
    const contact = stepBody(this.body, h, lift);
    if (contact === 'ceiling') {
      bounceOffCeiling(this.body);
      this.events.push({ type: 'ceiling' });
    } else if (contact === 'ground') {
      if (groundOutcome(this.setbacks) === 'bump' && !this.immune) {
        this.bump('ground');
      } else {
        bounceOffGround(this.body);
        this.events.push({ type: 'ground' });
      }
    }
    if (this.phase !== 'fly') return;

    const wx = this.distance + this.tatoX;
    for (const item of level.items) {
      if (item.x < wx - 200) continue;
      if (item.x > wx + 200) break;
      if (this.collected.has(item.id)) continue;
      if (Math.hypot(item.x - wx, item.y - this.body.y) > COLLECT_RADIUS) continue;
      this.collected.add(item.id);
      if (item.kind === 'star') this.stars++;
      else this.fish++;
      this.events.push({ type: 'collect', item });
    }

    for (let k = this.checkpoint + 1; k < level.checkpoints.length; k++) {
      if (wx < level.checkpoints[k]!.x) break;
      this.checkpoint = k;
      this.bumps = 0;
      this.events.push({ type: 'checkpoint', index: k });
    }

    if (!this.immune) {
      const hit = findHit(level, this.distance, this.clock, this.tatoX, this.body.y, this.gone);
      if (hit) this.bump(hit.what);
    }

    if (this.phase === 'fly' && this.distance >= level.stopDistance - (level.speed * GOAL_SLOW_SECONDS) / 2) {
      this.phase = 'goal';
      this.goal = { t: 0, from: this.distance, y0: this.body.y, ox0: this.body.ox };
      this.events.push({ type: 'goal' });
    }
  }

  private bump(what: 'gate' | 'hazard' | 'ground'): void {
    this.totalBumps++;
    this.bumps++;
    const outcome = bumpOutcome(this.setbacks, this.bumps);
    this.immuneUntil = this.clock + SAFE_SECONDS[this.setbacks];
    this.events.push({ type: 'bump', outcome, what });
    if (outcome === 'spin') {
      this.body.ox = -PUSH_BACK;
      this.body.vy = -BUMP_HOP;
    } else if (outcome === 'rewind') {
      this.startSwirl();
    }
  }

  /** Back to the last checkpoint passed (or the start): a short swirl, nothing collected is lost. */
  private startSwirl(): void {
    const cp = this.checkpoint >= 0 ? this.level.checkpoints[this.checkpoint]! : null;
    const to = cp ? Math.max(0, cp.x - TATO_X - REWIND_LEAD) : 0;
    this.phase = 'swirl';
    this.rewinds++;
    this.swirl = { t: 0, from: this.distance, to, y0: this.body.y, y1: cp ? cp.y : START_Y, ox0: this.body.ox };
    this.events.push({ type: 'swirl' });
  }

  private swirling(h: number): void {
    const s = this.swirl!;
    s.t += h;
    const k = ease(Math.min(1, s.t / SWIRL_SECONDS));
    this.distance = s.from + (s.to - s.from) * k;
    this.body.y = s.y0 + (s.y1 - s.y0) * k;
    this.body.ox = s.ox0 * (1 - k);
    this.body.vy = 0;
    if (s.t >= SWIRL_SECONDS) {
      this.swirl = null;
      this.phase = 'ready';
      this.bumps = 0;
      this.body.ox = 0;
      this.events.push({ type: 'respawn' });
    }
  }

  /** The goal takes the control: the world slows to a stop and Tato flies to the goal's spot. */
  private arriving(h: number): void {
    const g = this.goal!;
    g.t += h;
    this.clock += h;
    // The world slows down evenly to a stop (the speed it had to start with is not lost).
    const t = Math.min(g.t, GOAL_SLOW_SECONDS);
    const v = (2 * (this.level.stopDistance - g.from)) / GOAL_SLOW_SECONDS;
    this.distance = g.from + v * (t - (t * t) / (2 * GOAL_SLOW_SECONDS));
    const spot = GOAL_SPOTS[this.level.goal];
    const k = ease(Math.min(1, g.t / (GOAL_SECONDS * 0.8)));
    this.body.y = g.y0 + (spot.y - g.y0) * k;
    this.body.ox = g.ox0 + (spot.x - TATO_X - g.ox0) * k;
    this.body.vy = 0;
    if (g.t >= GOAL_SECONDS) {
      this.phase = 'won';
      this.events.push({ type: 'won' });
    }
  }

  /** The events since the last call. */
  drain(): FlyEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
