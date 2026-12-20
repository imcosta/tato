// Drawings for "Buscar a Tato" (scene Seek). The crowd is not drawn by hand
// scene by scene: it is built from parts. A figure is a body (an animal, a fur
// and a pose) plus up to two accessories (cape, scarf, hat, bow, glasses,
// balloon, umbrella, flower) in a few colours, laid on top of each other at
// the same anchor (the middle of the feet). 15 bodies × 4 poses and about 130
// accessory drawings give thousands of different figures. Props (trees,
// parasols, stalls...) are drawn per theme.
//
// Every part is SVG written as text in its own coordinates: the anchor is
// (0, 0), up is negative y, and `box` is the part's bounds around the anchor,
// in world units (a standing cat is about 130 units tall). The scene bakes all
// parts into one or two atlas pages at load (src/game/seek/atlas.ts), so the
// whole crowd draws in a single batch. Nothing here touches Phaser: the
// content (src/content/seek.ts) reads the boxes to work out what covers what.
//
// Painted look (docs/style.md): colour blocks, borders in each shape's own
// darker tone, tinted shadows. Tato is the dark grey cat with the hero-red cape
// and the red collar with the yellow star, as the big cat.
//
// RED IN THIS GAME: the style guide keeps the hero red for the cat and the
// targets. Here that rule is relaxed on purpose for DECOYS from the second
// difficulty level on (red balloons, umbrellas, scarves, hats, parasols,
// awnings, and from the third level red capes on cats of other colours):
// with no red decoys a single red cape pops out at once and there is nothing
// to search. The drawings that carry that decoy red end in "-red" (see
// RED_DECOY_KEYS); the content decides from which level they appear.

import { PALETTE as P, darker, lighter, ownLine, shadowEllipse } from '../game/colors';
import { star } from './cat';
import { HALLWAY_LIFE_SHEET } from './hallway-life';
import type { Drawing, Sheet } from './svg';
import { TOYS_SHEET } from './toys';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One drawing of the atlas: its bounds around the anchor (world units) and its SVG. */
export interface Part {
  box: Box;
  /** SVG content in the part's own coordinates (the viewBox is `box`). */
  body: string;
  /** Pixels per world unit relative to the atlas raster: 1 for figures, less for big props. */
  quality?: number;
}

const f1 = (n: number): string => (Math.round(n * 10) / 10).toString();
const line = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${f1(width)}" stroke-linejoin="round" stroke-linecap="round"`;
const own = (fill: string, width = 2.6): string => ownLine(fill, width);

// --- Colours ---------------------------------------------------------------------------

/** The accessory colours of the crowd: soft pastels, and the decoy red. */
export const ACCESSORY_COLORS = ['blue', 'yellow', 'sage', 'lilac', 'teal', 'red'] as const;
export type AccessoryColor = (typeof ACCESSORY_COLORS)[number];

const SWATCH: Record<AccessoryColor, { base: string; line: string; light: string }> = {
  blue: { base: P.blue, line: P.blueLine, light: lighter(P.blue, 0.4) },
  yellow: { base: P.yellow, line: P.yellowLine, light: lighter(P.yellow, 0.45) },
  sage: { base: P.sage, line: P.sageLine, light: lighter(P.sage, 0.45) },
  lilac: { base: P.lilac, line: P.lilacLine, light: lighter(P.lilac, 0.45) },
  teal: { base: P.teal, line: P.tealLine, light: lighter(P.teal, 0.45) },
  // The hero red, with its own border (docs/style.md: redLine, not outlineOf).
  red: { base: P.red, line: P.redLine, light: P.redLight },
};

// --- Bodies ----------------------------------------------------------------------------

export const POSES = ['stand', 'sit', 'wave', 'lie'] as const;
export type Pose = (typeof POSES)[number];

type Pattern = 'tabby' | 'plain' | 'stripes' | 'socks' | 'patches';

interface Fur {
  base: string;
  line: string;
  mark: string;
  belly: string;
  bellyLine: string;
  pattern: Pattern;
  /** Colour of the patches ('patches') */
  patch?: string;
}

const fur = (base: string, pattern: Pattern, patch?: string): Fur => ({
  base,
  line: darker(base, 0.28),
  mark: darker(base, 0.14),
  belly: P.belly,
  bellyLine: P.bellyLine,
  pattern,
  patch,
});

/** Tato's fur: the big cat's own colours. */
const TATO_FUR: Fur = { base: P.fur, line: P.furLine, mark: P.furMark, belly: P.belly, bellyLine: P.bellyLine, pattern: 'tabby' };

export type Animal = 'cat' | 'bunny';

export interface Look {
  animal: Animal;
  fur: Fur;
  /** Tato's red collar with the star: only Tato wears it. */
  star?: boolean;
  /** A plain collar of a soft colour (some grey decoys). */
  collar?: AccessoryColor;
}

/**
 * The bodies of the crowd. 'gray' is Tato's very fur without his collar and
 * star: the main decoy. 'black' is close to it and only comes in hard levels.
 */
export const LOOKS = {
  tato: { animal: 'cat', fur: TATO_FUR, star: true },
  gray: { animal: 'cat', fur: TATO_FUR },
  graycollar: { animal: 'cat', fur: TATO_FUR, collar: 'blue' },
  cream: { animal: 'cat', fur: fur('#efe0c4', 'plain') },
  sand: { animal: 'cat', fur: fur('#e6cd8e', 'stripes') },
  silver: { animal: 'cat', fur: fur('#bcc3cf', 'stripes') },
  brown: { animal: 'cat', fur: fur('#a88c76', 'socks') },
  white: { animal: 'cat', fur: fur('#f6f2ea', 'patches', '#b9bfcb') },
  lilac: { animal: 'cat', fur: fur('#b3a8c8', 'plain') },
  black: { animal: 'cat', fur: fur('#3d404c', 'socks') },
  ginger: { animal: 'cat', fur: fur('#d9c3a0', 'patches', '#a88c76') },
  'bun-white': { animal: 'bunny', fur: fur('#f6f2ea', 'plain') },
  'bun-sand': { animal: 'bunny', fur: fur('#e2cc9c', 'plain') },
  'bun-brown': { animal: 'bunny', fur: fur('#a98d78', 'socks') },
  'bun-silver': { animal: 'bunny', fur: fur('#c2c8d2', 'plain') },
} satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;
export const LOOK_NAMES = Object.keys(LOOKS) as LookName[];

/** Where the head is in each pose (centre), for hats, glasses and the "head shows" rule. */
export const HEAD_AT: Record<Pose, { x: number; y: number }> = {
  stand: { x: 0, y: -82 },
  wave: { x: 0, y: -82 },
  sit: { x: 0, y: -71 },
  lie: { x: -32, y: -37 },
};
/** Head size: the big cat's head (360×250 in its drawing) at this scale. */
const HS = 0.21;
/** Half width and half height of a head, world units (ears not included). */
export const HEAD_RX = 180 * HS;
export const HEAD_RY = 130 * HS;

/** The head's box (with the ears) in a pose, around the anchor. */
export function headBox(pose: Pose, animal: Animal = 'cat'): Box {
  const h = HEAD_AT[pose];
  const top = animal === 'bunny' ? 62 : 36;
  return { x: h.x - HEAD_RX - 2, y: h.y - top, w: HEAD_RX * 2 + 4, h: top + HEAD_RY + 2 };
}

/** The solid part of a body (what hides what is behind it), around the anchor. */
export function bodyBox(pose: Pose): Box {
  switch (pose) {
    case 'sit':
      return { x: -38, y: -50, w: 76, h: 50 };
    case 'lie':
      return { x: -32, y: -38, w: 86, h: 38 };
    default:
      return { x: -34, y: -60, w: 68, h: 60 };
  }
}

const HEAD_PATH = 'M200 78 C326 78 380 126 380 208 C380 290 312 328 200 328 C88 328 20 290 20 208 C20 126 74 78 200 78 Z';

/** A head drawn in the big cat's coordinates (400×340, centre 200,208), scaled down to the figure. */
function head(look: Look, closed: boolean, x: number, y: number): string {
  const f = look.fur;
  const w = (units: number): string => f1(units / HS);
  const eye = (cx: number): string =>
    closed
      ? `<path d="M${cx - 26} 196 Q${cx} 220 ${cx + 26} 196" fill="none" ${line(P.eye, 2.4 / HS)}/>`
      : `<ellipse cx="${cx}" cy="194" rx="25" ry="31" fill="${P.eye}"/><circle cx="${cx - 8}" cy="181" r="11" fill="#fff"/>`;
  const marks =
    f.pattern === 'tabby' || f.pattern === 'stripes'
      ? `<path d="M178 86 Q180 106 188 118 Q200 126 212 118 Q220 106 222 86 Z" fill="${f.mark}"/>
         <path d="M140 92 Q148 112 162 116 Q168 102 166 88 Z" fill="${f.mark}"/>
         <path d="M260 92 Q252 112 238 116 Q232 102 234 88 Z" fill="${f.mark}"/>`
      : f.pattern === 'patches'
        ? `<path d="M226 90 C300 86 352 130 356 186 Q300 196 250 160 Q224 130 226 90 Z" fill="${f.patch}"/>`
        : '';
  const ears =
    look.animal === 'bunny'
      ? `<ellipse cx="146" cy="40" rx="40" ry="104" transform="rotate(-8 146 40)" fill="${f.base}" stroke="${f.line}" stroke-width="${w(2.6)}"/>
         <ellipse cx="254" cy="40" rx="40" ry="104" transform="rotate(8 254 40)" fill="${f.base}" stroke="${f.line}" stroke-width="${w(2.6)}"/>
         <ellipse cx="146" cy="44" rx="18" ry="74" transform="rotate(-8 146 44)" fill="${P.earInside}"/>
         <ellipse cx="254" cy="44" rx="18" ry="74" transform="rotate(8 254 44)" fill="${P.earInside}"/>`
      : `<path d="M44 176 L66 44 Q72 16 98 30 L196 104 Z" fill="${f.base}" stroke="${f.line}" stroke-width="${w(2.6)}" stroke-linejoin="round"/>
         <path d="M356 176 L334 44 Q328 16 302 30 L204 104 Z" fill="${f.base}" stroke="${f.line}" stroke-width="${w(2.6)}" stroke-linejoin="round"/>
         <path d="M84 128 L94 70 Q97 58 108 66 L156 104 Z" fill="${P.earInside}"/>
         <path d="M316 128 L306 70 Q303 58 292 66 L244 104 Z" fill="${P.earInside}"/>`;
  const muzzle =
    look.animal === 'bunny'
      ? `<ellipse cx="172" cy="268" rx="40" ry="32" fill="${f.belly}"/><ellipse cx="228" cy="268" rx="40" ry="32" fill="${f.belly}"/>
         <rect x="188" y="286" width="24" height="22" rx="6" fill="#fff"/>`
      : `<ellipse cx="200" cy="272" rx="100" ry="50" fill="${f.belly}"/>`;
  return `<g transform="translate(${f1(x)} ${f1(y)}) scale(${HS}) translate(-200 -208)">
    ${ears}
    <path d="${HEAD_PATH}" fill="${f.base}"/>
    ${marks}${muzzle}
    <path d="${HEAD_PATH}" fill="none" stroke="${f.line}" stroke-width="${w(2.6)}"/>
    <ellipse cx="108" cy="252" rx="26" ry="15" fill="${P.blush}" opacity="0.6"/>
    <ellipse cx="292" cy="252" rx="26" ry="15" fill="${P.blush}" opacity="0.6"/>
    <path d="M180 238 Q200 230 220 238 Q218 254 200 258 Q182 254 180 238 Z" fill="${P.nose}"/>
    ${look.animal === 'cat' ? `<path d="M176 270 Q188 284 200 270 Q212 284 224 270" fill="none" ${line(f.line, 1.7 / HS)}/>` : ''}
    ${eye(140)}${eye(260)}
  </g>`;
}

/** Tato's collar with the star, or a plain soft collar, at the neck. */
function collar(look: Look, pose: Pose): string {
  if (!look.star && !look.collar) return '';
  const h = HEAD_AT[pose];
  const cx = h.x;
  const cy = pose === 'lie' ? h.y + 25 : h.y + 27;
  const band = look.star ? SWATCH.red : SWATCH[look.collar!];
  const arc = `M${cx - 19} ${cy - 1} Q${cx} ${cy + 9} ${cx + 19} ${cy - 1}`;
  const starPart = look.star
    ? `<polygon points="${star(cx, cy + 7, 10, 0.5)}" fill="${P.star}" ${line(P.starLine, 1.6)}/>`
    : `<circle cx="${cx}" cy="${cy + 6}" r="3.6" fill="${P.sun}" ${line(P.yellowLine, 1.2)}/>`;
  return `<path d="${arc}" fill="none" ${line(band.line, 7.5)}/><path d="${arc}" fill="none" ${line(band.base, 4.8)}/>${starPart}`;
}

function stripesOn(f: Fur, paths: string[]): string {
  if (f.pattern !== 'stripes' && f.pattern !== 'tabby') return '';
  return paths.map((d) => `<path d="${d}" fill="none" ${line(f.mark, 3.6)}/>`).join('');
}

function patchOn(f: Fur, cx: number, cy: number, rx: number, ry: number): string {
  return f.pattern === 'patches' ? `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f.patch}"/>` : '';
}

const tailPath = (d: string, f: Fur, white: boolean): string =>
  `<path d="${d}" fill="none" ${line(f.line, 11)}/><path d="${d}" fill="none" ${line(f.base, 6.6)}/>` +
  (white ? `<circle cx="${d.split(' ').slice(-2)[0]}" cy="${d.split(' ').slice(-1)[0]}" r="3.4" fill="${f.belly}"/>` : '');

const pompom = (x: number, y: number, f: Fur): string => `<circle cx="${x}" cy="${y}" r="9" fill="${lighter(f.base, 0.5)}" ${line(f.line, 2.4)}/>`;

/** A whole body: shadow, tail, torso, paws, head (and Tato's collar). */
export function bodySvg(look: Look, pose: Pose): string {
  const f = look.fur;
  const h = HEAD_AT[pose];
  const bunny = look.animal === 'bunny';
  const white = f.pattern === 'socks';
  const paw = (x: number, y: number, rx = 11, ry = 6.5): string =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f.belly}" ${line(f.bellyLine, 2.2)}/>`;
  let torso = '';
  switch (pose) {
    case 'stand':
    case 'wave': {
      const body = 'M-26 0 C-37 0 -38 -22 -34 -36 C-30 -52 -18 -60 0 -60 C18 -60 30 -52 34 -36 C38 -22 37 0 26 0 Z';
      torso = `${shadowEllipse(0, -1, 40, 7)}
        ${bunny ? '' : tailPath('M26 -12 C46 -14 54 -34 48 -54', f, white)}
        <path d="${body}" fill="${f.base}"/>
        ${patchOn(f, -18, -38, 12, 14)}
        <ellipse cx="0" cy="-24" rx="${white ? 21 : 17}" ry="${white ? 22 : 19}" fill="${f.belly}"/>
        ${stripesOn(f, ['M-34 -32 Q-27 -33 -24 -27', 'M-34 -20 Q-27 -21 -24 -15', 'M34 -32 Q27 -33 24 -27', 'M34 -20 Q27 -21 24 -15'])}
        <path d="${body}" fill="none" ${line(f.line, 2.6)}/>
        ${bunny ? pompom(31, -12, f) : ''}
        ${paw(-13, -3)}${paw(13, -3)}`;
      break;
    }
    case 'sit': {
      const body = 'M-30 0 C-42 0 -44 -20 -38 -32 C-32 -45 -18 -50 0 -50 C18 -50 32 -45 38 -32 C44 -20 42 0 30 0 Z';
      torso = `${shadowEllipse(2, -1, 46, 8)}
        ${bunny ? '' : tailPath('M30 -5 C50 -3 58 -10 55 -22', f, white)}
        <path d="${body}" fill="${f.base}"/>
        ${patchOn(f, 20, -30, 12, 12)}
        <ellipse cx="0" cy="-21" rx="${white ? 22 : 19}" ry="${white ? 19 : 16}" fill="${f.belly}"/>
        ${stripesOn(f, ['M-39 -26 Q-31 -27 -28 -21', 'M39 -26 Q31 -27 28 -21'])}
        <path d="${body}" fill="none" ${line(f.line, 2.6)}/>
        <ellipse cx="-30" cy="-7" rx="12" ry="8" fill="${f.base}" ${line(f.line, 2.4)}/>
        <ellipse cx="30" cy="-7" rx="12" ry="8" fill="${f.base}" ${line(f.line, 2.4)}/>
        ${bunny ? pompom(38, -10, f) : ''}
        ${paw(-9, -4, 9, 6)}${paw(9, -4, 9, 6)}`;
      break;
    }
    case 'lie': {
      torso = `${shadowEllipse(8, -1, 54, 7)}
        ${bunny ? '' : tailPath('M50 -10 C64 -8 72 -4 80 -8', f, white)}
        <ellipse cx="10" cy="-19" rx="44" ry="19" fill="${f.base}"/>
        ${patchOn(f, 22, -24, 14, 9)}
        <ellipse cx="8" cy="-7" rx="30" ry="7" fill="${f.belly}"/>
        ${stripesOn(f, ['M8 -37 Q10 -30 6 -25', 'M22 -37 Q24 -30 20 -25', 'M36 -34 Q38 -28 34 -24'])}
        <ellipse cx="10" cy="-19" rx="44" ry="19" fill="none" ${line(f.line, 2.6)}/>
        ${bunny ? pompom(54, -16, f) : ''}
        ${paw(-24, -4, 9, 5.5)}${paw(-8, -3, 9, 5.5)}`;
      break;
    }
  }
  const arm =
    pose === 'wave'
      ? `<path d="M22 -40 C34 -48 42 -62 47 -80" fill="none" ${line(f.line, 11)}/>
         <path d="M22 -40 C34 -48 42 -62 47 -80" fill="none" ${line(f.base, 6.6)}/>
         <circle cx="48" cy="-84" r="6.5" fill="${f.belly}" ${line(f.bellyLine, 2.2)}/>`
      : '';
  return `${torso}${head(look, pose === 'lie', h.x, h.y)}${collar(look, pose)}${arm}`;
}

/** The bounds of a body in a pose (with ears, tail, shadow and the raised paw). */
export function bodyBounds(pose: Pose, animal: Animal): Box {
  const top = animal === 'bunny' ? 64 : 40;
  switch (pose) {
    case 'stand':
      return { x: -44, y: -82 - top, w: 104, h: 82 + top + 8 };
    case 'wave':
      return { x: -44, y: -92 - Math.max(0, top - 10), w: 104, h: 92 + Math.max(0, top - 10) + 8 };
    case 'sit':
      return { x: -50, y: -71 - top, w: 116, h: 71 + top + 8 };
    case 'lie':
      return { x: -74, y: -37 - top, w: 164, h: 37 + top + 8 };
  }
}

// --- Accessories --------------------------------------------------------------------------

export const ACCESSORIES = ['cape', 'scarf', 'beanie', 'cone', 'bow', 'glasses', 'balloon', 'umbrella', 'flower'] as const;
export type Accessory = (typeof ACCESSORIES)[number];

/** Which poses each accessory is drawn for, and in which colours. */
export const ACCESSORY_RULES: Record<Accessory, { poses: Pose[]; colors: AccessoryColor[]; front: (pose: Pose) => boolean; cats?: boolean }> = {
  cape: { poses: ['stand', 'sit', 'wave', 'lie'], colors: [...ACCESSORY_COLORS], front: (p) => p === 'lie' },
  scarf: { poses: ['stand', 'sit', 'wave'], colors: [...ACCESSORY_COLORS], front: () => true },
  beanie: { poses: ['stand', 'sit', 'wave'], colors: [...ACCESSORY_COLORS], front: () => true, cats: true },
  cone: { poses: ['stand', 'sit', 'wave'], colors: ['blue', 'yellow', 'sage', 'lilac', 'teal', 'red'], front: () => true, cats: true },
  bow: { poses: ['stand', 'sit', 'wave', 'lie'], colors: ['blue', 'yellow', 'sage', 'lilac', 'teal'], front: () => true },
  glasses: { poses: ['stand', 'sit', 'wave'], colors: ['blue'], front: () => true },
  balloon: { poses: ['stand', 'wave'], colors: [...ACCESSORY_COLORS], front: () => false },
  umbrella: { poses: ['stand', 'sit'], colors: [...ACCESSORY_COLORS], front: () => true },
  flower: { poses: ['stand', 'sit'], colors: ['yellow', 'lilac', 'blue'], front: () => true },
};

/** Two accessories that cannot be worn together. */
export function accessoriesClash(a: Accessory, b: Accessory): boolean {
  const pair = (x: Accessory, y: Accessory): boolean => (a === x && b === y) || (a === y && b === x);
  if (a === b) return true;
  const hats: Accessory[] = ['beanie', 'cone', 'bow'];
  if (hats.includes(a) && hats.includes(b)) return true;
  return pair('umbrella', 'cone') || pair('umbrella', 'balloon') || pair('umbrella', 'flower') || pair('balloon', 'flower') || pair('scarf', 'cape');
}

/** The key of an accessory drawing. */
export const accessoryKey = (a: Accessory, color: AccessoryColor, pose: Pose): string => `a-${a}-${color}-${pose}`;
/** The key of a body drawing. */
export const bodyKey = (look: LookName, pose: Pose): string => `b-${look}-${pose}`;

function accessorySvg(a: Accessory, color: AccessoryColor, pose: Pose): { body: string; box: Box } {
  const c = SWATCH[color];
  const h = HEAD_AT[pose];
  const top = h.y - HEAD_RY;
  switch (a) {
    case 'cape': {
      if (pose === 'lie') {
        const d = 'M-8 -36 C10 -44 38 -42 52 -30 L57 -8 Q50 -3 45 -9 Q38 -3 31 -9 Q24 -3 17 -9 Q10 -3 3 -9 Q-4 -3 -8 -11 Z';
        return {
          box: { x: -12, y: -46, w: 72, h: 46 },
          body: `<path d="${d}" fill="${c.base}"/><path d="M4 -38 C14 -40 26 -40 34 -36 L32 -22 Q18 -26 6 -24 Z" fill="${c.light}" opacity="0.6"/><path d="${d}" fill="none" ${line(c.line, 2.6)}/>`,
        };
      }
      // A hero cape that flares out on both sides of the body, a little more to one side, like in the wind.
      const sit = pose === 'sit';
      const t = sit ? -48 : -58;
      const left = sit ? -64 : -58;
      const right = sit ? 72 : 68;
      const n = 8;
      let edge = '';
      for (let i = 1; i <= n; i++) {
        const x0 = right + ((left - right) * (i - 1)) / n;
        const x1 = right + ((left - right) * i) / n;
        edge += ` Q${f1((x0 + x1) / 2)} 5 ${f1(x1)} -1`;
      }
      const d = `M-17 ${t} L17 ${t} C34 ${t + 14} ${right - 6} ${t + 34} ${right} -2${edge} C${left + 6} ${t + 34} -34 ${t + 14} -17 ${t} Z`;
      const shine = `M${left + 9} -6 C${left + 14} ${t + 32} -30 ${t + 16} -15 ${t + 4} L-8 ${t + 8} C-22 ${t + 22} ${left + 26} ${t + 38} ${left + 22} -6 Z`;
      const fold = `M${right - 20} -4 C${right - 24} ${t + 34} 28 ${t + 20} 18 ${t + 8} L26 ${t + 10} C36 ${t + 24} ${right - 10} ${t + 38} ${right - 8} -4 Z`;
      return {
        box: { x: left - 6, y: t - 4, w: right - left + 12, h: -t + 12 },
        body: `<path d="${d}" fill="${c.base}"/>
          <path d="${shine}" fill="${c.light}" opacity="0.7"/>
          <path d="${fold}" fill="${c.line}" opacity="0.35"/>
          <path d="${d}" fill="none" ${line(c.line, 2.8)}/>`,
      };
    }
    case 'scarf': {
      const y = h.y + 27;
      const arc = `M${h.x - 21} ${y - 2} Q${h.x} ${y + 10} ${h.x + 21} ${y - 2}`;
      const tail = `M${h.x + 8} ${y + 2} L${h.x + 16} ${y + 24} L${h.x + 6} ${y + 26} L${h.x + 1} ${y + 5} Z`;
      return {
        box: { x: h.x - 28, y: y - 10, w: 56, h: 42 },
        body: `<path d="${tail}" fill="${c.base}" ${line(c.line, 2.2)}/>
          <path d="M${h.x + 6} ${y + 15} L${h.x + 14} ${y + 14}" fill="none" ${line(c.light, 2.4)}/>
          <path d="${arc}" fill="none" ${line(c.line, 10)}/><path d="${arc}" fill="none" ${line(c.base, 7)}/>
          <path d="M${h.x - 12} ${y + 2} L${h.x - 8} ${y + 4} M${h.x + 2} ${y + 4} L${h.x + 6} ${y + 3}" fill="none" ${line(c.light, 2.2)}/>`,
      };
    }
    case 'beanie': {
      const d = `M${h.x - 27} ${top + 9} C${h.x - 26} ${top - 18} ${h.x + 26} ${top - 18} ${h.x + 27} ${top + 9} Z`;
      return {
        box: { x: h.x - 32, y: top - 26, w: 64, h: 42 },
        body: `<path d="${d}" fill="${c.base}" ${line(c.line, 2.4)}/>
          <path d="M${h.x - 14} ${top - 4} Q${h.x - 4} ${top - 12} ${h.x + 8} ${top - 9}" fill="none" ${line(c.light, 3)}/>
          <rect x="${h.x - 29}" y="${top + 3}" width="58" height="10" rx="5" fill="${c.light}" ${line(c.line, 2.2)}/>
          <circle cx="${h.x}" cy="${top - 15}" r="6.5" fill="${c.light}" ${line(c.line, 2)}/>`,
      };
    }
    case 'cone': {
      const d = `M${h.x - 14} ${top + 6} L${h.x + 4} ${top - 32} L${h.x + 16} ${top + 4} Z`;
      return {
        box: { x: h.x - 20, y: top - 44, w: 42, h: 56 },
        body: `<path d="${d}" fill="${c.base}" ${line(c.line, 2.4)}/>
          <circle cx="${h.x - 2}" cy="${top - 4}" r="2.6" fill="${c.light}"/><circle cx="${h.x + 7}" cy="${top - 14}" r="2.4" fill="${c.light}"/><circle cx="${h.x + 6}" cy="${top}" r="2.2" fill="${c.light}"/>
          <circle cx="${h.x + 4}" cy="${top - 35}" r="5.5" fill="${P.sunGlow}" ${line(P.yellowLine, 1.8)}/>`,
      };
    }
    case 'bow': {
      const bx = h.x - 22;
      const by = top + 2;
      return {
        box: { x: bx - 16, y: by - 12, w: 32, h: 24 },
        body: `<path d="M${bx} ${by} L${bx - 13} ${by - 9} L${bx - 13} ${by + 9} Z" fill="${c.base}" ${line(c.line, 2)}/>
          <path d="M${bx} ${by} L${bx + 13} ${by - 9} L${bx + 13} ${by + 9} Z" fill="${c.base}" ${line(c.line, 2)}/>
          <circle cx="${bx}" cy="${by}" r="4" fill="${c.light}" ${line(c.line, 1.8)}/>`,
      };
    }
    case 'glasses': {
      const ey = h.y - 3;
      const rim = P.slateLine;
      return {
        box: { x: h.x - 26, y: ey - 12, w: 52, h: 24 },
        body: `<circle cx="${h.x - 12.6}" cy="${ey}" r="8.6" fill="${P.blueLight}" fill-opacity="0.45" ${line(rim, 2.4)}/>
          <circle cx="${h.x + 12.6}" cy="${ey}" r="8.6" fill="${P.blueLight}" fill-opacity="0.45" ${line(rim, 2.4)}/>
          <path d="M${h.x - 4} ${ey - 1} Q${h.x} ${ey - 4} ${h.x + 4} ${ey - 1}" fill="none" ${line(rim, 2.2)}/>`,
      };
    }
    case 'balloon': {
      const [sx, sy, bx, by] = pose === 'wave' ? [48, -88, 54, -152] : [30, -28, 42, -136];
      return {
        box: { x: Math.min(sx, bx) - 18, y: by - 24, w: 40, h: sy - by + 28 },
        body: `<path d="M${sx} ${sy} C${sx + 8} ${(sy + by) / 2} ${bx - 8} ${(sy + by) / 2} ${bx} ${by + 20}" fill="none" ${line(P.slate, 1.6)}/>
          <path d="M${bx - 4} ${by + 23} L${bx} ${by + 17} L${bx + 4} ${by + 23} Z" fill="${c.line}"/>
          <ellipse cx="${bx}" cy="${by}" rx="15" ry="19" fill="${c.base}" ${line(c.line, 2.4)}/>
          <ellipse cx="${bx - 5}" cy="${by - 8}" rx="4.5" ry="6.5" fill="#fff" opacity="0.55"/>`,
      };
    }
    case 'umbrella': {
      const cy = top - 22;
      const d = `M${h.x - 50} ${cy} Q${h.x - 46} ${cy - 46} ${h.x + 4} ${cy - 48} Q${h.x + 54} ${cy - 46} ${h.x + 58} ${cy}
        Q${h.x + 49} ${cy - 7} ${h.x + 40} ${cy} Q${h.x + 31} ${cy - 7} ${h.x + 22} ${cy} Q${h.x + 13} ${cy - 7} ${h.x + 4} ${cy}
        Q${h.x - 5} ${cy - 7} ${h.x - 14} ${cy} Q${h.x - 23} ${cy - 7} ${h.x - 32} ${cy} Q${h.x - 41} ${cy - 7} ${h.x - 50} ${cy} Z`;
      const hy = pose === 'sit' ? -30 : -36;
      return {
        box: { x: h.x - 56, y: cy - 58, w: 120, h: hy - cy + 70 },
        body: `<path d="M${h.x + 4} ${cy - 2} L${h.x + 40} ${hy} Q${h.x + 42} ${hy + 8} ${h.x + 35} ${hy + 8}" fill="none" ${line(P.slateLine, 2.6)}/>
          <path d="${d}" fill="${c.base}"/>
          <path d="M${h.x + 4} ${cy - 47} Q${h.x - 12} ${cy - 30} ${h.x - 14} ${cy} L${h.x + 4} ${cy} Z" fill="${c.light}" opacity="0.75"/>
          <path d="${d}" fill="none" ${line(c.line, 2.6)}/>
          <circle cx="${h.x + 4}" cy="${cy - 52}" r="3.5" fill="${c.line}"/>`,
      };
    }
    case 'flower': {
      const [x, y] = pose === 'sit' ? [-24, -40] : [-30, -50];
      const petals = [0, 72, 144, 216, 288]
        .map((a) => `<circle cx="${f1(x + Math.cos((a * Math.PI) / 180) * 6)}" cy="${f1(y + Math.sin((a * Math.PI) / 180) * 6)}" r="5" fill="${c.base}" ${line(c.line, 1.4)}/>`)
        .join('');
      return {
        box: { x: x - 14, y: y - 14, w: 28, h: 44 },
        body: `<path d="M${x} ${y} Q${x + 3} ${y + 14} ${x + 1} ${y + 28}" fill="none" ${line(P.sageLine, 2.6)}/>
          <ellipse cx="${x + 6}" cy="${y + 16}" rx="5" ry="2.6" fill="${P.sage}" transform="rotate(-30 ${x + 6} ${y + 16})"/>
          ${petals}<circle cx="${x}" cy="${y}" r="3.6" fill="${P.sun}"/>`,
      };
    }
  }
}

// --- Props -------------------------------------------------------------------------------

export type Theme = 'park' | 'beach' | 'fair';
export const THEMES: Theme[] = ['park', 'beach', 'fair'];

/** What the content needs to know about a prop. All boxes are around the anchor (the middle of its base). */
export interface PropInfo {
  /** Parts of it that hide what stands behind. */
  solids: Box[];
  /** Ground taken: nobody stands there. */
  footprint: Box;
  /** Lies flat on the ground: drawn under every figure. */
  flat?: boolean;
  /** Flies above the crowd (kites): drawn over everything. */
  floats?: boolean;
  /** Something stands behind its lower part and still shows (bushes, counters): a hiding place. */
  hides?: boolean;
  /** Can sit on water (boats, ducks). */
  water?: boolean;
}

interface PropDef extends PropInfo {
  box: Box;
  body: string;
  quality?: number;
}

const blobs = (list: Array<[number, number, number]>, fill: string): string =>
  list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');

function roundTree(leaf: string, leafLight: string): PropDef {
  const crown: Array<[number, number, number]> = [[-62, -150, 56], [0, -190, 70], [62, -150, 56], [-30, -120, 52], [34, -118, 54], [0, -146, 64]];
  return {
    box: { x: -132, y: -268, w: 264, h: 282 },
    body: `${shadowEllipse(0, 0, 92, 16)}
      <path d="M-14 0 L-10 -110 L10 -110 L14 0 Q0 6 -14 0 Z" fill="${P.trunk}"/>
      <path d="M-4 -60 L-26 -92 M4 -76 L24 -104" fill="none" ${line(P.trunk, 8)}/>
      ${blobs(crown.map(([x, y, r]) => [x, y + 6, r + 4]), darker(leaf, 0.12))}
      ${blobs(crown, leaf)}
      ${blobs([[-40, -176, 26], [14, -214, 30], [-70, -146, 18]], leafLight)}`,
    solids: [{ x: -110, y: -254, w: 220, h: 170 }, { x: -12, y: -110, w: 24, h: 110 }],
    footprint: { x: -26, y: -16, w: 52, h: 22 },
  };
}

function pineTree(): PropDef {
  const tier = (y: number, w: number, h: number, fill: string): string => `<path d="M${-w} ${y} Q0 ${y + 12} ${w} ${y} L8 ${y - h} Q0 ${y - h - 6} -8 ${y - h} Z" fill="${fill}"/>`;
  const dark = darker(P.leaf, 0.18);
  return {
    box: { x: -84, y: -262, w: 168, h: 276 },
    body: `${shadowEllipse(0, 0, 60, 12)}<rect x="-11" y="-40" width="22" height="42" rx="6" fill="${P.trunk}"/>
      ${tier(-36, 76, 90, dark)}${tier(-96, 62, 86, P.leaf)}${tier(-152, 46, 80, darker(P.leaf, 0.08))}${tier(-200, 30, 58, P.leafLight)}`,
    solids: [{ x: -60, y: -240, w: 120, h: 200 }],
    footprint: { x: -24, y: -14, w: 48, h: 20 },
  };
}

function bush(leaf: string): PropDef {
  const list: Array<[number, number, number]> = [[-44, -30, 30], [0, -44, 40], [44, -30, 30], [-20, -22, 30], [24, -22, 30]];
  return {
    box: { x: -82, y: -92, w: 164, h: 100 },
    body: `${shadowEllipse(0, -2, 76, 10)}${blobs(list.map(([x, y, r]) => [x, y + 4, r]), darker(leaf, 0.14))}${blobs(list, leaf)}
      ${blobs([[-8, -62, 14], [-48, -44, 10], [36, -46, 10]], lighter(leaf, 0.3))}
      <circle cx="-30" cy="-36" r="4" fill="${P.cream}"/><circle cx="22" cy="-50" r="4" fill="${P.lilac}"/><circle cx="46" cy="-28" r="4" fill="${P.cream}"/>`,
    solids: [{ x: -70, y: -80, w: 140, h: 80 }],
    footprint: { x: -66, y: -24, w: 132, h: 28 },
    hides: true,
  };
}

function hedge(): PropDef {
  const g = darker(P.grassShade, 0.05);
  return {
    box: { x: -132, y: -78, w: 264, h: 86 },
    body: `${shadowEllipse(0, -2, 128, 10)}<rect x="-124" y="-66" width="248" height="66" rx="30" fill="${darker(g, 0.12)}"/>
      <rect x="-124" y="-70" width="248" height="62" rx="30" fill="${g}"/>
      <rect x="-104" y="-62" width="150" height="14" rx="7" fill="${lighter(g, 0.25)}"/>`,
    solids: [{ x: -124, y: -70, w: 248, h: 70 }],
    footprint: { x: -124, y: -24, w: 248, h: 28 },
    hides: true,
  };
}

function bench(): PropDef {
  return {
    box: { x: -82, y: -64, w: 164, h: 72 },
    body: `${shadowEllipse(0, -2, 76, 8)}
      <rect x="-66" y="-30" width="10" height="30" rx="4" fill="${P.woodDark}"/><rect x="56" y="-30" width="10" height="30" rx="4" fill="${P.woodDark}"/>
      <rect x="-76" y="-60" width="152" height="14" rx="7" fill="${P.wood}" ${own(P.wood, 2.4)}/>
      <rect x="-76" y="-40" width="152" height="14" rx="7" fill="${P.wood}" ${own(P.wood, 2.4)}/>`,
    solids: [{ x: -76, y: -60, w: 152, h: 36 }],
    footprint: { x: -76, y: -20, w: 152, h: 22 },
  };
}

function fountain(): PropDef {
  const stone = '#ded6c8';
  const water = '#bfe2ef';
  return {
    box: { x: -176, y: -236, w: 352, h: 250 },
    quality: 0.8,
    body: `${shadowEllipse(0, -4, 172, 26)}
      <ellipse cx="0" cy="-40" rx="164" ry="44" fill="${darker(stone, 0.12)}"/>
      <path d="M-164 -40 L-164 -14 Q0 30 164 -14 L164 -40 Z" fill="${stone}"/>
      <ellipse cx="0" cy="-42" rx="150" ry="34" fill="${water}"/>
      <ellipse cx="-50" cy="-48" rx="40" ry="8" fill="#fff" opacity="0.5"/>
      <rect x="-14" y="-140" width="28" height="100" rx="10" fill="${stone}" ${own(stone, 2.4)}/>
      <ellipse cx="0" cy="-140" rx="56" ry="14" fill="${stone}" ${own(stone, 2.4)}/>
      <path d="M0 -150 C-10 -200 -50 -210 -70 -160 M0 -150 C10 -200 50 -210 70 -160 M0 -150 L0 -222" fill="none" ${line(water, 9)}/>
      <circle cx="-70" cy="-152" r="6" fill="${water}"/><circle cx="70" cy="-152" r="6" fill="${water}"/>
      <path d="M-164 -40 L-164 -14 Q0 30 164 -14 L164 -40" fill="none" ${own(stone, 2.6)}/>`,
    solids: [{ x: -164, y: -60, w: 328, h: 60 }, { x: -20, y: -150, w: 40, h: 110 }],
    footprint: { x: -168, y: -82, w: 336, h: 90 },
  };
}

function lamppost(): PropDef {
  return {
    box: { x: -24, y: -214, w: 48, h: 222 },
    body: `${shadowEllipse(0, -2, 18, 5)}<rect x="-5" y="-176" width="10" height="176" rx="5" fill="${P.slate}"/>
      <rect x="-12" y="-14" width="24" height="14" rx="5" fill="${P.slateLine}"/>
      <path d="M-16 -176 L16 -176 L12 -204 L-12 -204 Z" fill="${P.sunGlow}" ${own(P.slate, 2.4)}/>
      <rect x="-18" y="-210" width="36" height="8" rx="4" fill="${P.slate}"/>`,
    solids: [{ x: -5, y: -176, w: 10, h: 176 }],
    footprint: { x: -12, y: -10, w: 24, h: 12 },
  };
}

function flowerbed(): PropDef {
  const dots = [
    [-60, -8, P.lilac],
    [-36, -16, P.cream],
    [-12, -6, P.yellow],
    [14, -18, P.lilac],
    [38, -8, P.blue],
    [60, -14, P.cream],
    [-46, 4, P.yellow],
    [28, 6, P.lilac],
  ] as const;
  return {
    box: { x: -92, y: -40, w: 184, h: 60 },
    body: `<ellipse cx="0" cy="-4" rx="86" ry="26" fill="#c9a98a"/><ellipse cx="0" cy="-8" rx="80" ry="20" fill="${P.grassShade}"/>
      ${dots.map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}" ${own(c, 1.6)}/>`).join('')}`,
    solids: [],
    footprint: { x: -86, y: -28, w: 172, h: 50 },
    flat: true,
  };
}

function blanket(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  const stripes = [-48, -16, 16, 48].map((x) => `<rect x="${x - 8}" y="-58" width="16" height="64" fill="${s.light}" opacity="0.8"/>`).join('');
  return {
    box: { x: -76, y: -66, w: 152, h: 80 },
    body: `<path d="M-64 -56 L66 -60 L72 6 L-70 8 Z" fill="${s.base}"/>${stripes}<path d="M-64 -56 L66 -60 L72 6 L-70 8 Z" fill="none" ${line(s.line, 2.4)}/>
      <circle cx="40" cy="-30" r="9" fill="${P.wood}" ${own(P.wood, 1.8)}/><rect x="-40" y="-40" width="26" height="18" rx="5" fill="${P.cream}" ${own(P.cream, 1.8)}/>`,
    solids: [],
    footprint: { x: -60, y: -50, w: 120, h: 50 },
    flat: true,
  };
}

function kite(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -40, y: -150, w: 92, h: 160 },
    body: `<path d="M0 -60 Q14 -30 0 -10 Q-14 10 6 6" fill="none" ${line(P.slate, 1.8)}/>
      <path d="M2 -24 L-6 -18 L4 -14 Z M0 -4 L-8 0 L2 4 Z" fill="${s.light}"/>
      <path d="M0 -144 L34 -104 L0 -60 L-34 -104 Z" fill="${s.base}"/>
      <path d="M0 -144 L0 -60 L-34 -104 Z" fill="${s.light}" opacity="0.7"/>
      <path d="M0 -144 L34 -104 L0 -60 L-34 -104 Z" fill="none" ${line(s.line, 2.6)}/>`,
    solids: [{ x: -30, y: -140, w: 60, h: 76 }],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    floats: true,
  };
}

function duck(): PropDef {
  return {
    box: { x: -30, y: -46, w: 62, h: 52 },
    body: `<ellipse cx="0" cy="-4" rx="28" ry="5" fill="#fff" opacity="0.5"/>
      <path d="M-24 -14 Q-26 -32 -2 -30 L10 -28 Q26 -28 24 -12 Q22 -2 0 -2 Q-22 -2 -24 -14 Z" fill="${P.sunGlow}" ${line(P.yellowLine, 2)}/>
      <circle cx="14" cy="-32" r="10" fill="${P.sunGlow}" ${line(P.yellowLine, 2)}/>
      <path d="M22 -33 L30 -30 L22 -27 Z" fill="${P.yellow}"/><circle cx="16" cy="-35" r="2" fill="${P.eye}"/>`,
    solids: [],
    footprint: { x: -24, y: -10, w: 48, h: 12 },
    water: true,
  };
}

// Beach

function parasol(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  const canopy = 'M-92 -150 Q-84 -214 0 -218 Q84 -214 92 -150 Q78 -160 62 -150 Q46 -160 30 -150 Q15 -160 0 -150 Q-15 -160 -30 -150 Q-46 -160 -62 -150 Q-78 -160 -92 -150 Z';
  const stripe = (x0: number, x1: number): string => `<path d="M${x0} -150 Q${x0 * 0.7} -200 0 -217 Q${x1 * 0.7} -200 ${x1} -150 Z" fill="${P.cream}"/>`;
  return {
    box: { x: -100, y: -232, w: 200, h: 244 },
    body: `${shadowEllipse(6, -2, 86, 16)}<rect x="-3.5" y="-212" width="7" height="212" rx="3.5" fill="${P.woodDark}"/>
      <path d="${canopy}" fill="${s.base}"/>${stripe(-62, -30)}${stripe(30, 62)}
      <path d="${canopy}" fill="none" ${line(s.line, 2.8)}/><circle cx="0" cy="-222" r="5" fill="${s.line}"/>`,
    solids: [{ x: -90, y: -216, w: 180, h: 66 }],
    footprint: { x: -10, y: -8, w: 20, h: 10 },
  };
}

function towel(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -62, y: -40, w: 124, h: 52 },
    body: `<rect x="-56" y="-34" width="112" height="40" rx="6" fill="${s.base}"/>
      <rect x="-56" y="-22" width="112" height="9" fill="${P.cream}" opacity="0.85"/>
      <rect x="-56" y="-34" width="112" height="40" rx="6" fill="none" ${line(s.line, 2.2)}/>`,
    solids: [],
    footprint: { x: -56, y: -30, w: 112, h: 30 },
    flat: true,
  };
}

const SAND = '#efdcae';
const SAND_DARK = '#dcc38c';

function sandcastle(): PropDef {
  const flag = SWATCH.blue;
  return {
    box: { x: -70, y: -148, w: 140, h: 156 },
    body: `${shadowEllipse(0, -2, 64, 10)}
      <path d="M-58 0 L-58 -56 L-40 -56 L-40 -48 L-28 -48 L-28 -56 L-10 -56 L-10 0 Z" fill="${SAND}" ${own(SAND, 2.4)}/>
      <path d="M10 0 L10 -56 L28 -56 L28 -48 L40 -48 L40 -56 L58 -56 L58 0 Z" fill="${SAND}" ${own(SAND, 2.4)}/>
      <path d="M-30 0 L-30 -94 L-16 -94 L-16 -86 L-6 -86 L-6 -94 L6 -94 L6 -86 L16 -86 L16 -94 L30 -94 L30 0 Z" fill="${SAND}" ${own(SAND, 2.4)}/>
      <path d="M-10 0 L-10 -26 Q0 -38 10 -26 L10 0 Z" fill="${SAND_DARK}"/>
      <path d="M0 -94 L0 -140" fill="none" ${line(P.woodDark, 3)}/><path d="M0 -140 L26 -132 L0 -122 Z" fill="${flag.base}" ${line(flag.line, 2)}/>`,
    solids: [{ x: -58, y: -94, w: 116, h: 94 }],
    footprint: { x: -60, y: -26, w: 120, h: 30 },
    hides: true,
  };
}

function palm(): PropDef {
  const frond = (rot: number, fill: string): string =>
    `<path d="M0 0 Q40 -26 92 -8 Q50 -4 0 8 Z" fill="${fill}" transform="translate(10 -236) rotate(${rot})"/>`;
  return {
    box: { x: -110, y: -300, w: 230, h: 312 },
    quality: 0.75,
    body: `${shadowEllipse(14, -2, 74, 12)}
      <path d="M-12 0 Q-8 -130 10 -236 L24 -234 Q8 -130 14 0 Z" fill="${P.trunk}"/>
      <path d="M-6 -60 L14 -60 M-4 -120 L14 -118 M0 -180 L18 -176" fill="none" ${line(darker(P.trunk, 0.15), 4)}/>
      ${frond(-160, darker(P.leaf, 0.12))}${frond(-120, P.leaf)}${frond(-60, P.leaf)}${frond(-20, darker(P.leaf, 0.12))}${frond(-90, P.leafLight)}${frond(20, P.leaf)}${frond(160, P.leafLight)}
      <circle cx="4" cy="-232" r="8" fill="${P.woodDark}"/><circle cx="18" cy="-228" r="8" fill="${P.woodDark}"/>`,
    solids: [{ x: -90, y: -290, w: 200, h: 90 }, { x: -10, y: -230, w: 26, h: 230 }],
    footprint: { x: -18, y: -12, w: 40, h: 16 },
  };
}

function deckchair(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -56, y: -84, w: 112, h: 92 },
    body: `${shadowEllipse(0, -2, 50, 8)}
      <path d="M-40 0 L20 -74 M40 0 L-14 -40" fill="none" ${line(P.woodDark, 5)}/>
      <path d="M-30 -10 L22 -74 L34 -66 L-16 -4 Z" fill="${s.base}"/>
      <path d="M-24 -18 L28 -70 M-18 -10 L32 -62" fill="none" ${line(P.cream, 3)}/>
      <path d="M-30 -10 L22 -74 L34 -66 L-16 -4 Z" fill="none" ${line(s.line, 2.2)}/>`,
    solids: [{ x: -30, y: -74, w: 64, h: 70 }],
    footprint: { x: -44, y: -18, w: 88, h: 22 },
    hides: true,
  };
}

function boat(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -92, y: -186, w: 184, h: 196 },
    body: `<ellipse cx="0" cy="0" rx="84" ry="8" fill="#fff" opacity="0.45"/>
      <path d="M-84 -36 L84 -36 Q70 0 50 0 L-50 0 Q-70 0 -84 -36 Z" fill="${P.cream}" ${own(P.cream, 2.6)}/>
      <rect x="-84" y="-40" width="168" height="10" rx="5" fill="${s.base}"/>
      <path d="M2 -40 L2 -180" fill="none" ${line(P.woodDark, 5)}/>
      <path d="M8 -176 Q70 -110 64 -52 L8 -52 Z" fill="${s.light}" ${line(s.line, 2.4)}/>
      <path d="M-4 -150 Q-52 -100 -56 -52 L-4 -52 Z" fill="${P.cream}" ${own(P.cream, 2.4)}/>`,
    solids: [{ x: -84, y: -40, w: 168, h: 40 }],
    footprint: { x: -84, y: -24, w: 168, h: 28 },
    water: true,
  };
}

function beachBall(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -24, y: -44, w: 48, h: 50 },
    body: `${shadowEllipse(2, -1, 18, 4)}<circle cx="0" cy="-20" r="19" fill="${P.cream}"/>
      <path d="M0 -39 Q-14 -20 0 -1 Q-20 -6 -19 -20 Q-18 -36 0 -39 Z" fill="${s.base}"/>
      <path d="M0 -39 Q14 -20 0 -1 Q20 -6 19 -20 Q18 -36 0 -39 Z" fill="${SWATCH.yellow.base}"/>
      <circle cx="0" cy="-20" r="19" fill="none" ${line(s.line, 2)}/>`,
    solids: [],
    footprint: { x: -18, y: -10, w: 36, h: 12 },
  };
}

function bucket(): PropDef {
  const s = SWATCH.teal;
  return {
    box: { x: -30, y: -50, w: 60, h: 56 },
    body: `${shadowEllipse(0, -1, 22, 4)}<path d="M-18 -34 L18 -34 L14 0 L-14 0 Z" fill="${s.base}" ${line(s.line, 2)}/>
      <path d="M-18 -34 Q0 -60 18 -34" fill="none" ${line(s.line, 2)}/><path d="M20 -6 L28 -40" fill="none" ${line(P.yellowLine, 3)}/>
      <ellipse cx="29" cy="-42" rx="5" ry="7" fill="${P.yellow}"/>`,
    solids: [],
    footprint: { x: -18, y: -10, w: 36, h: 12 },
  };
}

function tower(): PropDef {
  const wood = P.wood;
  return {
    box: { x: -76, y: -266, w: 152, h: 274 },
    quality: 0.75,
    body: `${shadowEllipse(0, -2, 64, 10)}
      <path d="M-48 0 L-36 -150 M48 0 L36 -150 M-44 -60 L44 -100 M44 -60 L-44 -100" fill="none" ${line(P.woodDark, 7)}/>
      <rect x="-56" y="-166" width="112" height="22" rx="6" fill="${wood}" ${own(wood, 2.4)}/>
      <rect x="-44" y="-226" width="88" height="62" rx="8" fill="${P.cream}" ${own(P.cream, 2.4)}/>
      <rect x="-30" y="-214" width="60" height="28" rx="6" fill="${P.blueLight}"/>
      <path d="M-62 -222 L0 -260 L62 -222 Z" fill="${P.teal}" ${line(P.tealLine, 2.6)}/>`,
    solids: [{ x: -56, y: -260, w: 112, h: 116 }],
    footprint: { x: -54, y: -16, w: 108, h: 20 },
  };
}

function rock(): PropDef {
  const g = '#b9b6b0';
  return {
    box: { x: -66, y: -60, w: 132, h: 68 },
    body: `${shadowEllipse(0, -2, 60, 8)}<path d="M-58 0 Q-64 -34 -30 -50 Q0 -62 30 -48 Q62 -34 58 0 Z" fill="${g}"/>
      <path d="M-30 -42 Q-6 -52 18 -44" fill="none" ${line(lighter(g, 0.35), 6)}/><path d="M-58 0 Q-64 -34 -30 -50 Q0 -62 30 -48 Q62 -34 58 0 Z" fill="none" ${own(g, 2.4)}/>`,
    solids: [{ x: -56, y: -50, w: 112, h: 50 }],
    footprint: { x: -58, y: -24, w: 116, h: 26 },
    hides: true,
  };
}

// Fair

function stall(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  const awning = 'M-108 -178 L108 -178 L116 -142 Q103 -130 87 -142 Q72 -130 58 -142 Q43 -130 29 -142 Q14 -130 0 -142 Q-14 -130 -29 -142 Q-43 -130 -58 -142 Q-72 -130 -87 -142 Q-103 -130 -116 -142 Z';
  const stripes = [-87, -29, 29, 87].map((x) => `<path d="M${x - 14} -178 L${x + 14} -178 L${x + 15} -142 L${x - 15} -142 Z" fill="${P.cream}"/>`).join('');
  const goods = [-70, -46, -22, 24, 48, 72]
    .map((x, i) => `<circle cx="${x}" cy="-64" r="10" fill="${[P.sage, P.yellow, P.lilac][i % 3]}" ${own([P.sage, P.yellow, P.lilac][i % 3]!, 1.8)}/>`)
    .join('');
  return {
    box: { x: -122, y: -190, w: 244, h: 200 },
    quality: 0.75,
    body: `${shadowEllipse(0, -2, 112, 14)}
      <rect x="-100" y="-160" width="8" height="160" rx="4" fill="${P.woodDark}"/><rect x="92" y="-160" width="8" height="160" rx="4" fill="${P.woodDark}"/>
      ${goods}
      <rect x="-104" y="-56" width="208" height="56" rx="8" fill="${P.wood}"/>
      <rect x="-104" y="-56" width="208" height="12" rx="6" fill="${lighter(P.wood, 0.3)}"/>
      <rect x="-104" y="-56" width="208" height="56" rx="8" fill="none" ${own(P.wood, 2.6)}/>
      <path d="${awning}" fill="${s.base}"/>${stripes}<path d="${awning}" fill="none" ${line(s.line, 2.8)}/>`,
    solids: [{ x: -104, y: -56, w: 208, h: 56 }, { x: -112, y: -178, w: 224, h: 40 }],
    footprint: { x: -106, y: -30, w: 212, h: 34 },
    hides: true,
  };
}

function tent(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -112, y: -248, w: 224, h: 258 },
    quality: 0.75,
    body: `${shadowEllipse(0, -2, 104, 14)}
      <path d="M-100 0 L-100 -100 L100 -100 L100 0 Z" fill="${P.cream}"/>
      <path d="M-60 0 L-60 -100 L-20 -100 L-20 0 Z M20 0 L20 -100 L60 -100 L60 0 Z" fill="${s.light}"/>
      <path d="M-24 0 Q0 -70 24 0 Z" fill="${darker(s.base, 0.2)}"/>
      <path d="M-100 0 L-100 -100 L100 -100 L100 0 Z" fill="none" ${line(s.line, 2.4)}/>
      <path d="M-108 -96 L0 -210 L108 -96 Q90 -86 72 -96 Q54 -86 36 -96 Q18 -86 0 -96 Q-18 -86 -36 -96 Q-54 -86 -72 -96 Q-90 -86 -108 -96 Z" fill="${s.base}" ${line(s.line, 2.6)}/>
      <path d="M0 -210 L-36 -96 L-18 -92 Z" fill="${P.cream}" opacity="0.8"/>
      <path d="M0 -210 L0 -240" fill="none" ${line(P.woodDark, 3)}/><path d="M0 -240 L24 -232 L0 -224 Z" fill="${P.yellow}" ${line(P.yellowLine, 2)}/>`,
    solids: [{ x: -100, y: -200, w: 200, h: 200 }],
    footprint: { x: -102, y: -60, w: 204, h: 64 },
  };
}

function carousel(): PropDef {
  const roof = SWATCH.lilac;
  const horse = (x: number, fill: string, y: number): string =>
    `<g transform="translate(${x} ${y})"><path d="M-18 0 Q-20 -18 0 -18 L14 -18 L20 -30 Q28 -30 26 -18 Q26 0 10 0 Z" fill="${fill}" ${own(fill, 2)}/></g>`;
  return {
    box: { x: -200, y: -330, w: 400, h: 342 },
    quality: 0.75,
    body: `${shadowEllipse(0, -4, 196, 26)}
      <ellipse cx="0" cy="-30" rx="186" ry="40" fill="${darker(P.wood, 0.1)}"/>
      <path d="M-186 -30 L-186 -6 Q0 34 186 -6 L186 -30 Z" fill="${P.wood}" ${own(P.wood, 2.6)}/>
      ${[-140, -70, 0, 70, 140].map((x) => `<rect x="${x - 4}" y="-220" width="8" height="196" fill="${P.star}"/>`).join('')}
      ${horse(-140, P.cream, -70)}${horse(-70, P.blueLight, -96)}${horse(0, P.cream, -64)}${horse(70, P.sunGlow, -92)}${horse(140, P.cream, -72)}
      <path d="M-196 -214 L0 -316 L196 -214 Q176 -200 156 -214 Q136 -200 117 -214 Q98 -200 78 -214 Q59 -200 39 -214 Q20 -200 0 -214 Q-20 -200 -39 -214 Q-59 -200 -78 -214 Q-98 -200 -117 -214 Q-136 -200 -156 -214 Q-176 -200 -196 -214 Z" fill="${roof.base}" ${line(roof.line, 3)}/>
      <path d="M0 -316 L-78 -214 L-39 -214 Z M0 -316 L78 -214 L117 -214 Z" fill="${P.cream}" opacity="0.85"/>
      <circle cx="0" cy="-320" r="9" fill="${P.star}" ${line(P.starLine, 2)}/>`,
    solids: [{ x: -186, y: -60, w: 372, h: 60 }, { x: -190, y: -310, w: 380, h: 100 }],
    footprint: { x: -190, y: -80, w: 380, h: 90 },
  };
}

function balloonCart(): PropDef {
  const colors = [SWATCH.blue, SWATCH.yellow, SWATCH.lilac, SWATCH.teal, SWATCH.sage];
  const bs: Array<[number, number]> = [[-30, -176], [0, -196], [30, -178], [-14, -150], [18, -152]];
  return {
    box: { x: -66, y: -222, w: 132, h: 232 },
    body: `${shadowEllipse(0, -2, 56, 9)}
      ${bs.map(([x, y]) => `<path d="M0 -60 L${x} ${y + 18}" fill="none" ${line(P.slate, 1.5)}/>`).join('')}
      ${bs.map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="15" ry="19" fill="${colors[i]!.base}" ${line(colors[i]!.line, 2.2)}/><ellipse cx="${x - 5}" cy="${y - 7}" rx="4" ry="6" fill="#fff" opacity="0.5"/>`).join('')}
      <rect x="-48" y="-62" width="96" height="46" rx="8" fill="${P.wood}" ${own(P.wood, 2.4)}/>
      <circle cx="-28" cy="-12" r="12" fill="${P.slate}" ${line(P.slateLine, 2)}/><circle cx="28" cy="-12" r="12" fill="${P.slate}" ${line(P.slateLine, 2)}/>`,
    solids: [{ x: -48, y: -62, w: 96, h: 50 }, { x: -46, y: -216, w: 92, h: 80 }],
    footprint: { x: -50, y: -24, w: 100, h: 28 },
  };
}

function crates(): PropDef {
  const crate = (x: number, y: number, fruit: string): string => `<rect x="${x}" y="${y}" width="50" height="38" rx="5" fill="${P.wood}" ${own(P.wood, 2.2)}/>
    <path d="M${x + 4} ${y + 13} L${x + 46} ${y + 13} M${x + 4} ${y + 26} L${x + 46} ${y + 26}" fill="none" ${line(P.woodDark, 2.4)}/>
    <circle cx="${x + 14}" cy="${y - 2}" r="7" fill="${fruit}"/><circle cx="${x + 28}" cy="${y - 4}" r="7" fill="${fruit}"/><circle cx="${x + 40}" cy="${y - 1}" r="7" fill="${fruit}"/>`;
  return {
    box: { x: -58, y: -92, w: 116, h: 98 },
    body: `${shadowEllipse(0, -2, 54, 8)}${crate(-52, -38, P.sage)}${crate(2, -38, P.yellow)}${crate(-24, -78, P.lilac)}`,
    solids: [{ x: -52, y: -78, w: 104, h: 78 }],
    footprint: { x: -54, y: -24, w: 108, h: 26 },
    hides: true,
  };
}

function barrel(): PropDef {
  return {
    box: { x: -30, y: -70, w: 60, h: 76 },
    body: `${shadowEllipse(0, -1, 26, 5)}<path d="M-22 0 Q-30 -32 -22 -64 L22 -64 Q30 -32 22 0 Z" fill="${P.woodDark}" ${own(P.woodDark, 2.2)}/>
      <path d="M-25 -16 L25 -16 M-25 -48 L25 -48" fill="none" ${line(P.slate, 4)}/>`,
    solids: [{ x: -24, y: -64, w: 48, h: 64 }],
    footprint: { x: -24, y: -14, w: 48, h: 16 },
    hides: true,
  };
}

function flagpole(c: AccessoryColor): PropDef {
  const s = SWATCH[c];
  return {
    box: { x: -16, y: -236, w: 88, h: 244 },
    body: `${shadowEllipse(0, -1, 14, 4)}<rect x="-4" y="-226" width="8" height="226" rx="4" fill="${P.slate}"/>
      <path d="M4 -222 Q34 -230 66 -212 Q36 -196 4 -190 Z" fill="${s.base}" ${line(s.line, 2.4)}/><circle cx="0" cy="-228" r="6" fill="${P.star}"/>`,
    solids: [{ x: -4, y: -226, w: 8, h: 226 }],
    footprint: { x: -10, y: -8, w: 20, h: 10 },
  };
}

function cart(): PropDef {
  const s = SWATCH.teal;
  return {
    box: { x: -76, y: -168, w: 152, h: 178 },
    body: `${shadowEllipse(0, -2, 66, 10)}
      <path d="M-4 -150 L-4 -70" fill="none" ${line(P.slate, 4)}/>
      <path d="M-70 -138 Q-4 -186 62 -138 Z" fill="${s.base}" ${line(s.line, 2.4)}/>
      <path d="M-40 -150 Q-4 -176 30 -150" fill="none" ${line(P.cream, 5)}/>
      <rect x="-62" y="-74" width="116" height="54" rx="10" fill="${P.cream}" ${own(P.cream, 2.4)}/>
      <rect x="-50" y="-62" width="92" height="16" rx="6" fill="${s.light}"/>
      <circle cx="-34" cy="-14" r="13" fill="${P.slate}" ${line(P.slateLine, 2)}/><circle cx="26" cy="-14" r="13" fill="${P.slate}" ${line(P.slateLine, 2)}/>`,
    solids: [{ x: -62, y: -74, w: 116, h: 56 }, { x: -66, y: -168, w: 124, h: 34 }],
    footprint: { x: -64, y: -26, w: 128, h: 30 },
  };
}

// Little things on the ground (no gesture, no hiding): grass, flowers, shells, pebbles.

function tuft(color: string): PropDef {
  return {
    box: { x: -18, y: -22, w: 36, h: 26 },
    body: `<path d="M-14 0 Q-12 -12 -8 -18 Q-6 -8 -4 0 Q-2 -16 2 -22 Q4 -10 4 0 Q8 -14 14 -16 Q10 -6 12 0 Z" fill="${color}"/>`,
    solids: [],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    flat: true,
  };
}

function daisy(color: string): PropDef {
  return {
    box: { x: -12, y: -26, w: 24, h: 30 },
    body: `<path d="M0 0 L0 -14" fill="none" ${line(P.grassShade, 2.4)}/>${[0, 72, 144, 216, 288]
      .map((a) => `<circle cx="${f1(Math.cos((a * Math.PI) / 180) * 5)}" cy="${f1(-17 + Math.sin((a * Math.PI) / 180) * 5)}" r="4.2" fill="${color}"/>`)
      .join('')}<circle cx="0" cy="-17" r="3" fill="${P.sun}"/>`,
    solids: [],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    flat: true,
  };
}

function pebble(color: string): PropDef {
  return {
    box: { x: -14, y: -12, w: 28, h: 16 },
    body: `<ellipse cx="0" cy="-4" rx="11" ry="6" fill="${color}"/><ellipse cx="-3" cy="-6" rx="4" ry="2" fill="#fff" opacity="0.35"/>`,
    solids: [],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    flat: true,
  };
}

function shell(): PropDef {
  return {
    box: { x: -14, y: -18, w: 28, h: 22 },
    body: `<path d="M-10 0 Q-12 -14 0 -16 Q12 -14 10 0 Z" fill="${P.cream}" ${own('#e8c9b8', 1.6)}/><path d="M-4 -2 L-2 -12 M4 -2 L2 -12" fill="none" ${line('#e0bfae', 1.4)}/>`,
    solids: [],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    flat: true,
  };
}

function cobbles(): PropDef {
  const c = '#d9c9ab';
  return {
    box: { x: -40, y: -18, w: 80, h: 24 },
    body: `<ellipse cx="-22" cy="-6" rx="14" ry="6" fill="${c}"/><ellipse cx="6" cy="-10" rx="13" ry="5" fill="${c}"/><ellipse cx="26" cy="-2" rx="11" ry="5" fill="${c}"/>`,
    solids: [],
    footprint: { x: 0, y: 0, w: 0, h: 0 },
    flat: true,
  };
}

/** Every prop drawing, by key. Keys ending in "-red" are decoy red (see the note at the top). */
const PROP_DEFS: Record<string, PropDef> = {
  'p-tree': roundTree(P.leaf, P.leafLight),
  'p-tree-light': roundTree('#97c487', '#b9da9f'),
  'p-pine': pineTree(),
  'p-bush': bush('#88b97f'),
  'p-bush-light': bush('#a3c98b'),
  'p-hedge': hedge(),
  'p-bench': bench(),
  'p-fountain': fountain(),
  'p-lamp': lamppost(),
  'p-flowerbed': flowerbed(),
  'p-duck': duck(),
  'p-sandcastle': sandcastle(),
  'p-palm': palm(),
  'p-bucket': bucket(),
  'p-tower': tower(),
  'p-rock': rock(),
  'p-carousel': carousel(),
  'p-balloons': balloonCart(),
  'p-crates': crates(),
  'p-barrel': barrel(),
  'p-cart': cart(),
  'd-tuft': tuft(P.grassShade),
  'd-tuft-light': tuft('#b9d9a4'),
  'd-tuft-dune': tuft('#b8c98e'),
  'd-daisy': daisy('#ffffff'),
  'd-daisy-lilac': daisy(P.lilac),
  'd-daisy-yellow': daisy(P.yellow),
  'd-pebble': pebble('#cfc6b6'),
  'd-pebble-sand': pebble(SAND_DARK),
  'd-shell': shell(),
  'd-cobbles': cobbles(),
};
for (const c of ACCESSORY_COLORS) {
  PROP_DEFS[`p-blanket-${c}`] = blanket(c);
  PROP_DEFS[`p-kite-${c}`] = kite(c);
  PROP_DEFS[`p-parasol-${c}`] = parasol(c);
  PROP_DEFS[`p-towel-${c}`] = towel(c);
  PROP_DEFS[`p-deckchair-${c}`] = deckchair(c);
  PROP_DEFS[`p-boat-${c}`] = boat(c);
  PROP_DEFS[`p-ball-${c}`] = beachBall(c);
  PROP_DEFS[`p-stall-${c}`] = stall(c);
  PROP_DEFS[`p-tent-${c}`] = tent(c);
  PROP_DEFS[`p-flag-${c}`] = flagpole(c);
}

/** What the content needs to know about each prop. */
export const PROPS: Record<string, PropInfo & { box: Box }> = Object.fromEntries(
  Object.entries(PROP_DEFS).map(([k, d]) => [k, { box: d.box, solids: d.solids, footprint: d.footprint, flat: d.flat, floats: d.floats, hides: d.hides, water: d.water }]),
);

// --- Extras: small things to find, drawn already for other doors ------------------------------

/** World width of an extra. */
export const EXTRA_SIZE = 46;

function reused(d: Drawing, width: number): { box: Box; body: string; viewBox: string } {
  const h = (width * d.height) / d.width;
  return { box: { x: -width / 2, y: -h, w: width, h }, body: d.body, viewBox: `0 0 ${d.width} ${d.height}` };
}

const STAR_DRAWING: Drawing = {
  width: 120,
  height: 120,
  body: `<polygon points="${star(60, 62, 52, 0.5)}" fill="${P.star}" ${line(P.starLine, 7)}/><ellipse cx="46" cy="44" rx="10" ry="6" fill="#fff" opacity="0.6" transform="rotate(-30 46 44)"/>`,
};

const EXTRA_DRAWINGS: Record<string, { drawing: Drawing; width: number; word: string }> = {
  'x-star': { drawing: STAR_DRAWING, width: EXTRA_SIZE, word: 'thing-star' },
  'x-fish': { drawing: TOYS_SHEET['food-fish']!, width: EXTRA_SIZE * 1.25, word: 'animal-fish' },
  'x-yarn': { drawing: HALLWAY_LIFE_SHEET['life-yarn']!, width: EXTRA_SIZE * 1.15, word: 'thing-yarn' },
  'x-mouse': { drawing: HALLWAY_LIFE_SHEET['life-mouse']!, width: EXTRA_SIZE * 1.2, word: 'animal-mouse' },
  'x-cookie': { drawing: TOYS_SHEET['food-cookie']!, width: EXTRA_SIZE, word: 'food-cookie' },
};
export const EXTRA_KEYS = Object.keys(EXTRA_DRAWINGS);
/** The word said when an extra is found (D-38). */
export const extraWord = (key: string): string | undefined => EXTRA_DRAWINGS[key]?.word;
export const extraBox = (key: string): Box => reused(EXTRA_DRAWINGS[key]!.drawing, EXTRA_DRAWINGS[key]!.width).box;

// --- The whole atlas -------------------------------------------------------------------------

export interface AtlasPart {
  box: Box;
  /** SVG content; drawn in the viewBox (the box unless given). */
  body: string;
  viewBox?: string;
  quality: number;
}

/** True for the accessory drawings a look may wear. */
export function accessoryAllowed(a: Accessory, pose: Pose, animal: Animal): boolean {
  const rule = ACCESSORY_RULES[a];
  return rule.poses.includes(pose) && (!rule.cats || animal === 'cat');
}

/** Every drawing of the scene, by key: bodies, accessories, props, ground details and extras. */
export function atlasParts(): Record<string, AtlasPart> {
  const parts: Record<string, AtlasPart> = {};
  for (const name of LOOK_NAMES) {
    const look: Look = LOOKS[name];
    for (const pose of POSES) parts[bodyKey(name, pose)] = { box: bodyBounds(pose, look.animal), body: bodySvg(look, pose), quality: 1 };
  }
  for (const a of ACCESSORIES) {
    for (const pose of ACCESSORY_RULES[a].poses) {
      for (const color of ACCESSORY_RULES[a].colors) {
        const { body, box } = accessorySvg(a, color, pose);
        parts[accessoryKey(a, color, pose)] = { body, box, quality: 1 };
      }
    }
  }
  for (const [key, d] of Object.entries(PROP_DEFS)) parts[key] = { box: d.box, body: d.body, quality: d.quality ?? 0.8 };
  for (const [key, e] of Object.entries(EXTRA_DRAWINGS)) {
    const r = reused(e.drawing, e.width);
    parts[key] = { box: r.box, body: r.body, viewBox: r.viewBox, quality: 1.6 };
  }
  return parts;
}

/** The bounds of an atlas drawing, around its anchor. */
export function partBox(key: string): Box {
  const b = PROPS[key]?.box;
  if (b) return b;
  if (key.startsWith('x-')) return extraBox(key);
  const m = /^b-(.+)-(stand|sit|wave|lie)$/.exec(key);
  if (m) return bodyBounds(m[2] as Pose, LOOKS[m[1] as LookName].animal);
  const a = /^a-([a-z]+)-([a-z]+)-(stand|sit|wave|lie)$/.exec(key);
  if (a) return accessorySvg(a[1] as Accessory, a[2] as AccessoryColor, a[3] as Pose).box;
  throw new Error(`No drawing "${key}"`);
}

/** Keys that carry the decoy red. */
export const isRedDecoyKey = (key: string): boolean => /-red(-|$)/.test(key);

// --- Packing the atlas -------------------------------------------------------------------------

export interface Slot {
  key: string;
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Shelf packing: tallest first, left to right, rows top to bottom, a new page
 * when one is full. `sizes` are in pixels; `pad` pixels are left between slots
 * so neighbours never bleed into each other when the texture is filtered.
 */
export function pack(sizes: Array<{ key: string; w: number; h: number }>, pageSize: number, pad = 6): Slot[] {
  const sorted = [...sizes].sort((a, b) => b.h - a.h || b.w - a.w || a.key.localeCompare(b.key));
  const slots: Slot[] = [];
  let page = 0;
  let x = pad;
  let y = pad;
  let rowH = 0;
  for (const s of sorted) {
    if (s.w + 2 * pad > pageSize || s.h + 2 * pad > pageSize) throw new Error(`"${s.key}" does not fit a page`);
    if (x + s.w + pad > pageSize) {
      x = pad;
      y += rowH + pad;
      rowH = 0;
    }
    if (y + s.h + pad > pageSize) {
      page++;
      x = pad;
      y = pad;
      rowH = 0;
    }
    slots.push({ key: s.key, page, x, y, w: s.w, h: s.h });
    x += s.w + pad;
    rowH = Math.max(rowH, s.h);
  }
  return slots;
}

/** One atlas page as a single SVG document: every part in its slot, as a nested <svg> with its own viewBox. */
export function pageSvg(slots: Slot[], parts: Record<string, AtlasPart>, pageSize: number, scale = 1): string {
  const inner = slots
    .map((s) => {
      const p = parts[s.key]!;
      const vb = p.viewBox ?? `${f1(p.box.x)} ${f1(p.box.y)} ${f1(p.box.w)} ${f1(p.box.h)}`;
      return `<svg x="${f1(s.x * scale)}" y="${f1(s.y * scale)}" width="${f1(s.w * scale)}" height="${f1(s.h * scale)}" viewBox="${vb}" preserveAspectRatio="none" overflow="hidden">${p.body}</svg>`;
    })
    .join('');
  const size = Math.round(pageSize * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>`;
}

// --- The ordinary sheet: door icon and fixed buttons ----------------------------------------------

function figureAt(look: LookName, pose: Pose, x: number, y: number, s: number, cape?: AccessoryColor): string {
  const l: Look = LOOKS[look];
  const capeSvg = cape ? accessorySvg('cape', cape, pose).body : '';
  return `<g transform="translate(${x} ${y}) scale(${s})">${capeSvg}${bodySvg(l, pose)}</g>`;
}

const button = (bars: string): Drawing => ({
  width: 160,
  height: 160,
  body: `${shadowEllipse(80, 146, 58, 9)}
    <circle cx="80" cy="76" r="66" fill="${P.cream}" ${ownLine(darker(P.cream, 0.05), 6)}/>
    <ellipse cx="58" cy="44" rx="20" ry="10" fill="#fff" opacity="0.7" transform="rotate(-30 58 44)"/>
    <g ${line(P.slate, 18)}>${bars}</g>`,
});

export const SEEK_SHEET: Sheet = {
  // Door icon: a magnifying glass over a small crowd with Tato in the middle. No text.
  'icon-seek': {
    width: 300,
    height: 300,
    body: `<defs><clipPath id="seek-lens"><circle cx="138" cy="138" r="92"/></clipPath></defs>
      ${figureAt('sand', 'stand', 52, 262, 0.95, 'teal')}
      ${figureAt('silver', 'wave', 250, 250, 0.95)}
      <circle cx="138" cy="138" r="92" fill="${P.blueLight}"/>
      <g clip-path="url(#seek-lens)">
        ${figureAt('lilac', 'stand', 70, 200, 1.0, 'yellow')}
        ${figureAt('tato', 'stand', 140, 232, 1.35, 'red')}
        ${figureAt('cream', 'stand', 214, 206, 1.0)}
      </g>
      <circle cx="122" cy="84" r="30" fill="#fff" opacity="0.3"/>
      <path d="M206 206 L272 272" fill="none" ${line(P.woodDark, 34)}/>
      <path d="M206 206 L268 268" fill="none" ${line(P.wood, 24)}/>
      <circle cx="138" cy="138" r="92" fill="none" ${line(P.slateLine, 20)}/>
      <circle cx="138" cy="138" r="92" fill="none" ${line(P.slate, 12)}/>`,
  },
  'seek-zoom-in': button('<path d="M80 46 L80 106 M50 76 L110 76" fill="none"/>'),
  'seek-zoom-out': button('<path d="M50 76 L110 76" fill="none"/>'),
};
