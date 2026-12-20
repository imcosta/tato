// The list logic of the "Puertas" screen and of the house's gifts (D-39), as
// pure functions with no Phaser: which doors are enabled and in which order,
// which of them are still wrapped, and how much each one was played.
//
// `doors` is the settings list (mini-game keys, in hallway order); `known` is
// the list of keys of the registry. Keys that are not in `known` are ignored:
// they come out of every list this file returns.

import type { SessionRecord } from '../data/log';
import { t } from '../i18n';

/** The doors of a list that exist in the registry, once each, in order. */
export function knownDoors(doors: readonly string[], known: readonly string[]): string[] {
  return doors.filter((key, i) => known.includes(key) && doors.indexOf(key) === i);
}

/** Enables a door: it goes at the END and the others do not move. Unknown or already enabled: nothing changes. */
export function enableDoor(doors: readonly string[], key: string, known: readonly string[]): string[] {
  const current = knownDoors(doors, known);
  return known.includes(key) && !current.includes(key) ? [...current, key] : current;
}

/** Whether a door can be hidden: it is enabled and it is not the last one. */
export function canDisable(doors: readonly string[], key: string, known: readonly string[]): boolean {
  const current = knownDoors(doors, known);
  return current.includes(key) && current.length > 1;
}

/** Hides a door. The last enabled door cannot be hidden: the list stays as it was. */
export function disableDoor(doors: readonly string[], key: string, known: readonly string[]): string[] {
  const current = knownDoors(doors, known);
  return canDisable(current, key, known) ? current.filter((k) => k !== key) : current;
}

/** Moves an enabled door one place towards the start (-1) or the end (1), swapping with its neighbour. At the ends nothing changes. */
export function moveDoor(doors: readonly string[], key: string, step: -1 | 1, known: readonly string[]): string[] {
  const current = knownDoors(doors, known);
  const from = current.indexOf(key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= current.length) return current;
  [current[from], current[to]] = [current[to]!, current[from]!];
  return current;
}

export interface DoorRow {
  key: string;
  enabled: boolean;
}

/** The rows of the screen: enabled doors first, in hallway order, then the hidden ones in registry order. */
export function doorRows(doors: readonly string[], known: readonly string[]): DoorRow[] {
  const enabled = knownDoors(doors, known);
  return [
    ...enabled.map((key) => ({ key, enabled: true })),
    ...known.filter((key) => !enabled.includes(key)).map((key) => ({ key, enabled: false })),
  ];
}

/** The enabled doors the child has not unwrapped yet, in hallway order: they show as gifts. */
export function wrappedDoors(doors: readonly string[], opened: readonly string[], known?: readonly string[]): string[] {
  const enabled = known ? knownDoors(doors, known) : [...new Set(doors)];
  return enabled.filter((key) => !opened.includes(key));
}

/** The opened list with a door added (once). */
export function openDoor(opened: readonly string[], key: string): string[] {
  return opened.includes(key) ? [...opened] : [...opened, key];
}

export interface DoorUsage {
  /** Total play time at the door, in ms, across the stored sessions. */
  ms: number;
  /** Total vocalizations at the door. */
  vocalizations: number;
}

/** How much a door was played, added up over the stored sessions. */
export function doorUsage(log: readonly SessionRecord[], key: string): DoorUsage {
  let ms = 0;
  let vocalizations = 0;
  for (const session of log) {
    const door = session.doors?.[key];
    if (!door) continue;
    ms += Number(door.ms) || 0;
    vocalizations += Number(door.vocalizations) || 0;
  }
  return { ms, vocalizations };
}

/** The usage as the adult reads it, in the current language: "34 min · voz 12", or "sin jugar". */
export function usageText(usage: DoorUsage): string {
  if (usage.ms <= 0 && usage.vocalizations <= 0) return t('doors.unplayed');
  const minutes = usage.ms <= 0 ? 0 : Math.max(1, Math.round(usage.ms / 60000));
  return t('doors.usage', { minutes, voice: usage.vocalizations });
}
