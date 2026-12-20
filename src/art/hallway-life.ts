// Drawings of the small things that visit the hallway (src/content/hallway-life.ts).
// Painted look: each shape with a border in its own darker tone, no red (the
// hero colour stays for the cat's cape and the game's targets).

import { PALETTE as P, ownLine } from '../game/colors';
import type { Sheet } from './svg';

const eye = (cx: number, cy: number, r = 6): string => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${P.furLine}"/>`;

export const HALLWAY_LIFE_SHEET: Sheet = {
  'life-yarn': {
    width: 180,
    height: 150,
    body: `<path d="M100 120 Q140 150 172 124" fill="none" stroke="${P.lilacLine}" stroke-width="8" stroke-linecap="round"/>
      <circle cx="78" cy="78" r="62" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
      <path d="M30 60 Q78 20 128 62 M24 88 Q78 44 136 92 M40 118 Q84 78 124 122" fill="none" stroke="${P.lilacLine}" stroke-width="6" stroke-linecap="round" opacity="0.7"/>
      <ellipse cx="54" cy="46" rx="14" ry="8" fill="#fff" opacity="0.45" transform="rotate(-30 54 46)"/>`,
  },
  'life-mouse': {
    width: 170,
    height: 130,
    body: `<path d="M120 100 Q160 110 164 76" fill="none" stroke="${P.bellyLine}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="52" cy="34" r="24" fill="${P.belly}" ${ownLine(P.belly, 5)}/>
      <circle cx="52" cy="34" r="12" fill="${P.earInside}"/>
      <circle cx="104" cy="32" r="24" fill="${P.belly}" ${ownLine(P.belly, 5)}/>
      <circle cx="104" cy="32" r="12" fill="${P.earInside}"/>
      <path d="M14 96 Q20 46 78 46 Q136 46 138 96 Q138 120 78 120 Q22 120 14 96 Z" fill="${P.belly}" ${ownLine(P.belly, 6)}/>
      ${eye(50, 82)}${eye(86, 82)}
      <circle cx="18" cy="98" r="8" fill="${P.earInside}"/>`,
  },
  'life-plant': {
    width: 180,
    height: 230,
    body: `<path d="M90 150 Q40 110 30 40 Q80 70 90 150 Z" fill="${P.leaf}" ${ownLine(P.leaf, 6)}/>
      <path d="M90 150 Q140 110 152 36 Q100 66 90 150 Z" fill="${P.leafLight}" ${ownLine(P.leafLight, 6)}/>
      <path d="M90 156 Q76 80 90 14 Q106 80 90 156 Z" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
      <path d="M42 150 L138 150 L126 220 Q90 230 54 220 Z" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
      <rect x="34" y="138" width="112" height="26" rx="12" fill="${P.woodDark}" ${ownLine(P.woodDark, 5)}/>`,
  },
  'life-boots': {
    width: 210,
    height: 170,
    body: `<path d="M18 16 L78 16 L78 104 Q112 104 112 132 Q112 154 88 154 L30 154 Q16 154 16 138 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <rect x="14" y="10" width="68" height="26" rx="12" fill="${P.sun}" ${ownLine(P.yellow, 5)}/>
      <path d="M112 30 L170 30 L170 108 Q200 108 200 134 Q200 154 178 154 L124 154 Q110 154 110 140 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <rect x="108" y="24" width="66" height="26" rx="12" fill="${P.sun}" ${ownLine(P.yellow, 5)}/>`,
  },
  'life-snail': {
    width: 190,
    height: 130,
    body: `<path d="M150 60 Q150 30 162 18 M168 62 Q174 36 186 28" fill="none" stroke="${P.sageLine}" stroke-width="6" stroke-linecap="round"/>
      <path d="M10 118 Q10 100 40 100 L140 100 Q134 60 160 58 Q184 58 182 86 Q180 118 150 118 Z" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
      <circle cx="82" cy="64" r="54" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
      <path d="M82 64 m-30 0 a30 30 0 1 1 30 30 a18 18 0 1 1 -14 -30" fill="none" stroke="${P.woodDark}" stroke-width="7" stroke-linecap="round"/>
      ${eye(166, 78, 5)}`,
  },
  'life-picture': {
    width: 240,
    height: 190,
    body: `<rect x="10" y="10" width="220" height="170" rx="18" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
      <rect x="32" y="32" width="176" height="126" rx="10" fill="${P.blueLight}"/>
      <path d="M58 96 C58 76 82 64 108 64 C132 64 148 78 156 90 L180 70 L174 96 L180 122 L156 102 C148 114 132 128 108 128 C82 128 58 116 58 96 Z" fill="${P.blue}" ${ownLine(P.blue, 5)}/>
      ${eye(86, 90, 5)}`,
  },
  'life-pennants': {
    width: 380,
    height: 130,
    body: `<path d="M8 14 Q190 76 372 14" fill="none" stroke="${P.woodDark}" stroke-width="6" stroke-linecap="round"/>
      <path d="M36 26 L92 42 L56 96 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <path d="M114 46 L172 52 L140 110 Z" fill="${P.teal}" ${ownLine(P.teal, 5)}/>
      <path d="M208 52 L266 46 L240 110 Z" fill="${P.lilac}" ${ownLine(P.lilac, 5)}/>
      <path d="M288 42 L344 26 L324 96 Z" fill="${P.blue}" ${ownLine(P.blue, 5)}/>`,
  },
  'life-butterfly': {
    width: 170,
    height: 140,
    body: `<path d="M84 70 Q40 0 14 34 Q0 70 84 80 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <path d="M86 70 Q130 0 156 34 Q170 70 86 80 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <path d="M84 80 Q30 84 36 116 Q60 136 84 90 Z" fill="${P.sun}" ${ownLine(P.yellow, 5)}/>
      <path d="M86 80 Q140 84 134 116 Q110 136 86 90 Z" fill="${P.sun}" ${ownLine(P.yellow, 5)}/>
      <rect x="78" y="50" width="14" height="66" rx="7" fill="${P.slate}" ${ownLine(P.slate, 4)}/>`,
  },
  'life-star': {
    width: 170,
    height: 210,
    body: `<path d="M85 4 L85 70" stroke="${P.woodDark}" stroke-width="5" stroke-linecap="round"/>
      <path d="M85 62 L106 108 L156 114 L119 148 L129 198 L85 173 L41 198 L51 148 L14 114 L64 108 Z" fill="${P.sun}" ${ownLine(P.yellow, 7)}/>
      <ellipse cx="70" cy="112" rx="12" ry="7" fill="#fff" opacity="0.5" transform="rotate(-30 70 112)"/>`,
  },
};
