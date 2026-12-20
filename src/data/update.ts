// New versions of the game. The installed app keeps a copy of itself (a service
// worker) and downloads a new version in the background. The owner must be able
// to ship fixes without anybody pressing "update", and the child must never see
// the game reload under his finger. So: a new version waits, and it is applied
// only where nothing is being played (the play button's screen, see Boot) or
// when an adult asks for it in the panel. Nothing is ever asked on the child's screens.

import { registerSW } from 'virtual:pwa-register';

/** How often an open game looks for a new version. */
const CHECK_EVERY_MS = 60 * 60 * 1000;

export type CheckResult = 'updating' | 'current' | 'offline';

let registration: ServiceWorkerRegistration | undefined;
let activate: ((reload?: boolean) => Promise<void>) | undefined;
let lastCheck = 0;

export const updates = {
  /** A new version is downloaded and waiting to be applied. */
  ready: false,
  /** Called when a version becomes ready (the play screen listens). */
  onReady: null as (() => void) | null,

  /** Version and build day, for the adults' panel. */
  get label(): string {
    return `${__APP_VERSION__} · ${__BUILD_DAY__}`;
  },

  /** Starts watching for versions. Call once, early. */
  watch(): void {
    if (!('serviceWorker' in navigator)) return;
    activate = registerSW({
      immediate: true,
      onNeedRefresh: () => {
        updates.ready = true;
        updates.onReady?.();
      },
      onRegisteredSW: (_url, r) => {
        registration = r;
        void updates.look();
      },
    });
    // Coming back to the app (the tablet was asleep, another app was open) is a good moment to look.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && Date.now() - lastCheck > 5 * 60 * 1000) void updates.look();
    });
    setInterval(() => void updates.look(), CHECK_EVERY_MS);
  },

  /** Asks the server whether there is a new version. False if it could not ask. */
  async look(): Promise<boolean> {
    if (!registration || !navigator.onLine) return false;
    lastCheck = Date.now();
    try {
      await registration.update();
      return true;
    } catch {
      return false;
    }
  },

  /** Applies the waiting version: the page reloads into it. Does nothing if none waits. */
  apply(): boolean {
    if (!updates.ready) return false;
    updates.ready = false;
    // The waiting version takes over and the page loads again into it. A page opened before any
    // version was installed is not told when that happens, so it also reloads by itself.
    let reloaded = false;
    const reload = (): void => {
      if (reloaded) return;
      reloaded = true;
      updates.reload();
    };
    const waiting = registration?.waiting;
    waiting?.addEventListener('statechange', () => waiting.state === 'activated' && reload());
    navigator.serviceWorker?.addEventListener('controllerchange', reload);
    setTimeout(reload, 4000);
    if (activate) void activate(true);
    else reload();
    return true;
  },

  /** For the panel's button: looks, and applies what it finds. */
  async checkNow(): Promise<CheckResult> {
    if (updates.apply()) return 'updating';
    if (!(await updates.look())) return registration ? 'offline' : 'current';
    // A found version takes a moment to download and wait.
    const until = Date.now() + 8000;
    while (Date.now() < until) {
      if (updates.apply()) return 'updating';
      if (!registration?.installing && !registration?.waiting) break;
      await new Promise((r) => setTimeout(r, 300));
    }
    return updates.apply() ? 'updating' : 'current';
  },

  /** Replaceable in tests. */
  reload: (): void => location.reload(),
};
