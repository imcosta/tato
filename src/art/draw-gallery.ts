// The gallery of the Draw door (D-56): the frames the drawings hang in, the easel with its
// blank sheet, a plant for the corner. Painted look (docs/style.md): fat rounded shapes, a
// border in each shape's own darker tone, tinted shadows, no red (red belongs to Tato).

import { PALETTE as P, darker, lighter, outlineOf, ownLine, shadowEllipse } from '../game/colors';
import { PAPER } from '../content/draw';
import type { Sheet } from './svg';

/** The tones frames come in, in the order they hang (the wall is sage: no sage frames). */
export const FRAME_TONES = ['wood', 'blue', 'yellow', 'lilac', 'teal'] as const;
export type FrameTone = (typeof FRAME_TONES)[number];

export const frameKey = (tone: FrameTone): string => `draw-gallery-frame-${tone}`;

/** The frame's outer size, and the picture window inside it (sizes of the sheet it is drawn on). */
export const FRAME = { width: 312, height: 222, art: { width: 332, height: 250 }, centerX: 166, centerY: 117 } as const;
/** The picture window of a frame, in the frame's own pixels. */
export const WINDOW = { width: 276, height: 184 } as const;

/** The easel's drawing: its size and where its paper is, so the scene can put things on it. */
export const EASEL = { width: 380, height: 700 } as const;

const toneColor = (tone: FrameTone): string => (tone === 'wood' ? P.wood : P[tone]);

function frame(tone: FrameTone): string {
  const c = toneColor(tone);
  return `<rect x="14" y="16" width="312" height="222" rx="26" fill="${P.shadow}" opacity="0.18"/>
    <rect x="10" y="6" width="312" height="222" rx="26" fill="${c}"/>
    <rect x="22" y="12" width="288" height="26" rx="13" fill="${lighter(c, 0.42)}" opacity="0.7"/>
    <rect x="10" y="6" width="312" height="222" rx="26" fill="none" ${ownLine(c, 6)}/>
    <rect x="26" y="23" width="280" height="188" rx="6" fill="${PAPER}"/>
    <rect x="26" y="23" width="280" height="188" rx="6" fill="none" ${ownLine(c, 5)}/>`;
}

/** An empty place on the wall where a drawing will hang: a soft dashed shape, very pale. */
function ghost(): string {
  return `<rect x="16" y="14" width="300" height="206" rx="26" fill="${lighter(P.sage, 0.85)}" opacity="0.5"/>
    <rect x="16" y="14" width="300" height="206" rx="26" fill="none" stroke="${lighter(P.sageLine, 0.5)}" stroke-width="7" stroke-dasharray="26 20" stroke-linecap="round" opacity="0.75"/>`;
}

/** A thick wooden bar: its own-tone border first, the wood on top, a light line along it. */
function bar(path: string, color: string, width: number): string {
  return `<path d="${path}" fill="none" stroke="${outlineOf(color)}" stroke-width="${width + 10}" stroke-linecap="round"/>
    <path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
}

function crayon(x: number, color: string): string {
  return `<rect x="${x}" y="318" width="86" height="24" rx="12" fill="${color}"/>
    <rect x="${x + 8}" y="322" width="56" height="7" rx="3.5" fill="${lighter(color, 0.5)}" opacity="0.8"/>
    <rect x="${x}" y="318" width="86" height="24" rx="12" fill="none" ${ownLine(color, 5)}/>`;
}

/** A pencil lying on the blank sheet: the invitation. */
function pencil(): string {
  return `<g transform="rotate(-38 190 200)">
      <path d="M96 176 H250 Q262 176 262 188 V212 Q262 224 250 224 H96 L58 200 Z" fill="${P.yellow}"/>
      <rect x="96" y="176" width="154" height="16" fill="${lighter(P.yellow, 0.45)}" opacity="0.8"/>
      <path d="M96 176 H250 Q262 176 262 188 V212 Q262 224 250 224 H96 L58 200 Z" fill="none" ${ownLine(P.yellow, 6)}/>
      <path d="M96 176 L58 200 L96 224 Z" fill="${P.belly}"/>
      <path d="M58 200 L74 190 L74 210 Z" fill="${P.slate}"/>
      <path d="M96 176 L58 200 L96 224 Z" fill="none" ${ownLine(P.belly, 5)}/>
      <rect x="236" y="176" width="26" height="48" rx="8" fill="${P.lilac}"/>
      <rect x="236" y="176" width="26" height="48" rx="8" fill="none" ${ownLine(P.lilac, 5)}/>
    </g>
    <path d="M292 120 Q298 142 320 148 Q298 154 292 176 Q286 154 264 148 Q286 142 292 120 Z" fill="${P.star}"/>
    <path d="M292 120 Q298 142 320 148 Q298 154 292 176 Q286 154 264 148 Q286 142 292 120 Z" fill="none" ${ownLine(P.star, 4)}/>
    <circle cx="96" cy="126" r="9" fill="${P.star}" opacity="0.85"/>`;
}

function easel(withPaper: boolean): string {
  const wood = P.wood;
  const dark = P.woodDark;
  const board = lighter(P.wood, 0.32);
  return `${shadowEllipse(190, 680, 176, 16)}
    ${bar('M190 120 V664', darker(dark, 0.06), 24)}
    ${bar('M95 190 L38 664', wood, 30)}
    ${bar('M285 190 L342 664', wood, 30)}
    ${bar('M56 520 H324', dark, 20)}
    <rect x="120" y="34" width="140" height="48" rx="22" fill="${wood}"/>
    <rect x="120" y="34" width="140" height="48" rx="22" fill="none" ${ownLine(wood, 6)}/>
    <rect x="30" y="84" width="320" height="262" rx="30" fill="${board}"/>
    <rect x="42" y="92" width="296" height="22" rx="11" fill="${lighter(board, 0.5)}" opacity="0.7"/>
    <rect x="30" y="84" width="320" height="262" rx="30" fill="none" ${ownLine(board, 6)}/>
    ${
      withPaper
        ? `<rect x="52" y="108" width="276" height="184" rx="14" fill="${PAPER}"/>
    <path d="M52 270 H328 V278 Q328 292 314 292 H66 Q52 292 52 278 Z" fill="#f1e8d4"/>
    <rect x="52" y="108" width="276" height="184" rx="14" fill="none" ${ownLine(PAPER, 6)}/>
    ${pencil()}`
        : `<rect x="52" y="108" width="276" height="184" rx="14" fill="${darker(board, 0.05)}"/>
    <rect x="52" y="108" width="276" height="184" rx="14" fill="none" ${ownLine(board, 5)}/>
    <rect x="150" y="96" width="80" height="22" rx="11" fill="${P.slate}"/>
    <rect x="150" y="96" width="80" height="22" rx="11" fill="none" ${ownLine(P.slate, 5)}/>`
    }
    <rect x="22" y="342" width="336" height="38" rx="19" fill="${dark}"/>
    <rect x="34" y="347" width="312" height="9" rx="4.5" fill="${lighter(dark, 0.35)}" opacity="0.7"/>
    <rect x="22" y="342" width="336" height="38" rx="19" fill="none" ${ownLine(dark, 6)}/>
    ${crayon(62, P.blue)}
    ${crayon(160, P.yellow)}
    ${crayon(258, P.lilac)}`;
}

/** A plant in a pot, for the corner of the room. */
function plant(): string {
  const leaf = (rot: number, color: string): string =>
    `<g transform="rotate(${rot} 80 230)"><path d="M80 230 Q30 150 80 40 Q130 150 80 230 Z" fill="${color}"/>
      <path d="M80 230 Q30 150 80 40 Q130 150 80 230 Z" fill="none" ${ownLine(color, 6)}/>
      <path d="M80 210 Q80 140 80 70" fill="none" stroke="${lighter(color, 0.4)}" stroke-width="6" stroke-linecap="round" opacity="0.8"/></g>`;
  // Drawn around x = 80 and moved to the middle of a wider picture: the side leaves
  // open far beyond the pot.
  return `<g transform="translate(100 20)">${shadowEllipse(80, 322, 72, 12)}
    ${leaf(-38, P.leaf)}${leaf(38, P.leafLight)}${leaf(0, P.sage)}
    <path d="M26 224 H134 L122 316 Q121 322 114 322 H46 Q39 322 38 316 Z" fill="${P.lilac}"/>
    <rect x="48" y="238" width="22" height="70" rx="11" fill="${lighter(P.lilac, 0.4)}" opacity="0.6"/>
    <path d="M26 224 H134 L122 316 Q121 322 114 322 H46 Q39 322 38 316 Z" fill="none" ${ownLine(P.lilac, 6)}/>
    <rect x="18" y="210" width="124" height="34" rx="17" fill="${lighter(P.lilac, 0.15)}"/>
    <rect x="18" y="210" width="124" height="34" rx="17" fill="none" ${ownLine(P.lilac, 6)}/></g>`;
}

export const DRAW_GALLERY_SHEET: Sheet = {
  ...Object.fromEntries(FRAME_TONES.map((tone) => [frameKey(tone), { width: FRAME.art.width, height: FRAME.art.height, body: frame(tone) }])),
  'draw-gallery-ghost': { width: FRAME.art.width, height: FRAME.art.height, body: ghost() },
  'draw-gallery-easel': { width: EASEL.width, height: EASEL.height, body: easel(true) },
  'draw-gallery-easel-bare': { width: EASEL.width, height: EASEL.height, body: easel(false) },
  'draw-gallery-plant': { width: 360, height: 370, body: plant() },
};
