// Drawings for the Memory door: the card back, the card face (and the face of
// a matched card), the door icon, and the pictures on the faces. Those are
// copies of drawings of other sheets and of the new faces in
// src/art/memory-faces.ts (see DECKS in src/content/memory.ts),
// rendered sharper so they stay crisp when a card shows them big, and kept
// apart so the find door's colour change never touches them.
//
// Painted look (docs/style.md): rounded blocks, a border in each shape's
// own darker tone, a lighter band on top, no dark outline and no text. The
// back is a soft blue with a little pattern and the gold star of the cat's
// collar in the middle; the face is cream, so any picture reads on it.

import { PALETTE as P, darker, lighter, ownLine, outlineOf } from '../game/colors';
import { PICTURES } from '../content/memory';
import { star } from './cat';
import { FIND_RED_SHEET } from './find-red';
import { MAZE_SHEET } from './maze';
import { NONSENSE_SHEET } from './nonsense';
import type { Sheet } from './svg';
import { TOYS_SHEET } from './toys';
import { MEMORY_FACES_SHEET } from './memory-faces';

/** Size the card textures are drawn at: the largest card on screen. */
export const CARD_WIDTH = 330;
export const CARD_HEIGHT = 363;
const RADIUS = 46;
const EDGE = 7;

const BACK = P.blue;
const FACE = P.cream;

/** A rounded card outline inset by the border, so the border is not cut. */
const card = (inset = EDGE / 2 + 1): string =>
  `x="${inset}" y="${inset}" width="${CARD_WIDTH - inset * 2}" height="${CARD_HEIGHT - inset * 2}" rx="${RADIUS - inset / 2}"`;

/** The pattern of the back: soft dots in staggered rows, inside the inner panel. */
function dots(x0: number, y0: number, x1: number, y1: number): string {
  const out: string[] = [];
  const step = 38;
  for (let row = 0, y = y0 + 22; y < y1 - 10; row++, y += step) {
    for (let x = x0 + 22 + (row % 2 ? step / 2 : 0); x < x1 - 10; x += step) {
      out.push(`<circle cx="${x}" cy="${y}" r="7" fill="${lighter(BACK, 0.42)}"/>`);
    }
  }
  return out.join('');
}

const PANEL = { x: 30, y: 30, w: CARD_WIDTH - 60, h: CARD_HEIGHT - 60, r: 30 };
const CX = CARD_WIDTH / 2;
const CY = CARD_HEIGHT / 2;

/** The back: blue, a lighter inner panel with dots, and the collar star on a cream medallion. */
const back = `
  <defs><clipPath id="mp"><rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="${PANEL.r}"/></clipPath></defs>
  <rect ${card()} fill="${BACK}"/>
  <rect x="${EDGE + 14}" y="${EDGE + 6}" width="${CARD_WIDTH - EDGE * 2 - 28}" height="22" rx="11" fill="${lighter(BACK, 0.35)}" opacity="0.7"/>
  <rect x="${PANEL.x}" y="${PANEL.y}" width="${PANEL.w}" height="${PANEL.h}" rx="${PANEL.r}" fill="${lighter(BACK, 0.2)}"/>
  <g clip-path="url(#mp)">${dots(PANEL.x, PANEL.y, PANEL.x + PANEL.w, PANEL.y + PANEL.h)}</g>
  <circle cx="${CX}" cy="${CY + 4}" r="78" fill="${darker(BACK, 0.12)}" opacity="0.35"/>
  <circle cx="${CX}" cy="${CY}" r="74" fill="${P.cream}" ${ownLine(P.cream, 7)}/>
  <polygon points="${star(CX, CY + 4, 54, 0.5)}" fill="${P.star}" stroke="${P.starLine}" stroke-width="6" stroke-linejoin="round"/>
  <ellipse cx="${CX - 14}" cy="${CY - 14}" rx="9" ry="6" fill="#fff" opacity="0.7" transform="rotate(-30 ${CX - 14} ${CY - 14})"/>
  <rect ${card()} fill="none" ${ownLine(BACK, EDGE)}/>`;

/** The face: cream, a slightly lit top and a slightly shaded bottom, and its own border. */
const face = (border: string, ring: string | null): string => `
  <defs><clipPath id="mf"><rect ${card()}/></clipPath></defs>
  <rect ${card()} fill="${FACE}"/>
  <g clip-path="url(#mf)">
    <rect x="0" y="${CARD_HEIGHT - 70}" width="${CARD_WIDTH}" height="70" fill="${darker(FACE, 0.04)}"/>
    <rect x="${EDGE + 14}" y="${EDGE + 6}" width="${CARD_WIDTH - EDGE * 2 - 28}" height="22" rx="11" fill="#fff" opacity="0.6"/>
  </g>
  ${ring ? `<rect ${card(EDGE + 9)} fill="none" stroke="${ring}" stroke-width="10"/>` : ''}
  <rect ${card()} fill="none" stroke="${border}" stroke-width="${EDGE}" stroke-linejoin="round"/>`;

/** A small card for the icon, drawn from the same pieces at a smaller size. */
const iconCard = (x: number, y: number, angle: number, body: string): string =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(0.36) translate(${-CX} ${-CY})">
    <rect x="12" y="20" width="${CARD_WIDTH - 12}" height="${CARD_HEIGHT - 12}" rx="${RADIUS}" fill="${P.shadow}" opacity="0.18"/>
    ${body}
  </g>`;

const duck = NONSENSE_SHEET['thing-duck']!;
/** The duck centred on a card face, as the scene draws a picture. */
const duckOnFace = `${face(outlineOf(darker(FACE, 0.05)), null)}
  <g transform="translate(${CX - 0.62 * duck.width * 1.05} ${CY - 0.62 * duck.height * 1.0}) scale(1.2)">${duck.body}</g>`;

/** Door icon: a lilac badge, a card face down behind and the two ducks of a pair in front. */
const icon = `
  <rect x="12" y="12" width="276" height="276" rx="64" fill="${lighter(P.lilac, 0.35)}" ${ownLine(lighter(P.lilac, 0.35), 6)}/>
  <rect x="24" y="22" width="252" height="40" rx="20" fill="#fff" opacity="0.25"/>
  ${iconCard(150, 92, 0, back)}
  ${iconCard(94, 190, -12, duckOnFace)}
  ${iconCard(206, 190, 12, duckOnFace)}`;

/** Texture key of the copy of a picture drawn for the cards. */
export const pictureKey = (key: string): string => `memory-pic-${key}`;

/** The pictures' longest side on the biggest card, in canvas pixels (the texture is at least this big). */
const PICTURE_PIXELS = 260;

const SOURCES: Sheet = { ...NONSENSE_SHEET, ...MAZE_SHEET, ...TOYS_SHEET, ...FIND_RED_SHEET, ...MEMORY_FACES_SHEET };

function pictures(): Sheet {
  const sheet: Sheet = {};
  for (const p of PICTURES) {
    const d = SOURCES[p.key];
    if (!d) throw new Error(`No drawing for the memory picture "${p.key}"`);
    sheet[pictureKey(p.key)] = { ...d, sharpness: Math.max(d.sharpness ?? 1, PICTURE_PIXELS / Math.max(d.width, d.height)) };
  }
  return sheet;
}

/** A little stack of three cards on a cream badge, like the house button: back to the piles. */
const pilesButton = `
  <ellipse cx="75" cy="82" rx="64" ry="64" fill="${P.shadow}" opacity="0.18"/>
  <circle cx="75" cy="74" r="64" fill="${P.cream}"/>
  <circle cx="75" cy="74" r="64" fill="none" ${ownLine(darker(P.cream, 0.05), 6)}/>
  ${[-16, 0, 16]
    .map(
      (a, i) => `<g transform="translate(${60 + i * 15} ${78 - i * 4}) rotate(${a})">
      <rect x="-24" y="-30" width="48" height="58" rx="10" fill="${BACK}" ${ownLine(BACK, 4)}/>
      <rect x="-16" y="-22" width="32" height="42" rx="6" fill="${lighter(BACK, 0.25)}"/>
      ${i === 2 ? `<polygon points="${star(0, 0, 13, 0.5)}" fill="${P.star}" stroke="${P.starLine}" stroke-width="3" stroke-linejoin="round"/>` : ''}
    </g>`,
    )
    .join('')}`;

// --- Two players: little faces (the child and an adult) ---------------------------

/** Side of the little face badges, in pixels. */
export const BADGE_SIZE = 170;
/** Size of each of the two buttons that choose one or two players. */
export const PLAYERS_BUTTON_SIZE = 200;
/** The tone of each side's badge. */
export const SIDE_TONES = [P.teal, P.lilac] as const;

/**
 * A simple round face, centred at (cx, cy) with radius r: the child has a
 * tuft and rosy cheeks, the adult a longer head of hair. Borders are each
 * shape's own darker tone.
 */
function person(cx: number, cy: number, r: number, adult: boolean): string {
  const skin = adult ? lighter(P.wood, 0.3) : P.wallLow;
  const hair = adult ? P.trunk : P.woodDark;
  const eye = r * 0.11;
  const left = cx - r * 0.98;
  const right = cx + r * 0.98;
  const top = cy - r * (adult ? 0.1 : 0.3);
  const cap = `M ${left} ${top} A ${r} ${r} 0 0 1 ${right} ${top} Q ${cx} ${top + r * 0.45} ${left} ${top} Z`;
  return `
  <ellipse cx="${cx + r * 0.1}" cy="${cy + r * 0.14}" rx="${r}" ry="${r}" fill="${P.shadow}" opacity="0.16"/>
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="${skin}" ${ownLine(skin, Math.max(4, r * 0.07))}/>
  <path d="${cap}" fill="${hair}" ${ownLine(hair, Math.max(3, r * 0.06))}/>
  ${adult ? '' : `<ellipse cx="${cx}" cy="${cy - r * 1.02}" rx="${r * 0.2}" ry="${r * 0.17}" fill="${hair}" ${ownLine(hair, Math.max(3, r * 0.05))}/>`}
  <circle cx="${cx - r * 0.36}" cy="${cy + r * 0.12}" r="${eye}" fill="${P.eye}"/>
  <circle cx="${cx + r * 0.36}" cy="${cy + r * 0.12}" r="${eye}" fill="${P.eye}"/>
  <circle cx="${cx - r * 0.55}" cy="${cy + r * 0.4}" r="${r * 0.14}" fill="${P.blush}" opacity="0.55"/>
  <circle cx="${cx + r * 0.55}" cy="${cy + r * 0.4}" r="${r * 0.14}" fill="${P.blush}" opacity="0.55"/>
  <path d="M ${cx - r * 0.26} ${cy + r * 0.44} Q ${cx} ${cy + r * 0.68} ${cx + r * 0.26} ${cy + r * 0.44}" fill="none" stroke="${P.mouth}" stroke-width="${Math.max(3, r * 0.07)}" stroke-linecap="round"/>`;
}

/** A round badge in a tone of its own, with a face on it: one side's marker of the turn. */
const badge = (side: 0 | 1): string => {
  const c = BADGE_SIZE / 2;
  const tone = lighter(SIDE_TONES[side], 0.35);
  return `
  <ellipse cx="${c + 4}" cy="${c + 10}" rx="${c - 8}" ry="${c - 8}" fill="${P.shadow}" opacity="0.18"/>
  <circle cx="${c}" cy="${c - 2}" r="${c - 8}" fill="${tone}" ${ownLine(tone, 7)}/>
  <ellipse cx="${c}" cy="${c - 54}" rx="${c * 0.5}" ry="10" fill="#fff" opacity="0.35"/>
  ${person(c, c + 4, 54, side === 1)}`;
};

/** One of the two choices: a round button in a tone of its own, with one face (alone) or two (a child and an adult). */
const playersButton = (two: boolean): string => {
  const c = PLAYERS_BUTTON_SIZE / 2;
  const tone = lighter(SIDE_TONES[two ? 1 : 0], 0.55);
  return `
  <ellipse cx="${c}" cy="${c + 10}" rx="92" ry="92" fill="${P.shadow}" opacity="0.18"/>
  <circle cx="${c}" cy="${c - 2}" r="92" fill="${tone}" ${ownLine(tone, 7)}/>
  <ellipse cx="${c}" cy="${c - 62}" rx="48" ry="9" fill="#fff" opacity="0.4"/>
  ${two ? `${person(c + 32, c - 14, 50, true)}${person(c - 34, c + 14, 40, false)}` : person(c, c + 4, 60, false)}`;
};

export const MEMORY_SHEET: Sheet = {
  ...pictures(),
  'memory-players-1': { width: PLAYERS_BUTTON_SIZE, height: PLAYERS_BUTTON_SIZE, body: playersButton(false) },
  'memory-players-2': { width: PLAYERS_BUTTON_SIZE, height: PLAYERS_BUTTON_SIZE, body: playersButton(true) },
  'memory-badge-0': { width: BADGE_SIZE, height: BADGE_SIZE, body: badge(0), sharpness: 1.5 },
  'memory-badge-1': { width: BADGE_SIZE, height: BADGE_SIZE, body: badge(1), sharpness: 1.5 },
  'memory-piles-button': { width: 150, height: 150, body: pilesButton },
  'memory-card-back': { width: CARD_WIDTH, height: CARD_HEIGHT, body: back },
  'memory-card-face': { width: CARD_WIDTH, height: CARD_HEIGHT, body: face(outlineOf(darker(FACE, 0.05)), null) },
  'memory-card-matched': { width: CARD_WIDTH, height: CARD_HEIGHT, body: face(P.starLine, lighter(P.star, 0.45)) },
  'icon-memory': { width: 300, height: 300, body: icon },
};
