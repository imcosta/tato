// The house's hallway, painted with the 2D canvas (docs/style.md): a warm
// wall lit from its windows, a wooden floor, pictures, garlands and a rug
// under every window, where the cat rests. The first screen is the house as
// it always was; further along, each stretch has its own window, pictures and
// rug colour, so the child can tell where he is. Layout in src/game/hallway.ts.

import { PALETTE as P, SHADOW_ALPHA, darker, lighter } from '../game/colors';
import { FLOOR, PAIR_PITCH, type HallwayLayout } from '../game/hallway';
import { paintGlow, roundRect, type BackgroundSpec } from './paint';

const HEIGHT = 1200;

/** Paints a filled ellipse. */
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

const FLAG_COLORS = [P.yellow, P.sage, P.blue, P.lilac];

/** A garland of little flags in the door colours, hanging between two points. */
function garland(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, sag: number, shift = 0): void {
  const at = (t: number): [number, number] => [x0 + (x1 - x0) * t, y + sag * 4 * t * (1 - t)];
  ctx.strokeStyle = darker(P.wall, 0.12);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + sag * 2, x1, y);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const [x, fy] = at((i + 0.5) / 7);
    ctx.fillStyle = FLAG_COLORS[(i + shift) % FLAG_COLORS.length]!;
    ctx.beginPath();
    ctx.moveTo(x - 24, fy - 2);
    ctx.lineTo(x + 24, fy - 2);
    ctx.lineTo(x, fy + 40);
    ctx.closePath();
    ctx.fill();
  }
}

function cloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number): void {
  for (const [x, y, r] of [[-42, 12, 32], [0, -8, 44], [46, 10, 32], [2, 22, 30]] as const) ellipse(ctx, cx + x * k, cy + y * k, r * k, r * k, P.cloud);
}

/** The first window, as the house always had it: tall, a tree and a fence outside. Centred on `cx`. */
function tallWindow(ctx: CanvasRenderingContext2D, cx: number): void {
  const d = cx - 960;
  roundRect(ctx, 750 + d, 124, 420, 524, 76, darker(P.wall, 0.06));
  roundRect(ctx, 756 + d, 116, 408, 518, 74, P.cream);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(780 + d, 140, 360, 470, 56);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 140, 0, 610);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(1, P.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(780 + d, 140, 360, 470);
  paintGlow(ctx, { x: 1080 + d, y: 215, r: 110, color: P.sunGlow, alpha: 0.9 });
  ellipse(ctx, 1080 + d, 215, 36, 36, P.sun);
  for (const [x, y, r] of [[860, 252, 32], [902, 232, 44], [948, 250, 32], [904, 262, 30]] as const) ellipse(ctx, x + d, y, r, r, P.cloud);
  ellipse(ctx, 880 + d, 600, 260, 140, P.farHill);
  ellipse(ctx, 1110 + d, 620, 230, 120, P.hill);
  roundRect(ctx, 1040 + d, 430, 22, 120, 10, P.trunk);
  roundRect(ctx, 990 + d, 340, 122, 130, 60, P.leaf);
  roundRect(ctx, 1004 + d, 350, 70, 60, 30, P.leafLight);
  // A low garden fence: rounded posts and a rail.
  ctx.fillStyle = P.cream;
  for (const x of [796, 846, 896, 946]) {
    ctx.beginPath();
    ctx.roundRect(x + d, 520, 18, 70, 9);
    ctx.fill();
  }
  roundRect(ctx, 780 + d, 542, 200, 12, 6, P.cream);
  ellipse(ctx, 960 + d, 650, 300, 70, P.grass);
  ctx.restore();
  ctx.fillStyle = P.cream;
  ctx.fillRect(954 + d, 140, 12, 470);
  roundRect(ctx, 734 + d, 612, 452, 34, 17, lighter(P.cream, 0.3));
  roundRect(ctx, 742 + d, 640, 436, 10, 5, darker(P.wall, 0.1));
}

/** A big round window: rolling hills with flowers and a cloud. */
function roundWindow(ctx: CanvasRenderingContext2D, cx: number): void {
  const cy = 360;
  ellipse(ctx, cx, cy + 8, 236, 236, darker(P.wall, 0.06));
  ellipse(ctx, cx, cy, 232, 232, P.cream);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 200, 0, Math.PI * 2);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, cy - 200, 0, cy + 200);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(1, P.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(cx - 200, cy - 200, 400, 400);
  paintGlow(ctx, { x: cx - 90, y: cy - 100, r: 100, color: P.sunGlow, alpha: 0.9 });
  ellipse(ctx, cx - 90, cy - 100, 32, 32, P.sun);
  cloud(ctx, cx + 70, cy - 60, 1);
  ellipse(ctx, cx - 120, cy + 190, 260, 130, P.farHill);
  ellipse(ctx, cx + 140, cy + 200, 240, 120, P.hill);
  ellipse(ctx, cx, cy + 250, 300, 110, P.grass);
  // Flowers: little blobs in the soft colours, a white centre.
  const flowers: Array<[number, number, string]> = [[-120, 120, P.yellow], [-60, 150, P.lilac], [10, 128, P.cloud], [80, 156, P.yellow], [140, 120, P.lilac], [-10, 175, P.blueLight]];
  for (const [x, y, c] of flowers) {
    ellipse(ctx, cx + x, cy + y, 13, 13, c);
    ellipse(ctx, cx + x, cy + y, 5, 5, P.sunGlow);
  }
  ctx.restore();
  // Cross bars and the sill.
  ctx.fillStyle = P.cream;
  ctx.fillRect(cx - 6, cy - 200, 12, 400);
  ctx.fillRect(cx - 200, cy - 6, 400, 12);
  roundRect(ctx, cx - 190, 612, 380, 34, 17, lighter(P.cream, 0.3));
  roundRect(ctx, cx - 182, 640, 364, 10, 5, darker(P.wall, 0.1));
}

/** An arched window: two round trees, a path and a little birdhouse. */
function archWindow(ctx: CanvasRenderingContext2D, cx: number): void {
  const path = (x: number, y: number, w: number, h: number): void => {
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + w / 2);
    ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
  };
  ctx.fillStyle = darker(P.wall, 0.06);
  path(cx - 214, 128, 428, 500);
  ctx.fill();
  ctx.fillStyle = P.cream;
  path(cx - 208, 116, 416, 500);
  ctx.fill();
  ctx.save();
  path(cx - 180, 144, 360, 466);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 144, 0, 610);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(1, P.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(cx - 180, 144, 360, 466);
  cloud(ctx, cx - 60, 250, 0.9);
  ellipse(ctx, cx + 90, 610, 260, 150, P.farHill);
  ellipse(ctx, cx - 120, 630, 220, 120, P.hill);
  for (const [x, y, k] of [[-100, 420, 1], [110, 450, 0.8]] as const) {
    roundRect(ctx, cx + x - 10 * k, y, 20 * k, 120 * k, 10 * k, P.trunk);
    ellipse(ctx, cx + x, y - 10, 70 * k, 78 * k, P.leaf);
    ellipse(ctx, cx + x - 20 * k, y - 34 * k, 34 * k, 30 * k, P.leafLight);
  }
  // A birdhouse on a post, with a lilac roof.
  roundRect(ctx, cx + 4, 470, 12, 110, 6, P.wood);
  roundRect(ctx, cx - 22, 420, 64, 58, 12, P.yellow);
  ctx.fillStyle = P.lilac;
  ctx.beginPath();
  ctx.moveTo(cx - 32, 426);
  ctx.lineTo(cx + 10, 390);
  ctx.lineTo(cx + 52, 426);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, cx + 10, 448, 11, 11, darker(P.yellow, 0.4));
  // The path and the grass.
  ellipse(ctx, cx, 650, 300, 70, P.grass);
  ctx.fillStyle = P.path;
  ctx.beginPath();
  ctx.moveTo(cx - 20, 600);
  ctx.lineTo(cx + 20, 600);
  ctx.lineTo(cx + 70, 612);
  ctx.lineTo(cx - 70, 612);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = P.cream;
  ctx.fillRect(cx - 6, 144, 12, 466);
  roundRect(ctx, cx - 226, 612, 452, 34, 17, lighter(P.cream, 0.3));
  roundRect(ctx, cx - 218, 640, 436, 10, 5, darker(P.wall, 0.1));
}

const WINDOWS = [tallWindow, roundWindow, archWindow];

/** A small framed picture, square or round, with a motif that changes along the hallway. */
function picture(ctx: CanvasRenderingContext2D, pair: number, c: number): void {
  switch (pair % 4) {
    case 0: {
      // A landscape: green hill and a sun (the first one, as always).
      const x = c - 26;
      roundRect(ctx, x, 168, 120, 96, 22, P.cream);
      roundRect(ctx, x + 14, 182, 92, 68, 14, P.sage);
      ctx.fillStyle = P.leaf;
      ctx.beginPath();
      ctx.moveTo(x + 14, 238);
      ctx.quadraticCurveTo(x + 52, 198, x + 106, 224);
      ctx.lineTo(x + 106, 250);
      ctx.lineTo(x + 14, 250);
      ctx.closePath();
      ctx.fill();
      ellipse(ctx, x + 80, 206, 11, 11, P.sun);
      break;
    }
    case 1: {
      // A round picture: a lilac hill under a pale blue sky (the first one, as always).
      const x = c - 10;
      ellipse(ctx, x, 214, 58, 58, P.cream);
      ellipse(ctx, x, 214, 44, 44, P.blueLight);
      ctx.fillStyle = P.lilac;
      ctx.beginPath();
      ctx.moveTo(x - 28, 232);
      ctx.quadraticCurveTo(x, 180, x + 28, 232);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 2: {
      // A boat with a yellow sail on blue water.
      const x = c - 26;
      roundRect(ctx, x, 168, 120, 96, 22, P.cream);
      roundRect(ctx, x + 14, 182, 92, 68, 14, P.blueLight);
      roundRect(ctx, x + 14, 228, 92, 22, 10, P.blue);
      roundRect(ctx, x + 36, 220, 50, 14, 7, P.slate);
      ctx.fillStyle = P.yellow;
      ctx.beginPath();
      ctx.moveTo(x + 62, 192);
      ctx.lineTo(x + 62, 218);
      ctx.lineTo(x + 40, 218);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // A round picture with a flower.
      const x = c - 10;
      ellipse(ctx, x, 214, 58, 58, P.cream);
      ellipse(ctx, x, 214, 44, 44, lighter(P.sage, 0.5));
      roundRect(ctx, x - 3, 214, 6, 30, 3, P.leaf);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ellipse(ctx, x + Math.cos(a) * 12, 204 + Math.sin(a) * 12, 10, 10, P.yellow);
      }
      ellipse(ctx, x, 204, 8, 8, P.cream);
    }
  }
}

/** A tall plant in a pot, where a pair of doors has only one door. */
function plant(ctx: CanvasRenderingContext2D, x: number): void {
  ellipse(ctx, x, FLOOR + 4, 120, 18, P.shadow, SHADOW_ALPHA * 0.9);
  for (const [dx, y, rx, ry, c] of [[-60, 520, 62, 120, P.leaf], [58, 500, 60, 130, P.leaf], [0, 440, 70, 150, P.leafLight], [-30, 600, 54, 90, P.leafLight], [36, 610, 52, 80, P.leaf]] as const) {
    ellipse(ctx, x + dx, y, rx, ry, c);
  }
  roundRect(ctx, x - 90, 700, 180, 150, 40, P.slate);
  roundRect(ctx, x - 104, 690, 208, 40, 20, lighter(P.slate, 0.2));
}

/** Rug colours, one per stretch, going round. */
const RUGS = [P.sage, P.blue, P.lilac, P.yellow];

/** A rug under the window of a stretch, where the cat rests (the cat's own shadow moves with it). */
function rug(ctx: CanvasRenderingContext2D, cx: number, color: string): void {
  ellipse(ctx, cx, HEIGHT - 50, 360, 26, P.shadow, SHADOW_ALPHA * 0.6);
  roundRect(ctx, cx - 350, 1036, 700, 150, 75, color);
  ctx.save();
  ctx.strokeStyle = lighter(color, 0.45);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 22]);
  ctx.beginPath();
  ctx.roundRect(cx - 320, 1052, 640, 118, 59);
  ctx.stroke();
  ctx.restore();
}

/** The hallway's background, for a layout. Its key depends on the number of doors. */
export function hallwaySpec(layout: HallwayLayout): BackgroundSpec {
  const width = layout.width;
  const span = width + 800;
  const pairs = Math.ceil(layout.doors.length / 2);
  return {
    key: `bg-house-${layout.doors.length}`,
    width,
    sky: ['#f0dcc0', P.wall, P.wallLow],
    skyEnd: FLOOR,
    glows: layout.spots.map((x) => ({ x, y: 380, r: 760, squash: 0.62, color: P.sunGlow, alpha: 0.75 })),
    layers: [{ y: FLOOR, color: ['#d4ab7f', '#e2bd92'] }],
    washes: [
      { seed: 11, count: Math.round((12 * span) / 2720), area: [-400, 40, span, 700], color: P.wallLow, alpha: 0.5, radius: [140, 300] },
      { seed: 5, count: Math.round((8 * span) / 2720), area: [-400, FLOOR + 60, span, 300], color: P.woodDark, alpha: 0.28, radius: [140, 260] },
    ],
    resolution: 0.75,
    paint: (ctx) => {
      const left = -800;
      const length = width + 1680;
      // Planks: thin darker lines, closer together far away.
      ctx.fillStyle = P.woodDark;
      for (let i = 0; i < 8; i++) {
        ctx.globalAlpha = 0.32 + i * 0.03;
        ctx.fillRect(left, FLOOR + 40 + i * i * 6 + i * 30, length, 4);
      }
      ctx.globalAlpha = 1;
      // Skirting board, and the soft line where the floor meets it.
      ctx.fillStyle = lighter(P.cream, 0.2);
      ctx.fillRect(left, FLOOR - 26, length, 28);
      ctx.fillStyle = darker(P.wood, 0.1);
      ctx.fillRect(left, FLOOR + 2, length, 8);

      // A window in the middle of every stretch, each a little different.
      layout.spots.forEach((x, k) => WINDOWS[k % WINDOWS.length]!(ctx, x));

      // Above every pair of doors, a picture and a garland, away from the clock's corner.
      for (let p = 0; p < pairs; p++) {
        const c = 410 + p * PAIR_PITCH;
        picture(ctx, p, c);
        if (p === 0) garland(ctx, c - 160, c + 280, 36, 34);
        else if (p === 1) garland(ctx, c - 280, c + 160, 36, 34);
        else garland(ctx, c - 220, c + 220, 36, 34, p);
      }

      // Sunlight from each window falling on the floor.
      for (const x of layout.spots) {
        const d = x - 960;
        ctx.save();
        const beam = ctx.createLinearGradient(0, FLOOR, 0, HEIGHT);
        beam.addColorStop(0, 'rgba(255, 244, 204, 0.5)');
        beam.addColorStop(1, 'rgba(255, 244, 204, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(790 + d, FLOOR + 10);
        ctx.lineTo(1130 + d, FLOOR + 10);
        ctx.lineTo(1320 + d, HEIGHT);
        ctx.lineTo(600 + d, HEIGHT);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Tinted shadows under the doors; a plant where a pair is missing its second door.
      for (const x of layout.doors) ellipse(ctx, x, FLOOR + 4, 186, 20, P.shadow, SHADOW_ALPHA * 0.9);
      if (layout.doors.length > 4 && layout.doors.length % 2 === 1) plant(ctx, layout.doors.at(-1)! + 360);

      layout.spots.forEach((x, k) => rug(ctx, x, RUGS[k % RUGS.length]!));
    },
  };
}
