// The hero cat, in pieces. Each piece is a separate texture so that it can be
// stretched, squashed and given a different face. Painted look
// (docs/style.md): flat colour blocks, each outlined (if at all) in a
// darker tone of its own colour; no shared dark line. The canvas sizes and
// anchor points are the ones src/game/Cat.ts lays out: do not change them.

import { PALETTE as P } from '../game/colors';
import type { Sheet } from './svg';

/** Sharpness of the cat pieces: they get stretched a lot. */
export const CAT_SHARPNESS = 2;

const line = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

type Eyes = 'open' | 'closed' | 'wide' | 'smiling';
type Mouth = 'closed' | 'open' | 'small' | 'smile';

function eyes(kind: Eyes): string {
  const one = (cx: number): string => {
    switch (kind) {
      case 'closed':
        return `<path d="M${cx - 25} 196 Q${cx} 216 ${cx + 25} 196" fill="none" ${line(P.eye, 10.5)}/>`;
      case 'smiling':
        return `<path d="M${cx - 25} 204 Q${cx} 178 ${cx + 25} 204" fill="none" ${line(P.eye, 10.5)}/>`;
      case 'wide':
        return `<ellipse cx="${cx}" cy="190" rx="26" ry="33" fill="${P.eye}"/>
          <circle cx="${cx - 8}" cy="177" r="10" fill="#fff"/>
          <circle cx="${cx + 9}" cy="203" r="4.5" fill="#fff" opacity="0.85"/>`;
      default:
        // Small oval eye with a big catch-light: the sparkle that keeps it charming,
        // and what still reads when the cat is drawn small.
        return `<ellipse cx="${cx}" cy="194" rx="23" ry="29" fill="${P.eye}"/>
          <circle cx="${cx - 8}" cy="182" r="9.5" fill="#fff"/>
          <circle cx="${cx + 8}" cy="206" r="4" fill="#fff" opacity="0.85"/>`;
    }
  };
  return one(140) + one(260);
}

function mouth(kind: Mouth): string {
  const nose = `<path d="M184 236 Q200 230 216 236 Q214 250 200 254 Q186 250 184 236 Z" fill="${P.nose}" ${line(P.nose, 4)}/>`;
  switch (kind) {
    case 'open':
      return `<ellipse cx="200" cy="284" rx="26" ry="28" fill="${P.mouth}"/>
        <ellipse cx="200" cy="298" rx="16" ry="11" fill="${P.tongue}"/>${nose}`;
    case 'small':
      return `<ellipse cx="200" cy="278" rx="12" ry="14" fill="${P.mouth}"/>${nose}`;
    case 'smile':
      return `<path d="M166 266 Q200 316 234 266 Q200 274 166 266 Z" fill="${P.mouth}" ${line(P.mouth, 5)}/>
        <path d="M184 289 Q200 303 216 289 Q200 283 184 289 Z" fill="${P.tongue}"/>${nose}`;
    default:
      return `<path d="M178 264 Q189 277 200 264 Q211 277 222 264" fill="none" ${line(P.furLine, 5)}/>
        <path d="M200 252 L200 264" fill="none" ${line(P.furLine, 5)}/>${nose}`;
  }
}

const HEAD = 'M200 78 C326 78 380 126 380 208 C380 290 312 328 200 328 C88 328 20 290 20 208 C20 126 74 78 200 78 Z';

function head(e: Eyes, m: Mouth): string {
  return `
    <defs><clipPath id="h"><path d="${HEAD}"/></clipPath></defs>
    <path d="M44 176 L66 44 Q72 16 98 30 L196 104 Z" fill="${P.fur}" ${line(P.furLine, 6)}/>
    <path d="M356 176 L334 44 Q328 16 302 30 L204 104 Z" fill="${P.fur}" ${line(P.furLine, 6)}/>
    <path d="M80 128 L90 66 Q93 54 104 62 L156 104 Z" fill="${P.earInside}"/>
    <path d="M320 128 L310 66 Q307 54 296 62 L244 104 Z" fill="${P.earInside}"/>
    <path d="${HEAD}" fill="${P.fur}"/>
    <g clip-path="url(#h)">
      <path d="M176 70 Q178 104 188 118 Q200 126 212 118 Q222 104 224 70 Z" fill="${P.furMark}"/>
      <path d="M136 84 Q146 112 162 116 Q170 100 166 80 Z" fill="${P.furMark}"/>
      <path d="M264 84 Q254 112 238 116 Q230 100 234 80 Z" fill="${P.furMark}"/>
      <path d="M200 218 C262 212 318 236 318 278 C318 318 268 340 200 340 C132 340 82 318 82 278 C82 236 138 212 200 218 Z" fill="${P.belly}"/>
    </g>
    <path d="${HEAD}" fill="none" ${line(P.furLine, 6)}/>
    <ellipse cx="112" cy="258" rx="22" ry="13" fill="${P.blush}" opacity="0.6"/>
    <ellipse cx="288" cy="258" rx="22" ry="13" fill="${P.blush}" opacity="0.6"/>
    ${mouth(m)}
    ${eyes(e)}
    <g ${line(P.furLight, 5)} fill="none">
      <path d="M74 252 L28 242"/><path d="M76 268 L32 276"/>
      <path d="M326 252 L372 242"/><path d="M324 268 L368 276"/>
    </g>`;
}

/** Points of a five-pointed star, for an SVG polygon. */
export const star = (cx: number, cy: number, r: number, inner = 0.5): string => {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + Math.cos(a) * radius).toFixed(1)},${(cy + Math.sin(a) * radius).toFixed(1)}`);
  }
  return points.join(' ');
};

const BODY = 'M72 330 C30 330 24 262 34 204 C46 126 104 72 200 72 C296 72 354 126 366 204 C376 262 370 330 328 330 Z';
const TAIL = 'M24 176 C120 190 200 150 214 80 C220 50 236 30 250 30';
const CAPE =
  'M200 10 L360 10 C420 120 520 250 548 350 Q500 392 452 356 Q404 396 356 358 Q308 398 260 358 Q212 396 164 358 Q116 394 60 356 Q22 372 12 350 C40 250 140 120 200 10 Z';

export const CAT_SHEET: Sheet = {
  'cat-body': {
    width: 400,
    height: 340,
    sharpness: CAT_SHARPNESS,
    body: `
      <defs><clipPath id="b"><path d="${BODY}"/></clipPath></defs>
      <path d="${BODY}" fill="${P.fur}"/>
      <g clip-path="url(#b)">
        <path d="M200 132 C268 132 306 196 306 262 C306 322 262 346 200 346 C138 346 94 322 94 262 C94 196 132 132 200 132 Z" fill="${P.belly}"/>
        <path d="M40 200 Q60 196 70 214 M34 240 Q56 236 66 254" fill="none" ${line(P.furMark, 10)}/>
        <path d="M360 200 Q340 196 330 214 M366 240 Q344 236 334 254" fill="none" ${line(P.furMark, 10)}/>
      </g>
      <path d="${BODY}" fill="none" ${line(P.furLine, 6)}/>
      <path d="M92 104 Q200 164 308 104" fill="none" stroke="${P.redLine}" stroke-width="38" stroke-linecap="round"/>
      <path d="M92 101 Q200 160 308 101" fill="none" stroke="${P.red}" stroke-width="30" stroke-linecap="round"/>
      <polygon points="${star(200, 144, 33)}" fill="${P.star}" ${line(P.starLine, 5)}/>
      <rect x="84" y="296" width="104" height="40" rx="20" fill="${P.belly}" ${line(P.bellyLine, 6)}/>
      <rect x="212" y="296" width="104" height="40" rx="20" fill="${P.belly}" ${line(P.bellyLine, 6)}/>`,
  },
  'cat-tail': {
    width: 280,
    height: 200,
    sharpness: CAT_SHARPNESS,
    body: `
      <path d="${TAIL}" fill="none" stroke="${P.furLine}" stroke-width="50" stroke-linecap="round"/>
      <path d="${TAIL}" fill="none" stroke="${P.fur}" stroke-width="38" stroke-linecap="round"/>
      <path d="${TAIL}" fill="none" stroke="${P.furMark}" stroke-width="38" stroke-dasharray="0 70 16 40"/>
      <path d="M232 44 C240 34 246 30 250 30" fill="none" stroke="${P.belly}" stroke-width="38" stroke-linecap="round"/>`,
  },
  'cat-cape': {
    width: 560,
    height: 400,
    sharpness: CAT_SHARPNESS,
    body: `
      <defs><clipPath id="c"><path d="${CAPE}"/></clipPath></defs>
      <path d="${CAPE}" fill="${P.red}"/>
      <g clip-path="url(#c)">
        <path d="M232 30 C210 150 180 260 168 400 L240 400 C232 260 236 140 250 30 Z" fill="${P.redLine}" opacity="0.45"/>
        <path d="M330 30 C360 150 396 260 380 400 L440 400 C440 260 380 140 346 30 Z" fill="${P.redLine}" opacity="0.45"/>
        <path d="M206 10 C160 110 90 220 54 340 L86 350 C120 230 186 120 226 10 Z" fill="${P.redLight}" opacity="0.7"/>
      </g>
      <path d="${CAPE}" fill="none" ${line(P.redLine, 7)}/>`,
  },
  'cat-head-asleep': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('closed', 'closed') },
  'cat-head-awake': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('open', 'closed') },
  'cat-head-talking': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('open', 'open') },
  'cat-head-surprised': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('wide', 'small') },
  'cat-head-happy': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('smiling', 'smile') },
  'cat-head-yawning': { width: 400, height: 340, sharpness: CAT_SHARPNESS, body: head('closed', 'open') },
  // A chunky Z: pale core and lilac border, readable on a light wall and on the night sky.
  'sleep-z': {
    width: 90,
    height: 90,
    body: `<path d="M22 22 L68 22 L22 68 L68 68" fill="none" ${line(P.lilacLine, 22)}/>
      <path d="M22 22 L68 22 L22 68 L68 68" fill="none" ${line(P.cream, 11)}/>`,
  },
  'spark-star': {
    width: 60,
    height: 60,
    body: `<polygon points="${star(30, 30, 25, 0.52)}" fill="${P.star}" ${line(P.starLine, 4)}/>
      <circle cx="24" cy="24" r="4" fill="#fff" opacity="0.7"/>`,
  },
  'spark-dot': { width: 40, height: 40, body: `<circle cx="20" cy="20" r="15" fill="${P.sunGlow}" ${line(P.sun, 4)}/>` },
};
