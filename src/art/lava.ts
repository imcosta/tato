// Drawings for "Piso es lava": floating stone islands, wooden rafts that
// sink, the goal flag, a cute lava slug, stars, crumbs, smoke puffs, lava
// bubbles, the lava surface tile and the door icon. Painted look
// (docs/style.md): fat rounded blocks, a border in each shape's own darker
// tone, a lighter band on top. The lava is warm orange and yellow, never the
// hero red: red stays on the cat's cape.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { PLATFORM_WIDTHS } from '../content/lava';
import { star } from './cat';
import type { Drawing, Sheet } from './svg';

/** Lava tones, shared with the scene. Warm and soft, far from the hero red. */
export const LAVA_COLORS = {
  surface: '#f6b35e',
  light: '#fcd88a',
  deep: '#ef9a52',
  glow: '#fde6b8',
} as const;

/** Stone island colours: a sage grass top over a soft lilac-grey rock. */
const GRASS = P.sage;
const ROCK = '#b4a9c9';
const PLANK = P.wood;

/** Where the top surface is inside every platform drawing (px from the top). */
export const PLATFORM_TOP = 22;
/** Margin around a platform inside its drawing. */
const M = 8;

/** Small oval eye with a big catch-light, like the cat's. */
const eye = (cx: number, cy: number, r = 9): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${(r * 0.8).toFixed(1)}" ry="${r}" fill="${P.eye}"/>` +
  `<circle cx="${(cx - r * 0.28).toFixed(1)}" cy="${(cy - r * 0.38).toFixed(1)}" r="${(r * 0.36).toFixed(1)}" fill="#fff"/>`;

/** A floating stone island `w` wide: grass slab on top, a chunky rock below. */
function rock(w: number): Drawing {
  const W = w + M * 2;
  const H = 170;
  const left = M;
  const right = M + w;
  const mid = W / 2;
  const rockPath = `M${left + 10} 54 L${right - 10} 54 Q${right - 4} 54 ${right - 18} 84 Q${mid + w * 0.28} 150 ${mid} ${H - M} Q${mid - w * 0.28} 150 ${left + 18} 84 Q${left + 4} 54 ${left + 10} 54 Z`;
  return {
    width: W,
    height: H,
    body: `<defs><clipPath id="rk"><path d="${rockPath}"/></clipPath></defs>
      <path d="${rockPath}" fill="${ROCK}"/>
      <g clip-path="url(#rk)">
        <ellipse cx="${mid + w * 0.18}" cy="${H}" rx="${w * 0.42}" ry="70" fill="${darker(ROCK, 0.12)}"/>
        <ellipse cx="${mid - w * 0.2}" cy="92" rx="${w * 0.12}" ry="12" fill="${lighter(ROCK, 0.3)}"/>
      </g>
      <path d="${rockPath}" fill="none" ${ownLine(ROCK, 6)}/>
      <rect x="${left}" y="${PLATFORM_TOP - 8}" width="${w}" height="56" rx="28" fill="${GRASS}"/>
      <rect x="${left + 22}" y="${PLATFORM_TOP - 2}" width="${w - 44}" height="13" rx="6.5" fill="${lighter(GRASS, 0.4)}" opacity="0.85"/>
      <rect x="${left}" y="${PLATFORM_TOP - 8}" width="${w}" height="56" rx="28" fill="none" ${ownLine(GRASS, 6)}/>`,
  };
}

/** A wooden raft `w` wide that wobbles and sinks: planks on two round floats. */
function raft(w: number): Drawing {
  const W = w + M * 2;
  const H = 120;
  const left = M;
  const planks = Math.round(w / 64);
  const step = w / planks;
  const seams = Array.from({ length: planks - 1 }, (_, i) => {
    const x = left + step * (i + 1);
    return `<rect x="${(x - 4).toFixed(1)}" y="${PLATFORM_TOP + 4}" width="8" height="38" rx="4" fill="${darker(PLANK, 0.16)}"/>`;
  }).join('');
  const float = (cx: number): string =>
    `<ellipse cx="${cx}" cy="${PLATFORM_TOP + 66}" rx="${w * 0.17}" ry="26" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
     <ellipse cx="${cx - w * 0.05}" cy="${PLATFORM_TOP + 56}" rx="${w * 0.07}" ry="7" fill="${lighter(P.yellow, 0.5)}"/>`;
  return {
    width: W,
    height: H,
    body: `${float(left + w * 0.24)}${float(left + w * 0.76)}
      <defs><clipPath id="rf"><rect x="${left}" y="${PLATFORM_TOP - 8}" width="${w}" height="58" rx="22"/></clipPath></defs>
      <rect x="${left}" y="${PLATFORM_TOP - 8}" width="${w}" height="58" rx="22" fill="${PLANK}"/>
      <g clip-path="url(#rf)">
        ${seams}
        <rect x="0" y="${PLATFORM_TOP + 36}" width="${W}" height="20" fill="${darker(PLANK, 0.1)}"/>
      </g>
      <rect x="${left + 20}" y="${PLATFORM_TOP - 2}" width="${w - 40}" height="11" rx="5.5" fill="${lighter(PLANK, 0.45)}" opacity="0.85"/>
      <rect x="${left}" y="${PLATFORM_TOP - 8}" width="${w}" height="58" rx="22" fill="none" ${ownLine(PLANK, 6)}/>`,
  };
}

/** Texture keys of the platform drawings. */
export const rockKey = (w: number): string => `lava-rock-${w}`;
export const raftKey = (w: number): string => `lava-raft-${w}`;

const SLUG_BODY = 'M22 112 C14 112 12 96 24 90 C40 82 50 50 92 44 C140 38 170 66 178 96 C182 110 176 116 164 116 L30 116 C26 116 24 114 22 112 Z';
const SLUG = P.teal;

/** The lava slug: round, teal, with eyes on stalks, yellow spots and pink cheeks. */
const slug = `
  <path d="M112 50 Q108 20 100 16" fill="none" stroke="${darker(SLUG, 0.25)}" stroke-width="9" stroke-linecap="round"/>
  <path d="M136 56 Q142 26 152 22" fill="none" stroke="${darker(SLUG, 0.25)}" stroke-width="9" stroke-linecap="round"/>
  <circle cx="100" cy="16" r="11" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
  <circle cx="152" cy="22" r="11" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
  <circle cx="102" cy="17" r="5" fill="${P.eye}"/><circle cx="154" cy="23" r="5" fill="${P.eye}"/>
  <defs><clipPath id="sl"><path d="${SLUG_BODY}"/></clipPath></defs>
  <path d="${SLUG_BODY}" fill="${SLUG}"/>
  <g clip-path="url(#sl)">
    <rect x="0" y="100" width="200" height="30" fill="${P.cream}" opacity="0.9"/>
    <circle cx="70" cy="70" r="10" fill="${P.yellow}"/><circle cx="96" cy="60" r="7" fill="${P.yellow}"/><circle cx="52" cy="92" r="6" fill="${P.yellow}"/>
  </g>
  <ellipse cx="118" cy="56" rx="26" ry="7" fill="${lighter(SLUG, 0.45)}" opacity="0.8"/>
  ${eye(132, 80, 8)}${eye(158, 82, 8)}
  <circle cx="122" cy="94" r="7" fill="${P.blush}" opacity="0.7"/><circle cx="168" cy="96" r="6" fill="${P.blush}" opacity="0.7"/>
  <path d="M140 96 Q146 102 152 96" fill="none" stroke="${P.mouth}" stroke-width="4" stroke-linecap="round"/>
  <path d="${SLUG_BODY}" fill="none" ${ownLine(SLUG, 6)}/>`;

/** The slug after being squashed: flat, asleep, harmless. */
const SLUG_FLAT = 'M16 70 C12 58 30 46 60 42 C100 36 160 38 190 50 C206 56 206 72 192 76 L28 76 C20 76 17 74 16 70 Z';
const slugAsleep = `
  <defs><clipPath id="sf"><path d="${SLUG_FLAT}"/></clipPath></defs>
  <path d="${SLUG_FLAT}" fill="${SLUG}"/>
  <g clip-path="url(#sf)">
    <rect x="0" y="66" width="220" height="20" fill="${P.cream}" opacity="0.9"/>
    <circle cx="70" cy="54" r="7" fill="${P.yellow}"/><circle cx="96" cy="48" r="5" fill="${P.yellow}"/>
  </g>
  <path d="M126 56 Q133 63 140 56" fill="none" stroke="${P.eye}" stroke-width="5" stroke-linecap="round"/>
  <path d="M152 57 Q159 64 166 57" fill="none" stroke="${P.eye}" stroke-width="5" stroke-linecap="round"/>
  <path d="${SLUG_FLAT}" fill="none" ${ownLine(SLUG, 6)}/>`;

/** Goal flag: a cream pole, a blue pennant with a yellow star, on a round foot. */
const flag = `
  <rect x="38" y="22" width="16" height="226" rx="8" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
  <circle cx="46" cy="20" r="14" fill="${P.star}" ${ownLine(P.star, 5)}/>
  <path d="M56 34 Q104 26 150 46 Q120 66 152 92 Q104 108 56 98 Z" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
  <polygon points="${star(98, 66, 20, 0.5)}" fill="${P.star}" ${ownLine(P.star, 4)}/>
  <rect x="22" y="236" width="48" height="20" rx="10" fill="${P.slate}" ${ownLine(P.slate, 5)}/>`;

/** A shiny star to pick up. */
const bigStar = `
  <polygon points="${star(60, 62, 52, 0.52)}" fill="${P.star}" ${ownLine(P.star, 6)}/>
  <ellipse cx="46" cy="44" rx="10" ry="6" fill="#fff" opacity="0.7" transform="rotate(-30 46 44)"/>`;

/** A cookie crumb: a chunky rounded bit with chips. */
const crumb = `
  <path d="M14 44 Q10 22 32 14 Q52 6 66 22 Q78 38 66 58 Q50 72 30 66 Q16 60 14 44 Z" fill="${P.wood}" ${ownLine(P.wood, 5)}/>
  <circle cx="34" cy="34" r="6" fill="${darker(P.woodDark, 0.25)}"/><circle cx="52" cy="48" r="5" fill="${darker(P.woodDark, 0.25)}"/>
  <ellipse cx="30" cy="22" rx="9" ry="4" fill="${lighter(P.wood, 0.5)}" opacity="0.8"/>`;

/**
 * The lava's wavy top edge. The tile is 480 wide (two waves of 240) and the
 * wave is drawn one period beyond each side, so the light stroke on top has no
 * cut ends and the tile repeats without a seam.
 */
const LAVA_TILE_W = 480;
const LAVA_TILE_H = 220;
const WAVE = Array.from({ length: 4 }, (_, k) => {
  const x = -240 + k * 240;
  return `Q${x + 60} 12 ${x + 120} 30 Q${x + 180} 48 ${x + 240} 30`;
}).join(' ');
const WAVE_PATH = `M-240 30 ${WAVE}`;
const lavaTile = `
  <path d="${WAVE_PATH} L720 ${LAVA_TILE_H} L-240 ${LAVA_TILE_H} Z" fill="${LAVA_COLORS.surface}"/>
  <path d="${WAVE_PATH}" fill="none" stroke="${LAVA_COLORS.light}" stroke-width="12"/>
  <rect x="0" y="120" width="${LAVA_TILE_W}" height="${LAVA_TILE_H - 120}" fill="${LAVA_COLORS.deep}" opacity="0.55"/>
  <ellipse cx="120" cy="86" rx="46" ry="9" fill="${LAVA_COLORS.light}" opacity="0.7"/>
  <ellipse cx="340" cy="104" rx="60" ry="10" fill="${LAVA_COLORS.light}" opacity="0.55"/>
  <ellipse cx="230" cy="160" rx="40" ry="8" fill="${LAVA_COLORS.surface}" opacity="0.8"/>`;

/** Door icon: a stone island with the flag, over warm lava with bubbles. */
const icon = `
  <defs><clipPath id="ic"><rect x="12" y="12" width="276" height="276" rx="56"/></clipPath></defs>
  <rect x="12" y="12" width="276" height="276" rx="56" fill="${P.skyHorizon}"/>
  <g clip-path="url(#ic)">
    <circle cx="232" cy="70" r="54" fill="${P.sunGlow}"/>
    <path d="M0 214 Q50 196 100 212 Q150 228 200 212 Q250 196 300 214 L300 300 L0 300 Z" fill="${LAVA_COLORS.surface}"/>
    <path d="M0 214 Q50 196 100 212 Q150 228 200 212 Q250 196 300 214" fill="none" stroke="${LAVA_COLORS.light}" stroke-width="10"/>
    <rect x="0" y="252" width="300" height="60" fill="${LAVA_COLORS.deep}" opacity="0.6"/>
    <circle cx="52" cy="244" r="13" fill="${LAVA_COLORS.light}" ${ownLine(LAVA_COLORS.surface, 5)}/>
    <circle cx="244" cy="250" r="10" fill="${LAVA_COLORS.light}" ${ownLine(LAVA_COLORS.surface, 5)}/>
    <circle cx="80" cy="226" r="7" fill="${LAVA_COLORS.light}"/>
  </g>
  <path d="M74 150 L226 150 Q216 168 196 184 Q170 206 150 206 Q130 206 104 184 Q84 168 74 150 Z" fill="${ROCK}" ${ownLine(ROCK, 6)}/>
  <rect x="60" y="128" width="180" height="40" rx="20" fill="${GRASS}" ${ownLine(GRASS, 6)}/>
  <rect x="80" y="134" width="140" height="9" rx="4.5" fill="${lighter(GRASS, 0.4)}"/>
  <rect x="142" y="46" width="12" height="86" rx="6" fill="${P.cream}" ${ownLine(P.cream, 4)}/>
  <circle cx="148" cy="44" r="10" fill="${P.star}" ${ownLine(P.star, 4)}/>
  <path d="M154 56 Q190 50 222 64 Q200 78 224 96 Q190 106 154 98 Z" fill="${P.blue}" ${ownLine(P.blue, 5)}/>
  <polygon points="${star(186, 78, 13, 0.5)}" fill="${P.star}"/>`;

const platforms: Sheet = Object.fromEntries(
  PLATFORM_WIDTHS.flatMap((w) => [
    [rockKey(w), rock(w)],
    [raftKey(w), raft(w)],
  ]),
);

export const LAVA_SHEET: Sheet = {
  'icon-lava': { width: 300, height: 300, body: icon },
  ...platforms,
  'lava-flag': { width: 170, height: 264, body: flag },
  'lava-slug': { width: 200, height: 124, body: slug },
  'lava-slug-asleep': { width: 220, height: 86, body: slugAsleep },
  'lava-star': { width: 120, height: 120, body: bigStar },
  'lava-crumb': { width: 80, height: 80, body: crumb },
  'lava-smoke': {
    width: 100,
    height: 100,
    body: `<circle cx="50" cy="50" r="40" fill="${P.cloudShade}"/><circle cx="40" cy="40" r="16" fill="#fff" opacity="0.8"/>`,
  },
  'lava-bubble': {
    width: 80,
    height: 80,
    body: `<circle cx="40" cy="40" r="30" fill="${LAVA_COLORS.light}" ${ownLine(LAVA_COLORS.surface, 6)}/>
      <circle cx="31" cy="31" r="8" fill="#fff" opacity="0.7"/>`,
  },
  'lava-tile': { width: LAVA_TILE_W, height: LAVA_TILE_H, body: lavaTile },
  'lava-dot': { width: 44, height: 44, body: `<circle cx="22" cy="22" r="14" fill="${P.cream}" ${ownLine(P.cream, 5)}/>` },
};

/** Size of the lava tile, and where its wavy surface is (px from the top). */
export const LAVA_TILE = { width: LAVA_TILE_W, height: LAVA_TILE_H, top: 30 } as const;
