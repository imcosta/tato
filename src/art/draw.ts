// The drawings of the Draw door (D-56): its door icon, the tools of the sheet, the paint blobs,
// the buttons. Painted look (docs/style.md): fat rounded shapes, a border in each shape's own
// darker tone, a lighter band on top, no dark outline and no text.
//
// The tools come in two layers. `draw-tool-*` is the part that never changes colour and
// `draw-tip-*` is the part that takes the paint colour: it is drawn in white and grey and the
// sheet tints it (a multiply), so the grey becomes a darker tone of the same colour.

import { PALETTE as P, darker, lighter, outlineOf, ownLine } from '../game/colors';
import { DRAW_COLORS } from '../content/draw';
import { star } from './cat';
import type { Sheet } from './svg';

/** Size of the tile each brush sits on, and of the tool drawn on it. */
export const TILE_WIDTH = 176;
export const TILE_HEIGHT = 146;
export const TOOL_WIDTH = 168;
export const TOOL_HEIGHT = 90;

// --- Blobs of paint --------------------------------------------------------------------

const RADII = [1, 0.95, 1.04, 0.97, 1.05, 0.95, 1.03, 0.98, 1.02];

/** A soft, slightly lopsided blob: a closed curve through the midpoints of its corners. */
function blobPath(cx: number, cy: number, r: number): string {
  const n = RADII.length;
  const at = (i: number): [number, number] => {
    const a = ((i % n) / n) * Math.PI * 2 - Math.PI / 2;
    const rr = r * RADII[i % n]!;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  };
  const mid = (i: number): string => {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    return `${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
  };
  let d = `M ${mid(0)}`;
  for (let i = 1; i <= n; i++) {
    const [px, py] = at(i);
    d += ` Q ${px.toFixed(1)} ${py.toFixed(1)} ${mid(i)}`;
  }
  return `${d} Z`;
}

const BLOB = 150;

function colorBlob(hex: string): string {
  const c = BLOB / 2;
  return `
  <ellipse cx="${c + 3}" cy="${c + 12}" rx="${c - 14}" ry="${c - 20}" fill="${P.shadow}" opacity="0.18"/>
  <path d="${blobPath(c, c - 2, c - 12)}" fill="${hex}"/>
  <path d="${blobPath(c - 6, c - 12, c - 40)}" fill="${lighter(hex, 0.3)}" opacity="0.55"/>
  <ellipse cx="${c - 22}" cy="${c - 30}" rx="16" ry="9" fill="#ffffff" opacity="0.7" transform="rotate(-35 ${c - 22} ${c - 30})"/>
  <path d="${blobPath(c, c - 2, c - 12)}" fill="none" ${ownLine(hex, 6)}/>`;
}

const blobs: Sheet = Object.fromEntries(DRAW_COLORS.map((color) => [`draw-blob-${color.key}`, { width: BLOB, height: BLOB, sharpness: 1.4, body: colorBlob(color.hex) }]));

// --- Tiles and rings -------------------------------------------------------------------

const tile = (on: boolean): string => {
  const fill = on ? lighter(P.sun, 0.55) : P.cream;
  const border = on ? P.starLine : outlineOf(darker(P.cream, 0.04));
  const w = TILE_WIDTH;
  const h = TILE_HEIGHT;
  return `
  <rect x="9" y="${on ? 16 : 14}" width="${w - 14}" height="${h - 20}" rx="38" fill="${P.shadow}" opacity="0.16"/>
  <rect x="7" y="7" width="${w - 14}" height="${h - 20}" rx="38" fill="${fill}"/>
  <rect x="26" y="15" width="${w - 52}" height="16" rx="8" fill="#ffffff" opacity="${on ? 0.7 : 0.55}"/>
  <rect x="7" y="7" width="${w - 14}" height="${h - 20}" rx="38" fill="none" ${ownLine(border, on ? 9 : 6)}/>`;
};

const RING = 196;
const ring = `
  <ellipse cx="${RING / 2 + 3}" cy="${RING / 2 + 10}" rx="82" ry="80" fill="${P.shadow}" opacity="0.16"/>
  <circle cx="${RING / 2}" cy="${RING / 2}" r="84" fill="${lighter(P.sun, 0.6)}"/>
  <circle cx="${RING / 2}" cy="${RING / 2}" r="84" fill="none" ${ownLine(P.star, 10)}/>`;

const cell = `
  <rect x="9" y="12" width="142" height="142" rx="36" fill="${P.shadow}" opacity="0.13"/>
  <rect x="7" y="7" width="146" height="146" rx="36" fill="${P.cream}"/>
  <rect x="24" y="14" width="112" height="14" rx="7" fill="#ffffff" opacity="0.6"/>
  <rect x="7" y="7" width="146" height="146" rx="36" fill="none" ${ownLine(darker(P.cream, 0.06), 6)}/>`;

// --- Tools -----------------------------------------------------------------------------

/** A tool lies along a slant: its tip is down on the left, its end up on the right. */
const lying = (body: string): string => `<g transform="translate(84 45) rotate(-22)">${body}</g>`;

const GREY = '#b8b8b8';
const WHITE_LINE = `stroke="${GREY}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
const WOOD = lighter(P.wood, 0.25);
const METAL = '#c9d3e2';

const markerTool = lying(`
  <rect x="-22" y="-18" width="102" height="36" rx="16" fill="${P.blueLight}"/>
  <rect x="-14" y="-12" width="86" height="9" rx="4.5" fill="#fff" opacity="0.65"/>
  <rect x="58" y="-18" width="22" height="36" rx="11" fill="${lighter(P.blue, 0.25)}"/>
  <rect x="-22" y="-18" width="102" height="36" rx="16" fill="none" ${ownLine(P.blueLight, 6)}/>`);
const markerTip = lying(`
  <path d="M -24 -14 L -62 -9 Q -80 -4 -80 0 Q -80 4 -62 9 L -24 14 Z" fill="#ffffff" ${WHITE_LINE}/>
  <rect x="-30" y="-17" width="14" height="34" rx="6" fill="#ffffff" ${WHITE_LINE}/>`);

const crayonTool = lying(`
  <rect x="-14" y="-17" width="60" height="34" rx="6" fill="${P.cream}"/>
  <rect x="-14" y="-9" width="60" height="6" fill="${darker(P.cream, 0.1)}"/>
  <rect x="-14" y="3" width="60" height="6" fill="${darker(P.cream, 0.1)}"/>
  <rect x="-14" y="-17" width="60" height="34" rx="6" fill="none" ${ownLine(P.cream, 5)}/>`);
const crayonTip = lying(`
  <path d="M -80 0 L -50 -17 L -50 17 Z" fill="#ffffff" ${WHITE_LINE}/>
  <rect x="-52" y="-17" width="130" height="34" rx="8" fill="#ffffff" ${WHITE_LINE}/>`);

const fatTool = lying(`
  <rect x="-10" y="-17" width="28" height="34" rx="8" fill="${METAL}"/>
  <rect x="-4" y="-12" width="6" height="24" rx="3" fill="#ffffff" opacity="0.7"/>
  <rect x="-10" y="-17" width="28" height="34" rx="8" fill="none" ${ownLine(METAL, 5)}/>
  <path d="M 16 -12 L 70 -9 Q 82 -6 82 0 Q 82 6 70 9 L 16 12 Z" fill="${WOOD}" ${ownLine(WOOD, 5)}/>`);
const fatTip = lying(`
  <path d="M -10 -22 C -42 -34 -82 -24 -82 0 C -82 24 -42 34 -10 22 Z" fill="#ffffff" ${WHITE_LINE}/>`);

const STRIPES = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'].map((k) => DRAW_COLORS.find((c) => c.key === k)!.hex);
const rainbowTool = lying(`
  <defs><clipPath id="rb"><path d="M -10 -22 C -42 -34 -82 -24 -82 0 C -82 24 -42 34 -10 22 Z"/></clipPath></defs>
  <g clip-path="url(#rb)">${STRIPES.map((c, i) => `<rect x="-90" y="${-28 + i * 9.4}" width="90" height="10" fill="${lighter(c, 0.1)}"/>`).join('')}</g>
  <path d="M -10 -22 C -42 -34 -82 -24 -82 0 C -82 24 -42 34 -10 22 Z" fill="none" ${ownLine(P.lilac, 6)}/>
  <rect x="-10" y="-17" width="28" height="34" rx="8" fill="${METAL}"/>
  <rect x="-10" y="-17" width="28" height="34" rx="8" fill="none" ${ownLine(METAL, 5)}/>
  <path d="M 16 -12 L 70 -9 Q 82 -6 82 0 Q 82 6 70 9 L 16 12 Z" fill="${WOOD}" ${ownLine(WOOD, 5)}/>`);

const sparkleTool = lying(`
  <rect x="-24" y="-8" width="106" height="16" rx="8" fill="${lighter(P.lilac, 0.2)}" ${ownLine(lighter(P.lilac, 0.2), 5)}/>
  <rect x="50" y="-8" width="32" height="16" rx="8" fill="${P.star}" ${ownLine(P.star, 5)}/>
  <polygon points="${star(30, -32, 11, 0.45)}" fill="${P.star}" ${ownLine(P.star, 3)}/>
  <polygon points="${star(2, 30, 8, 0.45)}" fill="${lighter(P.blue, 0.2)}" ${ownLine(lighter(P.blue, 0.2), 3)}/>`);
const sparkleTip = lying(`
  <polygon points="${star(-52, 0, 40, 0.5)}" fill="#ffffff" ${WHITE_LINE}/>`);

const eraserTool = lying(`
  <ellipse cx="-58" cy="26" rx="9" ry="6" fill="#f2bcc8"/>
  <ellipse cx="-70" cy="14" rx="6" ry="4" fill="#f2bcc8"/>
  <rect x="-52" y="-24" width="104" height="48" rx="16" fill="#f4a8b9"/>
  <rect x="2" y="-24" width="50" height="48" rx="16" fill="${P.cream}"/>
  <rect x="-40" y="-18" width="70" height="9" rx="4.5" fill="#fff" opacity="0.5"/>
  <rect x="2" y="-24" width="6" height="48" fill="${darker(P.cream, 0.1)}"/>
  <rect x="-52" y="-24" width="104" height="48" rx="16" fill="none" ${ownLine('#f4a8b9', 6)}/>
  <rect x="8" y="-24" width="44" height="48" rx="16" fill="none" ${ownLine(P.cream, 5)}/>`);

const tools: Sheet = {
  'draw-tool-marker': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: markerTool },
  'draw-tip-marker': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: markerTip },
  'draw-tool-crayon': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: crayonTool },
  'draw-tip-crayon': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: crayonTip },
  'draw-tool-fat': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: fatTool },
  'draw-tip-fat': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: fatTip },
  'draw-tool-rainbow': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: rainbowTool },
  'draw-tool-sparkle': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: sparkleTool },
  'draw-tip-sparkle': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: sparkleTip },
  'draw-tool-eraser': { width: TOOL_WIDTH, height: TOOL_HEIGHT, sharpness: 1.4, body: eraserTool },
};

// --- Buttons ---------------------------------------------------------------------------

/** A round button in a tone of its own: a shadow, the disc, a lighter band, its own border. */
function disc(size: number, tone: string, inner: string): string {
  const c = size / 2;
  const r = c - 12;
  return `
  <ellipse cx="${c + 2}" cy="${c + 10}" rx="${r}" ry="${r - 2}" fill="${P.shadow}" opacity="0.18"/>
  <circle cx="${c}" cy="${c - 2}" r="${r}" fill="${tone}"/>
  <ellipse cx="${c}" cy="${c - r * 0.62}" rx="${r * 0.52}" ry="${r * 0.1}" fill="#ffffff" opacity="0.4"/>
  ${inner}
  <circle cx="${c}" cy="${c - 2}" r="${r}" fill="none" ${ownLine(tone, 7)}/>`;
}

const UNDO = 200;
const undo = disc(
  UNDO,
  P.blue,
  `<path d="M 138 140 C 138 100 116 80 84 80 L 66 80" fill="none" stroke="${P.cream}" stroke-width="30" stroke-linecap="round"/>
   <polygon points="30,80 78,38 78,122" fill="${P.cream}" stroke="${P.cream}" stroke-width="12" stroke-linejoin="round"/>`,
);

const BUTTON = 180;
const stickersButton = disc(
  BUTTON,
  lighter(P.lilac, 0.25),
  `<polygon points="${star(126, 60, 15, 0.45)}" fill="${P.cream}" stroke="${P.cream}" stroke-width="5" stroke-linejoin="round"/>
   <polygon points="${star(56, 122, 13, 0.45)}" fill="${P.cream}" stroke="${P.cream}" stroke-width="5" stroke-linejoin="round"/>
   <polygon points="${star(98, 86, 56, 0.5)}" fill="${P.cream}" stroke="${P.cream}" stroke-width="14" stroke-linejoin="round"/>
   <polygon points="${star(98, 86, 48, 0.5)}" fill="${P.star}" ${ownLine(P.star, 6)}/>
   <ellipse cx="86" cy="72" rx="10" ry="6" fill="#fff" opacity="0.7" transform="rotate(-35 86 72)"/>`,
);
const closeButton = disc(
  BUTTON,
  P.sage,
  `<path d="M 54 72 L 90 108 L 126 72" fill="none" stroke="${P.cream}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>`,
);

const paw = (cx: number, cy: number, k: number, fill: string): string => `
  <ellipse cx="${cx}" cy="${cy + 12 * k}" rx="${29 * k}" ry="${23 * k}" fill="${fill}"/>
  ${[
    [-34, -12, -0.4],
    [-13, -34, -0.12],
    [13, -34, 0.12],
    [34, -12, 0.4],
  ]
    .map(([x, y, r]) => `<ellipse cx="${cx + x! * k}" cy="${cy + y! * k}" rx="${11 * k}" ry="${15 * k}" fill="${fill}" transform="rotate(${(r! * 180) / Math.PI} ${cx + x! * k} ${cy + y! * k})"/>`)
    .join('')}`;

const mischiefButton = disc(
  BUTTON,
  lighter(P.yellow, 0.4),
  `<circle cx="36" cy="62" r="9" fill="${P.blue}"/><circle cx="148" cy="52" r="11" fill="${P.nose}"/><circle cx="142" cy="124" r="8" fill="${P.sage}"/><circle cx="44" cy="128" r="7" fill="${P.lilac}"/>
   ${paw(92, 82, 1.15, P.fur)}
   <ellipse cx="78" cy="94" rx="10" ry="5" fill="${P.furLight}" opacity="0.8" transform="rotate(-25 78 94)"/>`,
);

const hangButton = disc(
  BUTTON,
  lighter(P.sage, 0.35),
  `<path d="M 90 34 L 52 76 M 90 34 L 128 76" fill="none" stroke="${P.woodDark}" stroke-width="5" stroke-linecap="round"/>
   <circle cx="90" cy="32" r="8" fill="${P.starLine}"/>
   <rect x="38" y="68" width="104" height="82" rx="16" fill="${P.wood}" ${ownLine(P.wood, 7)}/>
   <rect x="52" y="82" width="76" height="54" rx="8" fill="${P.skyTop}"/>
   <path d="M 52 124 Q 76 100 98 120 Q 112 108 128 118 L 128 128 Q 128 136 120 136 L 60 136 Q 52 136 52 128 Z" fill="${P.grass}"/>
   <circle cx="108" cy="97" r="9" fill="${P.sun}"/>`,
);

const BIG = 150;
/** Bigger: a big star and four corner marks pointing out. Smaller: a little star and the marks pointing in. */
const arrows = (outward: boolean): string => {
  const mark = (sx: number, sy: number): string => {
    // A fat triangle at a corner of the button, its tip pointing out of (or into) the middle.
    const k = outward ? 1 : -1;
    const ux = sx * k * Math.SQRT1_2;
    const uy = sy * k * Math.SQRT1_2;
    const cx = 75 + sx * 33;
    const cy = 75 + sy * 33;
    const points = [
      [cx + ux * 13, cy + uy * 13],
      [cx - ux * 8 - uy * 12, cy - uy * 8 + ux * 12],
      [cx - ux * 8 + uy * 12, cy - uy * 8 - ux * 12],
    ];
    return `<polygon points="${points.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')}" fill="${P.cream}" stroke="${P.cream}" stroke-width="6" stroke-linejoin="round"/>`;
  };
  const r = outward ? 24 : 12;
  return `${mark(1, 1)}${mark(-1, 1)}${mark(1, -1)}${mark(-1, -1)}
    <polygon points="${star(75, 77, r, 0.5)}" fill="${P.star}" ${ownLine(P.star, outward ? 6 : 4)}/>`;
};
const biggerButton = disc(BIG, P.teal, arrows(true));
const smallerButton = disc(BIG, P.blue, arrows(false));
const stickButton = disc(BIG, P.sage, `<path d="M 44 78 L 66 100 L 108 52" fill="none" stroke="${P.cream}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>`);

// --- The door icon ---------------------------------------------------------------------

const icon = `
  <rect x="12" y="12" width="276" height="276" rx="64" fill="${lighter(P.yellow, 0.5)}" ${ownLine(lighter(P.yellow, 0.5), 6)}/>
  <rect x="24" y="22" width="252" height="40" rx="20" fill="#fff" opacity="0.3"/>
  <g transform="rotate(-6 140 160)">
    <rect x="62" y="64" width="170" height="176" rx="16" fill="${P.shadow}" opacity="0.16" transform="translate(5 8)"/>
    <rect x="62" y="64" width="170" height="176" rx="16" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
    <path d="M 84 190 Q 100 120 126 170 T 170 150 T 212 120" fill="none" stroke="${DRAW_COLORS[4]!.hex}" stroke-width="16" stroke-linecap="round"/>
    <path d="M 84 218 Q 120 190 150 212 T 212 198" fill="none" stroke="${DRAW_COLORS[3]!.hex}" stroke-width="16" stroke-linecap="round"/>
    <circle cx="190" cy="94" r="20" fill="${DRAW_COLORS[2]!.hex}" ${ownLine(DRAW_COLORS[2]!.hex, 5)}/>
  </g>
  <g transform="translate(206 206) rotate(-40)">
    <path d="M -70 0 L -44 -17 L -44 17 Z" fill="${DRAW_COLORS[0]!.hex}" ${ownLine(DRAW_COLORS[0]!.hex, 6)}/>
    <rect x="-46" y="-17" width="116" height="34" rx="9" fill="${DRAW_COLORS[0]!.hex}"/>
    <rect x="-14" y="-17" width="46" height="34" fill="${P.cream}"/>
    <rect x="-46" y="-17" width="116" height="34" rx="9" fill="none" ${ownLine(DRAW_COLORS[0]!.hex, 6)}/>
  </g>`;

export const DRAW_SHEET: Sheet = {
  'icon-draw': { width: 300, height: 300, body: icon },
  ...blobs,
  ...tools,
  'draw-tile': { width: TILE_WIDTH, height: TILE_HEIGHT, sharpness: 1.4, body: tile(false) },
  'draw-tile-on': { width: TILE_WIDTH, height: TILE_HEIGHT, sharpness: 1.4, body: tile(true) },
  'draw-ring': { width: RING, height: RING, sharpness: 1.4, body: ring },
  'draw-cell': { width: 160, height: 160, sharpness: 1.4, body: cell },
  'draw-undo': { width: UNDO, height: UNDO, sharpness: 1.4, body: undo },
  'draw-stickers': { width: BUTTON, height: BUTTON, sharpness: 1.4, body: stickersButton },
  'draw-tray-close': { width: BUTTON, height: BUTTON, sharpness: 1.4, body: closeButton },
  'draw-mischief': { width: BUTTON, height: BUTTON, sharpness: 1.4, body: mischiefButton },
  'draw-hang': { width: BUTTON, height: BUTTON, sharpness: 1.4, body: hangButton },
  'draw-bigger': { width: BIG, height: BIG, sharpness: 1.4, body: biggerButton },
  'draw-smaller': { width: BIG, height: BIG, sharpness: 1.4, body: smallerButton },
  'draw-stick': { width: BIG, height: BIG, sharpness: 1.4, body: stickButton },
};
