// Drawings of the sleeping cat's room (bedtime): the blanket, the wall lamp, the dream bubble and the
// small pictures a dream is made of. Painted look (docs/style.md): big patches of colour, each shape
// with a border in its own darker tone. Everything here is for the child to see, so no text.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import type { Sheet } from './svg';

/** Points of a chunky star, for the patches on the blanket and the stars of the dream. */
function star(cx: number, cy: number, r: number, inner = 0.5): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = (Math.PI * i) / 5 - Math.PI / 2;
    points.push(`${(cx + Math.cos(angle) * radius).toFixed(1)} ${(cy + Math.sin(angle) * radius).toFixed(1)}`);
  }
  return points.join(' ');
}

const BLANKET = P.blue;
const PATCH = P.yellow;

/** A little yellow star patch sewn on the blanket. */
const patch = (cx: number, cy: number, r: number): string =>
  `<polygon points="${star(cx, cy, r, 0.55)}" fill="${PATCH}" stroke="${darker(PATCH, 0.2)}" stroke-width="4" stroke-linejoin="round"/>`;

const BELL =
  'M340 14 C200 14 150 150 120 300 C90 440 44 520 38 560 Q34 586 62 586 L618 586 Q646 586 642 560 C636 520 590 440 560 300 C530 150 480 14 340 14 Z';

// The spread blanket: a soft arch over his back, with round ends.
const SPREAD_SHAPE = 'M12 90 Q12 22 90 18 Q320 -2 550 18 Q628 22 628 90 L628 176 Q628 238 566 238 L74 238 Q12 238 12 176 Z';

const CLOUD =
  'M96 300 C40 296 14 250 36 208 C14 164 52 116 100 124 C112 66 190 40 238 78 C270 34 360 40 380 100 C430 92 470 130 458 176 C500 204 488 272 428 282 C418 320 360 338 322 316 C290 346 220 344 196 312 C160 334 112 330 96 300 Z';

export const ROOM_BEDTIME_SHEET: Sheet = {
  // The blanket, folded on the left end of the cushion.
  'bed-blanket': {
    width: 210,
    height: 130,
    body: `<defs><clipPath id="bf"><rect x="8" y="14" width="194" height="104" rx="36"/></clipPath></defs>
      <ellipse cx="105" cy="118" rx="94" ry="9" fill="${P.shadow}" opacity="0.18"/>
      <rect x="8" y="14" width="194" height="104" rx="36" fill="${BLANKET}"/>
      <g clip-path="url(#bf)">
        <rect x="0" y="82" width="210" height="44" fill="${darker(BLANKET, 0.12)}"/>
        <rect x="0" y="44" width="210" height="14" fill="${lighter(BLANKET, 0.45)}" opacity="0.7"/>
        <rect x="160" y="0" width="60" height="140" fill="${P.cream}"/>
        <rect x="156" y="0" width="8" height="140" fill="${darker(P.cream, 0.12)}"/>
      </g>
      ${patch(66, 68, 26)}
      <rect x="8" y="14" width="194" height="104" rx="36" fill="none" ${ownLine(BLANKET, 7)}/>`,
  },
  // The blanket spread over Tato's body: a turned-down cream edge on top, star patches below.
  'bed-blanket-open': {
    width: 640,
    height: 250,
    body: `<defs><clipPath id="bo"><path d="${SPREAD_SHAPE}"/></clipPath></defs>
      <path d="${SPREAD_SHAPE}" fill="${BLANKET}"/>
      <g clip-path="url(#bo)">
        <rect x="0" y="186" width="640" height="70" fill="${darker(BLANKET, 0.12)}"/>
        <path d="M0 0 L640 0 L640 56 Q320 82 0 56 Z" fill="${P.cream}"/>
        <path d="M0 56 Q320 82 640 56 L640 66 Q320 92 0 66 Z" fill="${darker(P.cream, 0.12)}"/>
        <rect x="70" y="100" width="150" height="16" rx="8" fill="${lighter(BLANKET, 0.45)}" opacity="0.7"/>
        <path d="M232 90 C250 130 246 180 270 240 L330 240 C300 180 308 130 290 90 Z" fill="${darker(BLANKET, 0.1)}" opacity="0.55"/>
        <path d="M430 90 C420 130 440 190 426 240 L470 240 C484 190 466 130 480 90 Z" fill="${darker(BLANKET, 0.1)}" opacity="0.45"/>
      </g>
      ${patch(120, 156, 30)}${patch(350, 140, 24)}${patch(548, 160, 32)}${patch(470, 208, 14)}${patch(188, 214, 14)}
      <path d="${SPREAD_SHAPE}" fill="none" ${ownLine(BLANKET, 8)}/>`,
  },
  // The blanket over the whole of Tato: a soft bell with a lump where his head is.
  'bed-lump': {
    width: 680,
    height: 600,
    body: `<defs><clipPath id="bl"><path d="${BELL}"/></clipPath></defs>
      <path d="${BELL}" fill="${BLANKET}"/>
      <g clip-path="url(#bl)">
        <rect x="0" y="500" width="680" height="100" fill="${darker(BLANKET, 0.12)}"/>
        <ellipse cx="300" cy="120" rx="90" ry="34" fill="${lighter(BLANKET, 0.5)}" opacity="0.7" transform="rotate(-16 300 120)"/>
        <path d="M180 250 C210 330 190 420 160 586 L236 586 C260 440 250 330 230 250 Z" fill="${darker(BLANKET, 0.1)}" opacity="0.5"/>
        <path d="M500 250 C470 330 490 420 520 586 L450 586 C430 440 440 330 450 250 Z" fill="${darker(BLANKET, 0.1)}" opacity="0.4"/>
        <rect x="0" y="540" width="680" height="30" fill="${P.cream}"/>
      </g>
      ${patch(330, 230, 36)}${patch(180, 420, 30)}${patch(500, 380, 26)}${patch(350, 480, 16)}
      <path d="${BELL}" fill="none" ${ownLine(BLANKET, 8)}/>`,
  },

  // The wall lamp, lit: a yellow shade on a short arm, and a pale bulb under it.
  'bed-lamp-on': {
    width: 240,
    height: 300,
    body: lamp(P.yellow, P.sunGlow, true),
  },
  // The wall lamp, off: the shade turns lilac so it can still be found in the dark.
  'bed-lamp-off': {
    width: 240,
    height: 300,
    body: lamp(P.lilac, lighter(P.lilac, 0.35), false),
  },
  // The warm light of the lamp: a soft round halo, tinted by the scene.
  'bed-glow': {
    width: 600,
    height: 600,
    body: `<defs><radialGradient id="g" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="${P.sunGlow}" stop-opacity="0.9"/>
        <stop offset="0.45" stop-color="${P.sunGlow}" stop-opacity="0.45"/>
        <stop offset="1" stop-color="${P.sunGlow}" stop-opacity="0"/>
      </radialGradient></defs>
      <rect width="600" height="600" fill="url(#g)"/>`,
  },

  // The dream bubble: a round cloud, and two small bubbles that lead up to it from Tato's head.
  'bed-dream': {
    width: 520,
    height: 380,
    body: `<path d="${CLOUD}" fill="${P.cream}"/>
      <ellipse cx="170" cy="104" rx="70" ry="24" fill="#fff" opacity="0.8" transform="rotate(-12 170 104)"/>
      <path d="${CLOUD}" fill="none" ${ownLine(P.lilac, 8)}/>`,
  },
  'bed-dream-dot': {
    width: 80,
    height: 80,
    body: `<circle cx="40" cy="40" r="30" fill="${P.cream}"/>
      <ellipse cx="30" cy="28" rx="11" ry="6" fill="#fff" opacity="0.8" transform="rotate(-30 30 28)"/>
      <circle cx="40" cy="40" r="30" fill="none" ${ownLine(P.lilac, 7)}/>`,
  },

  // The pictures of a dream (the fish and the toys come from the toys' own sheet).
  'bed-heart': {
    width: 150,
    height: 140,
    body: `<path d="M75 128 C20 88 12 52 30 34 C48 16 72 24 75 48 C78 24 102 16 120 34 C138 52 130 88 75 128 Z" fill="${P.lilac}" ${ownLine(P.lilac, 7)}/>
      <ellipse cx="50" cy="48" rx="14" ry="8" fill="#fff" opacity="0.6" transform="rotate(-35 50 48)"/>`,
  },
  'bed-feather': {
    width: 150,
    height: 150,
    body: `<path d="M126 20 C60 16 24 60 30 124 C34 128 40 128 44 124 C70 120 118 96 126 20 Z" fill="${P.sage}" ${ownLine(P.sage, 7)}/>
      <path d="M32 122 C60 90 90 60 118 34" fill="none" stroke="${P.sageLine}" stroke-width="8" stroke-linecap="round"/>
      <path d="M30 124 L18 140" fill="none" stroke="${P.sageLine}" stroke-width="8" stroke-linecap="round"/>`,
  },
  'bed-note': {
    width: 130,
    height: 160,
    body: `<path d="M50 26 L112 14 L112 104" fill="none" stroke="${P.blueLine}" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/>
      <path d="M50 26 L50 118" fill="none" stroke="${P.blueLine}" stroke-width="13" stroke-linecap="round"/>
      <ellipse cx="34" cy="118" rx="28" ry="22" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
      <ellipse cx="96" cy="106" rx="28" ry="22" fill="${P.blue}" ${ownLine(P.blue, 6)}/>`,
  },
  'bed-disco': {
    width: 150,
    height: 170,
    body: `<defs><clipPath id="d"><circle cx="75" cy="100" r="56"/></clipPath></defs>
      <rect x="69" y="6" width="12" height="40" rx="6" fill="${P.slateLine}"/>
      <circle cx="75" cy="100" r="56" fill="${P.slate}"/>
      <g clip-path="url(#d)">
        <path d="M0 76 Q75 100 150 76 M0 102 Q75 126 150 102 M0 128 Q75 152 150 128 M52 40 Q38 100 52 170 M98 40 Q112 100 98 170" fill="none" stroke="${lighter(P.slate, 0.45)}" stroke-width="5"/>
        <circle cx="96" cy="124" r="60" fill="${P.slateLine}" opacity="0.3"/>
      </g>
      <polygon points="${star(52, 80, 14, 0.4)}" fill="#fff" opacity="0.9"/>
      <circle cx="75" cy="100" r="56" fill="none" ${ownLine(P.slate, 7)}/>`,
  },
  'bed-bubbles': {
    width: 170,
    height: 160,
    body: `<g fill="${P.blueLight}" ${ownLine(P.blue, 6)}>
        <circle cx="62" cy="98" r="46"/><circle cx="124" cy="62" r="30"/><circle cx="118" cy="124" r="22"/>
      </g>
      <g fill="#fff" opacity="0.85">
        <ellipse cx="46" cy="80" rx="13" ry="8" transform="rotate(-35 46 80)"/>
        <ellipse cx="116" cy="52" rx="8" ry="5" transform="rotate(-35 116 52)"/>
      </g>`,
  },
  'bed-moon': {
    width: 130,
    height: 150,
    body: `<path d="M84 12 C40 22 14 56 14 92 C14 124 36 142 66 142 C88 142 106 134 118 122 C74 120 52 94 52 64 C52 44 64 26 84 12 Z" fill="${P.yellow}" ${ownLine(P.yellow, 7)}/>
      <ellipse cx="38" cy="72" rx="7" ry="16" fill="#fff" opacity="0.5" transform="rotate(8 38 72)"/>`,
  },
};

/** The lamp: a round plate on the wall, a short arm, a dome shade and the bulb under it. */
function lamp(shade: string, bulb: string, lit: boolean): string {
  return `<circle cx="120" cy="40" r="30" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <path d="M120 66 L120 126" fill="none" stroke="${P.slateLine}" stroke-width="16" stroke-linecap="round"/>
    <defs><clipPath id="s"><path d="M28 238 C28 160 60 112 120 112 C180 112 212 160 212 238 Z"/></clipPath></defs>
    <path d="M28 238 C28 160 60 112 120 112 C180 112 212 160 212 238 Z" fill="${shade}"/>
    <g clip-path="url(#s)">
      <rect x="0" y="206" width="240" height="40" fill="${darker(shade, 0.12)}"/>
      <ellipse cx="86" cy="156" rx="26" ry="12" fill="#fff" opacity="${lit ? 0.55 : 0.4}" transform="rotate(-38 86 156)"/>
    </g>
    <path d="M28 238 C28 160 60 112 120 112 C180 112 212 160 212 238 Z" fill="none" ${ownLine(shade, 7)}/>
    <ellipse cx="120" cy="240" rx="68" ry="24" fill="${bulb}" ${ownLine(shade, 6)}/>
    <ellipse cx="120" cy="242" rx="40" ry="11" fill="${lit ? '#fff' : darker(bulb, 0.1)}" opacity="${lit ? 0.85 : 0.6}"/>`;
}
