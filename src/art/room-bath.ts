// Drawings of the sleeping cat's room (the bath and the tickles): the soap on the sill, the tub
// (its back and its front, so Tato stands between them), foam, bubbles, drops, the dirt that
// sticks to Tato and the little lines of a laugh. Painted look (docs/style.md): blocks of colour,
// each border a darker tone of its own colour.

import { PALETTE as P, darker, lighter, ownLine, outlineOf } from '../game/colors';
import type { Sheet } from './svg';

export const TUB_WIDTH = 720;
/** Where the middle of the tub's rim sits inside its two drawings (the same in both). */
export const TUB_RIM_Y = 60;

const MUD = darker(P.trunk, 0.2);
const CRUMB = darker(P.wood, 0.28);
const FOAM_LINE = darker(P.cloudShade, 0.14);

/** A white puff: round bumps with a soft bluish border, so it reads on the cream belly too. */
const FOAM_BUMPS: Array<[number, number, number]> = [
  [62, 84, 44],
  [108, 68, 48],
  [74, 52, 34],
  [120, 100, 34],
];

function foam(): string {
  const bumps = (fill: string, grow: number): string =>
    FOAM_BUMPS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + grow}" fill="${fill}"/>`).join('');
  return `${bumps(FOAM_LINE, 5)}${bumps(P.cloud, 0)}
    <ellipse cx="86" cy="104" rx="52" ry="12" fill="${P.cloudShade}" opacity="0.9"/>
    <circle cx="96" cy="52" r="13" fill="#fff"/><circle cx="52" cy="70" r="8" fill="#fff"/>`;
}

const FRONT_WALL = `M10 ${TUB_RIM_Y} A350 50 0 0 0 710 ${TUB_RIM_Y} C712 150 692 222 622 228 L98 228 C28 222 8 150 10 ${TUB_RIM_Y} Z`;

export const ROOM_BATH_SHEET: Sheet = {
  // The soap: a lilac bottle with a pump and a drop-and-bubbles label (no words), on a little dish.
  'bath-soap': {
    width: 260,
    height: 300,
    body: `<ellipse cx="130" cy="280" rx="108" ry="14" fill="${P.shadow}" opacity="0.18"/>
      <rect x="30" y="250" width="200" height="32" rx="16" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
      <rect x="86" y="62" width="88" height="46" rx="14" fill="${darker(P.lilac, 0.12)}"/>
      <rect x="66" y="96" width="128" height="164" rx="48" fill="${P.lilac}"/>
      <rect x="82" y="108" width="28" height="120" rx="14" fill="${lighter(P.lilac, 0.5)}" opacity="0.75"/>
      <rect x="86" y="150" width="92" height="84" rx="28" fill="${P.cream}"/>
      <circle cx="116" cy="198" r="21" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
      <circle cx="154" cy="182" r="13" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
      <circle cx="152" cy="214" r="9" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
      <rect x="66" y="96" width="128" height="164" rx="48" fill="none" ${ownLine(P.lilac, 6)}/>
      <rect x="70" y="30" width="104" height="40" rx="20" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <rect x="150" y="38" width="66" height="22" rx="11" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <rect x="84" y="38" width="40" height="10" rx="5" fill="${lighter(P.yellow, 0.55)}" opacity="0.85"/>`,
  },

  // The tub: first the back (the inside, the water, the far rim) and the shadow on the floor...
  'bath-tub-back': {
    width: TUB_WIDTH,
    height: 300,
    body: `<ellipse cx="360" cy="232" rx="378" ry="38" fill="${P.shadow}" opacity="0.18"/>
      <ellipse cx="360" cy="${TUB_RIM_Y}" rx="350" ry="50" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
      <ellipse cx="360" cy="${TUB_RIM_Y + 2}" rx="326" ry="40" fill="${darker(P.blue, 0.14)}"/>
      <ellipse cx="360" cy="${TUB_RIM_Y + 10}" rx="304" ry="31" fill="${lighter(P.blue, 0.5)}"/>
      <ellipse cx="300" cy="${TUB_RIM_Y + 4}" rx="110" ry="9" fill="${lighter(P.blue, 0.8)}" opacity="0.9"/>
      <circle cx="170" cy="62" r="20" fill="#fff"/><circle cx="204" cy="56" r="26" fill="#fff"/><circle cx="244" cy="62" r="18" fill="#fff"/>
      <circle cx="470" cy="58" r="24" fill="#fff"/><circle cx="512" cy="64" r="19" fill="#fff"/><circle cx="552" cy="58" r="14" fill="#fff"/>`,
  },
  // ...then the front (the outside wall and the near rim), drawn over Tato's lower body.
  'bath-tub-front': {
    width: TUB_WIDTH,
    height: 260,
    body: `<defs><clipPath id="w"><path d="${FRONT_WALL}"/></clipPath></defs>
      <rect x="84" y="206" width="96" height="48" rx="24" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <rect x="540" y="206" width="96" height="48" rx="24" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <path d="${FRONT_WALL}" fill="${P.blue}"/>
      <g clip-path="url(#w)">
        <rect x="0" y="190" width="${TUB_WIDTH}" height="50" fill="${darker(P.blue, 0.1)}"/>
        <rect x="30" y="140" width="660" height="24" rx="12" fill="${P.cream}" opacity="0.9"/>
        <rect x="52" y="96" width="120" height="22" rx="11" fill="${lighter(P.blue, 0.5)}" opacity="0.8"/>
      </g>
      <path d="${FRONT_WALL}" fill="none" ${ownLine(P.blue, 6)}/>
      <path d="M12 ${TUB_RIM_Y} A348 49 0 0 0 708 ${TUB_RIM_Y}" fill="none" stroke="${outlineOf(P.cream)}" stroke-width="26" stroke-linecap="round"/>
      <path d="M12 ${TUB_RIM_Y} A348 49 0 0 0 708 ${TUB_RIM_Y}" fill="none" stroke="${P.cream}" stroke-width="16" stroke-linecap="round"/>
      <circle cx="46" cy="62" r="24" fill="#fff"/><circle cx="82" cy="76" r="18" fill="#fff"/><circle cx="20" cy="50" r="14" fill="#fff"/>
      <circle cx="672" cy="64" r="26" fill="#fff"/><circle cx="632" cy="80" r="17" fill="#fff"/>`,
  },

  // A puff of foam, a soap bubble to pop, a drop of water.
  'bath-foam': { width: 170, height: 150, body: foam() },
  'bath-bubble': {
    width: 180,
    height: 180,
    body: `<circle cx="90" cy="90" r="80" fill="${lighter(P.blue, 0.7)}" opacity="0.42"/>
      <circle cx="90" cy="90" r="80" fill="none" stroke="${P.blue}" stroke-width="7" opacity="0.8"/>
      <path d="M44 96 A48 48 0 0 0 128 128" fill="none" stroke="${P.lilac}" stroke-width="9" stroke-linecap="round" opacity="0.55"/>
      <path d="M52 64 A44 44 0 0 1 96 40" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>
      <circle cx="122" cy="56" r="7" fill="#fff"/>`,
  },
  'bath-drop': {
    width: 60,
    height: 80,
    body: `<path d="M30 8 C46 30 54 44 54 54 C54 68 44 74 30 74 C16 74 6 68 6 54 C6 44 14 30 30 8 Z" fill="${lighter(P.blue, 0.3)}" ${ownLine(P.blue, 5)}/>
      <ellipse cx="21" cy="52" rx="5" ry="9" fill="#fff" opacity="0.85"/>`,
  },

  // The dirt: a paw of mud, crumbs and a spot of paint. Soft shapes, a little see-through.
  'bath-dirt-mud': {
    width: 140,
    height: 140,
    body: `<ellipse cx="70" cy="76" rx="62" ry="56" fill="${MUD}" opacity="0.22"/>
      <ellipse cx="70" cy="92" rx="34" ry="28" fill="${MUD}"/>
      <circle cx="30" cy="58" r="15" fill="${MUD}"/><circle cx="56" cy="36" r="16" fill="${MUD}"/>
      <circle cx="86" cy="36" r="16" fill="${MUD}"/><circle cx="112" cy="58" r="15" fill="${MUD}"/>
      <ellipse cx="60" cy="86" rx="14" ry="8" fill="${lighter(MUD, 0.3)}" opacity="0.7"/>`,
  },
  'bath-dirt-crumbs': {
    width: 130,
    height: 110,
    body: `<ellipse cx="65" cy="58" rx="58" ry="44" fill="${CRUMB}" opacity="0.16"/>
      <rect x="18" y="52" width="30" height="24" rx="11" fill="${CRUMB}" transform="rotate(-20 33 64)"/>
      <rect x="54" y="22" width="26" height="22" rx="10" fill="${CRUMB}" transform="rotate(25 67 33)"/>
      <rect x="78" y="62" width="32" height="24" rx="11" fill="${CRUMB}" transform="rotate(10 94 74)"/>
      <circle cx="48" cy="86" r="9" fill="${CRUMB}"/><circle cx="104" cy="34" r="8" fill="${CRUMB}"/>
      <rect x="24" y="56" width="12" height="7" rx="3" fill="${lighter(CRUMB, 0.4)}" opacity="0.8"/>`,
  },
  'bath-dirt-paint': {
    width: 130,
    height: 120,
    body: `<path d="M64 12 C84 10 92 28 108 32 C124 38 120 58 112 68 C122 84 110 104 90 100 C80 112 62 114 52 102 C34 106 18 94 22 78 C8 66 14 46 30 44 C28 24 46 14 64 12 Z" fill="${P.sage}" ${ownLine(P.sage, 5)}/>
      <ellipse cx="54" cy="40" rx="18" ry="9" fill="${lighter(P.sage, 0.5)}" opacity="0.8"/>
      <circle cx="116" cy="102" r="7" fill="${P.sage}"/><circle cx="14" cy="26" r="6" fill="${P.sage}"/>`,
  },

  // The lines that fly off a laughing Tato.
  'tickle-ha': {
    width: 150,
    height: 130,
    body: `<g fill="none" stroke="${P.lilacLine}" stroke-width="19" stroke-linecap="round">
      <path d="M26 100 Q18 62 44 36"/><path d="M62 112 Q60 62 96 30"/><path d="M104 108 Q116 70 140 56"/></g>`,
  },
};
