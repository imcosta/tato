// What the adults' screens call each game, and the one line that says what it is
// about. The texts live in src/i18n (keys 'game.<Key>' and 'about.<Key>'); a game
// without a text there shows its own key, so a new game never breaks a screen.

import { hasText, t } from '../i18n';

/** The on-screen name of a game of the registry (src/game/minigames.ts), in the current language. */
export function gameName(key: string): string {
  const text = `game.${key}`;
  return hasText(text) ? t(text) : key;
}

/** One line about a game, for the adult who has not seen it yet; empty if there is none. */
export function gameAbout(key: string): string {
  const text = `about.${key}`;
  return hasText(text) ? t(text) : '';
}
