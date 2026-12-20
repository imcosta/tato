// Installing the game as an app (it is a PWA). Chrome on Android tells the
// page when it can be installed and lets a button show the system prompt;
// Safari on iPad/iPhone has no such thing: there the adult uses Share > Add to
// Home Screen, so the page can only say how.

interface InstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pending: InstallEvent | null = null;

/** Starts listening for the browser's offer to install. Call once, early. */
export function watchInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pending = event as InstallEvent;
  });
  window.addEventListener('appinstalled', () => (pending = null));
}

/** Already running as an installed app. */
export function installed(): boolean {
  return window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

/** The browser offered to install: a button can show its prompt. */
export const canPromptInstall = (): boolean => pending !== null;

/** An iPad or iPhone, where installing is done by hand from the Share menu. */
export function appleTouch(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Shows the system prompt. Resolves to whether the adult accepted. */
export async function promptInstall(): Promise<boolean> {
  if (!pending) return false;
  const event = pending;
  pending = null;
  await event.prompt();
  return (await event.userChoice).outcome === 'accepted';
}
