// Session log: how long the child played and how many times the voice was
// used at each door. It is stored only on the device (D-17, D-18).

import { t } from '../i18n';

export interface SessionRecord {
  /** Start date and time, in ISO format. */
  start: string;
  durationMs: number;
  vocalizations: number;
  /** For each scene: time played and vocalizations. */
  doors: Record<string, DoorRecord>;
}

/** What happened behind one door in a session. The last three are missing in records older than them. */
export interface DoorRecord {
  ms: number;
  vocalizations: number;
  /** Times the door was entered. */
  visits?: number;
  /** Rounds finished (a prize was given). */
  rounds?: number;
  /** Slips: a fall, a popped balloon, a wrong pair. */
  slips?: number;
}

const KEY = 'cat.log';
const MAXIMUM = 200;

export function readLog(): SessionRecord[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as SessionRecord[];
  } catch {
    return [];
  }
}

export function recordSession(record: SessionRecord): void {
  const all = [...readLog(), record].slice(-MAXIMUM);
  localStorage.setItem(KEY, JSON.stringify(all));
}

/** What happened behind each door over some sessions, added up. */
export function doorTotals(records: SessionRecord[]): Record<string, Required<DoorRecord>> {
  const totals: Record<string, Required<DoorRecord>> = {};
  for (const s of records) {
    for (const [door, d] of Object.entries(s.doors)) {
      const t = (totals[door] ??= { ms: 0, vocalizations: 0, visits: 0, rounds: 0, slips: 0 });
      t.ms += d.ms;
      t.vocalizations += d.vocalizations;
      t.visits += d.visits ?? 0;
      t.rounds += d.rounds ?? 0;
      t.slips += d.slips ?? 0;
    }
  }
  return totals;
}

/** The sessions of the last `days` days. */
export function recent(records: SessionRecord[], days: number, now = Date.now()): SessionRecord[] {
  return records.filter((s) => now - Date.parse(s.start) <= days * 86_400_000);
}

/**
 * Plain-text summary, to copy and share with a professional. Its header and
 * wording follow the language of the game because it is meant for people to read.
 */
export function logSummary(records: SessionRecord[] = readLog()): string {
  const lines = [t('log.header')];
  for (const s of records) {
    const detail = Object.entries(s.doors)
      .map(([door, d]) =>
        t('log.detail', { door, seconds: Math.round(d.ms / 1000), voice: d.vocalizations, visits: d.visits ?? '?', rounds: d.rounds ?? '?', slips: d.slips ?? '?' }),
      )
      .join(' | ');
    lines.push(`${s.start.slice(0, 16).replace('T', ' ')};${(s.durationMs / 60000).toFixed(1)};${s.vocalizations};${detail}`);
  }
  return lines.join('\n');
}
