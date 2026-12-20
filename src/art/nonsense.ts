// Drawings for the Nonsense door: the things, the pieces the effects need
// (wings, legs, confetti, drops, moon, ladder) and the door icon. Painted
// look (docs/style.md): chunky colour blocks, a border in each shape's
// own darker tone, small oval eyes with a big catch-light. Only the ball is
// hero red. The things are drawn facing left.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import type { Sheet } from './svg';

/** Skin of the baby (warm, light) and its border. */
const SKIN = '#f3d4b6';
/** The duck's beak and feet: a deep warm yellow, not orange. */
const BEAK = '#e2ad48';
/** Tyres and the darkest bits: a dark slate, never black. */
const TYRE = '#4f5670';
/** Border of white things (cloud, wings): a cool pale blue-grey. */
const WHITE_LINE = '#c5d3df';

/** A small oval eye with a big catch-light (like the cat's). */
const eye = (cx: number, cy: number, k = 1): string => `
  <ellipse cx="${cx}" cy="${cy}" rx="${7.5 * k}" ry="${9.5 * k}" fill="${P.eye}"/>
  <circle cx="${cx - 2.6 * k}" cy="${cy - 3.6 * k}" r="${3.3 * k}" fill="#fff"/>`;

const blush = (cx: number, cy: number, rx = 11, ry = 7): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.blush}" opacity="0.55"/>`;

const curve = (d: string, color: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Each thing is drawn in its own box, so the door icon can reuse it with a
// transform. Clip path ids only need to be unique inside one drawing.

const FISH_BODY = 'M22 92 C22 50 70 28 122 28 C178 28 214 60 214 92 C214 124 178 156 122 156 C70 156 22 134 22 92 Z';

function fish(): string {
  const tone = darker(P.blue, 0.1);
  return `
  <defs><clipPath id="f"><path d="${FISH_BODY}"/></clipPath></defs>
  <path d="M200 92 L246 46 Q258 42 256 56 Q248 92 256 128 Q258 142 246 138 Z" fill="${tone}" ${ownLine(P.blue, 6)}/>
  <path d="M96 34 Q112 8 146 14 Q160 18 158 34 Z" fill="${tone}" ${ownLine(P.blue, 6)}/>
  <path d="${FISH_BODY}" fill="${P.blue}"/>
  <g clip-path="url(#f)">
    <ellipse cx="116" cy="150" rx="110" ry="44" fill="${P.blueLight}"/>
    <path d="M128 20 Q150 92 128 164 L150 164 Q172 92 150 20 Z" fill="${tone}"/>
    <path d="M168 20 Q188 92 168 164 L186 164 Q206 92 186 20 Z" fill="${tone}"/>
  </g>
  <rect x="64" y="42" width="70" height="14" rx="7" fill="${lighter(P.blue, 0.45)}" opacity="0.8"/>
  <path d="${FISH_BODY}" fill="none" ${ownLine(P.blue, 6)}/>
  <path d="M100 112 Q118 132 132 110 Z" fill="${tone}" ${ownLine(P.blue, 5)}/>
  ${eye(64, 80, 1.25)}
  ${blush(70, 106, 10, 6)}
  ${curve('M30 104 Q38 112 48 106', P.blueLine, 5)}`;
}

const SOLE = 'M14 116 L236 116 Q242 116 242 124 L242 132 Q242 148 226 148 L28 148 Q10 148 10 132 L10 122 Q10 116 14 116 Z';
const UPPER = 'M24 118 Q18 70 60 60 L96 24 Q114 8 140 20 Q156 30 156 60 Q214 66 232 108 L234 118 Z';

function shoe(): string {
  const tone = darker(P.lilac, 0.1);
  return `
  <defs><clipPath id="s"><path d="${UPPER}"/></clipPath></defs>
  <path d="${UPPER}" fill="${P.lilac}"/>
  <g clip-path="url(#s)">
    <path d="M170 60 Q236 64 240 120 L168 120 Q160 90 170 60 Z" fill="${lighter(P.lilac, 0.35)}"/>
    <path d="M10 70 Q40 74 46 120 L10 120 Z" fill="${tone}"/>
    <path d="M100 16 Q118 2 146 18 L150 40 Q122 28 104 34 Z" fill="${tone}"/>
  </g>
  <path d="${UPPER}" fill="none" ${ownLine(P.lilac, 6)}/>
  <g>
    <rect x="94" y="42" width="44" height="12" rx="6" fill="${P.cream}" transform="rotate(28 116 48)"/>
    <rect x="84" y="62" width="44" height="12" rx="6" fill="${P.cream}" transform="rotate(28 106 68)"/>
    <rect x="74" y="82" width="44" height="12" rx="6" fill="${P.cream}" transform="rotate(28 96 88)"/>
  </g>
  <path d="${SOLE}" fill="${P.cream}" ${ownLine(P.wall, 6)}/>
  <rect x="34" y="126" width="186" height="10" rx="5" fill="${P.wall}"/>`;
}

function candle(x: number, color: string, lit: boolean): string {
  return `
  <rect x="${x - 10}" y="64" width="20" height="66" rx="8" fill="${color}" ${ownLine(color, 5)}/>
  <rect x="${x - 4}" y="72" width="6" height="44" rx="3" fill="${lighter(color, 0.5)}" opacity="0.85"/>
  ${
    lit
      ? `<path d="M${x} 16 Q${x + 18} 38 ${x + 10} 52 Q${x} 62 ${x - 10} 52 Q${x - 18} 38 ${x} 16 Z" fill="${P.sun}" ${ownLine(P.sun, 4)}/>
         <ellipse cx="${x}" cy="46" rx="5" ry="8" fill="${P.sunGlow}"/>`
      : curve(`M${x} 58 Q${x - 11} 46 ${x} 36 Q${x + 11} 26 ${x} 14`, P.cloudShade, 7) + curve(`M${x} 58 Q${x - 11} 46 ${x} 36 Q${x + 11} 26 ${x} 14`, '#d3dae3', 3)
  }`;
}

const SPONGE = 'M28 150 Q28 126 52 126 L188 126 Q212 126 212 150 L212 206 Q212 228 190 228 L50 228 Q28 228 28 206 Z';
const ICING =
  'M28 152 Q28 126 52 126 L188 126 Q212 126 212 152 Q212 168 200 168 Q188 168 186 156 Q180 178 164 176 Q150 174 150 158 Q142 180 124 178 Q106 176 108 158 Q100 178 84 176 Q68 174 70 156 Q64 172 50 172 Q28 172 28 152 Z';

function cake(lit: boolean): string {
  const sponge = P.wood;
  return `
  <ellipse cx="120" cy="232" rx="112" ry="14" fill="${P.cream}" ${ownLine(P.wall, 6)}/>
  <defs><clipPath id="c"><path d="${SPONGE}"/></clipPath></defs>
  <path d="${SPONGE}" fill="${sponge}"/>
  <g clip-path="url(#c)">
    <rect x="20" y="196" width="200" height="16" fill="${P.cream}"/>
    <rect x="20" y="214" width="200" height="20" fill="${darker(sponge, 0.08)}"/>
  </g>
  <path d="${SPONGE}" fill="none" ${ownLine(sponge, 6)}/>
  <path d="${ICING}" fill="${P.cream}" ${ownLine(P.wall, 6)}/>
  <circle cx="62" cy="144" r="6" fill="${P.blue}"/><circle cx="100" cy="140" r="6" fill="${P.sage}"/>
  <circle cx="140" cy="144" r="6" fill="${P.lilac}"/><circle cx="178" cy="140" r="6" fill="${P.yellow}"/>
  ${candle(76, P.blue, lit)}${candle(120, P.yellow, lit)}${candle(164, P.sage, lit)}`;
}

function ball(): string {
  return `<defs><clipPath id="o"><circle cx="100" cy="100" r="90"/></clipPath></defs>
  <circle cx="100" cy="100" r="90" fill="${P.red}"/>
  <g clip-path="url(#o)">
    <circle cx="122" cy="132" r="100" fill="${P.redLine}" opacity="0.25"/>
    <path d="M4 72 Q100 126 196 72" fill="none" stroke="${P.cream}" stroke-width="17"/>
    <path d="M4 150 Q100 96 196 150" fill="none" stroke="${P.cream}" stroke-width="17"/>
  </g>
  <ellipse cx="62" cy="44" rx="20" ry="12" fill="#fff" opacity="0.55" transform="rotate(-30 62 44)"/>
  <circle cx="100" cy="100" r="90" fill="none" stroke="${P.redLine}" stroke-width="7"/>`;
}

const PUFFS: Array<[number, number, number]> = [
  [72, 112, 50], [132, 80, 62], [200, 94, 52], [230, 128, 36], [140, 130, 48], [48, 138, 32],
];

/** A cloud with a face. The border is a slightly bigger copy underneath, in the cloud's own darker tone. */
function cloudShape(fill: string, line: string, face: 'happy' | 'grumpy'): string {
  const outline = PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 6}" fill="${line}"/>`).join('');
  const inner = PUFFS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const shade = darker(fill, 0.06);
  const features =
    face === 'happy'
      ? `${eye(112, 104, 1.15)}${eye(168, 104, 1.15)}${blush(94, 126)}${blush(186, 126)}
         <path d="M126 126 Q140 142 154 126 Q140 131 126 126 Z" fill="${P.mouth}" ${ownLine(P.mouth, 4)}/>`
      : `${eye(112, 108, 1.15)}${eye(168, 108, 1.15)}
         ${curve('M98 88 L124 96', darker(fill, 0.4), 6)}${curve('M182 88 L156 96', darker(fill, 0.4), 6)}
         ${curve('M126 140 Q140 128 154 140', darker(fill, 0.45), 6)}`;
  return `<defs><clipPath id="k">${inner}</clipPath></defs>
    ${outline}
    <g clip-path="url(#k)">
      <rect x="0" y="0" width="280" height="192" fill="${fill}"/>
      <ellipse cx="140" cy="186" rx="150" ry="40" fill="${shade}"/>
      <ellipse cx="118" cy="50" rx="44" ry="14" fill="#fff" opacity="0.6"/>
    </g>
    ${features}`;
}

const CAR_BODY = 'M18 112 Q18 86 46 84 L240 84 Q266 86 266 112 L266 140 Q266 158 248 158 L36 158 Q18 158 18 140 Z';

function car(): string {
  const body = P.sage;
  const tone = darker(body, 0.12);
  return `
  <path d="M60 90 L94 38 Q102 26 118 26 L184 26 Q198 26 206 38 L234 90 Z" fill="${body}" ${ownLine(body, 6)}/>
  <path d="M110 42 L84 86 L142 86 L142 42 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 5)}/>
  <path d="M158 42 L158 86 L218 86 L194 42 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 5)}/>
  <defs><clipPath id="r"><path d="${CAR_BODY}"/></clipPath></defs>
  <path d="${CAR_BODY}" fill="${body}"/>
  <g clip-path="url(#r)"><rect x="0" y="126" width="290" height="40" fill="${tone}"/></g>
  <rect x="104" y="96" width="120" height="10" rx="5" fill="${lighter(body, 0.45)}" opacity="0.85"/>
  <path d="${CAR_BODY}" fill="none" ${ownLine(body, 6)}/>
  <rect x="20" y="100" width="22" height="16" rx="7" fill="${P.sunGlow}" ${ownLine(P.sun, 4)}/>
  <rect x="150" y="108" width="20" height="7" rx="3.5" fill="${tone}"/>
  <circle cx="74" cy="156" r="28" fill="${TYRE}"/><circle cx="74" cy="156" r="11" fill="${P.asphalt}"/>
  <circle cx="210" cy="156" r="28" fill="${TYRE}"/><circle cx="210" cy="156" r="11" fill="${P.asphalt}"/>`;
}

const CROWN = 'M60 30 Q60 14 76 14 L164 14 Q180 14 180 30 L180 142 L60 142 Z';

function hat(): string {
  const tone = darker(P.slate, 0.12);
  return `
  <defs><clipPath id="h"><path d="${CROWN}"/></clipPath></defs>
  <path d="${CROWN}" fill="${P.slate}"/>
  <g clip-path="url(#h)">
    <rect x="50" y="96" width="140" height="30" fill="${P.yellow}"/>
    <rect x="150" y="0" width="40" height="150" fill="${tone}"/>
  </g>
  <rect x="76" y="26" width="16" height="60" rx="8" fill="${lighter(P.slate, 0.35)}" opacity="0.8"/>
  <path d="${CROWN}" fill="none" ${ownLine(P.slate, 6)}/>
  <ellipse cx="120" cy="146" rx="110" ry="17" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
  <ellipse cx="112" cy="142" rx="72" ry="5" fill="${lighter(P.slate, 0.3)}" opacity="0.7"/>`;
}

const BANANA = 'M42 32 Q46 148 152 152 Q222 152 242 88 Q206 118 152 116 Q82 112 62 28 Z';

function banana(): string {
  return `
  <path d="M40 36 L26 18 Q22 8 34 10 L60 30 Z" fill="${P.trunk}" ${ownLine(P.trunk, 5)}/>
  <defs><clipPath id="b"><path d="${BANANA}"/></clipPath></defs>
  <path d="${BANANA}" fill="${P.yellow}"/>
  <g clip-path="url(#b)">
    <path d="M30 40 Q50 166 160 166 Q230 160 250 90 L250 180 L20 180 Z" fill="${darker(P.yellow, 0.08)}" transform="translate(0 -10)"/>
    <path d="M58 40 Q82 104 150 112 Q190 114 230 96" fill="none" stroke="${lighter(P.yellow, 0.5)}" stroke-width="10" stroke-linecap="round" opacity="0.85"/>
  </g>
  <path d="${BANANA}" fill="none" ${ownLine(P.yellow, 6)}/>
  <circle cx="240" cy="90" r="7" fill="${P.trunk}"/>`;
}

function baby(): string {
  const suit = P.blue;
  const skinLine = darker(SKIN, 0.22);
  const line = `stroke="${skinLine}" stroke-width="5" stroke-linejoin="round"`;
  return `
  <ellipse cx="66" cy="232" rx="30" ry="14" fill="${SKIN}" ${line}/>
  <ellipse cx="144" cy="232" rx="30" ry="14" fill="${SKIN}" ${line}/>
  <defs><clipPath id="u"><ellipse cx="105" cy="194" rx="72" ry="48"/></clipPath></defs>
  <ellipse cx="105" cy="194" rx="72" ry="48" fill="${suit}"/>
  <g clip-path="url(#u)">
    <ellipse cx="105" cy="214" rx="44" ry="30" fill="${P.blueLight}"/>
    <rect x="96" y="150" width="18" height="44" rx="9" fill="${lighter(suit, 0.3)}"/>
  </g>
  <ellipse cx="105" cy="194" rx="72" ry="48" fill="none" ${ownLine(suit, 6)}/>
  <circle cx="38" cy="180" r="19" fill="${SKIN}" ${line}/>
  <circle cx="172" cy="180" r="19" fill="${SKIN}" ${line}/>
  <circle cx="32" cy="96" r="14" fill="${SKIN}" ${line}/>
  <circle cx="178" cy="96" r="14" fill="${SKIN}" ${line}/>
  <circle cx="105" cy="92" r="74" fill="${SKIN}"/>
  <path d="M64 34 Q92 14 130 20 Q118 30 104 30 Q86 30 64 34 Z" fill="${P.trunk}" opacity="0.35"/>
  <circle cx="105" cy="92" r="74" fill="none" ${line}/>
  <path d="M100 20 Q94 2 114 4 Q122 6 120 14" fill="none" stroke="${P.trunk}" stroke-width="8" stroke-linecap="round"/>
  ${eye(76, 90, 1.15)}${eye(134, 90, 1.15)}
  ${blush(58, 116, 13, 8)}${blush(152, 116, 13, 8)}
  <ellipse cx="105" cy="128" rx="25" ry="14" fill="${P.sage}" ${ownLine(P.sage, 5)}/>
  <circle cx="105" cy="128" r="9" fill="${P.cream}" ${ownLine(P.sage, 4)}/>`;
}

function duck(): string {
  const tone = darker(P.yellow, 0.1);
  return `
  <path d="M196 122 Q222 100 218 132 Q214 150 196 152 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
  <defs><clipPath id="d"><ellipse cx="124" cy="150" rx="90" ry="52"/></clipPath></defs>
  <ellipse cx="124" cy="150" rx="90" ry="52" fill="${P.yellow}"/>
  <g clip-path="url(#d)"><ellipse cx="124" cy="206" rx="100" ry="34" fill="${tone}"/></g>
  <ellipse cx="124" cy="150" rx="90" ry="52" fill="none" ${ownLine(P.yellow, 6)}/>
  <path d="M106 138 Q140 128 172 140 Q162 172 128 168 Q108 164 106 138 Z" fill="${tone}" ${ownLine(P.yellow, 5)}/>
  <circle cx="86" cy="82" r="52" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
  <ellipse cx="74" cy="52" rx="22" ry="10" fill="${lighter(P.yellow, 0.5)}" opacity="0.8"/>
  <path d="M40 86 Q12 80 12 96 Q14 112 42 106 Z" fill="${BEAK}" ${ownLine(BEAK, 5)}/>
  ${eye(78, 76, 1.2)}
  ${blush(98, 100, 10, 6)}`;
}

/** The root of the wing (where it attaches) is at (12, 96): the effects anchor it there. */
const wing = `
  <path d="M12 96 Q14 26 138 12 Q118 34 132 44 Q100 54 114 70 Q82 74 92 92 Q50 92 12 96 Z" fill="#fff" stroke="${WHITE_LINE}" stroke-width="6" stroke-linejoin="round"/>
  <path d="M30 86 Q46 62 74 58 Q60 74 64 86 Z" fill="${P.cloudShade}"/>
  <path d="M52 64 Q74 40 108 30" fill="none" stroke="${P.cloudShade}" stroke-width="8" stroke-linecap="round"/>`;

/** A leg with a sneaker. Its hip is at (30, 6): the effects hang it from there. */
const leg = `
  <rect x="22" y="2" width="16" height="84" rx="8" fill="${P.slate}" ${ownLine(P.slate, 4)}/>
  <path d="M14 98 Q12 80 34 78 Q58 78 64 92 Q66 104 54 104 L22 104 Q14 104 14 98 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
  <rect x="22" y="96" width="34" height="6" rx="3" fill="${P.cream}"/>`;

const moon = `
  <path d="M150 16 A104 104 0 1 0 226 186 A84 84 0 1 1 150 16 Z" fill="${P.moon}" ${ownLine(P.moon, 7)}/>
  <circle cx="62" cy="150" r="13" fill="${darker(P.moon, 0.07)}"/><circle cx="104" cy="200" r="10" fill="${darker(P.moon, 0.07)}"/>
  <circle cx="58" cy="96" r="8" fill="${darker(P.moon, 0.07)}"/>
  ${curve('M82 104 Q94 116 106 104', P.eye, 7)}
  ${blush(90, 132, 12, 7)}
  <path d="M96 150 Q112 166 128 150 Q112 156 96 150 Z" fill="${P.mouth}" ${ownLine(P.mouth, 4)}/>`;

function ladder(): string {
  let rungs = '';
  for (let y = 60; y < 700; y += 80) rungs += `<rect x="30" y="${y}" width="100" height="18" rx="9" fill="${P.woodDark}"/>`;
  const rail = (x: number): string =>
    `<rect x="${x}" y="8" width="28" height="704" rx="14" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
     <rect x="${x + 8}" y="20" width="7" height="680" rx="3.5" fill="${lighter(P.wood, 0.35)}" opacity="0.8"/>`;
  return `${rungs}${rail(10)}${rail(122)}`;
}

const gust = `
  ${curve('M10 40 L150 40 Q190 40 186 14 Q180 -2 160 10', P.blue, 14)}
  ${curve('M10 40 L150 40 Q190 40 186 14 Q180 -2 160 10', P.blueLight, 7)}
  ${curve('M30 74 L120 74 Q160 74 156 98 Q150 110 132 100', P.blue, 12)}
  ${curve('M30 74 L120 74 Q160 74 156 98 Q150 110 132 100', P.blueLight, 6)}`;

const confettiBit = (x: number, y: number, color: string, angle: number): string =>
  `<rect x="${x - 13}" y="${y - 7}" width="26" height="14" rx="5" fill="${color}" transform="rotate(${angle} ${x} ${y})"/>`;

/** Door icon: a fish with a hat and wings, surrounded by confetti. */
const icon = `
  <circle cx="150" cy="150" r="140" fill="${P.blueLight}" ${ownLine(P.blueLight, 6)}/>
  <ellipse cx="150" cy="248" rx="96" ry="12" fill="${P.shadow}" opacity="0.16"/>
  <g transform="translate(40 116) scale(0.85)">
    <g transform="translate(150 -62) scale(-1 1) rotate(-8)">${wing}</g>
    <g transform="translate(112 -62) rotate(-8)">${wing}</g>
    ${fish()}
    <g transform="translate(4 -34) rotate(-16 54 66) scale(0.45)">${hat()}</g>
  </g>
  ${confettiBit(56, 78, P.yellow, -25)}${confettiBit(244, 72, P.lilac, 30)}
  ${confettiBit(250, 226, P.sage, -40)}${confettiBit(52, 222, P.blue, 20)}
  <circle cx="150" cy="40" r="8" fill="${P.star}"/>`;

const d = (width: number, height: number, body: string): Sheet[string] => ({ width, height, body });

export const NONSENSE_SHEET: Sheet = {
  'thing-fish': d(260, 170, fish()),
  'thing-shoe': d(250, 160, shoe()),
  'thing-cake': d(240, 250, cake(true)),
  'thing-cake-out': d(240, 250, cake(false)),
  'thing-ball': d(200, 200, ball()),
  'thing-cloud': d(280, 192, cloudShape(P.cloud, WHITE_LINE, 'happy')),
  'thing-car': d(280, 190, car()),
  'thing-hat': d(240, 170, hat()),
  'thing-banana': d(250, 170, banana()),
  'thing-baby': d(210, 250, baby()),
  'thing-duck': d(220, 210, duck()),
  'gray-cloud': d(280, 192, cloudShape('#b9c2d2', darker('#b9c2d2', 0.22), 'grumpy')),
  wing: d(150, 110, wing),
  leg: d(70, 110, leg),
  confetti: d(28, 16, `<rect x="0" y="0" width="28" height="16" rx="5" fill="#fff"/>`),
  drop: d(
    32,
    46,
    `<path d="M16 4 Q29 24 28 32 Q26 42 16 42 Q6 42 4 32 Q3 24 16 4 Z" fill="${P.blue}" ${ownLine(P.blue, 3)}/><ellipse cx="11" cy="30" rx="3" ry="5" fill="${P.blueLight}"/>`,
  ),
  moon: d(240, 240, moon),
  ladder: d(160, 720, ladder()),
  gust: d(200, 110, gust),
  'icon-nonsense': d(300, 300, icon),
};
