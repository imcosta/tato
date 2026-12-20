// New card faces for the Memory decks: cat faces, vehicles and animals that
// no other door had. Painted look (docs/style.md): a few big colour
// blocks, a border in each shape's own darker tone, a lit band on top, no
// dark outline, no text, nothing from any series. The hero red is never used.
//
// These drawings are only sources: src/art/memory.ts copies every face of
// every deck into its sheet under `memory-pic-<key>`, so their own keys
// (all starting with "mem-") are never loaded as textures.

import { PALETTE as P, darker, lighter, outlineOf, ownLine } from '../game/colors';
import type { Sheet } from './svg';

const line = (color: string, width: number): string =>
  `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;

/** Small oval eye with a big catch-light (dark on light fur; a golden iris on dark fur). */
function eye(cx: number, cy: number, iris: string | null, r = 1): string {
  const dark = `<ellipse cx="${cx}" cy="${cy}" rx="${21 * r}" ry="${27 * r}" fill="${P.eye}"/>`;
  const ring = iris ? `<ellipse cx="${cx}" cy="${cy}" rx="${25 * r}" ry="${31 * r}" fill="${iris}"/>` : '';
  const pupil = iris ? `<ellipse cx="${cx}" cy="${cy + 2}" rx="${11 * r}" ry="${21 * r}" fill="${P.eye}"/>` : dark;
  return `${ring}${pupil}<circle cx="${cx - 7 * r}" cy="${cy - 11 * r}" r="${9 * r}" fill="#fff"/>
    <circle cx="${cx + 7 * r}" cy="${cy + 11 * r}" r="${3.5 * r}" fill="#fff" opacity="0.85"/>`;
}

// --- Cat faces ------------------------------------------------------------------

const HEAD = 'M200 78 C326 78 380 126 380 208 C380 290 312 328 200 328 C88 328 20 290 20 208 C20 126 74 78 200 78 Z';
const MUZZLE = 'M200 214 C262 208 318 234 318 278 C318 318 268 340 200 340 C132 340 82 318 82 278 C82 234 138 208 200 214 Z';
const BIG_MUZZLE = 'M200 150 C232 150 240 186 256 204 C320 214 350 250 350 286 C350 330 280 344 200 344 C120 344 50 330 50 286 C50 250 80 214 144 204 C160 186 168 150 200 150 Z';

interface Coat {
  fur: string;
  /** The border: a darker tone of the fur (or a soft grey for white). */
  edge?: string;
  /** The lower face. */
  muzzle?: string;
  /** A big white-or-other lower face and blaze (tuxedo, bicolour). */
  bigMuzzle?: string;
  ears?: string;
  earInside?: string;
  /** Tabby stripes on the forehead and cheeks. */
  stripes?: string;
  /** Round spots. */
  spots?: string;
  /** Calico patches: [colour, path] pairs, clipped to the head. */
  patches?: Array<[string, string]>;
  /** A dark mask around the nose and mouth (siamese). */
  mask?: string;
  /** Eye iris colour (dark fur), or null for the small dark eyes. */
  iris?: string | null;
  eyes?: 'open' | 'sleeping' | 'happy';
  mouth?: 'closed' | 'tongue';
  /** Drawn on top: an accessory. */
  extra?: string;
  /** Drawn behind the head (a hat brim behind the ears...). */
  behind?: string;
}

/** A cat face on a 400×400 canvas: the same head as the hero, in another coat. */
function catFace(id: string, c: Coat): string {
  const edge = c.edge ?? darker(c.fur, 0.25);
  const ears = c.ears ?? c.fur;
  const earEdge = c.ears ? darker(c.ears, 0.25) : edge;
  const inside = c.earInside ?? P.earInside;
  const eyeLine = c.iris ? lighter(c.fur, 0.6) : P.eye;
  const eyes =
    c.eyes === 'sleeping'
      ? [140, 260].map((x) => `<path d="M${x - 25} 196 Q${x} 216 ${x + 25} 196" fill="none" ${line(eyeLine, 10.5)}/>`).join('')
      : c.eyes === 'happy'
        ? [140, 260].map((x) => `<path d="M${x - 25} 204 Q${x} 178 ${x + 25} 204" fill="none" ${line(eyeLine, 10.5)}/>`).join('')
        : eye(140, 194, c.iris ?? null) + eye(260, 194, c.iris ?? null);
  const lower = c.bigMuzzle ?? c.muzzle ?? c.fur;
  const mouthLine = c.mask ? lighter(c.mask, 0.5) : darker(lower, 0.35);
  const nose = `<path d="M184 236 Q200 230 216 236 Q214 250 200 254 Q186 250 184 236 Z" fill="${P.nose}" ${line(P.nose, 4)}/>`;
  const mouth =
    c.mouth === 'tongue'
      ? `<path d="M186 288 Q186 322 200 324 Q214 322 214 288 Z" fill="${P.tongue}" ${line(darker(P.tongue, 0.2), 4)}/>
         <path d="M172 268 Q186 290 200 270 Q214 290 228 268" fill="none" ${line(mouthLine, 5)}/>${nose}`
      : `<path d="M178 264 Q189 277 200 264 Q211 277 222 264" fill="none" ${line(mouthLine, 5)}/>
         <path d="M200 252 L200 264" fill="none" ${line(mouthLine, 5)}/>${nose}`;
  const stripes = c.stripes
    ? `<path d="M176 70 Q178 104 188 118 Q200 126 212 118 Q222 104 224 70 Z" fill="${c.stripes}"/>
       <path d="M136 84 Q146 112 162 116 Q170 100 166 80 Z" fill="${c.stripes}"/>
       <path d="M264 84 Q254 112 238 116 Q230 100 234 80 Z" fill="${c.stripes}"/>
       <path d="M20 190 Q50 186 64 200 Q50 210 20 210 Z" fill="${c.stripes}"/>
       <path d="M380 190 Q350 186 336 200 Q350 210 380 210 Z" fill="${c.stripes}"/>`
    : '';
  const spots = c.spots
    ? [
        [150, 120, 16],
        [200, 104, 13],
        [252, 122, 16],
        [90, 160, 14],
        [312, 160, 14],
        [60, 224, 13],
        [340, 226, 13],
        [178, 146, 9],
        [226, 148, 9],
      ]
        .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.spots}"/>`)
        .join('')
    : '';
  const patches = (c.patches ?? []).map(([color, d]) => `<path d="${d}" fill="${color}"/>`).join('');
  const lowerFace = c.bigMuzzle
    ? `<path d="${BIG_MUZZLE}" fill="${c.bigMuzzle}"/>`
    : c.muzzle
      ? `<path d="${MUZZLE}" fill="${c.muzzle}"/>`
      : '';
  const mask = c.mask ? `<ellipse cx="200" cy="262" rx="92" ry="74" fill="${c.mask}"/>` : '';
  return `<g transform="translate(0 52)">
    ${c.behind ?? ''}
    <defs><clipPath id="${id}"><path d="${HEAD}"/></clipPath></defs>
    <path d="M44 176 L66 44 Q72 16 98 30 L196 104 Z" fill="${ears}" ${line(earEdge, 6)}/>
    <path d="M356 176 L334 44 Q328 16 302 30 L204 104 Z" fill="${ears}" ${line(earEdge, 6)}/>
    <path d="M80 128 L90 66 Q93 54 104 62 L156 104 Z" fill="${inside}"/>
    <path d="M320 128 L310 66 Q307 54 296 62 L244 104 Z" fill="${inside}"/>
    <path d="${HEAD}" fill="${c.fur}"/>
    <g clip-path="url(#${id})">${patches}${stripes}${spots}${lowerFace}${mask}
      <path d="M40 100 Q200 60 360 100 L360 120 Q200 84 40 120 Z" fill="#fff" opacity="0.16"/>
    </g>
    <path d="${HEAD}" fill="none" ${line(edge, 6)}/>
    <ellipse cx="108" cy="256" rx="22" ry="13" fill="${P.blush}" opacity="0.55"/>
    <ellipse cx="292" cy="256" rx="22" ry="13" fill="${P.blush}" opacity="0.55"/>
    ${mouth}${eyes}
    ${c.extra ?? ''}
  </g>`;
}

/** A blue bow on the left ear. */
const earBow = (color: string): string => `
  <g transform="translate(92 70) rotate(-20)">
    <path d="M0 0 L-44 -26 Q-54 0 -44 26 Z" fill="${color}" ${ownLine(color, 5)}/>
    <path d="M0 0 L44 -26 Q54 0 44 26 Z" fill="${color}" ${ownLine(color, 5)}/>
    <circle cx="0" cy="0" r="14" fill="${lighter(color, 0.2)}" ${ownLine(color, 5)}/>
  </g>`;

/** A yellow bow tie under the chin. */
const bowTie = `
  <g transform="translate(200 318)">
    <path d="M0 0 L-52 -24 Q-60 0 -52 24 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
    <path d="M0 0 L52 -24 Q60 0 52 24 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
    <rect x="-14" y="-14" width="28" height="28" rx="8" fill="${lighter(P.yellow, 0.2)}" ${ownLine(P.yellow, 5)}/>
  </g>`;

/** A little top hat between the ears, tilted. */
const topHat = `
  <g transform="translate(200 52) rotate(-10)">
    <rect x="-56" y="-96" width="112" height="100" rx="14" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <rect x="-53" y="-30" width="106" height="20" fill="${P.lilac}"/>
    <rect x="-38" y="-84" width="12" height="44" rx="6" fill="${lighter(P.slate, 0.35)}"/>
    <ellipse cx="0" cy="6" rx="96" ry="17" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
  </g>`;

const WHITE = '#fbfaf7';
const WHITE_EDGE = '#cfd2dc';

/** The cats deck: a coat and a feature each, so no two are alike. */
const CATS: Record<string, string> = {
  // Slate tabby, like the hero (no cape: only the face).
  'mem-cat-slate': catFace('cs', { fur: P.fur, edge: P.furLine, muzzle: P.belly, stripes: P.furMark }),
  // Cream, with a blue bow.
  'mem-cat-cream': catFace('cc', { fur: '#f1d9a6', muzzle: '#fbf0d8', extra: earBow(P.blue) }),
  // White, happy, tongue out.
  'mem-cat-white': catFace('cw', { fur: WHITE, edge: WHITE_EDGE, earInside: '#f3c2c0', eyes: 'happy', mouth: 'tongue' }),
  // Black and white tuxedo, with a yellow bow tie.
  'mem-cat-tuxedo': catFace('ct', { fur: '#34363f', edge: '#1f2027', bigMuzzle: WHITE, iris: '#e9d36c', extra: bowTie }),
  // Brown tabby, fast asleep.
  'mem-cat-brown': catFace('cb', { fur: '#a27b59', muzzle: '#f1e0c6', stripes: '#7b5a3e', eyes: 'sleeping' }),
  // Siamese: pale coat, dark ears and mask, blue eyes.
  'mem-cat-siamese': catFace('cm', {
    fur: '#f3ead9',
    edge: '#cdbfa6',
    ears: '#5e4a3d',
    earInside: '#8a6d5c',
    mask: '#6a5446',
    iris: '#8cc2ea',
  }),
  // Calico in soft tones: white with sand and charcoal patches.
  'mem-cat-calico': catFace('cl', {
    fur: WHITE,
    edge: WHITE_EDGE,
    patches: [
      ['#d6aa76', 'M0 0 L190 0 Q170 90 120 150 Q60 190 0 180 Z'],
      ['#4a4c57', 'M400 40 L230 40 Q240 120 300 160 Q350 190 400 170 Z'],
    ],
    ears: '#d6aa76',
  }),
  // Light grey and white, wearing a top hat.
  'mem-cat-grey': catFace('cg', { fur: '#a3adbd', bigMuzzle: WHITE, extra: topHat }),
  // Golden with brown spots.
  'mem-cat-spotted': catFace('cp', { fur: '#e7c57c', muzzle: '#fbefd4', spots: '#a9773f' }),
  // Lilac, with a cream muzzle and a yellow flower by the ear.
  'mem-cat-lilac': catFace('ck', {
    fur: '#b9aed3',
    muzzle: '#f4ecf4',
    extra: `<g transform="translate(316 70)">
      ${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-20" rx="13" ry="20" fill="${P.yellow}" ${ownLine(P.yellow, 4)} transform="rotate(${a})"/>`).join('')}
      <circle cx="0" cy="0" r="12" fill="${P.sunGlow}" ${ownLine(P.sun, 4)}/></g>`,
  }),
};

// --- Vehicles -------------------------------------------------------------------

const TYRE = '#4a4f63';
const wheel = (x: number, y: number, r = 28): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${TYRE}"/><circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="${P.asphalt}"/>`;
const glass = (x: number, y: number, w: number, h: number, r = 8): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>`;
const band = (x: number, y: number, w: number, color: string): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="9" rx="4.5" fill="${lighter(color, 0.45)}" opacity="0.85"/>`;

const VEHICLES: Record<string, string> = {
  'mem-bus': `
    <rect x="16" y="34" width="250" height="112" rx="26" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
    ${band(40, 46, 200, P.yellow)}
    ${glass(34, 62, 44, 40)}${glass(90, 62, 44, 40)}${glass(146, 62, 44, 40)}${glass(202, 62, 46, 40)}
    <rect x="16" y="118" width="250" height="14" fill="${darker(P.yellow, 0.12)}"/>
    <rect x="20" y="114" width="20" height="14" rx="6" fill="${P.sunGlow}" ${ownLine(P.sun, 3)}/>
    ${wheel(70, 150)}${wheel(214, 150)}`,
  'mem-truck': `
    <rect x="10" y="28" width="158" height="108" rx="16" fill="${P.cream}" ${ownLine(darker(P.cream, 0.08), 6)}/>
    <rect x="22" y="40" width="134" height="12" rx="6" fill="#fff" opacity="0.8"/>
    <path d="M176 60 L228 60 Q244 60 252 76 L268 108 L268 136 L176 136 Z" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
    <path d="M190 72 L226 72 Q234 72 238 80 L248 104 L190 104 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
    ${wheel(58, 150)}${wheel(122, 150)}${wheel(222, 150)}`,
  'mem-train': `
    <rect x="30" y="30" width="44" height="40" rx="8" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <path d="M20 78 L160 78 L160 140 L20 140 Q8 140 8 128 L8 92 Q8 78 20 78 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    ${band(24, 88, 120, P.lilac)}
    <rect x="160" y="24" width="108" height="116" rx="14" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <rect x="150" y="14" width="128" height="22" rx="10" fill="${darker(P.slate, 0.12)}"/>
    ${glass(180, 46, 68, 44)}
    <circle cx="14" cy="110" r="10" fill="${P.sunGlow}" ${ownLine(P.sun, 4)}/>
    ${wheel(54, 150, 24)}${wheel(118, 150, 24)}${wheel(216, 146, 32)}`,
  'mem-plane': `
    <path d="M120 96 L60 30 Q52 20 66 20 L100 20 L176 92 Z" fill="${darker(P.blue, 0.06)}" ${ownLine(P.blue, 6)}/>
    <path d="M24 96 Q20 60 44 60 L56 60 L82 96 Z" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
    <path d="M30 86 Q30 70 60 70 L220 70 Q270 70 274 104 Q270 130 220 132 L60 132 Q30 132 30 116 Z" fill="${WHITE}" ${ownLine(darker(WHITE, 0.15), 6)}/>
    <path d="M226 80 Q252 84 258 100 L226 100 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
    <circle cx="110" cy="100" r="11" fill="${P.blueLight}"/><circle cx="146" cy="100" r="11" fill="${P.blueLight}"/><circle cx="182" cy="100" r="11" fill="${P.blueLight}"/>
    <rect x="44" y="114" width="200" height="10" rx="5" fill="${P.blue}" opacity="0.7"/>
    <path d="M118 112 L84 174 Q80 184 92 184 L120 184 L180 112 Z" fill="${P.blue}" ${ownLine(P.blue, 6)}/>`,
  'mem-bike': `
    <circle cx="66" cy="130" r="48" fill="none" ${line(TYRE, 14)}/>
    <circle cx="214" cy="130" r="48" fill="none" ${line(TYRE, 14)}/>
    <circle cx="66" cy="130" r="8" fill="${P.asphalt}"/><circle cx="214" cy="130" r="8" fill="${P.asphalt}"/>
    <path d="M66 130 L120 130 L184 70 L100 70 Z M120 130 L92 50 M184 70 L214 130" fill="none" ${line(outlineOf(P.sage), 18)}/>
    <path d="M66 130 L120 130 L184 70 L100 70 Z M120 130 L92 50 M184 70 L214 130" fill="none" ${line(P.sage, 10)}/>
    <rect x="70" y="38" width="48" height="16" rx="8" fill="${P.lilac}" ${ownLine(P.lilac, 4)}/>
    <path d="M184 70 L176 40 L204 34" fill="none" ${line(P.slate, 10)}/>
    <circle cx="120" cy="130" r="12" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>`,
  'mem-rocket': `
    <path d="M140 10 Q196 50 196 130 L196 196 L84 196 L84 130 Q84 50 140 10 Z" fill="${WHITE}" ${ownLine(darker(WHITE, 0.15), 6)}/>
    <path d="M140 10 Q170 32 184 60 L96 60 Q110 32 140 10 Z" fill="${P.lilac}" ${ownLine(P.lilac, 5)}/>
    <circle cx="140" cy="110" r="28" fill="${P.blueLight}" ${line(P.slate, 9)}/>
    <circle cx="131" cy="101" r="8" fill="#fff" opacity="0.8"/>
    <path d="M84 150 L44 200 L44 226 L84 206 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <path d="M196 150 L236 200 L236 226 L196 206 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <path d="M104 200 Q140 290 176 200 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
    <path d="M122 204 Q140 250 158 204 Z" fill="${P.sunGlow}"/>`,
  'mem-helicopter': `
    <rect x="40" y="14" width="200" height="14" rx="7" fill="${P.slate}"/>
    <rect x="132" y="22" width="16" height="30" rx="6" fill="${P.slate}"/>
    <path d="M150 92 L262 80 L268 104 L150 120 Z" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <circle cx="262" cy="84" r="20" fill="none" ${line(P.slate, 7)}/>
    <ellipse cx="128" cy="100" rx="88" ry="56" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <path d="M64 92 Q66 58 112 52 L112 100 L66 100 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>
    ${band(120, 62, 70, P.sage)}
    <path d="M70 170 L200 170 M96 152 L90 170 M170 152 L176 170" fill="none" ${line(P.slate, 9)}/>`,
  'mem-scooter': `
    <path d="M52 150 L210 150" fill="none" ${line(outlineOf(P.blue), 24)}/>
    <path d="M52 150 L210 150" fill="none" ${line(P.blue, 14)}/>
    <path d="M206 150 L232 30" fill="none" ${line(outlineOf(P.blue), 18)}/>
    <path d="M206 150 L232 30" fill="none" ${line(P.blue, 9)}/>
    <path d="M200 30 L262 30" fill="none" ${line(P.lilac, 16)}/>
    ${wheel(52, 168, 24)}${wheel(226, 168, 24)}`,
  'mem-tractor': `
    <rect x="40" y="70" width="190" height="70" rx="14" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
    <path d="M140 70 L140 20 L226 20 L232 70 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
    ${glass(154, 32, 60, 32, 6)}
    <rect x="58" y="36" width="14" height="40" rx="6" fill="${P.slate}"/>
    ${band(52, 80, 70, P.yellow)}
    <circle cx="200" cy="140" r="50" fill="${TYRE}"/><circle cx="200" cy="140" r="22" fill="${P.sage}"/>
    <circle cx="70" cy="156" r="30" fill="${TYRE}"/><circle cx="70" cy="156" r="13" fill="${P.sage}"/>`,
};

// --- Animals ---------------------------------------------------------------------

const ANIMALS: Record<string, string> = {
  'mem-frog': `
    <ellipse cx="140" cy="150" rx="104" ry="58" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <ellipse cx="140" cy="168" rx="64" ry="30" fill="${lighter(P.sage, 0.45)}"/>
    <circle cx="90" cy="82" r="34" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <circle cx="190" cy="82" r="34" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <circle cx="90" cy="80" r="20" fill="#fff"/><circle cx="190" cy="80" r="20" fill="#fff"/>
    ${eye(92, 82, null, 0.55)}${eye(188, 82, null, 0.55)}
    <path d="M100 136 Q140 160 180 136" fill="none" ${line(outlineOf(P.sage), 7)}/>
    <ellipse cx="78" cy="132" rx="14" ry="8" fill="${P.blush}" opacity="0.55"/><ellipse cx="202" cy="132" rx="14" ry="8" fill="${P.blush}" opacity="0.55"/>
    <ellipse cx="54" cy="202" rx="30" ry="12" fill="${P.sage}" ${ownLine(P.sage, 5)}/><ellipse cx="226" cy="202" rx="30" ry="12" fill="${P.sage}" ${ownLine(P.sage, 5)}/>`,
  'mem-bee': `
    <ellipse cx="108" cy="58" rx="40" ry="30" fill="#fff" opacity="0.9" ${ownLine(P.blueLight, 5)}/>
    <ellipse cx="168" cy="54" rx="40" ry="30" fill="#fff" opacity="0.9" ${ownLine(P.blueLight, 5)}/>
    <defs><clipPath id="mbee"><ellipse cx="140" cy="128" rx="100" ry="66"/></clipPath></defs>
    <ellipse cx="140" cy="128" rx="100" ry="66" fill="${P.yellow}"/>
    <g clip-path="url(#mbee)">
      <rect x="112" y="40" width="30" height="180" fill="${P.slate}"/><rect x="172" y="40" width="30" height="180" fill="${P.slate}"/>
    </g>
    <ellipse cx="140" cy="128" rx="100" ry="66" fill="none" ${ownLine(P.yellow, 6)}/>
    <path d="M240 128 L262 128" fill="none" ${line(P.slate, 8)}/>
    ${eye(72, 116, null, 0.6)}
    <path d="M56 148 Q70 160 86 148" fill="none" ${line(P.eye, 5)}/>
    <path d="M60 70 Q50 40 34 36 M80 66 Q80 36 66 26" fill="none" ${line(P.slate, 6)}/>`,
  'mem-snail': `
    <path d="M20 180 Q20 150 60 150 L210 150 Q250 150 256 120 L262 90 Q270 70 284 86 L280 150 Q276 192 240 192 L40 192 Q20 192 20 180 Z" fill="${P.wall}" ${ownLine(P.wall, 6)}/>
    <path d="M262 90 L254 40 M276 88 L282 40" fill="none" ${line(darker(P.wall, 0.25), 6)}/>
    <circle cx="254" cy="38" r="8" fill="${P.eye}"/><circle cx="282" cy="38" r="8" fill="${P.eye}"/>
    <circle cx="130" cy="104" r="76" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <path d="M130 104 m0 -10 a10 10 0 1 1 -10 10 a24 24 0 0 1 24 -24 a38 38 0 0 1 38 38 a52 52 0 0 1 -52 52" fill="none" ${line(darker(P.lilac, 0.2), 9)}/>
    <ellipse cx="102" cy="58" rx="26" ry="11" fill="${lighter(P.lilac, 0.45)}" opacity="0.8"/>`,
  'mem-turtle': `
    <ellipse cx="244" cy="130" rx="34" ry="28" fill="${lighter(P.sage, 0.2)}" ${ownLine(P.sage, 6)}/>
    ${eye(252, 122, null, 0.5)}
    <ellipse cx="70" cy="170" rx="22" ry="16" fill="${lighter(P.sage, 0.2)}" ${ownLine(P.sage, 5)}/>
    <ellipse cx="200" cy="170" rx="22" ry="16" fill="${lighter(P.sage, 0.2)}" ${ownLine(P.sage, 5)}/>
    <path d="M30 150 Q30 50 136 50 Q238 50 238 150 Z" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
    <path d="M100 150 L110 104 L162 104 L172 150 M110 104 L136 64 L162 104 M60 150 L80 104 L110 104 M212 150 L192 104 L162 104" fill="none" ${line(P.woodDark, 6)}/>
    <rect x="22" y="146" width="226" height="18" rx="9" fill="${P.woodDark}"/>`,
  'mem-rabbit': `
    <ellipse cx="108" cy="58" rx="24" ry="56" fill="${WHITE}" ${ownLine(WHITE_EDGE, 6)} transform="rotate(-10 108 58)"/>
    <ellipse cx="172" cy="58" rx="24" ry="56" fill="${WHITE}" ${ownLine(WHITE_EDGE, 6)} transform="rotate(10 172 58)"/>
    <ellipse cx="108" cy="62" rx="10" ry="38" fill="#f3c2c0" transform="rotate(-10 108 62)"/>
    <ellipse cx="172" cy="62" rx="10" ry="38" fill="#f3c2c0" transform="rotate(10 172 62)"/>
    <ellipse cx="140" cy="196" rx="92" ry="54" fill="${WHITE}" ${ownLine(WHITE_EDGE, 6)}/>
    <circle cx="140" cy="146" r="64" fill="${WHITE}" ${ownLine(WHITE_EDGE, 6)}/>
    ${eye(114, 140, null, 0.6)}${eye(166, 140, null, 0.6)}
    <path d="M132 162 Q140 156 148 162 Q146 170 140 172 Q134 170 132 162 Z" fill="${P.nose}"/>
    <ellipse cx="94" cy="168" rx="14" ry="8" fill="${P.blush}" opacity="0.55"/><ellipse cx="186" cy="168" rx="14" ry="8" fill="${P.blush}" opacity="0.55"/>`,
  'mem-owl': `
    <path d="M60 60 L80 20 L110 46 Z M220 60 L200 20 L170 46 Z" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
    <ellipse cx="140" cy="140" rx="96" ry="110" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
    <ellipse cx="140" cy="186" rx="60" ry="60" fill="${P.wall}"/>
    <path d="M110 170 Q120 180 130 170 M150 170 Q160 180 170 170 M120 200 Q130 210 140 200 M140 200 Q150 210 160 200" fill="none" ${line(P.woodDark, 5)}/>
    <circle cx="100" cy="100" r="38" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
    <circle cx="180" cy="100" r="38" fill="${P.cream}" ${ownLine(P.cream, 5)}/>
    ${eye(100, 102, null, 0.8)}${eye(180, 102, null, 0.8)}
    <path d="M128 128 L152 128 L140 150 Z" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>`,
};

const d = (width: number, height: number, body: string): Sheet[string] => ({ width, height, body });

/** Every new face, by key. Each canvas leaves 6–8 px of margin for the borders. */
export const MEMORY_FACES_SHEET: Sheet = {
  ...Object.fromEntries(Object.entries(CATS).map(([k, body]) => [k, d(400, 400, body)])),
  'mem-bus': d(282, 186, VEHICLES['mem-bus']!),
  'mem-truck': d(282, 186, VEHICLES['mem-truck']!),
  'mem-train': d(290, 186, VEHICLES['mem-train']!),
  'mem-plane': d(290, 196, VEHICLES['mem-plane']!),
  'mem-bike': d(280, 190, VEHICLES['mem-bike']!),
  'mem-rocket': d(280, 270, VEHICLES['mem-rocket']!),
  'mem-helicopter': d(290, 186, VEHICLES['mem-helicopter']!),
  'mem-scooter': d(286, 200, VEHICLES['mem-scooter']!),
  'mem-tractor': d(270, 200, VEHICLES['mem-tractor']!),
  'mem-frog': d(280, 222, ANIMALS['mem-frog']!),
  'mem-bee': d(280, 206, ANIMALS['mem-bee']!),
  'mem-snail': d(300, 206, ANIMALS['mem-snail']!),
  'mem-turtle': d(290, 196, ANIMALS['mem-turtle']!),
  'mem-rabbit': d(280, 258, ANIMALS['mem-rabbit']!),
  'mem-owl': d(280, 260, ANIMALS['mem-owl']!),
};
