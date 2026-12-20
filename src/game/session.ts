// The play session: it starts on entering the house and lasts as long as the
// adult chose. When it runs out, the game says goodbye (D-26).

import { voice } from '../audio/voice';
import { readSettings } from '../data/settings';
import { recordSession, type DoorRecord, type SessionRecord } from '../data/log';

class GameSession {
  active = false;
  /** It closed by itself when the app went to the background and must reopen on return. */
  paused = false;
  private startMs = 0;
  private durationMs = 0;
  private limitless = true;
  private record: SessionRecord | null = null;
  private door: string | null = null;
  private doorSinceMs = 0;
  private doorSinceVoice = 0;

  start(): void {
    if (this.active) return;
    this.active = true;
    this.paused = false;
    this.startMs = performance.now();
    this.durationMs = readSettings().minutes * 60_000;
    this.limitless = this.durationMs <= 0;
    this.record = { start: new Date().toISOString(), durationMs: 0, vocalizations: 0, doors: {} };
    this.door = null;
    voice.count = 0;
  }

  /** No time limit: no clock and no automatic farewell. */
  get unlimited(): boolean {
    return this.limitless;
  }

  /** From 1 (just started) to 0 (over). */
  get remaining(): number {
    if (!this.active || this.unlimited) return 1;
    return Math.max(0, 1 - (performance.now() - this.startMs) / this.durationMs);
  }

  get finished(): boolean {
    return this.active && this.remaining <= 0;
  }

  /** Notes which scene is showing, to know how much the voice is used in each one. */
  enter(scene: string): void {
    this.closeDoor();
    this.door = scene;
    const d = this.doorRecord(scene);
    if (d) d.visits = (d.visits ?? 0) + 1;
    this.doorSinceMs = performance.now();
    this.doorSinceVoice = voice.count;
  }

  private doorRecord(door: string): DoorRecord | null {
    if (!this.record) return null;
    return (this.record.doors[door] ??= { ms: 0, vocalizations: 0, visits: 0, rounds: 0, slips: 0 });
  }

  /** Notes a finished round or a slip in the game that is showing. */
  note(what: 'rounds' | 'slips'): void {
    const d = this.door ? this.doorRecord(this.door) : null;
    if (d) d[what] = (d[what] ?? 0) + 1;
  }

  private closeDoor(): void {
    if (!this.record || !this.door) return;
    const d = this.doorRecord(this.door)!;
    d.ms += performance.now() - this.doorSinceMs;
    d.vocalizations += voice.count - this.doorSinceVoice;
    this.door = null;
  }

  end(): void {
    if (!this.active || !this.record) return;
    this.closeDoor();
    this.record.durationMs = performance.now() - this.startMs;
    this.record.vocalizations = voice.count;
    recordSession(this.record);
    this.paused = document.hidden;
    this.active = false;
    this.record = null;
  }

  /** Tests only: leaves the session about to end. */
  shorten(msLeft: number): void {
    if (this.limitless) return;
    this.durationMs = performance.now() - this.startMs + msLeft;
  }
}

export const session = new GameSession();

// Without a time limit there is no farewell to close the session: it is
// recorded when the app goes to the background and a new one opens on return.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (session.active && session.unlimited) session.end();
  } else if (!session.active && session.paused) {
    session.start();
  }
});
