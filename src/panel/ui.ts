// Simple pieces for the adult screens (text is allowed here), in the painted
// look: rounded buttons with a border in their own darker tone and a tinted
// shadow, dark ink text on a cream background.

import * as Phaser from 'phaser';
import { COLOR, PALETTE as P, SHADOW_ALPHA, outlineOf, toNumber } from '../game/colors';

export const FONT = { fontFamily: 'system-ui, sans-serif', fontSize: '44px', color: P.ink } as const;

/** Fill of the buttons: a pale blue that keeps the ink text very legible. */
const BUTTON_FILL = P.blueLight;

/** The digit of a pressed key: the row of numbers or the numeric keypad (also with Num Lock off). Null for any other key. */
export function digitOf(event: KeyboardEvent): string | null {
  if (/^[0-9]$/.test(event.key)) return event.key;
  return /^Numpad[0-9]$/.test(event.code) ? event.code.slice(6) : null;
}

export function text(scene: Phaser.Scene, x: number, y: number, content: string, size = 44): Phaser.GameObjects.Text {
  return scene.add.text(x, y, content, { ...FONT, fontSize: `${size}px`, align: 'center' }).setOrigin(0.5);
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  action: () => void,
  width = 420,
  height = 110,
): Phaser.GameObjects.Rectangle {
  const radius = Math.min(32, height / 3);
  scene.add.rectangle(x, y + 7, width, height, COLOR.shadow, SHADOW_ALPHA).setRounded(radius);
  const box = scene.add
    .rectangle(x, y, width, height, toNumber(BUTTON_FILL))
    .setRounded(radius)
    .setStrokeStyle(6, toNumber(outlineOf(BUTTON_FILL)))
    .setInteractive({ useHandCursor: true })
    .setName(`button:${label}`);
  scene.add.text(x, y, label, { ...FONT, fontStyle: 'bold' }).setOrigin(0.5);
  box.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
    scene.tweens.add({ targets: box, alpha: 0.6, duration: 80, yoyo: true });
    action();
  });
  return box;
}
