// Drawings for the Match door ("Unir"): the tile each picture sits on, the
// pictures themselves and the door icon. A picture is either new (the
// MATCH_SOURCES below: a carrot, a bone, a dog...) or one of another door's
// drawings, copied here under `match-pic-<id>` and rendered sharper so it stays
// crisp when it is big (the find door's colour change never touches the copy).
//
// Painted look (docs/style.md): fat rounded blocks, a border in each
// shape's own darker tone, a lighter band on top, no dark outline, no text.
// The hero red is never used.

import { PAIRS } from '../content/match';
import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { star } from './cat';
import { FIND_RED_SHEET } from './find-red';
import { MAZE_SHEET } from './maze';
import { MEMORY_FACES_SHEET } from './memory-faces';
import { NONSENSE_SHEET } from './nonsense';
import type { Drawing, Sheet } from './svg';
import { TOYS_SHEET } from './toys';

/** Texture key of the copy of a picture drawn for the tiles. */
export const matchPictureKey = (id: string): string => `match-pic-${id}`;

/** Texture size of a tile (the tile itself is 184 px, inside). */
export const TILE_TEXTURE = 200;
/** The longest side of a picture on its tile, in canvas pixels. */
export const PICTURE_BOX = 150;
/** Tone of the border of the tile of each side: lilac on the left, sage on the right. */
export const SIDE_TONES = [P.lilac, P.sage] as const;

const line = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** A filled shape with a border of its own darker tone. */
const shape = (d: string, fill: string, width = 6): string => `<path d="${d}" fill="${fill}" ${ownLine(fill, width)}/>`;

/** A soft lighter band, for the lit side of a shape. */
const band = (d: string, color: string, alpha = 0.55): string => `<path d="${d}" fill="${lighter(color, 0.5)}" opacity="${alpha}"/>`;

const shadow = (cx: number, cy: number, rx: number, ry: number): string => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.shadow}" opacity="0.16"/>`;

const eye = (cx: number, cy: number, rx = 9, ry = 12): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.eye}"/><circle cx="${cx - rx * 0.35}" cy="${cy - ry * 0.4}" r="${rx * 0.42}" fill="#fff"/>`;

// --- The new pictures (200×200 each) --------------------------------------------------

const CARROT = '#f2a65e';
const BONE = '#f1e1c2';

const carrot = `${shadow(104, 188, 46, 7)}
  <g transform="rotate(-26 100 100)">
    ${shape('M100 74 C72 56 70 22 92 12 C100 30 103 52 100 74 Z', P.leaf)}
    ${shape('M100 74 C98 46 108 24 130 18 C136 42 120 64 100 74 Z', P.leafLight)}
    ${shape('M100 76 C84 62 60 66 50 50 C76 40 98 54 100 76 Z', P.leaf)}
    ${shape('M100 64 C134 64 144 90 136 120 L110 186 Q100 200 90 186 L64 120 C56 90 66 64 100 64 Z', CARROT)}
    ${band('M82 84 C86 74 96 72 106 74 C94 82 88 96 84 112 C78 104 78 94 82 84 Z', CARROT, 0.6)}
    <path d="M76 118 Q100 128 124 118" fill="none" ${line(darker(CARROT, 0.18), 5)}/>
    <path d="M84 148 Q100 156 116 148" fill="none" ${line(darker(CARROT, 0.18), 5)}/>
  </g>`;

const petals = [0, 1, 2, 3, 4, 5]
  .map((i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `<circle cx="${(100 + Math.cos(a) * 38).toFixed(1)}" cy="${(76 + Math.sin(a) * 38).toFixed(1)}" r="27" fill="${lighter(P.lilac, 0.25)}" ${ownLine(P.lilac, 5)}/>`;
  })
  .join('');

const flower = `${shadow(100, 192, 40, 6)}
  <path d="M100 112 Q94 152 100 188" fill="none" ${line(darker(P.leaf, 0.18), 18)}/>
  <path d="M100 112 Q94 152 100 188" fill="none" ${line(P.leaf, 10)}/>
  ${shape('M98 160 C66 162 48 146 46 124 C74 122 94 136 98 160 Z', P.leafLight, 5)}
  ${shape('M102 140 C130 142 150 128 154 106 C126 104 106 118 102 140 Z', P.leaf, 5)}
  ${petals}
  <circle cx="100" cy="76" r="25" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
  <ellipse cx="92" cy="68" rx="9" ry="6" fill="#fff" opacity="0.6"/>`;

const water = `${shadow(100, 182, 78, 8)}
  <defs><clipPath id="pool"><rect x="20" y="56" width="160" height="116" rx="34"/></clipPath></defs>
  <rect x="20" y="56" width="160" height="116" rx="34" fill="${P.blue}"/>
  <g clip-path="url(#pool)">
    <rect x="20" y="132" width="160" height="50" fill="${darker(P.blue, 0.1)}"/>
    <path d="M20 90 Q40 72 60 90 T100 90 T140 90 T180 90 L180 104 L20 104 Z" fill="${lighter(P.blue, 0.55)}" opacity="0.85"/>
    <path d="M20 124 Q40 108 60 124 T100 124 T140 124 T180 124" fill="none" ${line(lighter(P.blue, 0.5), 7)}/>
  </g>
  <circle cx="66" cy="148" r="9" fill="#fff" opacity="0.7"/>
  <circle cx="132" cy="146" r="6" fill="#fff" opacity="0.7"/>
  <circle cx="150" cy="118" r="5" fill="#fff" opacity="0.7"/>
  <rect x="20" y="56" width="160" height="116" rx="34" fill="none" ${ownLine(P.blue, 7)}/>`;

const dogEar = (mirror: boolean): string =>
  `<g transform="${mirror ? 'translate(200 0) scale(-1 1)' : ''}">${shape('M50 50 C20 54 10 110 32 142 C54 138 64 98 64 64 Z', P.trunk)}</g>`;

const dog = `${shadow(100, 190, 62, 7)}
  ${dogEar(false)}${dogEar(true)}
  <defs><clipPath id="dh"><path d="M100 28 C152 28 174 70 172 112 C170 152 138 178 100 178 C62 178 30 152 28 112 C26 70 48 28 100 28 Z"/></clipPath></defs>
  <path d="M100 28 C152 28 174 70 172 112 C170 152 138 178 100 178 C62 178 30 152 28 112 C26 70 48 28 100 28 Z" fill="${P.wood}"/>
  <g clip-path="url(#dh)">
    <path d="M112 20 C156 24 176 66 168 100 C140 96 118 76 112 20 Z" fill="${P.woodDark}"/>
    <path d="M30 60 Q100 20 170 60 L170 50 Q100 8 30 50 Z" fill="#fff" opacity="0.22"/>
  </g>
  <path d="M100 28 C152 28 174 70 172 112 C170 152 138 178 100 178 C62 178 30 152 28 112 C26 70 48 28 100 28 Z" fill="none" ${ownLine(P.wood, 6)}/>
  <ellipse cx="100" cy="142" rx="46" ry="34" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
  ${eye(72, 98)}${eye(128, 98)}
  <path d="M100 134 L100 150 M100 150 Q86 164 72 152 M100 150 Q114 164 128 152" fill="none" ${line(P.mouth, 5)}/>
  <path d="M90 154 Q100 184 110 154 Z" fill="${P.tongue}" ${line(darker(P.tongue, 0.2), 4)}/>
  <ellipse cx="100" cy="124" rx="18" ry="12" fill="${P.eye}"/>
  <ellipse cx="94" cy="120" rx="6" ry="3.5" fill="#fff" opacity="0.7"/>`;

const BONE_SHAPES = [
  '<rect x="44" y="84" width="112" height="32" rx="14"',
  '<circle cx="44" cy="82" r="22"',
  '<circle cx="44" cy="118" r="22"',
  '<circle cx="156" cy="82" r="22"',
  '<circle cx="156" cy="118" r="22"',
];

const bone = `${shadow(100, 170, 70, 7)}
  <g transform="rotate(-24 100 100)">
    ${BONE_SHAPES.map((d) => `${d} fill="${BONE}" ${ownLine(BONE, 14)}/>`).join('')}
    ${BONE_SHAPES.map((d) => `${d} fill="${BONE}"/>`).join('')}
    <rect x="44" y="88" width="112" height="9" rx="4.5" fill="#fff" opacity="0.6"/>
    <circle cx="36" cy="72" r="7" fill="#fff" opacity="0.6"/>
    <circle cx="148" cy="72" r="7" fill="#fff" opacity="0.6"/>
  </g>`;

const cheeseHoles = [
  [58, 112, 14],
  [112, 140, 11],
  [158, 144, 8],
  [40, 146, 8],
  [92, 86, 7],
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${darker(P.yellow, 0.14)}"/><circle cx="${x! - r! * 0.25}" cy="${y! - r! * 0.25}" r="${r! * 0.5}" fill="${lighter(P.yellow, 0.35)}" opacity="0.5"/>`)
  .join('');

const cheese = `${shadow(100, 176, 84, 8)}
  <path d="M18 62 Q18 44 36 50 L168 98 Q188 106 188 124 L188 152 Q188 168 172 168 L34 168 Q18 168 18 152 Z" fill="${P.yellow}" ${ownLine(P.yellow, 7)}/>
  <path d="M26 60 Q26 54 34 57 L166 106 Q176 110 178 118 L26 96 Z" fill="${lighter(P.yellow, 0.5)}" opacity="0.7"/>
  ${cheeseHoles}
  <path d="M18 62 Q18 44 36 50 L168 98 Q188 106 188 124 L188 152 Q188 168 172 168 L34 168 Q18 168 18 152 Z" fill="none" ${ownLine(P.yellow, 7)}/>`;

const monkey = `${shadow(100, 190, 60, 7)}
  <circle cx="34" cy="106" r="28" fill="${P.trunk}" ${ownLine(P.trunk, 6)}/>
  <circle cx="166" cy="106" r="28" fill="${P.trunk}" ${ownLine(P.trunk, 6)}/>
  <circle cx="34" cy="106" r="15" fill="${P.wallLow}"/>
  <circle cx="166" cy="106" r="15" fill="${P.wallLow}"/>
  <circle cx="100" cy="100" r="68" fill="${P.trunk}" ${ownLine(P.trunk, 6)}/>
  <path d="M70 40 Q100 14 130 40 Q100 30 70 40 Z" fill="${darker(P.trunk, 0.2)}"/>
  <path d="M60 80 Q100 56 140 80 L140 70 Q100 40 60 70 Z" fill="#fff" opacity="0.2"/>
  <path d="M100 92 C104 74 132 72 136 98 C140 118 122 124 116 134 C112 154 88 154 84 134 C78 124 60 118 64 98 C68 72 96 74 100 92 Z" fill="${P.wallLow}" ${ownLine(P.wallLow, 5)}/>
  ${eye(82, 100, 8, 11)}${eye(118, 100, 8, 11)}
  <ellipse cx="100" cy="120" rx="10" ry="6" fill="${darker(P.trunk, 0.2)}"/>
  <path d="M82 138 Q100 156 118 138" fill="none" ${line(P.mouth, 5)}/>`;

const moon = `<path d="M128 24 A 78 78 0 1 0 176 136 A 62 62 0 1 1 128 24 Z" fill="${P.sun}" ${ownLine(P.sun, 7)}/>
  ${band('M114 36 C74 46 44 82 46 118 C50 92 78 62 114 36 Z', P.sun, 0.8)}
  <polygon points="${star(158, 56, 18, 0.5)}" fill="${P.star}" stroke="${P.starLine}" stroke-width="5" stroke-linejoin="round"/>
  <polygon points="${star(166, 128, 11, 0.5)}" fill="${P.star}" stroke="${P.starLine}" stroke-width="4" stroke-linejoin="round"/>`;

const LEAF = '#8fc27d';

const leaf = `${shadow(100, 184, 62, 6)}
  ${shape('M34 170 C14 100 62 34 168 26 C178 112 130 182 34 170 Z', LEAF, 7)}
  ${band('M50 150 C40 100 78 56 140 42 C96 70 66 108 50 150 Z', LEAF, 0.6)}
  <path d="M36 168 Q96 112 156 38" fill="none" ${line(darker(LEAF, 0.2), 6)}/>
  <path d="M82 124 Q106 126 124 112 M104 98 Q124 96 140 84 M64 144 Q78 146 94 138" fill="none" ${line(darker(LEAF, 0.2), 4.5)}/>`;

const SOCK = P.blue;
const SOCK_PATH = 'M72 22 Q72 12 84 12 L122 12 Q134 12 134 22 L134 108 L172 134 Q196 152 186 174 Q176 190 154 190 L90 190 Q62 190 64 160 Z';

const sock = `${shadow(110, 192, 78, 6)}
  <defs><clipPath id="sk"><path d="${SOCK_PATH}"/></clipPath></defs>
  <path d="${SOCK_PATH}" fill="${SOCK}"/>
  <g clip-path="url(#sk)">
    <rect x="60" y="14" width="80" height="22" fill="${P.cream}"/>
    <rect x="60" y="52" width="80" height="14" fill="${P.cream}"/>
    <path d="M60 164 Q70 200 100 200 L150 200 L150 160 Q110 150 60 164 Z" fill="${P.yellow}"/>
    <path d="M166 130 L200 150 L200 200 L170 200 Q176 160 150 140 Z" fill="${P.yellow}"/>
    <rect x="74" y="20" width="14" height="150" fill="#fff" opacity="0.28"/>
  </g>
  <path d="${SOCK_PATH}" fill="none" ${ownLine(SOCK, 7)}/>`;

const milk = `${shadow(100, 190, 52, 6)}
  ${shape('M56 70 L82 28 L150 28 L144 70 Z', P.blueLight, 6)}
  <rect x="56" y="68" width="88" height="118" rx="14" fill="#fff" ${ownLine(P.blue, 6)}/>
  <rect x="56" y="108" width="88" height="42" fill="${P.blue}"/>
  <path d="M100 114 C112 128 116 134 116 140 A16 16 0 0 1 84 140 C84 134 88 128 100 114 Z" fill="#fff"/>
  <rect x="64" y="76" width="12" height="100" rx="6" fill="${P.blueLight}" opacity="0.7"/>
  <rect x="56" y="68" width="88" height="118" rx="14" fill="none" ${ownLine(P.blue, 6)}/>`;

/** The drawings only this door has. Their ids are the keys; the sheet copies them (see `pictures`). */
export const MATCH_SOURCES: Sheet = {
  'match-carrot': { width: 200, height: 200, body: carrot },
  'match-flower': { width: 200, height: 200, body: flower },
  'match-water': { width: 200, height: 200, body: water },
  'match-dog': { width: 200, height: 200, body: dog },
  'match-bone': { width: 200, height: 200, body: bone },
  'match-cheese': { width: 200, height: 200, body: cheese },
  'match-monkey': { width: 200, height: 200, body: monkey },
  'match-moon': { width: 200, height: 200, body: moon },
  'match-leaf': { width: 200, height: 200, body: leaf },
  'match-sock': { width: 200, height: 200, body: sock },
  'match-milk': { width: 200, height: 200, body: milk },
};

/** Every drawing a picture can come from. */
const SOURCES: Sheet = { ...NONSENSE_SHEET, ...MAZE_SHEET, ...TOYS_SHEET, ...FIND_RED_SHEET, ...MEMORY_FACES_SHEET, ...MATCH_SOURCES };

/** The pictures of every pair, as copies under their own texture keys. */
function pictures(): Sheet {
  const sheet: Sheet = {};
  for (const id of PAIRS.flatMap((p) => [p.a, p.b])) {
    const d = SOURCES[id];
    if (!d) throw new Error(`No drawing for the match picture "${id}"`);
    sheet[matchPictureKey(id)] = { ...d, sharpness: Math.max(d.sharpness ?? 1, (PICTURE_BOX * 1.15) / Math.max(d.width, d.height)) };
  }
  return sheet;
}

// --- Tiles and icon -------------------------------------------------------------------

/** A tile: cream, a lit band on top and a border in the side's own tone. */
const tile = (side: 0 | 1, id = 't', size = TILE_TEXTURE): string => {
  const tone = SIDE_TONES[side];
  const r = 44;
  const x = 8;
  const w = size - 16;
  return `<defs><clipPath id="${id}"><rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${r}"/></clipPath></defs>
    <rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${r}" fill="${P.cream}"/>
    <g clip-path="url(#${id})">
      <rect x="0" y="${size - 52}" width="${size}" height="52" fill="${darker(P.cream, 0.04)}"/>
      <rect x="${x + 16}" y="${x + 8}" width="${w - 32}" height="18" rx="9" fill="#fff" opacity="0.7"/>
    </g>
    <rect x="${x}" y="${x}" width="${w}" height="${w}" rx="${r}" fill="none" stroke="${darker(tone, 0.12)}" stroke-width="8" stroke-linejoin="round"/>
    <rect x="${x + 7}" y="${x + 7}" width="${w - 14}" height="${w - 14}" rx="${r - 7}" fill="none" stroke="${lighter(tone, 0.4)}" stroke-width="5" stroke-linejoin="round"/>`;
};

/** A soft ring that shows behind a tile that is chosen or hinted at (tinted, not red). */
const ring = `<rect x="2" y="2" width="${TILE_TEXTURE - 4}" height="${TILE_TEXTURE - 4}" rx="52" fill="${P.star}" opacity="0.55"/>`;

const RABBIT = MEMORY_FACES_SHEET['mem-rabbit']!;

/** A tile with a picture, for the icon: `drawing` is fitted to a 150 px box and shrunk by `fit`. */
const iconTile = (x: number, y: number, side: 0 | 1, drawing: Drawing, fit: number): string => {
  const k = (PICTURE_BOX / Math.max(drawing.width, drawing.height)) * fit;
  return `<g transform="translate(${x} ${y}) scale(0.5) translate(${-TILE_TEXTURE / 2} ${-TILE_TEXTURE / 2})">
    <ellipse cx="100" cy="196" rx="74" ry="12" fill="${P.shadow}" opacity="0.2"/>
    ${tile(side, `it${side}`)}
    <g transform="translate(100 100) scale(${k}) translate(${-drawing.width / 2} ${-drawing.height / 2})">${drawing.body}</g>
  </g>`;
};

/** Door icon: a soft blue badge, a rabbit and a carrot on tiles, and a rope that joins them. */
const icon = `
  <rect x="12" y="12" width="276" height="276" rx="64" fill="${lighter(P.blue, 0.4)}" ${ownLine(lighter(P.blue, 0.4), 6)}/>
  <rect x="24" y="22" width="252" height="40" rx="20" fill="#fff" opacity="0.25"/>
  ${iconTile(72, 164, 0, RABBIT, 1)}
  ${iconTile(228, 164, 1, MATCH_SOURCES['match-carrot']!, 1)}
  <path d="M112 164 C138 118 162 210 188 164" fill="none" ${line(darker(P.star, 0.2), 30)}/>
  <path d="M112 164 C138 118 162 210 188 164" fill="none" ${line(P.star, 20)}/>
  <path d="M112 164 C138 118 162 210 188 164" fill="none" ${line(lighter(P.star, 0.5), 5)} stroke-dasharray="10 18"/>
  <circle cx="112" cy="164" r="13" fill="${P.star}" ${ownLine(P.star, 5)}/>
  <circle cx="188" cy="164" r="13" fill="${P.star}" ${ownLine(P.star, 5)}/>`;

export const MATCH_SHEET: Sheet = {
  ...pictures(),
  'match-tile-0': { width: TILE_TEXTURE, height: TILE_TEXTURE, body: tile(0) },
  'match-tile-1': { width: TILE_TEXTURE, height: TILE_TEXTURE, body: tile(1) },
  'match-ring': { width: TILE_TEXTURE, height: TILE_TEXTURE, body: ring },
  'icon-match': { width: 300, height: 300, body: icon },
};
