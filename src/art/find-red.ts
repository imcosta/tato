// Drawings for the FindRed door: the things to find (keys that start with
// "red-", because red is the default colour), the soft-coloured look-alikes
// and decoys, the scenery, and the door icon. Painted look (docs/style.md):
// chunky blocks, no shared dark outline. Only the things to find have a
// border, in a darker tone of their own colour, so they pop; the decoys and
// the scenery are flat muted pastels.
//
// The colour to find is a setting (findColor). Every colour that is not a
// target comes from a named role of a `Scenery` (sky, leaf, trunk, sand, the
// decoy tints...). sceneryFor(color) gives the roles for one colour to find:
// the defaults, with the roles that a child could take for that colour
// replaced (for blue the sky turns paler and teal and the blue things pink;
// for green it is autumn; for yellow and orange the sun, sand, hay and wood
// go pale; for purple the lilac things turn pink). The backdrops of the
// scenes (src/content/find-red.ts) use the same roles. Nothing that is not a
// target may look like the chosen colour: tests/find-red.test.ts checks it
// for every colour and every drawing and backdrop.
//
// Boot loads the red sheet; loadFindColor swaps the textures when another
// colour is wanted. Texture keys are the same for every colour.

import type * as Phaser from 'phaser';
import type { FindColor } from '../data/settings';
import { PALETTE as P, darker, lighter } from '../game/colors';
import { loadSheets, type Drawing, type Sheet } from './svg';

// --- Colours -------------------------------------------------------------------

/** The colours of the things to find: a saturated fill, its border (darker) and a highlight. */
export interface TargetPalette {
  base: string;
  dark: string;
  light: string;
}

export const TARGET_PALETTES: Record<FindColor, TargetPalette> = {
  red: { base: P.red, dark: P.redLine, light: P.redLight },
  blue: { base: '#2f74d0', dark: '#1d4f99', light: '#7fb0ee' },
  yellow: { base: '#f6c21c', dark: '#b48700', light: '#ffe27a' },
  green: { base: '#2fa84f', dark: '#1d7536', light: '#86d79a' },
  orange: { base: '#f47b20', dark: '#b4540c', light: '#ffb36b' },
  purple: { base: '#8e44c9', dark: '#62268f', light: '#c597ec' },
};
export const RED = TARGET_PALETTES.red.base;

/** A soft colour for a decoy or a piece of scenery: the fill, a shade, a highlight and a very pale tone. */
export interface Tone {
  base: string;
  dark: string;
  light: string;
  pale: string;
}

const tone = (base: string, dark: string, light = lighter(base, 0.45), pale = lighter(base, 0.75)): Tone => ({ base, dark, light, pale });

/** The names of the decoy tints, as used in texture keys ("car-blue", "kite-lilac"...). */
export const TINT_NAMES = ['blue', 'green', 'yellow', 'lilac', 'gray'] as const;
export type TintName = (typeof TINT_NAMES)[number];

/** Every colour role of the door's drawings and backdrops that is not the colour to find. */
export interface Scenery {
  skyTop: string;
  skyHorizon: string;
  haze: string;
  sun: string;
  sunRim: string;
  sunGlow: string;
  cloud: string;
  cloudShade: string;
  farHill: string;
  hill: string;
  grass: string;
  grassLow: string;
  grassShade: string;
  leaf: string;
  leafDark: string;
  leafLight: string;
  trunk: string;
  path: string;
  pathEdge: string;
  dirt: string;
  dirtDark: string;
  road: string;
  roadEdge: string;
  roadLine: string;
  sea: string;
  seaLight: string;
  sand: string;
  sandShade: string;
  wallTop: string;
  wall: string;
  wallLow: string;
  floor: string;
  floorLow: string;
  wood: string;
  woodDark: string;
  hay: string;
  hayShade: string;
  cream: string;
  fence: string;
  glass: string;
  metal: string;
  metalDark: string;
  concrete: string;
  wheel: string;
  hub: string;
  string: string;
  lamp: string;
  eye: string;
  /** The yellow-green apple and the yellow apple (decoys). */
  appleGreen: Tone;
  appleYellow: Tone;
  /** Colour of the silhouettes in the row of things to find. */
  silhouette: string;
  /** The soft colours of the look-alikes, by name. */
  tints: Record<TintName, Tone>;
}

const PINK = tone('#eeaab8', '#cc8495', '#f6cbd4', '#fbe6ea');
const WARM_GRAY = tone('#a8a09a', '#8b827b', '#cbc5bf', '#e8e4e0');

const BASE: Scenery = {
  skyTop: P.skyTop,
  skyHorizon: P.skyHorizon,
  haze: P.haze,
  sun: P.sun,
  sunRim: '#ffe9a6',
  sunGlow: P.sunGlow,
  cloud: P.cloud,
  cloudShade: '#e6edf2',
  farHill: P.farHill,
  hill: P.hill,
  grass: P.grass,
  grassLow: '#8dbd7f',
  grassShade: P.grassShade,
  leaf: P.leaf,
  leafDark: '#6a9a66',
  leafLight: P.leafLight,
  // Browns a little towards yellow, so they are not taken for red or orange.
  trunk: '#a39073',
  path: P.path,
  pathEdge: '#d9caae',
  dirt: '#ddd0b4',
  dirtDark: '#cdbf9f',
  road: P.asphalt,
  roadEdge: '#cbbfa9',
  roadLine: '#f4efe4',
  sea: '#93c8dc',
  seaLight: '#cfe7ee',
  sand: '#f1e2c0',
  sandShade: '#e3d0a8',
  wallTop: '#f0dcc0',
  wall: P.wall,
  wallLow: P.wallLow,
  floor: '#dcc29b',
  floorLow: '#e6cfab',
  wood: '#d9b98f',
  woodDark: '#c3a47c',
  hay: '#f0d68a',
  hayShade: '#dcbc6a',
  cream: P.cream,
  fence: '#f6ecdb',
  glass: '#dcecf3',
  metal: '#9aa3b5',
  metalDark: '#7f8aa0',
  concrete: '#d3d3dc',
  wheel: '#4b5266',
  hub: '#c8ccd8',
  string: '#8a90a3',
  lamp: '#fff3cc',
  eye: '#30364a',
  appleGreen: tone('#b5d27f', '#93b562'),
  appleYellow: tone(P.yellow, P.yellowLine),
  silhouette: '#b9b4d4',
  tints: {
    blue: tone(P.blue, P.blueLine, P.blueLight),
    green: tone(P.sage, P.sageLine),
    yellow: tone(P.yellow, P.yellowLine),
    lilac: tone(P.lilac, P.lilacLine),
    gray: tone(P.slate, P.slateLine),
  },
};

/** Yellow and orange: sun, sand, hay and wood go pale, so only the targets are warm. */
const PALE_WARMS: Partial<Scenery> = {
  sun: '#fbf3df',
  sunRim: '#fffaf0',
  sunGlow: '#fffaf0',
  trunk: '#9d948c',
  sand: '#ece7dd',
  sandShade: '#ddd7cb',
  wallLow: '#ece2d6',
  floor: '#d6cec4',
  floorLow: '#e2dbd2',
  wood: '#d8d0c6',
  woodDark: '#bfb6aa',
  hay: '#e8e2d6',
  hayShade: '#d6cfc0',
  dirt: '#dcd6cb',
  dirtDark: '#cdc6b9',
};

/** For each colour to find, the roles that change. */
const OVERRIDES: Record<FindColor, (s: Scenery) => Partial<Scenery>> = {
  red: () => ({}),
  blue: (s) => ({
    // A paler, slightly teal sky and a teal sea, and the blue things turn pink.
    skyTop: '#b5dcd8',
    sea: '#9fd3c8',
    tints: { ...s.tints, blue: PINK, gray: WARM_GRAY },
  }),
  yellow: (s) => ({
    ...PALE_WARMS,
    appleYellow: s.appleGreen,
    tints: { ...s.tints, yellow: PINK },
  }),
  orange: (s) => ({
    ...PALE_WARMS,
    appleYellow: s.appleGreen,
    tints: { ...s.tints, yellow: PINK },
  }),
  green: (s) => ({
    // Autumn: the grass turns straw and the leaves amber.
    farHill: '#dcd8b8',
    hill: '#d8d09e',
    grass: '#d3c990',
    grassLow: '#c6ba7f',
    grassShade: '#b5a66b',
    leaf: '#e0a65a',
    leafDark: '#c98d4a',
    leafLight: '#efc583',
    appleGreen: s.appleYellow,
    tints: { ...s.tints, green: PINK },
  }),
  purple: (s) => ({
    silhouette: '#c6c0b8',
    tints: { ...s.tints, lilac: PINK },
  }),
};

/** The colour roles of everything that is not a target, when `color` is the one to find. */
export function sceneryFor(color: FindColor): Scenery {
  return { ...BASE, ...OVERRIDES[color](BASE) };
}

// --- Drawing helpers ----------------------------------------------------------------

/** A target's border: a darker tone of its own colour. Decoys and scenery have none. */
const border = (color: string, width = 6): string =>
  `fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** A soft line (strings, stalks): never a dark outline. */
const stroke = (color: string, width: number): string => `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;

/** A drawing a little sharper than its size, because things are scaled on screen. */
const drawing = (width: number, height: number, body: string): Drawing => ({ width, height, body, sharpness: 1.5 });

/** What a thing is painted with: a tone, and whether it is a target (then it has a border). */
interface Paint extends Tone {
  target: boolean;
}

const asTarget = (p: TargetPalette): Paint => ({ base: p.base, dark: p.dark, light: p.light, pale: lighter(p.base, 0.75), target: true });
const asDecoy = (t: Tone): Paint => ({ ...t, target: false });

/** Circles that make one blob (clouds, crowns, bushes, wool). */
type Blob = [cx: number, cy: number, r: number];
const blobs = (list: Blob[], fill: string, extra = ''): string =>
  `<g fill="${fill}" ${extra}>${list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;

const shine = (cx: number, cy: number, rx: number, ry: number, rotate = 0, opacity = 0.55): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff" opacity="${opacity}"${rotate ? ` transform="rotate(${rotate} ${cx} ${cy})"` : ''}/>`;

const wheel = (s: Scenery, cx: number, cy: number, r: number): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${s.wheel}"/><circle cx="${cx}" cy="${cy}" r="${Math.round(r * 0.42)}" fill="${s.hub}"/>`;

// --- Vehicles ---------------------------------------------------------------------

const CAR = 'M30 158 Q14 158 14 140 L14 116 Q14 96 36 92 L94 84 L122 46 Q132 32 150 32 L230 32 Q248 32 258 46 L288 86 L322 92 Q346 96 346 118 L346 140 Q346 158 328 158 Z';

function car(p: Paint, s: Scenery): Drawing {
  return drawing(
    360,
    200,
    `<defs><clipPath id="b"><path d="${CAR}"/></clipPath></defs>
     <path d="${CAR}" fill="${p.base}"/>
     <g clip-path="url(#b)"><rect x="0" y="124" width="360" height="40" fill="${p.dark}"/></g>
     <path d="M110 86 L132 56 Q137 48 148 48 L182 48 L182 86 Z" fill="${s.glass}"/>
     <path d="M198 48 L230 48 Q240 48 245 56 L266 86 L198 86 Z" fill="${s.glass}"/>
     <rect x="120" y="54" width="14" height="22" rx="7" fill="#ffffff" opacity="0.7"/>
     <path d="M40 106 L124 100" ${stroke(p.light, 10)}/>
     <rect x="324" y="100" width="20" height="18" rx="8" fill="${s.lamp}"/>
     ${p.target ? `<path d="${CAR}" ${border(p.dark)}/>` : ''}
     ${wheel(s, 96, 160, 34)}${wheel(s, 268, 160, 34)}`,
  );
}

const MINICAR = 'M26 150 Q10 150 10 134 Q10 98 50 88 Q72 34 150 32 Q228 34 250 88 Q290 98 290 134 Q290 150 274 150 Z';

function minicar(p: Paint, s: Scenery): Drawing {
  return drawing(
    300,
    194,
    `<defs><clipPath id="b"><path d="${MINICAR}"/></clipPath></defs>
     <path d="${MINICAR}" fill="${p.base}"/>
     <g clip-path="url(#b)"><rect x="0" y="118" width="300" height="40" fill="${p.dark}"/></g>
     <path d="M78 88 Q96 52 142 50 L142 88 Z" fill="${s.glass}"/>
     <path d="M158 50 Q204 52 222 88 L158 88 Z" fill="${s.glass}"/>
     <path d="M34 104 L100 100" ${stroke(p.light, 10)}/>
     <rect x="268" y="98" width="20" height="18" rx="8" fill="${s.lamp}"/>
     ${p.target ? `<path d="${MINICAR}" ${border(p.dark)}/>` : ''}
     ${wheel(s, 80, 154, 31)}${wheel(s, 220, 154, 31)}`,
  );
}

function tractor(p: Paint, s: Scenery): Drawing {
  const line = p.target ? border(p.dark) : '';
  return drawing(
    340,
    262,
    `<rect x="272" y="50" width="22" height="70" rx="11" fill="${s.metalDark}"/>
     <rect x="44" y="40" width="124" height="148" rx="22" fill="${p.base}"/>
     <rect x="56" y="62" width="98" height="66" rx="16" fill="${s.glass}"/>
     <rect x="66" y="70" width="16" height="26" rx="8" fill="#ffffff" opacity="0.7"/>
     <rect x="150" y="104" width="168" height="92" rx="24" fill="${p.base}"/>
     <rect x="150" y="166" width="168" height="30" rx="14" fill="${p.dark}"/>
     <rect x="168" y="118" width="96" height="14" rx="7" fill="${p.light}" opacity="0.8"/>
     <rect x="34" y="24" width="144" height="28" rx="14" fill="${p.dark}"/>
     ${line ? `<rect x="44" y="40" width="124" height="148" rx="22" ${line}/><rect x="150" y="104" width="168" height="92" rx="24" ${line}/><rect x="34" y="24" width="144" height="28" rx="14" ${line}/>` : ''}
     <rect x="300" y="132" width="24" height="34" rx="10" fill="${s.lamp}"/>
     <circle cx="102" cy="184" r="72" fill="${s.wheel}"/>
     <circle cx="102" cy="184" r="34" fill="${s.hub}"/>
     <circle cx="102" cy="184" r="12" fill="${s.wheel}"/>
     <circle cx="270" cy="216" r="40" fill="${s.wheel}"/>
     <circle cx="270" cy="216" r="17" fill="${s.hub}"/>`,
  );
}

// --- Balls, fruit, balloons and kites ---------------------------------------------------

function ball(p: Paint, s: Scenery): Drawing {
  return drawing(
    140,
    140,
    `<defs><clipPath id="o"><circle cx="70" cy="70" r="62"/></clipPath></defs>
     <circle cx="70" cy="70" r="62" fill="${p.base}"/>
     <g clip-path="url(#o)">
       <circle cx="88" cy="94" r="70" fill="${p.dark}" opacity="0.28"/>
       <path d="M2 50 Q70 88 138 50" ${stroke(s.cream, 13)}/>
       <path d="M2 104 Q70 66 138 104" ${stroke(s.cream, 13)}/>
     </g>
     ${shine(44, 32, 14, 9, -30)}
     ${p.target ? `<circle cx="70" cy="70" r="62" ${border(p.dark)}/>` : ''}`,
  );
}

const APPLE = 'M70 44 Q34 22 16 58 Q2 108 40 138 Q58 150 70 142 Q82 150 100 138 Q138 108 124 58 Q106 22 70 44 Z';

function apple(p: Paint, s: Scenery): Drawing {
  return drawing(
    140,
    152,
    `<defs><clipPath id="a"><path d="${APPLE}"/></clipPath></defs>
     <path d="M70 44 Q70 26 82 12" ${stroke(s.trunk, 9)}/>
     <path d="M80 28 Q100 6 126 18 Q110 42 80 28 Z" fill="${s.leaf}"/>
     <path d="${APPLE}" fill="${p.base}"/>
     <g clip-path="url(#a)"><ellipse cx="92" cy="128" rx="70" ry="44" fill="${p.dark}" opacity="0.3"/></g>
     <ellipse cx="42" cy="74" rx="10" ry="20" fill="${p.light}" opacity="0.9" transform="rotate(14 42 74)"/>
     ${p.target ? `<path d="${APPLE}" ${border(p.dark)}/>` : ''}`,
  );
}

const BALLOON = 'M65 8 Q120 8 120 76 Q120 132 65 156 Q10 132 10 76 Q10 8 65 8 Z';

function balloon(p: Paint, s: Scenery): Drawing {
  return drawing(
    130,
    236,
    `<path d="M65 168 Q46 190 66 206 Q84 220 62 232" ${stroke(s.string, 4)}/>
     <path d="M56 150 L74 150 L80 168 L50 168 Z" fill="${p.dark}"/>
     <defs><clipPath id="l"><path d="${BALLOON}"/></clipPath></defs>
     <path d="${BALLOON}" fill="${p.base}"/>
     <g clip-path="url(#l)"><ellipse cx="86" cy="130" rx="64" ry="48" fill="${p.dark}" opacity="0.22"/></g>
     ${shine(42, 58, 13, 24, 20)}
     ${p.target ? `<path d="${BALLOON}" ${border(p.dark)}/>` : ''}`,
  );
}

const KITE = 'M85 10 Q90 10 94 16 L154 98 Q158 104 154 110 L94 196 Q85 206 76 196 L16 110 Q12 104 16 98 L76 16 Q80 10 85 10 Z';

function kite(p: Paint, s: Scenery): Drawing {
  const bow = (y: number, fill: string): string => `<path d="M85 ${y} L104 ${y - 10} Q108 ${y} 104 ${y + 10} Z M85 ${y} L66 ${y - 10} Q62 ${y} 66 ${y + 10} Z" fill="${fill}"/>`;
  return drawing(
    170,
    300,
    `<path d="M85 202 Q56 228 84 252 Q112 276 86 294" ${stroke(s.string, 4)}/>
     ${bow(232, p.light)}${bow(262, s.cream)}${bow(288, p.base)}
     <defs><clipPath id="k"><path d="${KITE}"/></clipPath></defs>
     <path d="${KITE}" fill="${p.base}"/>
     <g clip-path="url(#k)">
       <rect x="0" y="0" width="85" height="104" fill="${p.light}"/>
       <rect x="85" y="104" width="85" height="110" fill="${p.dark}" opacity="${p.target ? 0.55 : 0.7}"/>
     </g>
     ${p.target ? `<path d="${KITE}" ${border(p.dark)}/>` : ''}`,
  );
}

function mailbox(p: Paint, s: Scenery): Drawing {
  const BOX = 'M22 130 L22 56 Q22 12 75 12 Q128 12 128 56 L128 130 Q128 142 116 142 L34 142 Q22 142 22 130 Z';
  return drawing(
    150,
    232,
    `<rect x="62" y="130" width="26" height="92" rx="10" fill="${s.metal}"/>
     <rect x="34" y="210" width="82" height="16" rx="8" fill="${s.metalDark}"/>
     <path d="${BOX}" fill="${p.base}"/>
     <rect x="42" y="56" width="66" height="12" rx="6" fill="${p.dark}"/>
     <rect x="50" y="84" width="50" height="36" rx="8" fill="${s.cream}"/>
     <path d="M55 91 L75 106 L95 91" ${stroke('#d8c09c', 4)}/>
     <path d="M36 70 L36 118" ${stroke(p.light, 8)}/>
     ${p.target ? `<path d="${BOX}" ${border(p.dark)}/>` : ''}`,
  );
}

// --- Scenery ---------------------------------------------------------------------------

function tree(crown: Tone, s: Scenery): Drawing {
  return drawing(
    260,
    380,
    `<rect x="111" y="200" width="38" height="172" rx="18" fill="${s.trunk}"/>
     <path d="M130 300 L96 252" ${stroke(s.trunk, 16)}/>
     ${blobs([[78, 182, 62], [182, 182, 62], [130, 200, 52]], crown.dark)}
     ${blobs([[130, 112, 92], [74, 168, 58], [186, 168, 58]], crown.base)}
     <ellipse cx="104" cy="80" rx="44" ry="32" fill="${crown.light}" opacity="0.85"/>`,
  );
}

function pine(s: Scenery): Drawing {
  const tier = (top: number, half: number, bottom: number, fill: string): string =>
    `<path d="M110 ${top} Q118 ${top} 124 ${top + 10} L${110 + half} ${bottom - 16} Q${116 + half} ${bottom} ${100 + half} ${bottom} L${120 - half} ${bottom} Q${104 - half} ${bottom} ${110 - half} ${bottom - 16} L96 ${top + 10} Q102 ${top} 110 ${top} Z" fill="${fill}"/>`;
  return drawing(
    220,
    400,
    `<rect x="92" y="300" width="36" height="92" rx="16" fill="${s.trunk}"/>
     ${tier(150, 100, 320, s.leafDark)}
     ${tier(80, 84, 236, s.leaf)}
     ${tier(12, 64, 146, s.leaf)}
     <path d="M104 46 L80 110" ${stroke(s.leafLight, 14)} opacity="0.8"/>`,
  );
}

function bush(t: Tone): Drawing {
  return drawing(
    300,
    174,
    `${blobs([[82, 118, 56], [218, 118, 56], [150, 128, 46]], t.dark)}
     ${blobs([[80, 106, 54], [150, 82, 68], [220, 106, 54], [150, 120, 46]], t.base)}
     <ellipse cx="124" cy="64" rx="34" ry="20" fill="${t.light}" opacity="0.85"/>`,
  );
}

function hedge(t: Tone): Drawing {
  return drawing(
    340,
    180,
    `<rect x="10" y="90" width="320" height="82" rx="30" fill="${t.dark}"/>
     ${blobs([[54, 92, 48], [126, 70, 60], [206, 74, 58], [280, 92, 50]], t.base)}
     <rect x="14" y="90" width="312" height="66" rx="28" fill="${t.base}"/>
     <ellipse cx="116" cy="50" rx="36" ry="18" fill="${t.light}" opacity="0.85"/>
     <ellipse cx="224" cy="58" rx="28" ry="14" fill="${t.light}" opacity="0.6"/>`,
  );
}

function house(wall: Tone, roof: Tone, door: Tone, s: Scenery): Drawing {
  return drawing(
    440,
    440,
    `<rect x="300" y="60" width="54" height="120" rx="14" fill="${roof.dark}"/>
     <rect x="44" y="196" width="352" height="240" rx="22" fill="${wall.pale}"/>
     <rect x="44" y="196" width="352" height="40" fill="${wall.light}"/>
     <path d="M220 28 Q232 28 244 38 L420 186 Q438 206 414 214 L26 214 Q2 206 20 186 L196 38 Q208 28 220 28 Z" fill="${roof.base}"/>
     <path d="M26 214 L414 214 Q438 206 428 196 L12 196 Q2 206 26 214 Z" fill="${roof.dark}"/>
     <circle cx="220" cy="132" r="30" fill="${s.cream}"/><circle cx="220" cy="132" r="20" fill="${s.glass}"/>
     <rect x="180" y="296" width="80" height="140" rx="26" fill="${door.base}"/>
     <rect x="180" y="410" width="80" height="26" fill="${door.dark}" opacity="0.5"/>
     <circle cx="244" cy="370" r="7" fill="${s.cream}"/>
     ${[76, 288]
       .map(
         (x) => `<rect x="${x}" y="252" width="80" height="80" rx="18" fill="${s.cream}"/>
     <rect x="${x + 10}" y="262" width="60" height="60" rx="12" fill="${s.glass}"/>
     <rect x="${x + 16}" y="268" width="16" height="24" rx="8" fill="#ffffff" opacity="0.75"/>`,
       )
       .join('')}
     <rect x="36" y="424" width="368" height="14" rx="7" fill="${wall.light}"/>`,
  );
}

function building(t: Tone, s: Scenery): Drawing {
  const windows: string[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const lit = (row * 3 + col) % 5 === 1;
      const x = 38 + col * 66;
      const y = 50 + row * 92;
      windows.push(`<rect x="${x}" y="${y}" width="54" height="64" rx="14" fill="${t.light}"/>
        <rect x="${x + 7}" y="${y + 7}" width="40" height="50" rx="10" fill="${lit ? s.lamp : s.glass}"/>`);
    }
  }
  return drawing(
    260,
    540,
    `<rect x="16" y="20" width="228" height="512" rx="28" fill="${t.base}"/>
     <rect x="16" y="20" width="228" height="30" rx="15" fill="${t.dark}"/>
     <rect x="200" y="50" width="44" height="482" fill="${t.dark}" opacity="0.35"/>
     ${windows.join('')}
     <rect x="96" y="430" width="68" height="102" rx="24" fill="${t.dark}"/>
     <rect x="104" y="440" width="52" height="92" rx="18" fill="${s.glass}"/>`,
  );
}

function cloud(s: Scenery): Drawing {
  return drawing(
    300,
    170,
    `${blobs([[90, 112, 50], [150, 86, 62], [212, 108, 52], [150, 120, 50]], s.cloudShade)}
     ${blobs([[90, 102, 46], [150, 78, 58], [210, 98, 48], [150, 108, 44]], s.cloud)}`,
  );
}

function sun(s: Scenery): Drawing {
  return drawing(240, 240, `<circle cx="120" cy="120" r="100" fill="${s.sunRim}"/><circle cx="120" cy="120" r="80" fill="${s.sun}"/>`);
}

function bird(s: Scenery): Drawing {
  const b = s.tints.blue;
  return drawing(
    152,
    134,
    `<path d="M34 80 L6 58 Q2 84 14 102 Z" fill="${b.dark}"/>
     <ellipse cx="74" cy="84" rx="54" ry="40" fill="${b.base}"/>
     <circle cx="106" cy="54" r="32" fill="${b.base}"/>
     <ellipse cx="84" cy="98" rx="32" ry="18" fill="${b.pale}"/>
     <path d="M36 72 Q60 50 92 70 Q70 100 36 72 Z" fill="${b.dark}"/>
     <path d="M134 46 Q150 52 134 62 Z" fill="${s.tints.yellow.base}"/>
     <ellipse cx="114" cy="46" rx="6" ry="8" fill="${s.eye}"/><circle cx="116" cy="43" r="2.5" fill="#ffffff"/>
     <rect x="62" y="116" width="8" height="14" rx="4" fill="${s.metalDark}"/><rect x="84" y="116" width="8" height="14" rx="4" fill="${s.metalDark}"/>`,
  );
}

function cow(s: Scenery): Drawing {
  const patch = s.tints.gray.light;
  return drawing(
    300,
    232,
    `<path d="M42 96 Q14 104 20 150" ${stroke(s.cloudShade, 10)}/>
     ${[64, 96, 170, 202].map((x) => `<rect x="${x}" y="146" width="28" height="74" rx="12" fill="${s.cloudShade}"/>`).join('')}
     <rect x="36" y="62" width="196" height="108" rx="50" fill="#ffffff"/>
     <path d="M72 82 Q104 68 114 98 Q100 126 72 112 Z" fill="${patch}"/>
     <ellipse cx="166" cy="108" rx="26" ry="18" fill="${patch}"/>
     <path d="M214 48 Q206 24 222 18 M264 48 Q272 24 256 18" ${stroke(s.hay, 10)}/>
     <rect x="198" y="38" width="84" height="94" rx="36" fill="#ffffff"/>
     <rect x="206" y="92" width="68" height="42" rx="20" fill="${s.fence}"/>
     <ellipse cx="226" cy="112" rx="4" ry="5" fill="${s.trunk}"/><ellipse cx="254" cy="112" rx="4" ry="5" fill="${s.trunk}"/>
     <ellipse cx="222" cy="72" rx="6" ry="8" fill="${s.eye}"/><ellipse cx="258" cy="72" rx="6" ry="8" fill="${s.eye}"/>
     <circle cx="224" cy="69" r="2.5" fill="#ffffff"/><circle cx="260" cy="69" r="2.5" fill="#ffffff"/>`,
  );
}

function sheep(s: Scenery): Drawing {
  const face = s.tints.gray;
  return drawing(
    236,
    192,
    `<rect x="70" y="124" width="20" height="60" rx="9" fill="${face.dark}"/>
     <rect x="142" y="124" width="20" height="60" rx="9" fill="${face.dark}"/>
     ${blobs([[72, 96, 40], [112, 74, 48], [158, 94, 42], [98, 122, 38], [140, 124, 38]], s.cloudShade)}
     ${blobs([[70, 88, 40], [112, 66, 48], [158, 86, 42], [96, 114, 36], [140, 116, 36]], '#ffffff')}
     <ellipse cx="196" cy="98" rx="30" ry="34" fill="${face.base}"/>
     <ellipse cx="172" cy="74" rx="17" ry="10" fill="${face.dark}"/>
     <ellipse cx="204" cy="90" rx="5" ry="7" fill="${s.eye}"/><circle cx="206" cy="87" r="2" fill="#ffffff"/>`,
  );
}

function barn(s: Scenery): Drawing {
  const wall = s.tints.lilac;
  const roof = s.tints.gray;
  return drawing(
    460,
    420,
    `<path d="M36 404 L36 200 L104 104 L230 52 L356 104 L424 200 L424 404 Z" fill="${wall.base}" stroke="${wall.base}" stroke-width="16" stroke-linejoin="round"/>
     <rect x="28" y="300" width="404" height="112" fill="${wall.dark}" opacity="0.35"/>
     <path d="M16 210 L98 88 L230 32 L362 88 L444 210" ${stroke(roof.base, 34)}/>
     <rect x="194" y="116" width="72" height="60" rx="16" fill="${s.cream}"/>
     <rect x="204" y="126" width="52" height="40" rx="10" fill="${s.hay}"/>
     <rect x="138" y="232" width="184" height="180" rx="22" fill="${wall.pale}"/>
     <path d="M156 250 L304 394 M304 250 L156 394" ${stroke(wall.light, 16)}/>`,
  );
}

function haystack(s: Scenery): Drawing {
  return drawing(
    240,
    200,
    `<path d="M16 192 Q16 46 120 24 Q224 46 224 192 Z" fill="${s.hay}"/>
     <path d="M30 150 Q120 120 210 150 M34 100 Q120 70 206 100" ${stroke(s.hayShade, 12)}/>
     <path d="M70 58 Q100 42 132 48" ${stroke(s.cream, 12)} opacity="0.8"/>`,
  );
}

function fence(s: Scenery): Drawing {
  const posts = [0, 1, 2, 3, 4].map((i) => `<rect x="${12 + i * 86}" y="10" width="34" height="114" rx="16" fill="${s.fence}"/>`).join('');
  return drawing(
    400,
    130,
    `<rect x="14" y="36" width="372" height="20" rx="10" fill="${s.fence}"/>
     <rect x="14" y="80" width="372" height="20" rx="10" fill="${s.fence}"/>
     <rect x="14" y="92" width="372" height="8" rx="4" fill="${s.cloudShade}"/>
     ${posts}`,
  );
}

function bench(s: Scenery): Drawing {
  const seat = s.tints.lilac;
  return drawing(
    320,
    192,
    `<rect x="46" y="110" width="26" height="76" rx="12" fill="${s.metalDark}"/>
     <rect x="248" y="110" width="26" height="76" rx="12" fill="${s.metalDark}"/>
     <rect x="30" y="22" width="260" height="58" rx="22" fill="${seat.base}"/>
     <rect x="44" y="34" width="232" height="12" rx="6" fill="${seat.light}"/>
     <rect x="18" y="88" width="284" height="38" rx="18" fill="${seat.dark}"/>`,
  );
}

function lamppost(s: Scenery): Drawing {
  return drawing(
    120,
    420,
    `<rect x="50" y="90" width="20" height="316" rx="10" fill="${s.metal}"/>
     <rect x="32" y="394" width="56" height="22" rx="11" fill="${s.metalDark}"/>
     <path d="M20 86 Q20 22 60 16 Q100 22 100 86 Z" fill="${s.lamp}"/>
     <rect x="28" y="6" width="64" height="18" rx="9" fill="${s.metalDark}"/>`,
  );
}

function umbrella(t: Tone, s: Scenery): Drawing {
  const TOP = 'M12 172 Q12 24 170 16 Q328 24 328 172 Q290 156 250 172 Q210 156 170 172 Q130 156 90 172 Q50 156 12 172 Z';
  return drawing(
    340,
    380,
    `<rect x="160" y="150" width="20" height="222" rx="10" fill="${s.metal}"/>
     <defs><clipPath id="u"><path d="${TOP}"/></clipPath></defs>
     <path d="${TOP}" fill="${t.base}"/>
     <g clip-path="url(#u)">
       <path d="M170 10 Q104 40 92 180 L132 180 Q138 40 170 10 Z" fill="${s.cream}"/>
       <path d="M170 10 Q236 40 248 180 L208 180 Q202 40 170 10 Z" fill="${s.cream}"/>
       <rect x="0" y="146" width="340" height="40" fill="${t.dark}" opacity="0.3"/>
     </g>
     <circle cx="170" cy="14" r="10" fill="${t.dark}"/>`,
  );
}

function towel(s: Scenery): Drawing {
  const t = s.tints.lilac;
  return drawing(
    320,
    100,
    `<path d="M44 12 L280 12 Q288 12 291 20 L310 82 Q312 90 302 90 L18 90 Q8 90 10 82 L29 20 Q32 12 44 12 Z" fill="${t.light}"/>
     <path d="M72 12 L62 90 M132 12 L128 90 M192 12 L196 90 M252 12 L262 90" ${stroke(t.base, 16)}/>`,
  );
}

function sandcastle(s: Scenery): Drawing {
  const body = lighter(s.sand, 0.4);
  const block = (x: number, y: number, w: number, h: number): string => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${body}"/>`;
  return drawing(
    300,
    284,
    `${block(14, 112, 84, 164)}${block(104, 62, 94, 214)}${block(204, 112, 84, 164)}
     ${block(12, 90, 30, 34)}${block(54, 90, 30, 34)}${block(214, 90, 30, 34)}${block(258, 90, 30, 34)}
     ${block(104, 40, 30, 34)}${block(168, 40, 30, 34)}
     <rect x="104" y="62" width="22" height="214" fill="#ffffff" opacity="0.35"/>
     <rect x="14" y="230" width="274" height="46" rx="12" fill="${s.sandShade}"/>
     <path d="M128 276 L128 216 Q151 184 174 216 L174 276 Z" fill="${darker(s.sandShade, 0.12)}"/>
     <path d="M151 42 L151 8" ${stroke(s.metalDark, 6)}/><path d="M151 8 L188 19 L151 30 Z" fill="${s.tints.blue.base}"/>`,
  );
}

function bucket(s: Scenery): Drawing {
  const t = s.tints.yellow;
  return drawing(
    140,
    146,
    `<path d="M30 62 Q70 0 110 62" ${stroke(s.metal, 7)}/>
     <path d="M16 56 L124 56 L110 134 Q108 142 98 142 L42 142 Q32 142 30 134 Z" fill="${t.base}"/>
     <path d="M26 86 L114 86" ${stroke(s.tints.blue.base, 14)}/>
     <rect x="12" y="50" width="116" height="16" rx="8" fill="${t.dark}"/>`,
  );
}

function sailboat(s: Scenery): Drawing {
  const hull = s.tints.lilac;
  return drawing(
    260,
    300,
    `<rect x="124" y="20" width="10" height="220" rx="5" fill="${s.metalDark}"/>
     <path d="M140 30 Q200 110 226 208 Q226 214 218 214 L140 214 Z" fill="#ffffff"/>
     <path d="M118 66 L118 214 L48 214 Q42 214 46 206 Q76 140 118 66 Z" fill="${s.cloudShade}"/>
     <path d="M20 230 L240 230 Q246 230 242 238 L214 282 Q210 288 202 288 L58 288 Q50 288 46 282 L18 238 Q14 230 20 230 Z" fill="${hull.base}"/>
     <rect x="30" y="230" width="200" height="14" rx="7" fill="${hull.light}"/>
     <path d="M134 18 L168 28 L134 38 Z" fill="${s.tints.yellow.base}"/>`,
  );
}

function bed(s: Scenery): Drawing {
  const frame = s.tints.blue;
  const blanket = s.tints.lilac;
  return drawing(
    540,
    300,
    `<rect x="26" y="226" width="28" height="64" rx="12" fill="${frame.dark}"/>
     <rect x="486" y="226" width="28" height="64" rx="12" fill="${frame.dark}"/>
     <rect x="10" y="26" width="40" height="246" rx="20" fill="${frame.base}"/>
     <rect x="24" y="122" width="506" height="122" rx="26" fill="${frame.light}"/>
     <rect x="56" y="80" width="134" height="66" rx="30" fill="${s.cream}"/>
     <rect x="170" y="100" width="358" height="118" rx="30" fill="${blanket.base}"/>
     <path d="M214 116 L214 202 M274 116 L274 202 M334 116 L334 202 M394 116 L394 202" ${stroke(blanket.light, 12)}/>
     <rect x="170" y="190" width="358" height="28" rx="14" fill="${blanket.dark}" opacity="0.5"/>`,
  );
}

function toybox(s: Scenery): Drawing {
  const box = s.tints.lilac;
  return drawing(
    300,
    250,
    `<circle cx="100" cy="78" r="44" fill="${s.tints.green.base}"/>
     <rect x="156" y="42" width="72" height="72" rx="20" fill="${s.tints.yellow.base}"/>
     <rect x="14" y="84" width="272" height="158" rx="28" fill="${box.base}"/>
     <rect x="14" y="84" width="272" height="44" rx="22" fill="${box.light}"/>
     <rect x="14" y="214" width="272" height="28" rx="14" fill="${box.dark}" opacity="0.5"/>
     <circle cx="76" cy="176" r="18" fill="${s.tints.yellow.light}"/><circle cx="150" cy="186" r="18" fill="${s.tints.blue.light}"/><circle cx="224" cy="176" r="18" fill="${s.tints.green.light}"/>`,
  );
}

function teddy(s: Scenery): Drawing {
  const t = s.tints.lilac;
  return drawing(
    200,
    252,
    `<ellipse cx="54" cy="224" rx="32" ry="22" fill="${t.dark}"/>
     <ellipse cx="146" cy="224" rx="32" ry="22" fill="${t.dark}"/>
     <ellipse cx="42" cy="156" rx="22" ry="34" fill="${t.dark}"/>
     <ellipse cx="158" cy="156" rx="22" ry="34" fill="${t.dark}"/>
     <ellipse cx="100" cy="172" rx="62" ry="68" fill="${t.base}"/>
     <ellipse cx="100" cy="184" rx="38" ry="44" fill="${t.pale}"/>
     <circle cx="56" cy="38" r="26" fill="${t.base}"/><circle cx="144" cy="38" r="26" fill="${t.base}"/>
     <circle cx="56" cy="38" r="12" fill="${t.pale}"/><circle cx="144" cy="38" r="12" fill="${t.pale}"/>
     <circle cx="100" cy="78" r="54" fill="${t.base}"/>
     <ellipse cx="100" cy="98" rx="26" ry="20" fill="${t.pale}"/>
     <ellipse cx="100" cy="90" rx="9" ry="7" fill="${s.eye}"/>
     <ellipse cx="80" cy="66" rx="6" ry="8" fill="${s.eye}"/><ellipse cx="120" cy="66" rx="6" ry="8" fill="${s.eye}"/>
     <circle cx="82" cy="63" r="2.5" fill="#ffffff"/><circle cx="122" cy="63" r="2.5" fill="#ffffff"/>`,
  );
}

function table(s: Scenery): Drawing {
  return drawing(
    420,
    284,
    `<rect x="42" y="50" width="32" height="226" rx="14" fill="${s.woodDark}"/>
     <rect x="346" y="50" width="32" height="226" rx="14" fill="${s.woodDark}"/>
     <rect x="10" y="20" width="400" height="46" rx="20" fill="${s.wood}"/>
     <rect x="24" y="28" width="372" height="10" rx="5" fill="${lighter(s.wood, 0.35)}"/>`,
  );
}

function plant(s: Scenery): Drawing {
  const pot = s.tints.lilac;
  return drawing(
    150,
    236,
    `<ellipse cx="48" cy="88" rx="26" ry="62" fill="${s.leafDark}" transform="rotate(-26 48 88)"/>
     <ellipse cx="102" cy="88" rx="26" ry="62" fill="${s.leafDark}" transform="rotate(26 102 88)"/>
     <ellipse cx="75" cy="72" rx="28" ry="66" fill="${s.leaf}"/>
     <path d="M75 30 L75 100" ${stroke(s.leafLight, 8)}/>
     <path d="M26 146 L124 146 L112 222 Q110 230 100 230 L50 230 Q40 230 38 222 Z" fill="${pot.base}"/>
     <rect x="22" y="140" width="106" height="22" rx="11" fill="${pot.dark}"/>`,
  );
}

function pillar(s: Scenery): Drawing {
  return drawing(
    150,
    400,
    `<rect x="20" y="10" width="110" height="380" rx="22" fill="${s.concrete}"/>
     <rect x="100" y="10" width="30" height="380" rx="15" fill="${darker(s.concrete, 0.12)}"/>
     <rect x="20" y="296" width="110" height="40" fill="${s.tints.yellow.base}"/>
     <rect x="36" y="30" width="18" height="240" rx="9" fill="#ffffff" opacity="0.4"/>`,
  );
}

// --- Door icon ----------------------------------------------------------------------------

/** The magnifying glass of the icon, in scenery colours only. */
export function iconGlass(s: Scenery): string {
  return `<path d="M246 226 L282 268" ${stroke(s.tints.lilac.dark, 32)}/>
    <path d="M246 226 L282 268" ${stroke(s.tints.lilac.base, 20)}/>
    <circle cx="198" cy="178" r="66" fill="${s.cream}"/>
    <circle cx="198" cy="178" r="52" fill="${s.glass}" opacity="0.9"/>
    <path d="M160 160 Q170 134 198 130" ${stroke('#ffffff', 11)}/>`;
}

/** A car of the colour to find under a magnifying glass. */
function doorIcon(p: TargetPalette, s: Scenery): Drawing {
  return {
    width: 300,
    height: 300,
    body: `<ellipse cx="150" cy="250" rx="130" ry="14" fill="${P.shadow}" opacity="0.18"/>
      <g transform="translate(8 92) scale(0.8)">${car(asTarget(p), s).body}</g>
      ${iconGlass(s)}`,
  };
}

// --- The sheet ----------------------------------------------------------------------------

/** Keys of the door icon and of the things to find (they start with "red-"). */
export const ICON_KEY = 'icon-find-red';
export const isTargetKey = (key: string): boolean => key.startsWith('red-');

/** Every drawing of the door, for one colour to find. The keys are the same for every colour. */
export function findSheet(color: FindColor): Sheet {
  const p = TARGET_PALETTES[color];
  const s = sceneryFor(color);
  const target = asTarget(p);
  const t = s.tints;
  const sheet: Sheet = {
    // Targets
    'red-car': car(target, s),
    'red-minicar': minicar(target, s),
    'red-tractor': tractor(target, s),
    'red-ball': ball(target, s),
    'red-apple': apple(target, s),
    'red-balloon': balloon(target, s),
    'red-mailbox': mailbox(target, s),
    'red-kite': kite(target, s),
    // Scenery
    'tree-green': tree({ base: s.leaf, dark: s.leafDark, light: s.leafLight, pale: s.leafLight }, s),
    'tree-lilac': tree(t.lilac, s),
    'tree-yellow': tree(t.yellow, s),
    pine: pine(s),
    'bush-green': bush({ base: s.leaf, dark: s.leafDark, light: s.leafLight, pale: s.leafLight }),
    'bush-lilac': bush(t.lilac),
    'find-hedge': hedge({ base: s.leaf, dark: s.leafDark, light: s.leafLight, pale: s.leafLight }),
    'house-blue': house(t.blue, t.gray, t.yellow, s),
    'house-lilac': house(t.yellow, t.lilac, t.blue, s),
    'house-yellow': house(t.green, t.blue, t.lilac, s),
    'building-blue': building(t.blue, s),
    'building-lilac': building(t.lilac, s),
    cloud: cloud(s),
    sun: sun(s),
    bird: bird(s),
    cow: cow(s),
    sheep: sheep(s),
    barn: barn(s),
    haystack: haystack(s),
    fence: fence(s),
    bench: bench(s),
    lamppost: lamppost(s),
    'umbrella-blue': umbrella(t.blue, s),
    'umbrella-yellow': umbrella(t.yellow, s),
    towel: towel(s),
    sandcastle: sandcastle(s),
    bucket: bucket(s),
    sailboat: sailboat(s),
    bed: bed(s),
    toybox: toybox(s),
    teddy: teddy(s),
    table: table(s),
    plant: plant(s),
    pillar: pillar(s),
  };
  // Look-alikes in every soft colour: same drawing as the target, another colour, no border.
  for (const name of TINT_NAMES) {
    const decoy = asDecoy(t[name]);
    sheet[`car-${name}`] = car(decoy, s);
    sheet[`minicar-${name}`] = minicar(decoy, s);
    sheet[`balloon-${name}`] = balloon(decoy, s);
    sheet[`kite-${name}`] = kite(decoy, s);
    if (name !== 'gray') sheet[`ball-${name}`] = ball(decoy, s);
  }
  sheet['apple-green'] = apple(asDecoy(s.appleGreen), s);
  sheet['apple-yellow'] = apple(asDecoy(s.appleYellow), s);
  sheet[ICON_KEY] = doorIcon(p, s);
  return sheet;
}

/** The red sheet, the default: Boot loads it, and the scenes measure the drawings with it. */
export const FIND_RED_SHEET: Sheet = findSheet('red');

let loadedColor: FindColor = 'red';
let loading: Promise<void> = Promise.resolve();

/** The colour the door's textures are drawn in right now. */
export const findColorLoaded = (): FindColor => loadedColor;

/**
 * Redraws the door's textures in another colour. Anything showing one of them
 * must set its texture again afterwards. Calls are done one after the other.
 */
export function loadFindColor(textures: Phaser.Textures.TextureManager, color: FindColor): Promise<void> {
  loading = loading.then(async () => {
    if (loadedColor === color) return;
    const sheet = findSheet(color);
    for (const key of Object.keys(sheet)) if (textures.exists(key)) textures.remove(key);
    await loadSheets(textures, sheet);
    loadedColor = color;
  });
  return loading;
}
