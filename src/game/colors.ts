// Palette of the painted look (docs/style.md). Warm, slightly muted
// pastels; the hero red is the one saturated colour on screen, reserved for
// the cat and for what has to be found (D-30). There is no shared dark
// outline: when a shape needs a border it is a darker tone of its own colour
// (`outlineOf`). Shadows are tinted blue-violet at low opacity, or a darker
// tone of the ground they fall on (`shadowOn`); never grey or black.

/** Every colour of the look, as '#rrggbb' strings, ready for SVG and canvas. */
export const PALETTE = {
  // Sky and light
  skyTop: '#9fcde4',
  skyHorizon: '#d6ebec',
  haze: '#f1ecd9',
  sun: '#fcd56b',
  sunGlow: '#fff4cc',
  cloud: '#ffffff',
  cloudShade: '#eef3f6',
  // Garden
  farHill: '#c3dcc8',
  hill: '#b2d4a8',
  grass: '#a6cf93',
  grassShade: '#7fae72',
  leaf: '#7fb07a',
  leafLight: '#a3cc93',
  trunk: '#a98462',
  // Warm neutrals
  cream: '#fbf3e4',
  wall: '#f5e4c8',
  wallLow: '#efd6b6',
  wood: '#dcb488',
  woodDark: '#c99d70',
  path: '#e6d8c0',
  // The cat
  fur: '#525d74',
  furLine: '#3f475a',
  furMark: '#475066',
  furLight: '#7d8aa2',
  belly: '#f4e5cc',
  bellyLine: '#d8c09c',
  earInside: '#e7b9ad',
  nose: '#d97b74',
  blush: '#ef9f95',
  eye: '#272c38',
  mouth: '#8e3a45',
  tongue: '#ef9c9c',
  // Hero red (only the cat and the targets)
  red: '#e0362f',
  redLine: '#a5221d',
  redLight: '#f26a5c',
  star: '#f7c948',
  starLine: '#c9952a',
  // Decoys and doors: far from red in hue
  blue: '#77a9cf',
  blueLine: '#5684a8',
  blueLight: '#cfe4f2',
  yellow: '#f0cd62',
  yellowLine: '#c7a03f',
  sage: '#9cc7a0',
  sageLine: '#74a47b',
  lilac: '#b2a3d6',
  lilacLine: '#8b7bb6',
  slate: '#7f8fa8',
  slateLine: '#62718b',
  teal: '#86c2bc',
  tealLine: '#62a199',
  // Night
  nightTop: '#2c3160',
  nightLow: '#5b5a91',
  nightHill: '#47487a',
  nightHillFar: '#5f5d92',
  moon: '#fbefc4',
  // Shadows (always tinted)
  shadow: '#4a4f7a',
  asphalt: '#b3b3c2',
  // Text and adult screens (never a drawing outline)
  ink: '#454b63',
} as const;

export type Tone = keyof typeof PALETTE;

/** Opacity of the tinted shadow `PALETTE.shadow` (16–20 %). */
export const SHADOW_ALPHA = 0.18;

/** '#rrggbb' → 0xrrggbb, for Phaser. */
export function toNumber(color: string): number {
  return parseInt(color.slice(1), 16);
}

/** 0xrrggbb → '#rrggbb', for SVG and canvas. */
export function toHex(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

function rgbToHsl(c: string): [number, number, number] {
  const n = toNumber(c);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const f = (n: number): number => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return `#${[f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A darker tone of the same colour: same hue, less light and a little less
 * saturated (that is how the approved pairs work: yellow #f0cd62 → #c7a03f,
 * blue #77a9cf → #5684a8). `amount` 0.25 is the usual border; 0.1 a soft shade.
 */
export function darker(color: string, amount = 0.25): string {
  const [h, s, l] = rgbToHsl(color);
  return hslToHex(h, s * Math.max(0, 1 - amount * 1.3), l * (1 - amount * 0.9));
}

/** A lighter tone of the same colour (for highlights): mixes towards white keeping the hue. */
export function lighter(color: string, amount = 0.3): string {
  const [h, s, l] = rgbToHsl(color);
  return hslToHex(h, s, l + (1 - l) * amount);
}

/** The border of a shape: a darker tone of its own colour, never a shared dark line. */
export const outlineOf = (fill: string): string => darker(fill, 0.25);

/** The shadow cast on a given ground: its own colour, darker. Use it opaque. */
export const shadowOn = (ground: string): string => darker(ground, 0.16);

/** SVG attributes for a border in the shape's own darker tone (5–7 px, round joins). */
export function ownLine(fill: string, width = 6): string {
  return `stroke="${outlineOf(fill)}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
}

/** SVG ellipse for a soft tinted shadow. */
export function shadowEllipse(cx: number, cy: number, rx: number, ry: number, alpha = SHADOW_ALPHA): string {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${PALETTE.shadow}" opacity="${alpha}"/>`;
}

/**
 * The same palette as numbers, for Phaser shapes. The first names are the
 * ones the scenes already used; they now point to the new palette.
 */
export const COLOR = {
  red: toNumber(PALETTE.red),
  darkRed: toNumber(PALETTE.redLine),
  sky: toNumber(PALETTE.skyTop),
  nightSky: toNumber(PALETTE.nightTop),
  cream: toNumber(PALETTE.cream),
  grass: toNumber(PALETTE.grass),
  wood: toNumber(PALETTE.wood),
  ink: toNumber(PALETTE.ink),
  white: 0xffffff,
  yellow: toNumber(PALETTE.sun),
  // New names
  shadow: toNumber(PALETTE.shadow),
  wall: toNumber(PALETTE.wall),
  star: toNumber(PALETTE.star),
  blue: toNumber(PALETTE.blue),
  sage: toNumber(PALETTE.sage),
  lilac: toNumber(PALETTE.lilac),
  slate: toNumber(PALETTE.slate),
} as const;
