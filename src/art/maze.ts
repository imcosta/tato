// Drawings for the Maze door: the icon, the goals (what the cat is
// looking for) and the crumbs it picks up along the way. Painted look
// (docs/style.md): flat colour blocks, a border in each shape's own darker
// tone, a lighter band on top. Red goals use the hero red and its own line.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { star } from './cat';
import type { Sheet } from './svg';

/** The hero red's own border (docs/style.md: not `outlineOf`). */
const redLine = (width = 6): string =>
  `stroke="${P.redLine}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** A plain line in a given colour. */
const line = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** Small oval eye with a big catch-light, like the cat's. */
const eye = (cx: number, cy: number, r = 10): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${r * 0.8}" ry="${r}" fill="${P.eye}"/>` +
  `<circle cx="${(cx - r * 0.28).toFixed(1)}" cy="${(cy - r * 0.38).toFixed(1)}" r="${(r * 0.36).toFixed(1)}" fill="#fff"/>`;

/** Hedge and path colours, shared with the scene so the icon matches the maze. */
export const MAZE_COLORS = {
  hedge: '#76a971',
  hedgeLight: '#94c08b',
  sand: '#f3e2bd',
} as const;

const H = MAZE_COLORS.hedge;
const SAND = MAZE_COLORS.sand;
/** A hedge strip for the icon: own-tone border, fill and a lit band on top. */
const iconHedge = (d: string): string => `
  <path d="${d}" fill="none" ${line(darker(H, 0.22), 34)}/>
  <path d="${d}" fill="none" ${line(MAZE_COLORS.hedgeLight, 22)}/>
  <path d="${d}" fill="none" transform="translate(0 3)" ${line(H, 18)}/>`;

/** Door icon: a little garden maze, the cat at the start and a red ball at the end. */
const icon = `
  <rect x="12" y="12" width="276" height="276" rx="56" fill="${darker(H, 0.22)}"/>
  <rect x="18" y="18" width="264" height="264" rx="50" fill="${MAZE_COLORS.hedgeLight}"/>
  <rect x="18" y="24" width="264" height="258" rx="50" fill="${H}"/>
  <rect x="40" y="40" width="220" height="220" rx="30" fill="${darker(H, 0.22)}"/>
  <rect x="46" y="46" width="208" height="208" rx="24" fill="${SAND}"/>
  ${iconHedge('M150 40 L150 172')}
  <circle cx="90" cy="148" r="9" fill="${P.wood}"/><circle cx="90" cy="200" r="9" fill="${P.wood}"/>
  <circle cx="150" cy="226" r="9" fill="${P.wood}"/><circle cx="210" cy="200" r="9" fill="${P.wood}"/>
  <circle cx="210" cy="148" r="9" fill="${P.wood}"/>
  <circle cx="210" cy="86" r="30" fill="${P.red}" ${redLine(6)}/>
  <ellipse cx="199" cy="73" rx="10" ry="6" fill="${P.redLight}" transform="rotate(-30 199 73)"/>
  <g transform="translate(11 6)">
  <path d="M52 76 L56 42 Q58 34 64 39 L84 58 Z" fill="${P.fur}" ${line(P.furLine, 5)}/>
  <path d="M106 76 L102 42 Q100 34 94 39 L74 58 Z" fill="${P.fur}" ${line(P.furLine, 5)}/>
  <path d="M79 52 C110 52 118 66 118 84 C118 104 102 112 79 112 C56 112 40 104 40 84 C40 66 48 52 79 52 Z" fill="${P.fur}" ${line(P.furLine, 5)}/>
  <ellipse cx="79" cy="99" rx="22" ry="10" fill="${P.belly}"/>
  ${eye(66, 82, 8)}${eye(92, 82, 8)}
  <path d="M75 92 Q79 89 83 92 Q81 96 79 96 Q77 96 75 92 Z" fill="${P.nose}"/>
  </g>`;

/** A fish: a blue block with a lighter belly and a tail; no line, just shapes. */
const FISH = 'M30 110 C30 72 66 52 104 52 C138 52 158 76 166 96 L200 62 Q212 56 212 70 L200 110 L212 150 Q212 164 200 158 L166 124 C158 144 138 168 104 168 C66 168 30 148 30 110 Z';

export const MAZE_SHEET: Sheet = {
  'icon-maze': { width: 300, height: 300, body: icon },

  'goal-fish': {
    width: 220,
    height: 220,
    body: `
      <defs><clipPath id="f"><path d="${FISH}"/></clipPath></defs>
      <path d="${FISH}" fill="${P.blue}"/>
      <g clip-path="url(#f)">
        <path d="M20 126 C60 150 120 150 170 120 L170 200 L20 200 Z" fill="${P.blueLight}"/>
        <path d="M112 50 Q132 110 112 170 L128 170 Q148 110 128 50 Z" fill="${darker(P.blue, 0.1)}"/>
      </g>
      <ellipse cx="88" cy="74" rx="30" ry="9" fill="${lighter(P.blue, 0.5)}" opacity="0.8"/>
      <path d="${FISH}" fill="none" ${ownLine(P.blue, 7)}/>
      ${eye(66, 100, 13)}
      <path d="M38 124 Q46 130 54 124" fill="none" ${line(P.blueLine, 6)}/>`,
  },

  'goal-yarn': {
    width: 220,
    height: 220,
    body: `
      <path d="M156 172 Q192 196 202 164 Q210 136 186 142" fill="none" ${line(P.redLine, 10)}/>
      <defs><clipPath id="y"><circle cx="104" cy="108" r="84"/></clipPath></defs>
      <circle cx="104" cy="108" r="84" fill="${P.red}"/>
      <g clip-path="url(#y)" fill="none" ${line(darker(P.red, 0.12), 12)}>
        <path d="M28 82 Q104 40 180 80"/><path d="M24 120 Q104 76 190 118"/><path d="M36 160 Q110 110 182 156"/>
        <path d="M76 22 Q46 110 82 196"/><path d="M130 22 Q172 106 132 196"/>
      </g>
      <ellipse cx="72" cy="58" rx="22" ry="11" fill="${P.redLight}" transform="rotate(-30 72 58)"/>
      <circle cx="104" cy="108" r="84" fill="none" ${redLine(7)}/>`,
  },

  'goal-ball': {
    width: 220,
    height: 220,
    body: `
      <defs><clipPath id="b"><circle cx="110" cy="110" r="92"/></clipPath></defs>
      <circle cx="110" cy="110" r="92" fill="${P.red}"/>
      <g clip-path="url(#b)">
        <path d="M10 86 Q110 140 210 86 L210 112 Q110 166 10 112 Z" fill="${P.cream}"/>
        <rect x="0" y="176" width="220" height="44" fill="${darker(P.red, 0.1)}"/>
      </g>
      <polygon points="${star(110, 150, 26)}" fill="${P.star}" ${line(P.starLine, 5)}/>
      <ellipse cx="72" cy="50" rx="24" ry="12" fill="${P.redLight}" transform="rotate(-30 72 50)"/>
      <circle cx="110" cy="110" r="92" fill="none" ${redLine(7)}/>`,
  },

  'goal-star': {
    width: 220,
    height: 220,
    body: `
      <polygon points="${star(110, 118, 96, 0.52)}" fill="${P.star}" ${line(P.starLine, 7)}/>
      <polygon points="${star(110, 118, 60, 0.52)}" fill="${lighter(P.star, 0.35)}" opacity="0.5"/>
      ${eye(92, 114, 10)}${eye(128, 114, 10)}
      <path d="M100 138 Q110 148 120 138" fill="none" ${line(P.mouth, 6)}/>
      <ellipse cx="78" cy="136" rx="9" ry="6" fill="${P.blush}" opacity="0.7"/>
      <ellipse cx="142" cy="136" rx="9" ry="6" fill="${P.blush}" opacity="0.7"/>`,
  },

  'goal-mouse': {
    width: 220,
    height: 220,
    body: (() => {
      const fur = '#aeb4c4';
      const body = 'M28 162 Q26 76 112 70 Q186 68 188 162 Z';
      return `
      <path d="M180 156 Q214 152 206 116 Q200 90 180 98" fill="none" ${line(P.earInside, 9)}/>
      <defs><clipPath id="u"><path d="${body}"/></clipPath></defs>
      <path d="${body}" fill="${fur}"/>
      <g clip-path="url(#u)">
        <rect x="0" y="140" width="220" height="30" fill="${darker(fur, 0.1)}"/>
      </g>
      <path d="${body}" fill="none" ${ownLine(fur, 7)}/>
      <circle cx="62" cy="76" r="30" fill="${fur}" ${ownLine(fur, 6)}/>
      <circle cx="62" cy="76" r="17" fill="${P.earInside}"/>
      <circle cx="116" cy="62" r="30" fill="${fur}" ${ownLine(fur, 6)}/>
      <circle cx="116" cy="62" r="17" fill="${P.earInside}"/>
      ${eye(66, 120, 11)}
      <circle cx="28" cy="140" r="11" fill="${P.nose}" ${ownLine(P.nose, 5)}/>
      <rect x="48" y="156" width="20" height="16" rx="8" fill="${P.earInside}"/>
      <rect x="142" y="156" width="20" height="16" rx="8" fill="${P.earInside}"/>`;
    })(),
  },

  'goal-gift': {
    width: 220,
    height: 220,
    body: `
      <defs><clipPath id="g"><rect x="30" y="92" width="160" height="108" rx="20"/></clipPath></defs>
      <rect x="30" y="92" width="160" height="108" rx="20" fill="${P.red}"/>
      <g clip-path="url(#g)"><rect x="0" y="172" width="220" height="40" fill="${darker(P.red, 0.1)}"/></g>
      <rect x="30" y="92" width="160" height="108" rx="20" fill="none" ${redLine(7)}/>
      <rect x="18" y="64" width="184" height="42" rx="16" fill="${P.red}" ${redLine(7)}/>
      <rect x="38" y="72" width="60" height="10" rx="5" fill="${P.redLight}"/>
      <rect x="96" y="66" width="28" height="131" rx="6" fill="${P.star}"/>
      <path d="M110 64 Q74 14 56 38 Q46 62 110 64 Q146 14 164 38 Q174 62 110 64 Z" fill="${P.star}" ${line(P.starLine, 6)}/>`,
  },

  /** A little cookie to pick up along the path. */
  crumb: {
    width: 64,
    height: 64,
    body: `
      <circle cx="32" cy="32" r="24" fill="${P.wood}"/>
      <ellipse cx="27" cy="21" rx="11" ry="5" fill="${lighter(P.wood, 0.4)}" opacity="0.8"/>
      <circle cx="23" cy="31" r="4" fill="${darker(P.wood, 0.45)}"/><circle cx="39" cy="27" r="3.5" fill="${darker(P.wood, 0.45)}"/>
      <circle cx="35" cy="42" r="4" fill="${darker(P.wood, 0.45)}"/>
      <circle cx="32" cy="32" r="24" fill="none" ${ownLine(P.wood, 5)}/>`,
  },
};
