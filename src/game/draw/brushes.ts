// How each brush and each mark of Tato's mischief is painted on a 2D canvas. No Phaser here.
// Everything is a pure function of what it is given (the points, the seed): painting a stroke
// again from its points gives exactly the same pixels, which is what undo relies on.

import { PAPER, mulberry32, rainbowColor, type Brush, type Mark } from '../../content/draw';
import { PALETTE as P, darker, lighter } from '../colors';

export interface Pt {
  x: number;
  y: number;
}

/** A soft star with `points` points, centred at (x, y). */
export function starPath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rotation = 0, points = 4, inner = 0.4): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rotation - Math.PI / 2 + (i * Math.PI) / points;
    const d = i % 2 === 0 ? r : r * inner;
    const px = x + Math.cos(a) * d;
    const py = y + Math.sin(a) * d;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** One line from a to b with round ends. */
function line(ctx: CanvasRenderingContext2D, a: Pt, b: Pt, width: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/**
 * Paints one stroke, point by point. Feed it the samples as they come (`add`) and call `end`:
 * it draws smooth curves through the midpoints of the samples, so a stroke never has corners.
 */
export class StrokePainter {
  private readonly rng: () => number;
  /** The end of what has been drawn so far, and the last sample. */
  private last: Pt | null = null;
  private prev: Pt | null = null;
  private distance = 0;
  private stampRest = 0;
  private starRest = 0;
  private voiceRest = 0;
  /** Everything drawn so far, with the distance at each point (for the details that trail the brush). */
  private readonly trail: Array<Pt & { d: number }> = [];
  private streaked = 0;

  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly brush: Brush,
    private readonly color: string,
    seed: number,
  ) {
    this.rng = mulberry32(seed);
  }

  add(x: number, y: number, voice = false): void {
    const p = { x, y };
    if (!this.prev) {
      this.prev = p;
      this.last = p;
      this.trail.push({ ...p, d: 0 });
      this.dot(p, voice);
      return;
    }
    const mid = { x: (this.prev.x + p.x) / 2, y: (this.prev.y + p.y) / 2 };
    this.curve(this.last!, this.prev, mid, voice);
    this.last = mid;
    this.prev = p;
  }

  end(): void {
    if (this.prev && this.last) this.curve(this.last, this.prev, this.prev, false);
    this.streaks(true);
  }

  private curve(a: Pt, c: Pt, b: Pt, voice: boolean): void {
    const chord = Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(c.x - a.x, c.y - a.y) * 0.5;
    const n = Math.max(1, Math.ceil(chord / 4));
    const pts: Pt[] = [a];
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push({ x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y });
    }
    this.path(pts, voice);
    this.streaks(false);
  }

  /** The head of the stroke is at the end of the trail. */
  private head(): number {
    return this.trail[this.trail.length - 1]!.d;
  }

  private path(pts: Pt[], voice: boolean): void {
    const { ctx, brush, color } = this;
    const w = brush.width;
    const start = this.distance;
    switch (brush.kind) {
      case 'marker':
      case 'fat':
      case 'eraser': {
        ctx.strokeStyle = brush.kind === 'eraser' ? PAPER : color;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
        ctx.stroke();
        break;
      }
      case 'rainbow': {
        let d = start;
        for (let i = 1; i < pts.length; i++) {
          d += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
          line(ctx, pts[i - 1]!, pts[i]!, w, rainbowColor(d, color));
        }
        break;
      }
      case 'crayon': {
        for (let i = 1; i < pts.length; i++) this.stampAlong(pts[i - 1]!, pts[i]!);
        break;
      }
      case 'sparkle': {
        ctx.strokeStyle = color;
        ctx.lineWidth = 11;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0]!.x, pts[0]!.y);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i]!.x, pts[i]!.y);
        ctx.stroke();
        let d = start;
        for (let i = 1; i < pts.length; i++) {
          const seg = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
          d += seg;
          this.starRest -= seg;
          if (this.starRest <= 0) {
            this.starRest = 22 + this.rng() * 16;
            this.sparkleStar(pts[i]!);
          }
        }
        break;
      }
    }
    let d = start;
    for (let i = 1; i < pts.length; i++) {
      const seg = Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
      d += seg;
      this.trail.push({ ...pts[i]!, d });
    }
    this.distance = d;
    if (voice && brush.kind !== 'eraser') {
      for (let i = 1; i < pts.length; i++) {
        this.voiceRest -= Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.y - pts[i - 1]!.y);
        if (this.voiceRest <= 0) {
          this.voiceRest = 20 + this.rng() * 14;
          this.voiceStar(pts[i]!);
        }
      }
    }
  }

  private dot(p: Pt, voice: boolean): void {
    const { ctx, brush, color } = this;
    switch (brush.kind) {
      case 'marker':
      case 'fat':
        dot(ctx, p.x, p.y, brush.width / 2, color);
        break;
      case 'eraser':
        dot(ctx, p.x, p.y, brush.width / 2, PAPER);
        break;
      case 'rainbow':
        dot(ctx, p.x, p.y, brush.width / 2, rainbowColor(0, color));
        break;
      case 'crayon':
        for (let i = 0; i < 7; i++) this.stamp(p);
        break;
      case 'sparkle':
        dot(ctx, p.x, p.y, 7, color);
        for (let i = 0; i < 3; i++) this.sparkleStar(p);
        break;
    }
    if (voice && brush.kind !== 'eraser') this.voiceStar(p);
  }

  /** Waxy dots in a disc: the crayon's grain. */
  private stamp(p: Pt): void {
    const { ctx, color } = this;
    const a = this.rng() * Math.PI * 2;
    const r = Math.sqrt(this.rng()) * (this.brush.width / 2);
    ctx.globalAlpha = 0.55 + this.rng() * 0.45;
    dot(ctx, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 1.5 + this.rng() * 2.6, color);
    ctx.globalAlpha = 1;
  }

  private stampAlong(a: Pt, b: Pt): void {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const step = 2.2;
    let at = this.stampRest;
    while (at < len) {
      const f = len === 0 ? 0 : at / len;
      const p = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      for (let i = 0; i < 8; i++) this.stamp(p);
      at += step;
    }
    this.stampRest = at - len;
  }

  /** A little star beside the sparkle brush's line. */
  private sparkleStar(p: Pt): void {
    const { ctx, color } = this;
    const a = this.rng() * Math.PI * 2;
    const d = 8 + this.rng() * (this.brush.width / 2 - 4);
    const r = 10 + this.rng() * 13;
    const x = p.x + Math.cos(a) * d;
    const y = p.y + Math.sin(a) * d;
    const kind = Math.floor(this.rng() * 3);
    ctx.fillStyle = kind === 0 ? color : kind === 1 ? lighter(color, 0.45) : darker(color, 0.12);
    starPath(ctx, x, y, r, this.rng(), 4, 0.38);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.7;
    starPath(ctx, x, y, r * 0.38, 0, 4, 0.5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** The sparkles the voice leaves on the line. */
  private voiceStar(p: Pt): void {
    const { ctx } = this;
    const a = this.rng() * Math.PI * 2;
    const d = this.brush.width * 0.6 + this.rng() * 18;
    const r = 6 + this.rng() * 8;
    const x = p.x + Math.cos(a) * d;
    const y = p.y + Math.sin(a) * d;
    ctx.fillStyle = this.rng() < 0.5 ? P.star : '#ffffff';
    starPath(ctx, x, y, r, this.rng(), 4, 0.4);
    ctx.fill();
    ctx.strokeStyle = P.starLine;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /**
   * The fat brush's bristle marks. They are drawn a brush-width behind the head, so that what the
   * brush paints next never covers them.
   */
  private streaks(all: boolean): void {
    if (this.brush.kind !== 'fat') return;
    const { ctx, color } = this;
    const limit = all ? Infinity : this.head() - 34;
    const w = this.brush.width;
    const light = lighter(color, 0.3);
    const dark = darker(color, 0.14);
    while (this.streaked + 1 < this.trail.length && this.trail[this.streaked + 1]!.d <= limit) {
      const a = this.trail[this.streaked]!;
      const b = this.trail[this.streaked + 1]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      this.streaked++;
      if (len < 0.01) continue;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      for (const [off, width, c] of [
        [-w * 0.26, 5, light],
        [-w * 0.05, 3, light],
        [w * 0.27, 6, dark],
      ] as const) {
        line(ctx, { x: a.x + nx * off, y: a.y + ny * off }, { x: b.x + nx * off, y: b.y + ny * off }, width, c);
      }
    }
  }
}

// --- Tato's mischief ---------------------------------------------------------------------

/** One paw print, pointing up before it is turned. */
function paw(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 12, 29, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [tx, ty, rot] of [
    [-34, -12, -0.4],
    [-13, -34, -0.12],
    [13, -34, 0.12],
    [34, -12, 0.4],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(tx, ty, 11, 15, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  // A lighter shine, so it looks like wet paint.
  ctx.fillStyle = lighter(color, 0.35);
  ctx.beginPath();
  ctx.ellipse(-9, 4, 9, 5, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A smooth blob: a closed curve through the midpoints of its lobes. */
function blob(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, lobes: readonly number[], color: string): void {
  const n = lobes.length;
  const at = (i: number): Pt => {
    const a = (i / n) * Math.PI * 2;
    const r = radius * lobes[((i % n) + n) % n]!;
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.85 };
  };
  ctx.fillStyle = color;
  ctx.beginPath();
  let m = { x: (at(0).x + at(1).x) / 2, y: (at(0).y + at(1).y) / 2 };
  ctx.moveTo(m.x, m.y);
  for (let i = 1; i <= n; i++) {
    const c = at(i);
    const next = at(i + 1);
    m = { x: (c.x + next.x) / 2, y: (c.y + next.y) / 2 };
    ctx.quadraticCurveTo(c.x, c.y, m.x, m.y);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Paints one of Tato's marks, `amount` (0 to 1) complete. The marks that appear at once (paws, the
 * puddle, the drops) are painted when `amount` is 1; the drips and scratches are painted from
 * their start up to `amount`, and painting them again at a higher amount only adds to them.
 */
export function drawMark(ctx: CanvasRenderingContext2D, mark: Mark, color: string, amount: number): void {
  if (amount <= 0) return;
  ctx.save();
  switch (mark.kind) {
    case 'paw':
      if (amount >= 1) paw(ctx, mark.x, mark.y, mark.angle, mark.size, color);
      break;
    case 'blob':
      if (amount >= 1) {
        blob(ctx, mark.x, mark.y, mark.radius, mark.lobes, color);
        blob(ctx, mark.x - mark.radius * 0.18, mark.y - mark.radius * 0.2, mark.radius * 0.45, mark.lobes.map((v) => 0.9 + (v - 1) * 0.5), lighter(color, 0.3));
      }
      break;
    case 'drop':
      if (amount >= 1) dot(ctx, mark.x, mark.y, mark.radius, color);
      break;
    case 'drip': {
      const e = 1 - (1 - amount) * (1 - amount);
      const len = mark.length * e;
      line(ctx, { x: mark.x, y: mark.y }, { x: mark.x, y: mark.y + len }, mark.width, color);
      dot(ctx, mark.x, mark.y + len, mark.width * 0.78, color);
      break;
    }
    case 'scratch': {
      // The paper torn open: a light groove with a tan edge under it, so it shows on paper and on paint.
      const cx = (mark.x0 + mark.x1) / 2 + mark.bend;
      const cy = (mark.y0 + mark.y1) / 2;
      const steps = Math.max(2, Math.ceil(amount * 24));
      const pts: Pt[] = [];
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * amount;
        const u = 1 - t;
        pts.push({ x: u * u * mark.x0 + 2 * u * t * cx + t * t * mark.x1, y: u * u * mark.y0 + 2 * u * t * cy + t * t * mark.y1 });
      }
      for (const [dx, dy, width, c] of [
        [2, 3, mark.width + 4, '#bfa987'],
        [0, 0, mark.width - 1, '#fffaf0'],
      ] as const) {
        ctx.strokeStyle = c;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x + dx, p.y + dy) : ctx.lineTo(p.x + dx, p.y + dy)));
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();
}
