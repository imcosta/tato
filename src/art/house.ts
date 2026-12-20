// Drawings for the house: a door in every door tone, the hallway's arrow and
// the shared buttons, in the painted look (docs/style.md). The game icons
// on the doors live in each game's sheet.

import { PALETTE as P, darker, lighter, outlineOf, ownLine } from '../game/colors';
import type { Sheet } from './svg';

/**
 * The tones a door can have: soft and far from red, which stays the hero's.
 * Each mini game picks one in its registry entry (src/game/minigames.ts);
 * with more games than tones, they go round this list again.
 */
export const DOOR_TONES = ['lilac', 'blue', 'sage', 'yellow', 'slate', 'teal'] as const;
export type DoorTone = (typeof DOOR_TONES)[number];

/** Texture key of the door drawn in a tone. */
export const doorKey = (tone: DoorTone): string => `door-${tone}`;

/** The frame around a door: a pale tone of its own colour. */
export const doorFrame = (color: string): string => lighter(color, 0.6);

/**
 * A chunky rounded door on a pale frame of its own tone. The round window,
 * centred where the icon sways (y 240), is the frame's tone, so any icon reads on it.
 */
function door(color: string): string {
  const frame = doorFrame(color);
  const dark = darker(color, 0.12);
  return `
    <rect x="7" y="7" width="326" height="520" rx="68" fill="${frame}"/>
    <rect x="7" y="7" width="326" height="520" rx="68" fill="none" ${ownLine(frame, 5)}/>
    <rect x="36" y="36" width="268" height="491" rx="50" fill="${color}"/>
    <rect x="52" y="52" width="38" height="430" rx="19" fill="#ffffff" opacity="0.16"/>
    <rect x="74" y="384" width="160" height="100" rx="26" fill="${dark}" opacity="0.55"/>
    <circle cx="170" cy="240" r="108" fill="${frame}"/>
    <circle cx="170" cy="240" r="108" fill="none" stroke="${dark}" stroke-width="5" opacity="0.5"/>
    <rect x="36" y="36" width="268" height="491" rx="50" fill="none" ${ownLine(color, 6)}/>
    <circle cx="266" cy="410" r="17" fill="${P.star}"/>
    <circle cx="266" cy="410" r="17" fill="none" ${ownLine(P.star, 5)}/>
    <circle cx="261" cy="404" r="6" fill="${lighter(P.star, 0.6)}"/>`;
}

const doors: Sheet = {};
for (const tone of DOOR_TONES) doors[doorKey(tone)] = { width: 340, height: 530, body: door(P[tone]) };

// ── The gift: a door the adult just enabled, wrapped until the child opens it (D-39) ──

/** Texture key of the wrapping paper (with its ribbons) that covers a door of a tone. */
export const giftKey = (tone: DoorTone): string => `gift-${tone}`;
/** Texture key of the bow that sits on the wrapping. */
export const bowKey = (tone: DoorTone): string => `gift-bow-${tone}`;
/** Texture key of a torn scrap of the wrapping paper, which flies off when it is opened. */
export const scrapKey = (tone: DoorTone): string => `gift-scrap-${tone}`;
/** Texture key of the little sparkle that bursts when it is opened. */
export const SPARK_KEY = 'gift-spark';
/** Where the ribbons cross on the wrapping, in the door's own coordinates (the bow goes there). */
export const GIFT_KNOT = { x: 170, y: 250 } as const;
/** The bow's drawing size and the point of it that sits on the knot. */
export const BOW_SIZE = { width: 220, height: 170, knotX: 110, knotY: 96 } as const;

/** The ribbon is yellow, except on the yellow door, where it is cream so it stands out. */
const ribbonOf = (tone: DoorTone): string => (tone === 'yellow' ? P.cream : P.star);

/**
 * The wrapping: paper in the door's own tone with soft lighter dots, a
 * vertical and a horizontal ribbon crossing where the icon would be. No bow
 * (it is its own drawing, so it can fly off) and no icon: the door is hidden.
 */
function gift(tone: DoorTone): string {
  const color = P[tone];
  const dot = lighter(color, 0.38);
  const ribbon = ribbonOf(tone);
  const dots: string[] = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 5; col++) {
      const x = 52 + col * 60 + (row % 2) * 30;
      const y = 62 + row * 56;
      // Keep the dots clear of the ribbons.
      if (Math.abs(x - GIFT_KNOT.x) < 52 || Math.abs(y - GIFT_KNOT.y) < 52 || x > 300) continue;
      dots.push(`<circle cx="${x}" cy="${y}" r="9" fill="${dot}" opacity="0.8"/>`);
    }
  }
  const band = (x: number, y: number, w: number, h: number): string =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${ribbon}"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" ${ownLine(ribbon, 5)}/>`;
  return `
    <defs><clipPath id="paper"><rect x="7" y="7" width="326" height="520" rx="62"/></clipPath></defs>
    <rect x="7" y="7" width="326" height="520" rx="62" fill="${color}"/>
    <g clip-path="url(#paper)">
      ${dots.join('')}
      <rect x="22" y="40" width="30" height="440" rx="15" fill="#ffffff" opacity="0.2"/>
      <rect x="0" y="470" width="340" height="70" fill="${darker(color, 0.12)}" opacity="0.4"/>
      ${band(GIFT_KNOT.x - 30, 0, 60, 540)}
      ${band(0, GIFT_KNOT.y - 30, 340, 60)}
      <rect x="${GIFT_KNOT.x - 8}" y="0" width="10" height="540" fill="${lighter(ribbon, 0.55)}" opacity="0.7"/>
      <rect x="0" y="${GIFT_KNOT.y - 8}" width="340" height="10" fill="${lighter(ribbon, 0.55)}" opacity="0.7"/>
    </g>
    <rect x="7" y="7" width="326" height="520" rx="62" fill="none" ${ownLine(color, 7)}/>`;
}

/** The bow: two loops, a knot and two tails, in the ribbon's colour with its own darker border. */
function bow(tone: DoorTone): string {
  const ribbon = ribbonOf(tone);
  const shade = darker(ribbon, 0.1);
  const light = lighter(ribbon, 0.5);
  const left = 'M110 96 C84 30 22 14 16 66 C12 116 74 126 110 96 Z';
  const right = 'M110 96 C136 30 198 14 204 66 C208 116 146 126 110 96 Z';
  const tailLeft = 'M100 104 L62 160 L92 154 L110 164 L116 108 Z';
  const tailRight = 'M120 104 L158 160 L128 154 L110 164 L104 108 Z';
  const shape = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/><path d="${d}" fill="none" ${ownLine(fill, 6)}/>`;
  return `
    <ellipse cx="110" cy="112" rx="84" ry="52" fill="${P.shadow}" opacity="0.12"/>
    ${shape(tailLeft, shade)}
    ${shape(tailRight, shade)}
    ${shape(left, ribbon)}
    ${shape(right, ribbon)}
    <path d="M100 92 C84 52 50 38 34 62 C26 86 56 104 100 92 Z" fill="${light}" opacity="0.7"/>
    <path d="M120 92 C136 52 170 38 186 62 C194 86 164 104 120 92 Z" fill="${light}" opacity="0.7"/>
    <ellipse cx="110" cy="96" rx="25" ry="23" fill="${ribbon}"/>
    <ellipse cx="110" cy="96" rx="25" ry="23" fill="none" ${ownLine(ribbon, 6)}/>
    <ellipse cx="103" cy="89" rx="8" ry="6" fill="${light}"/>`;
}

/** A torn scrap of the paper: a small rounded piece in the tone with its own border. */
function scrap(tone: DoorTone): string {
  const color = P[tone];
  return `
    <path d="M10 14 Q34 2 60 12 Q70 26 56 40 Q30 46 12 36 Q4 24 10 14 Z" fill="${color}"/>
    <path d="M10 14 Q34 2 60 12 Q70 26 56 40 Q30 46 12 36 Q4 24 10 14 Z" fill="none" ${ownLine(color, 5)}/>
    <circle cx="24" cy="24" r="6" fill="${lighter(color, 0.38)}" opacity="0.8"/>`;
}

/** A four-pointed sparkle. */
function spark(): string {
  const d = 'M40 6 Q46 34 74 40 Q46 46 40 74 Q34 46 6 40 Q34 34 40 6 Z';
  return `<path d="${d}" fill="${P.star}"/><path d="${d}" fill="none" ${ownLine(P.star, 5)}/>
    <circle cx="40" cy="40" r="7" fill="${lighter(P.star, 0.7)}"/>`;
}

const gifts: Sheet = { [SPARK_KEY]: { width: 80, height: 80, body: spark() } };
for (const tone of DOOR_TONES) {
  gifts[giftKey(tone)] = { width: 340, height: 530, body: gift(tone) };
  gifts[bowKey(tone)] = { width: BOW_SIZE.width, height: BOW_SIZE.height, body: bow(tone) };
  gifts[scrapKey(tone)] = { width: 72, height: 50, body: scrap(tone) };
}

/** Side of the hallway's arrow buttons. */
export const ARROW_SIZE = 200;

/**
 * The hallway's arrow, pointing right (flip it for left): a big cream badge
 * with a chunky rounded blue arrow and a tinted shadow, like the house button.
 */
const ARROW_PATH = 'M56 84 H98 V58 L144 100 L98 142 V116 H56 Z';

function arrow(): string {
  const c = ARROW_SIZE / 2;
  return `<ellipse cx="${c}" cy="${c + 10}" rx="86" ry="86" fill="${P.shadow}" opacity="0.18"/>
    <circle cx="${c}" cy="${c}" r="86" fill="${P.cream}"/>
    <circle cx="${c}" cy="${c}" r="86" fill="none" ${ownLine(darker(P.cream, 0.05), 7)}/>
    <path d="${ARROW_PATH}" fill="${outlineOf(P.blue)}" stroke="${outlineOf(P.blue)}" stroke-width="28" stroke-linejoin="round"/>
    <path d="${ARROW_PATH}" fill="${P.blue}" stroke="${P.blue}" stroke-width="16" stroke-linejoin="round"/>
    <path d="M64 86 H100" stroke="${lighter(P.blue, 0.5)}" stroke-width="8" stroke-linecap="round" opacity="0.8"/>`;
}

export const HOUSE_SHEET: Sheet = {
  ...doors,
  ...gifts,
  'hall-arrow': { width: ARROW_SIZE, height: ARROW_SIZE, body: arrow() },
  // Back to the house: a cream badge with a small house, a tinted shadow below.
  'home-button': {
    width: 130,
    height: 130,
    body: `<ellipse cx="65" cy="70" rx="56" ry="56" fill="${P.shadow}" opacity="0.18"/>
      <circle cx="65" cy="63" r="55" fill="${P.cream}"/>
      <circle cx="65" cy="63" r="55" fill="none" ${ownLine(darker(P.cream, 0.05), 6)}/>
      <rect x="40" y="60" width="50" height="38" rx="8" fill="${P.yellow}"/>
      <rect x="40" y="60" width="50" height="38" rx="8" fill="none" ${ownLine(P.yellow, 5)}/>
      <path d="M30 64 L65 33 L100 64 Z" fill="${P.blue}"/>
      <path d="M30 64 L65 33 L100 64 Z" fill="none" ${ownLine(P.blue, 7)}/>
      <rect x="57" y="74" width="16" height="24" rx="6" fill="${P.wood}"/>
      <rect x="57" y="74" width="16" height="24" rx="6" fill="none" ${ownLine(P.wood, 4)}/>`,
  },
  // Entrance to the adult panel: a padlock on a small round button, because it asks for a
  // code. (The first one was a faint cog and nobody understood it.)
  'adults-button': {
    width: 96,
    height: 96,
    body: `<circle cx="48" cy="52" r="40" fill="${outlineOf(P.wood)}" opacity="0.3"/>
      <circle cx="48" cy="46" r="40" fill="${P.cream}" stroke="${outlineOf(P.wood)}" stroke-width="5"/>
      <path d="M37 44 V36 a11 11 0 0 1 22 0 V44" fill="none" stroke="${P.ink}" stroke-width="5.5" stroke-linecap="round"/>
      <rect x="30" y="43" width="36" height="27" rx="7" fill="${P.sun}" stroke="${P.ink}" stroke-width="5"/>
      <path d="M48 53 V60" stroke="${P.ink}" stroke-width="5.5" stroke-linecap="round"/>`,
  },
};
