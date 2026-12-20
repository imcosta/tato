// The design canvas is 1920×1200 (16:10). On screens with another aspect ratio
// the whole canvas stays visible and the leftover space is filled with
// background (D-29).

import * as Phaser from 'phaser';

export const WIDTH = 1920;
export const HEIGHT = 1200;
export const CENTER_X = WIDTH / 2;
export const CENTER_Y = HEIGHT / 2;

/** How much extra background to draw on each side to cover any screen. */
export const OVERSCAN = 1400;

/** Centres the camera on the design canvas and keeps it centred. */
export function frameCamera(scene: Phaser.Scene): void {
  const center = (): void => {
    const { width, height } = scene.scale.gameSize;
    scene.cameras.main.setScroll(-(width - WIDTH) / 2, -(height - HEIGHT) / 2);
  };
  center();
  scene.scale.on(Phaser.Scale.Events.RESIZE, center);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, center);
  });
}

/** A coloured rectangle that covers the canvas and any leftover space. For game scenes prefer paintedBackground (backdrop.ts). */
export function plainBackground(scene: Phaser.Scene, color: number): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(CENTER_X, CENTER_Y, WIDTH + OVERSCAN * 2, HEIGHT + OVERSCAN * 2, color)
    .setDepth(-1000);
}

export function vibrate(ms: number | number[]): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not every device vibrates.
  }
}
