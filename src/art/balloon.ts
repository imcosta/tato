// Drawings of the "Balloon up" door (D-36): the red balloon, what is at the
// top (a gift, a cake, a star), the things that fall or cross (a leaf, a
// feather, a bird), a few scraps of a popped balloon and a streak of wind.
// Painted look (docs/style.md): chunky shapes, borders in each shape's own
// darker tone, one saturated red that belongs to the balloon alone.
//
// The banks of clouds and the meadow are too wide for an SVG: they are painted
// once with the 2D canvas (paintCloudBank, paintMeadow) and the scene turns
// them into textures.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { seeded } from './paint';
import type { Sheet } from './svg';

/** The balloon texture is drawn at this multiple of its size, so a heavy (bigger) one stays sharp. */
export const BALLOON_SHARPNESS = 2;

/** Texture size of the balloon; the centre of its body is at y = BALLOON_CENTER_Y. */
export const BALLOON_WIDTH = 220;
export const BALLOON_HEIGHT = 380;
export const BALLOON_CENTER_Y = 132;

const BODY = 'M110 12 C172 12 212 64 212 128 C212 196 160 246 110 252 C60 246 8 196 8 128 C8 64 48 12 110 12 Z';
const KNOT = 'M95 249 Q110 238 125 249 L132 268 Q110 276 88 268 Z';

/** The balloon itself: body, shade, shine, knot and a string. Used by the sprite and by the door icon. */
function balloonArt(): string {
  const knot = darker(P.red, 0.2);
  return `<path d="M110 270 C96 300 126 322 108 346 C98 360 110 368 112 372" fill="none" stroke="${lighter(P.slateLine, 0.15)}" stroke-width="6" stroke-linecap="round"/>
    <path d="${KNOT}" fill="${knot}" ${ownLine(knot, 5)}/>
    <defs><clipPath id="b"><path d="${BODY}"/></clipPath></defs>
    <path d="${BODY}" fill="${P.red}"/>
    <g clip-path="url(#b)">
      <ellipse cx="150" cy="200" rx="110" ry="84" fill="${darker(P.red, 0.3)}" opacity="0.28"/>
    </g>
    <ellipse cx="68" cy="82" rx="22" ry="40" transform="rotate(24 68 82)" fill="#ffffff" opacity="0.55"/>
    <circle cx="48" cy="140" r="8" fill="#ffffff" opacity="0.4"/>
    <path d="${BODY}" fill="none" stroke="${P.redLine}" stroke-width="6" stroke-linejoin="round"/>`;
}

/** A cloud painted with a few circles (door icon). */
function puffs(circles: Array<[number, number, number]>, color: string): string {
  return circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('');
}

/** A star as a path with its tips and its dents. */
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outer : inner;
    return `${(cx + Math.cos(angle) * r).toFixed(1)} ${(cy + Math.sin(angle) * r).toFixed(1)}`;
  });
  return `M${points.join(' L')} Z`;
}

function gift(color: string, ribbon: string): string {
  return `<defs><clipPath id="g"><rect x="42" y="134" width="216" height="150" rx="28"/></clipPath></defs>
    <ellipse cx="150" cy="288" rx="118" ry="12" fill="${P.shadow}" opacity="0.14"/>
    <rect x="42" y="134" width="216" height="150" rx="28" fill="${color}"/>
    <g clip-path="url(#g)"><rect x="30" y="240" width="240" height="50" fill="${darker(color, 0.1)}"/></g>
    <rect x="124" y="134" width="52" height="150" fill="${ribbon}"/>
    <rect x="42" y="134" width="216" height="150" rx="28" fill="none" ${ownLine(color, 6)}/>
    <rect x="28" y="92" width="244" height="58" rx="24" fill="${lighter(color, 0.2)}" ${ownLine(lighter(color, 0.2), 6)}/>
    <rect x="124" y="92" width="52" height="58" fill="${ribbon}"/>
    <ellipse cx="112" cy="70" rx="46" ry="30" transform="rotate(-24 112 70)" fill="${ribbon}" ${ownLine(ribbon, 5)}/>
    <ellipse cx="188" cy="70" rx="46" ry="30" transform="rotate(24 188 70)" fill="${ribbon}" ${ownLine(ribbon, 5)}/>
    <circle cx="150" cy="86" r="22" fill="${lighter(ribbon, 0.1)}" ${ownLine(ribbon, 5)}/>
    <rect x="52" y="146" width="40" height="14" rx="7" fill="#ffffff" opacity="0.35"/>`;
}

function cake(): string {
  const base = P.teal;
  const candle = (x: number): string =>
    `<rect x="${x - 8}" y="52" width="16" height="52" rx="8" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>
     <path d="M${x} 22 Q${x + 16} 40 ${x} 50 Q${x - 16} 40 ${x} 22 Z" fill="${P.sun}" ${ownLine(P.sun, 4)}/>`;
  return `<ellipse cx="150" cy="282" rx="132" ry="16" fill="${P.shadow}" opacity="0.14"/>
    <rect x="22" y="250" width="256" height="30" rx="15" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
    <rect x="46" y="156" width="208" height="110" rx="32" fill="${base}" ${ownLine(base, 6)}/>
    <rect x="46" y="212" width="208" height="14" fill="${darker(base, 0.1)}" opacity="0.55"/>
    <path d="M46 168 Q46 142 72 142 L228 142 Q254 142 254 168 L254 182 Q240 202 226 182 Q212 206 196 184 Q180 208 164 184 Q148 206 132 184 Q116 208 100 184 Q84 204 70 184 Q56 200 46 182 Z" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
    <rect x="86" y="108" width="128" height="50" rx="22" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <rect x="96" y="116" width="62" height="12" rx="6" fill="#ffffff" opacity="0.4"/>
    ${candle(116)}${candle(150)}${candle(184)}`;
}

function goalStar(): string {
  return `<circle cx="150" cy="150" r="140" fill="${P.sunGlow}" opacity="0.55"/>
    <path d="${starPath(150, 156, 124, 66)}" fill="${P.star}"/>
    <path d="${starPath(150, 156, 124, 66)}" fill="none" stroke="${P.starLine}" stroke-width="8" stroke-linejoin="round"/>
    <ellipse cx="118" cy="104" rx="26" ry="14" transform="rotate(-36 118 104)" fill="#ffffff" opacity="0.6"/>`;
}

export const BALLOON_SHEET: Sheet = {
  'icon-balloon': {
    width: 300,
    height: 300,
    body: `${puffs([[84, 252, 46], [140, 234, 58], [204, 250, 48], [246, 268, 32], [60, 276, 32]], P.cloudShade)}
      <rect x="40" y="260" width="226" height="40" rx="20" fill="${P.cloudShade}"/>
      ${puffs([[84, 244, 44], [140, 224, 56], [204, 242, 46], [246, 260, 30], [60, 268, 30]], P.cloud)}
      <rect x="44" y="256" width="218" height="36" rx="18" fill="${P.cloud}"/>
      <g transform="translate(72 6) scale(0.7)">${balloonArt()}</g>`,
  },
  'balloon-red': {
    width: BALLOON_WIDTH,
    height: BALLOON_HEIGHT,
    sharpness: BALLOON_SHARPNESS,
    body: balloonArt(),
  },
  // The scraps a popped balloon leaves.
  'balloon-bit': {
    width: 64,
    height: 64,
    body: `<path d="M10 40 C8 18 26 8 46 14 C58 18 56 34 46 46 C34 58 12 56 10 40 Z" fill="${P.red}" ${ownLine(P.red, 5)}/>
      <ellipse cx="26" cy="26" rx="8" ry="5" fill="#ffffff" opacity="0.5"/>`,
  },
  'balloon-goal-gift-blue': { width: 300, height: 300, body: gift(P.blue, P.yellow) },
  'balloon-goal-gift-yellow': { width: 300, height: 300, body: gift(P.yellow, P.lilac) },
  'balloon-goal-cake': { width: 300, height: 300, body: cake() },
  'balloon-goal-star': { width: 300, height: 300, body: goalStar() },
  'balloon-leaf': {
    width: 170,
    height: 150,
    body: `<path d="M18 132 C6 56 66 14 152 16 C160 92 110 142 18 132 Z" fill="${P.leaf}" ${ownLine(P.leaf, 6)}/>
      <path d="M26 124 Q84 84 140 28" fill="none" stroke="${P.leafLight}" stroke-width="9" stroke-linecap="round"/>
      <path d="M62 98 Q70 70 96 58 M88 78 Q100 90 128 82" fill="none" stroke="${P.leafLight}" stroke-width="6" stroke-linecap="round"/>`,
  },
  'balloon-feather': {
    width: 120,
    height: 200,
    body: `<path d="M60 8 C110 52 118 124 64 190 C12 132 10 54 60 8 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
      <path d="M60 30 C86 66 90 112 66 160 C40 114 38 66 60 30 Z" fill="${lighter(P.lilac, 0.4)}" opacity="0.8"/>
      <path d="M62 18 L64 194" fill="none" stroke="${P.cream}" stroke-width="7" stroke-linecap="round"/>`,
  },
  'balloon-bird': {
    width: 220,
    height: 170,
    body: `<path d="M44 92 L8 62 Q2 58 10 56 L54 62 Z" fill="${darker(P.blue, 0.1)}" ${ownLine(darker(P.blue, 0.1), 5)}/>
      <ellipse cx="104" cy="98" rx="80" ry="58" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
      <ellipse cx="102" cy="122" rx="52" ry="30" fill="${P.blueLight}"/>
      <circle cx="158" cy="72" r="42" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
      <circle cx="134" cy="88" r="26" fill="${P.blue}"/>
      <ellipse cx="94" cy="92" rx="40" ry="24" transform="rotate(-14 94 92)" fill="${darker(P.blue, 0.12)}" ${ownLine(darker(P.blue, 0.12), 5)}/>
      <path d="M194 62 L218 74 L194 86 Z" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>
      <ellipse cx="170" cy="62" rx="7" ry="9" fill="${P.eye}"/>
      <circle cx="173" cy="58" r="3" fill="#ffffff"/>
      <ellipse cx="168" cy="86" rx="10" ry="6" fill="${P.blush}" opacity="0.6"/>`,
  },
  // The bird that comes to pop the balloon: darker, frowning, with a long sharp beak.
  'balloon-pecker': {
    width: 270,
    height: 180,
    body: `<path d="M44 96 L6 60 Q0 54 10 54 L56 64 Z" fill="${darker(P.lilac, 0.42)}" ${ownLine(darker(P.lilac, 0.42), 5)}/>
      <ellipse cx="104" cy="102" rx="80" ry="58" fill="${darker(P.lilac, 0.32)}" ${ownLine(darker(P.lilac, 0.32), 6)}/>
      <ellipse cx="102" cy="126" rx="52" ry="30" fill="${P.lilac}"/>
      <circle cx="158" cy="76" r="42" fill="${darker(P.lilac, 0.32)}" ${ownLine(darker(P.lilac, 0.32), 6)}/>
      <circle cx="134" cy="92" r="26" fill="${darker(P.lilac, 0.32)}"/>
      <path d="M120 44 L132 18 L146 40 L160 12 L170 40 Z" fill="${darker(P.lilac, 0.42)}" ${ownLine(darker(P.lilac, 0.42), 4)}/>
      <ellipse cx="94" cy="96" rx="40" ry="24" transform="rotate(-14 94 96)" fill="${darker(P.lilac, 0.42)}" ${ownLine(darker(P.lilac, 0.42), 5)}/>
      <path d="M192 60 L266 80 L192 96 Z" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>
      <ellipse cx="170" cy="70" rx="8" ry="10" fill="#ffffff"/>
      <ellipse cx="172" cy="72" rx="4" ry="6" fill="${P.eye}"/>
      <path d="M152 50 L186 62" fill="none" stroke="${P.eye}" stroke-width="7" stroke-linecap="round"/>`,
  },
  // A grumpy storm cloud full of thorns: a balloon that touches it pops.
  'balloon-thorn': {
    width: 330,
    height: 250,
    body: `${[[30, 120, -90], [70, 52, -45], [165, 22, 0], [262, 52, 45], [302, 120, 90], [262, 196, 135], [165, 228, 180], [70, 196, 225]]
      .map(([x, y, a]) => `<path d="M-20 14 L0 -24 L20 14 Z" transform="translate(${x} ${y}) rotate(${a})" fill="${P.cream}" ${ownLine(P.cream, 4)}/>`)
      .join('')}
      ${puffs([[96, 138, 62], [166, 108, 76], [236, 138, 62], [130, 164, 56], [204, 164, 56]], darker(P.lilac, 0.3))}
      ${puffs([[100, 128, 50], [166, 100, 62], [232, 128, 50]], darker(P.lilac, 0.18))}
      <ellipse cx="138" cy="136" rx="9" ry="11" fill="${P.eye}"/>
      <ellipse cx="194" cy="136" rx="9" ry="11" fill="${P.eye}"/>
      <path d="M120 112 L152 122 M212 112 L180 122" fill="none" stroke="${P.eye}" stroke-width="7" stroke-linecap="round"/>
      <path d="M148 172 Q166 160 184 172" fill="none" stroke="${P.eye}" stroke-width="6" stroke-linecap="round"/>`,
  },
  'balloon-wind': {
    width: 240,
    height: 70,
    body: `<path d="M10 42 C60 10 120 62 170 32 C200 14 224 28 228 46" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" opacity="0.75"/>
      <path d="M40 58 C80 40 120 66 150 52" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.6"/>`,
  },
};

// --- Painted with the 2D canvas ------------------------------------------------------

/** Width of the banks of clouds and the meadow: wider than any screen shape. */
export const BANK_WIDTH = 3000;
export const BANK_HEIGHT = 560;
/** Where the surface is in the bank (a balloon's knot rests there), px from its top. */
export const BANK_SURFACE = 120;

/** A bank of clouds: bumps along the top, a soft white body that fades into the sky below. */
export function paintCloudBank(seed = 5): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BANK_WIDTH;
  canvas.height = BANK_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const rnd = seeded(seed);
  const bumps: Array<[number, number, number]> = [];
  for (let x = -40; x < BANK_WIDTH + 120; x += 110 + rnd() * 80) {
    const r = 70 + rnd() * 70;
    bumps.push([x, BANK_SURFACE + 30 - rnd() * 22 + r * 0.1, r]);
  }
  // The shade, a little lower, then the white on top.
  ctx.fillStyle = P.cloudShade;
  for (const [x, y, r] of bumps) {
    ctx.beginPath();
    ctx.arc(x, y + 22, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const body = ctx.createLinearGradient(0, BANK_SURFACE, 0, BANK_SURFACE + 300);
  body.addColorStop(0, P.cloudShade);
  body.addColorStop(1, `${P.cloudShade}00`);
  ctx.fillStyle = body;
  ctx.fillRect(0, BANK_SURFACE + 30, BANK_WIDTH, 300);
  ctx.fillStyle = P.cloud;
  for (const [x, y, r] of bumps) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The white thins out below the surface until the sky shows through.
  const top = ctx.createLinearGradient(0, BANK_SURFACE, 0, BANK_SURFACE + 260);
  top.addColorStop(0, P.cloud);
  top.addColorStop(0.35, P.cloud);
  top.addColorStop(1, `${P.cloud}00`);
  ctx.fillStyle = top;
  ctx.fillRect(0, BANK_SURFACE + 20, BANK_WIDTH, 260);
  ctx.globalAlpha = 1;
  return canvas;
}

/** The meadow the climb starts from: two rolling hills, flowers (never red) and a darker body below. */
export function paintMeadow(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = BANK_WIDTH;
  canvas.height = BANK_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const rnd = seeded(11);
  const hill = (color: string, base: number, wave: number, length: number, phase: number, bottom: string): void => {
    ctx.beginPath();
    ctx.moveTo(0, BANK_HEIGHT);
    for (let x = 0; x <= BANK_WIDTH; x += 20) ctx.lineTo(x, base - wave * Math.sin((x / length) * Math.PI * 2 + phase));
    ctx.lineTo(BANK_WIDTH, BANK_HEIGHT);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, base - wave, 0, BANK_HEIGHT);
    grad.addColorStop(0, color);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fill();
  };
  hill(P.farHill, BANK_SURFACE - 40, 26, 1100, 1.2, P.hill);
  hill(P.grass, BANK_SURFACE, 12, 900, 0.4, P.grassShade);
  // Flowers: yellow, white, lilac and pale blue dots on the grass.
  const colors = [P.yellow, P.cream, P.lilac, P.blueLight];
  for (let i = 0; i < 60; i++) {
    const x = rnd() * BANK_WIDTH;
    const y = BANK_SURFACE + 18 + rnd() * 90;
    ctx.fillStyle = colors[i % colors.length]!;
    ctx.beginPath();
    ctx.arc(x, y, 7 + rnd() * 5, 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

/** A small cloud for the sky far behind the climb. */
export function paintPuff(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 240;
  const ctx = canvas.getContext('2d')!;
  const circles: Array<[number, number, number]> = [[130, 150, 80], [250, 112, 104], [380, 142, 88], [480, 164, 58]];
  for (const [color, dy] of [[P.cloudShade, 14], [P.cloud, 0]] as const) {
    ctx.fillStyle = color;
    for (const [x, y, r] of circles) {
      ctx.beginPath();
      ctx.arc(x, y + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.roundRect(60, 150 + dy, 480, 76, 38);
    ctx.fill();
  }
  return canvas;
}
