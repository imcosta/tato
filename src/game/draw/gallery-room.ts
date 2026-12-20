// The room of the gallery (D-56): a sage wall with a window, bunting and a wainscot, a wooden
// floor with a rug under the easel; and the calm background behind the sheet. Both are painted
// once (backdrop.ts) and extend past the canvas like every other background.

import { roundRect, type BackgroundSpec } from '../../art/paint';
import { PALETTE as P, darker, lighter, outlineOf } from '../colors';

const FLOOR_Y = 900;
const WALL_TOP = lighter(P.sage, 0.8);
const WALL_LOW = lighter(P.sage, 0.64);
/** The floor boards: a paler wood than the furniture, so the easel and the frames stand out. */
const FLOOR = lighter(P.wood, 0.28);

/** Bunting colours along the string (never red; never the wall's sage). */
const FLAGS = [P.yellow, P.blue, P.lilac, P.teal];

function windowPane(ctx: CanvasRenderingContext2D): void {
  const x = 230;
  const y = 170;
  const w = 300;
  const h = 350;
  // Light first: a wash on the wall around the window and a patch on the floor.
  const glow = ctx.createRadialGradient(x + w / 2, y + h / 2, 40, x + w / 2, y + h / 2, 560);
  glow.addColorStop(0, `${P.sunGlow}cc`);
  glow.addColorStop(1, `${P.sunGlow}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - 600, y - 400, w + 1200, h + 800);
  roundRect(ctx, x - 22, y - 22, w + 44, h + 44, 40, darker(P.cream, 0.1));
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(0.7, P.skyHorizon);
  sky.addColorStop(1, P.haze);
  ctx.fillStyle = sky;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.clip();
  // A cloud and two hills seen through the glass.
  ctx.fillStyle = P.cloud;
  for (const [cx, cy, r] of [[x + 90, y + 100, 44], [x + 140, y + 88, 54], [x + 200, y + 104, 40], [x + 150, y + 118, 50]] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = P.farHill;
  ctx.beginPath();
  ctx.ellipse(x + 80, y + h + 20, 220, 120, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.hill;
  ctx.beginPath();
  ctx.ellipse(x + w - 40, y + h + 40, 230, 110, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The cross of the window.
  ctx.fillStyle = darker(P.cream, 0.04);
  ctx.fillRect(x + w / 2 - 9, y, 18, h);
  ctx.fillRect(x, y + h * 0.42 - 9, w, 18);
  ctx.strokeStyle = outlineOf(P.cream);
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(x - 22, y - 22, w + 44, h + 44, 40);
  ctx.stroke();
  // The sill.
  roundRect(ctx, x - 50, y + h + 14, w + 100, 36, 18, lighter(P.wood, 0.1));
  ctx.strokeStyle = outlineOf(P.wood);
  ctx.beginPath();
  ctx.roundRect(x - 50, y + h + 14, w + 100, 36, 18);
  ctx.stroke();
}

function bunting(ctx: CanvasRenderingContext2D): void {
  const from = { x: 640, y: 44 };
  const to = { x: 1690, y: 50 };
  const sag = { x: 1165, y: 150 };
  const at = (t: number): { x: number; y: number } => ({
    x: (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * sag.x + t * t * to.x,
    y: (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * sag.y + t * t * to.y,
  });
  const count = 12;
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const a = at(t - 0.032);
    const b = at(t + 0.032);
    const color = FLAGS[i % FLAGS.length]!;
    const tip = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 92 };
    ctx.fillStyle = color;
    ctx.strokeStyle = outlineOf(color);
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.closePath();
    ctx.fill();
    // A lighter band along the top, as on the doors.
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = lighter(color, 0.5);
    ctx.beginPath();
    ctx.moveTo(a.x + 5, a.y + 4);
    ctx.lineTo(b.x - 5, b.y + 4);
    ctx.lineTo(b.x - 11, b.y + 18);
    ctx.lineTo(a.x + 11, a.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.stroke();
  }
  ctx.strokeStyle = darker(P.wood, 0.1);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo(sag.x, sag.y, to.x, to.y);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function floor(ctx: CanvasRenderingContext2D): void {
  // Boards: darker seams, each row's joints staggered.
  const seam = darker(FLOOR, 0.14);
  ctx.strokeStyle = seam;
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.5;
  let row = 0;
  for (let y = FLOOR_Y + 64; y < 1700; y += 64 + row * 8, row++) {
    ctx.beginPath();
    ctx.moveTo(-700, y);
    ctx.lineTo(2620, y);
    ctx.stroke();
    const step = 340 + row * 10;
    for (let x = -700 + ((row * 173) % step); x < 2620; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - (64 + row * 8));
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // A soft shade where the floor meets the wall.
  const shade = ctx.createLinearGradient(0, FLOOR_Y, 0, FLOOR_Y + 60);
  shade.addColorStop(0, `${darker(FLOOR, 0.2)}88`);
  shade.addColorStop(1, `${darker(FLOOR, 0.2)}00`);
  ctx.fillStyle = shade;
  ctx.fillRect(-700, FLOOR_Y, 3320, 60);
}

function rug(ctx: CanvasRenderingContext2D): void {
  const cx = 470;
  const cy = 1074;
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = P.shadow;
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 14, 430, 98, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = lighter(P.lilac, 0.3);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 430, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outlineOf(lighter(P.lilac, 0.3));
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = lighter(P.lilac, 0.55);
  ctx.beginPath();
  ctx.ellipse(cx, cy, 340, 66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = lighter(P.yellow, 0.3);
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 392, 82, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** The gallery's room. */
export const ROOM: BackgroundSpec = {
  key: 'bg-draw-room',
  sky: [WALL_TOP, WALL_LOW],
  skyEnd: FLOOR_Y,
  layers: [{ y: FLOOR_Y, color: [FLOOR, darker(FLOOR, 0.08)], wave: 0 }],
  washes: [
    { seed: 3, count: 9, area: [-500, -200, 2900, 1000], color: P.lilac, alpha: 0.1, radius: [140, 300] },
    { seed: 8, count: 7, area: [-500, -200, 2900, 1000], color: P.yellow, alpha: 0.12, radius: [140, 280] },
  ],
  paint: (ctx) => {
    // The wainscot: a cream band with a rail, along the whole wall.
    roundRect(ctx, -700, 800, 3320, FLOOR_Y - 800, 0, lighter(P.wall, 0.45));
    roundRect(ctx, -700, 790, 3320, 22, 0, lighter(P.wall, 0.7));
    roundRect(ctx, -700, 812, 3320, 6, 0, darker(P.wall, 0.12));
    ctx.fillStyle = darker(P.wall, 0.06);
    for (let x = -640; x < 2600; x += 150) ctx.fillRect(x, 830, 5, 60);
    windowPane(ctx);
    bunting(ctx);
    floor(ctx);
    rug(ctx);
  },
};

/** The calm place behind the sheet: warm paper-coloured, with a few pale washes. The sheet draws all its controls on top. */
export const CALM: BackgroundSpec = {
  key: 'bg-draw-calm',
  sky: [lighter(P.blue, 0.8), lighter(P.lilac, 0.8), lighter(P.sage, 0.78)],
  skyEnd: 1200,
  layers: [{ y: 1200, color: lighter(P.sage, 0.78), wave: 0 }],
  washes: [
    { seed: 5, count: 14, area: [-500, -300, 2900, 1800], color: P.lilac, alpha: 0.14, radius: [160, 340] },
    { seed: 9, count: 12, area: [-500, -300, 2900, 1800], color: P.sunGlow, alpha: 0.4, radius: [160, 320] },
  ],
};
