import * as Phaser from 'phaser';
import { voice } from './audio/voice';
import { readSettings } from './data/settings';
import { Boot } from './game/Boot';
import { House } from './game/House';
import { Farewell } from './game/Farewell';
import { Diagnostics } from './game/Diagnostics';
import { MINIGAMES } from './game/minigames';
import { session } from './game/session';
import { Passcode } from './panel/Passcode';
import { Panel } from './panel/Panel';
import { Doors } from './panel/Doors';
import { Drawings } from './panel/Drawings';
import { Welcome } from './panel/Welcome';
import { Records } from './panel/Records';
import { watchInstall } from './data/install';
import { updates } from './data/update';
import { HEIGHT, WIDTH } from './game/screen';
import { applyLanguage } from './i18n';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#bfe3f5',
  scale: {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WIDTH,
    height: HEIGHT,
  },
  input: { activePointers: 4 },
  // The fixed scenes and every mini game of the registry (src/game/minigames.ts).
  scene: [Boot, House, ...MINIGAMES.map((g) => g.scene), Farewell, Passcode, Panel, Doors, Drawings, Records, Welcome, Diagnostics],
});

// For the automated tests and for debugging from the console.
declare global {
  interface Window {
    __game: { game: Phaser.Game; voice: typeof voice; session: typeof session; updates: typeof updates };
  }
}
// The page itself (its `lang`) says which language the game speaks.
applyLanguage();
voice.detector.sensitivity = readSettings().sensitivity;
watchInstall();
updates.watch();
window.__game = { game, voice, session, updates };
