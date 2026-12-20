// Tato as he flies: lying forward like a superhero, a paw stretched ahead and the cape streaming behind
// (drawings in src/art/fly.ts), seen in profile, with a head drawn for it in each face.
// The container's origin is the middle of his body: that is the point the game moves and turns.

import * as Phaser from 'phaser';

type Face = 'awake' | 'talking' | 'happy' | 'surprised';

export class Flyer extends Phaser.GameObjects.Container {
  private readonly cape: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private time0 = 0;
  private mouthMs = 0;
  private faceMs = 0;
  private face: Face = 'awake';
  /** How hard the cape flaps: 1 gliding, more right after a flap of the game. */
  flutter = 1;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    // In the body drawing (660×320) the middle of the body is at (300, 212).
    const body = scene.add.image(0, 0, 'fly-hero-body').setOrigin(300 / 660, 212 / 320);
    this.cape = scene.add.image(66, -74, 'fly-hero-cape').setOrigin(404 / 420, 110 / 220);
    this.head = scene.add.image(166, -58, 'fly-hero-head-awake').setOrigin(150 / 300, 160 / 280).setScale(0.92).setAngle(-6);
    this.add([body, this.cape, this.head]);
    scene.add.existing(this);
  }

  /** Opens the mouth for a while (0 closes it). */
  mouth(ms: number): void {
    this.mouthMs = ms;
    this.paint();
  }

  /** A face for a while: happy at a prize, surprised at a bump. */
  show(face: Face, ms: number): void {
    this.face = face;
    this.faceMs = ms;
    this.paint();
  }

  private paint(): void {
    const face = this.faceMs > 0 ? this.face : this.mouthMs > 0 ? 'talking' : 'awake';
    this.head.setTexture(`fly-hero-head-${face}`);
  }

  tick(deltaMs: number): void {
    this.time0 += deltaMs / 1000;
    const before = this.mouthMs > 0 || this.faceMs > 0;
    this.mouthMs = Math.max(0, this.mouthMs - deltaMs);
    this.faceMs = Math.max(0, this.faceMs - deltaMs);
    if (before) this.paint();
    // The cape waves in the wind, harder just after a flap; the head bobs a little.
    this.flutter = Math.max(1, this.flutter - deltaMs / 400);
    const wave = Math.sin(this.time0 * 11);
    this.cape.setScale(1 + 0.03 * Math.sin(this.time0 * 7), 0.8 + 0.08 * wave * this.flutter).setAngle(4 * wave * this.flutter);
    this.head.setAngle(-6 + 2 * Math.sin(this.time0 * 3));
  }
}
