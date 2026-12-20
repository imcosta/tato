// Drawings of the "Tato flies" door (D-50): what stands below the gaps (trees,
// a lighthouse, tall sunflowers, rock pillars with grass, banks of cloud) and
// above them (rain clouds, kites, vines, clouds), the things that cross (a
// plump bird, a hot-air balloon), stars and fish to collect, the checkpoint
// ring, the three goals (a rainbow arch, a cloud castle, a rooftop with a
// flag), a hint of a hand and the door icon.
//
// Painted look (docs/style.md): chunky shapes, a border in each shape's
// own darker tone, soft pastel colour. The hero red belongs to Tato alone
// (and to the icon, where he is): nothing else here is red or orange.
//
// Columns come in two pieces so that any gap height can be built: a CAP (what
// stands at the edge of the gap) and a SHAFT that is repeated as far as needed.
// Their sizes are the ones COLUMNS says in src/content/fly.ts.
//
// The ground, the hills and the sky are too wide for an SVG: they are painted
// once with the 2D canvas and the scene turns them into textures.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { star } from './cat';
import { seeded } from './paint';
import type { Sheet } from './svg';

type Circle = [x: number, y: number, r: number];

/** The union of some circles with a border in `line`: all the borders first, then all the fills over them. */
function blob(circles: Circle[], fill: string, line: string, width = 10): string {
  const border = circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${line}" stroke="${line}" stroke-width="${width}"/>`).join('');
  const body = circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');
  return border + body;
}

const circles = (list: Circle[], fill: string, extra = ''): string => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`).join('');

// Cloud tones: white with a bluish shade and a bluish border, so it reads on the pale sky.
const CLOUD = P.cloud;
const CLOUD_SHADE = '#dfe9f2';
const CLOUD_LINE = '#bccfe0';
const STORM = '#b9c4d8';
const STORM_SHADE = '#9eabc4';
const STORM_LINE = '#7f8eab';

// --- Below the gaps -------------------------------------------------------------------------------

function treeTop(): string {
  const canopy: Circle[] = [[190, 132, 118], [104, 170, 88], [276, 170, 88], [150, 208, 82], [232, 208, 82]];
  return `<rect x="142" y="220" width="96" height="100" fill="${P.trunk}"/>
    <rect x="142" y="220" width="22" height="100" fill="${lighter(P.trunk, 0.2)}" opacity="0.8"/>
    ${blob(canopy, P.leaf, darker(P.leaf, 0.28))}
    ${circles([[116, 190, 78], [264, 196, 80], [190, 226, 70]], darker(P.leaf, 0.12), ' opacity="0.55"')}
    ${circles([[150, 86, 54], [96, 150, 40], [236, 100, 36]], P.leafLight, ' opacity="0.85"')}
    ${circles([[206, 150, 13], [124, 196, 12], [262, 176, 12], [176, 224, 11], [86, 160, 10]], P.lilac)}
    ${circles([[206, 150, 5], [124, 196, 5], [262, 176, 5], [176, 224, 4], [86, 160, 4]], P.cream)}`;
}

function trunkTile(): string {
  return `<rect x="0" y="0" width="96" height="160" fill="${P.trunk}"/>
    <rect x="0" y="0" width="24" height="160" fill="${lighter(P.trunk, 0.22)}" opacity="0.8"/>
    <rect x="70" y="0" width="26" height="160" fill="${darker(P.trunk, 0.18)}" opacity="0.7"/>
    <rect x="38" y="20" width="12" height="46" rx="6" fill="${darker(P.trunk, 0.22)}" opacity="0.6"/>
    <rect x="52" y="96" width="12" height="40" rx="6" fill="${darker(P.trunk, 0.22)}" opacity="0.6"/>`;
}

function lighthouseTop(): string {
  const roof = P.blue;
  const tower = P.cream;
  return `<path d="M54 186 L186 186 L206 300 L34 300 Z" fill="${tower}" ${ownLine(tower, 6)}/>
    <path d="M44 240 L196 240 L202 282 L38 282 Z" fill="${P.blue}"/>
    <rect x="34" y="282" width="172" height="18" fill="${tower}"/>
    <rect x="30" y="160" width="180" height="30" rx="15" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <rect x="36" y="166" width="168" height="8" rx="4" fill="${lighter(P.slate, 0.35)}" opacity="0.8"/>
    <rect x="72" y="94" width="96" height="72" rx="16" fill="${P.sun}" ${ownLine(P.sun, 6)}/>
    <circle cx="120" cy="130" r="18" fill="${P.sunGlow}"/>
    <rect x="114" y="94" width="12" height="72" fill="${darker(P.sun, 0.2)}"/>
    <path d="M120 6 C150 36 186 70 196 100 L44 100 C54 70 90 36 120 6 Z" fill="${roof}" ${ownLine(roof, 6)}/>
    <path d="M110 24 C100 48 80 72 66 90" fill="none" stroke="${lighter(roof, 0.4)}" stroke-width="9" stroke-linecap="round" opacity="0.8"/>
    <circle cx="120" cy="12" r="11" fill="${P.sun}" ${ownLine(P.sun, 4)}/>`;
}

function lighthouseTile(): string {
  return `<rect x="0" y="0" width="172" height="200" fill="${P.cream}"/>
    <rect x="0" y="100" width="172" height="100" fill="${P.blue}"/>
    <rect x="0" y="0" width="30" height="200" fill="#ffffff" opacity="0.28"/>
    <rect x="136" y="0" width="36" height="200" fill="${darker(P.blue, 0.3)}" opacity="0.18"/>
    <rect x="36" y="126" width="46" height="50" rx="18" fill="${P.sunGlow}" opacity="0.9"/>`;
}

function sunflowerTop(): string {
  const petals = Array.from({ length: 14 }, (_, i) => {
    const a = (i * 360) / 14;
    return `<ellipse cx="160" cy="62" rx="26" ry="54" transform="rotate(${a} 160 160)" fill="${i % 2 === 0 ? P.yellow : lighter(P.yellow, 0.18)}" ${ownLine(P.yellow, 5)}/>`;
  }).join('');
  return `<rect x="132" y="240" width="56" height="80" fill="${P.leaf}"/>
    <ellipse cx="78" cy="276" rx="62" ry="26" transform="rotate(-24 78 276)" fill="${P.leaf}" ${ownLine(P.leaf, 5)}/>
    <ellipse cx="244" cy="280" rx="62" ry="26" transform="rotate(24 244 280)" fill="${P.leaf}" ${ownLine(P.leaf, 5)}/>
    ${petals}
    <circle cx="160" cy="160" r="72" fill="${darker(P.trunk, 0.35)}" ${ownLine(darker(P.trunk, 0.35), 6)}/>
    <circle cx="160" cy="160" r="52" fill="${darker(P.trunk, 0.15)}"/>
    ${circles([[136, 142, 7], [168, 130, 7], [190, 160, 7], [148, 176, 7], [174, 190, 7], [128, 168, 6], [160, 160, 7]], lighter(P.trunk, 0.2))}
    <ellipse cx="120" cy="120" rx="22" ry="12" transform="rotate(-36 120 120)" fill="#ffffff" opacity="0.4"/>`;
}

function stemTile(): string {
  return `<rect x="0" y="0" width="56" height="160" fill="${P.leaf}"/>
    <rect x="0" y="0" width="14" height="160" fill="${P.leafLight}" opacity="0.8"/>
    <rect x="40" y="0" width="16" height="160" fill="${darker(P.leaf, 0.2)}" opacity="0.6"/>
    <rect x="22" y="46" width="12" height="30" rx="6" fill="${darker(P.leaf, 0.2)}" opacity="0.5"/>`;
}

function hillTop(): string {
  const grass = P.grass;
  const dome = 'M8 150 C8 60 100 10 210 10 C320 10 412 60 412 150 C412 190 380 212 340 212 L80 212 C40 212 8 190 8 150 Z';
  return `<defs><clipPath id="hl"><path d="${dome}"/></clipPath></defs>
    <path d="${dome}" fill="${grass}"/>
    <g clip-path="url(#hl)">
      <ellipse cx="240" cy="240" rx="260" ry="86" fill="${P.grassShade}" opacity="0.55"/>
      <ellipse cx="150" cy="50" rx="110" ry="24" fill="${lighter(grass, 0.4)}" opacity="0.8"/>
    </g>
    ${circles([[90, 120, 11], [150, 160, 10], [290, 110, 11], [330, 150, 10], [220, 90, 9], [260, 168, 9]], P.yellow)}
    ${circles([[90, 120, 4], [150, 160, 4], [290, 110, 4], [330, 150, 4], [220, 90, 3], [260, 168, 3]], P.cream)}
    <path d="${dome}" fill="none" ${ownLine(grass, 6)}/>`;
}

function hillTile(): string {
  const rock = '#dcc3a6';
  return `<rect x="0" y="0" width="340" height="160" fill="${rock}"/>
    <rect x="0" y="40" width="340" height="16" fill="${darker(rock, 0.12)}" opacity="0.6"/>
    <rect x="0" y="116" width="340" height="12" fill="${darker(rock, 0.12)}" opacity="0.5"/>
    <rect x="0" y="0" width="52" height="160" fill="${lighter(rock, 0.4)}" opacity="0.5"/>
    <rect x="290" y="0" width="50" height="160" fill="${darker(rock, 0.3)}" opacity="0.28"/>
    <rect x="120" y="68" width="64" height="18" rx="9" fill="${darker(rock, 0.15)}" opacity="0.5"/>`;
}

/** A bank of cloud, standing from below: bumps on top, a body that goes on as the shaft. */
function cloudBankTop(): string {
  const bumps: Circle[] = [[100, 124, 62], [200, 90, 84], [300, 124, 64], [60, 176, 46], [340, 176, 46], [150, 160, 66], [250, 160, 66]];
  return `${blob(bumps, CLOUD, CLOUD_LINE, 12)}
    <rect x="56" y="150" width="288" height="80" fill="${CLOUD}"/>
    ${side(56, 200, 230, CLOUD_LINE)}${side(344, 200, 230, CLOUD_LINE)}
    ${circles([[130, 190, 40], [270, 196, 44]], CLOUD_SHADE, ' opacity="0.8"')}
    ${circles([[170, 70, 30]], CLOUD_SHADE, ' opacity="0.6"')}`;
}

/** The side of a cloud's body: a straight edge with a line of its own tone. */
function side(x: number, y1: number, y2: number, line: string): string {
  return `<path d="M${x} ${y1} L${x} ${y2}" fill="none" stroke="${line}" stroke-width="12"/>`;
}

/** The body of a cloud, as wide as the cap: straight sides, soft patches inside. */
function massTile(fill: string, shade: string, line: string): string {
  return `<rect x="56" y="0" width="288" height="200" fill="${fill}"/>
    ${side(56, 0, 200, line)}${side(344, 0, 200, line)}
    ${circles([[130, 50, 44], [270, 150, 46], [200, 100, 40]], shade, ' opacity="0.45"')}`;
}

// --- Above the gaps -------------------------------------------------------------------------------

/** A cloud hanging from above: the edge of the gap is its underside, bumpy. */
function cloudBottom(fill: string, shade: string, line: string, extraBumps = false): string {
  const bumps: Circle[] = [[110, 120, 58], [200, 140, 68], [292, 116, 60], [62, 70, 44], [338, 70, 44], [150, 80, 70], [250, 76, 70]];
  const more: Circle[] = extraBumps ? [[160, 166, 38], [248, 168, 36]] : [];
  return `${blob([...bumps, ...more], fill, line, 12)}
    <rect x="56" y="0" width="288" height="100" fill="${fill}"/>
    ${side(56, 0, 30, line)}${side(344, 0, 30, line)}
    ${circles([[140, 50, 40], [270, 30, 40]], shade, ' opacity="0.7"')}
    ${circles([[230, 120, 30]], shade, ' opacity="0.5"')}`;
}

function kite(): string {
  const body = 'M120 8 L214 124 L120 252 L26 124 Z';
  return `<path d="M120 252 C150 290 90 320 124 354 C140 372 124 384 132 392" fill="none" stroke="${P.slateLine}" stroke-width="6" stroke-linecap="round"/>
    ${[[130, 304, P.yellow], [112, 340, P.teal], [132, 376, P.lilac]]
      .map(([x, y, c]) => `<path d="M${x} ${y} l-26 -16 l0 32 Z M${x} ${y} l26 -16 l0 32 Z" fill="${c}" ${ownLine(String(c), 4)}/>`)
      .join('')}
    <defs><clipPath id="k"><path d="${body}"/></clipPath></defs>
    <path d="${body}" fill="${P.blue}"/>
    <g clip-path="url(#k)">
      <path d="M120 8 L214 124 L120 124 Z" fill="${P.yellow}"/>
      <path d="M120 124 L214 124 L120 252 Z" fill="${P.lilac}"/>
      <path d="M26 124 L120 124 L120 252 Z" fill="${P.teal}"/>
      <path d="M120 8 L26 124 L120 124 Z" fill="${P.cream}"/>
    </g>
    <path d="M120 8 L120 252 M26 124 L214 124" fill="none" stroke="${P.slateLine}" stroke-width="5" stroke-linecap="round" opacity="0.6"/>
    <path d="${body}" fill="none" ${ownLine(P.blue, 7)}/>`;
}

function vineBulb(): string {
  const pod = 'M110 82 C168 82 188 150 168 206 C152 248 128 258 110 258 C92 258 68 248 52 206 C32 150 52 82 110 82 Z';
  return `<rect x="96" y="0" width="28" height="100" fill="${P.leaf}"/>
    <ellipse cx="50" cy="150" rx="46" ry="22" transform="rotate(-38 50 150)" fill="${P.leafLight}" ${ownLine(P.leafLight, 5)}/>
    <ellipse cx="170" cy="150" rx="46" ry="22" transform="rotate(38 170 150)" fill="${P.leafLight}" ${ownLine(P.leafLight, 5)}/>
    <path d="${pod}" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <path d="M110 92 C138 130 140 200 110 252 C80 200 82 130 110 92 Z" fill="${darker(P.sage, 0.12)}" opacity="0.55"/>
    <ellipse cx="76" cy="146" rx="13" ry="34" transform="rotate(14 76 146)" fill="#ffffff" opacity="0.4"/>
    ${circles([[110, 226, 12], [90, 200, 8], [132, 202, 8]], P.lilac)}`;
}

function vineTile(): string {
  const line = darker(P.leaf, 0.3);
  return `<path d="M42 0 C62 33 62 67 42 100 C22 133 22 167 42 200" fill="none" stroke="${line}" stroke-width="26" stroke-linecap="butt"/>
    <path d="M42 0 C62 33 62 67 42 100 C22 133 22 167 42 200" fill="none" stroke="${P.leaf}" stroke-width="18" stroke-linecap="butt"/>
    <ellipse cx="68" cy="52" rx="20" ry="9" transform="rotate(-24 68 52)" fill="${P.leafLight}" ${ownLine(P.leafLight, 4)}/>
    <ellipse cx="16" cy="152" rx="20" ry="9" transform="rotate(-24 16 152)" fill="${P.leafLight}" ${ownLine(P.leafLight, 4)}/>`;
}

function stringTile(): string {
  return `<path d="M10 0 L10 200" fill="none" stroke="${lighter(P.slateLine, 0.5)}" stroke-width="9"/>
    <path d="M10 0 L10 200" fill="none" stroke="${P.slateLine}" stroke-width="4"/>`;
}

// --- Things that cross ---------------------------------------------------------------------------------

/** A plump bird facing left, its wings up (`up`) or down. */
function bird(up: boolean): string {
  const back = darker(P.slate, 0.12);
  const wing = up
    ? `<path d="M138 80 C170 20 216 18 226 40 C206 54 188 80 166 106 Z" fill="${back}" ${ownLine(back, 6)}/>`
    : `<path d="M138 100 C176 118 214 148 218 176 C190 176 160 150 124 126 Z" fill="${back}" ${ownLine(back, 6)}/>`;
  return `<path d="M178 92 L236 64 L226 96 L238 126 L176 112 Z" fill="${back}" ${ownLine(back, 5)}/>
    <ellipse cx="124" cy="104" rx="72" ry="58" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <ellipse cx="108" cy="128" rx="46" ry="30" fill="${P.cream}"/>
    <circle cx="82" cy="78" r="42" fill="${P.slate}" ${ownLine(P.slate, 6)}/>
    <circle cx="106" cy="94" r="24" fill="${P.slate}"/>
    <path d="M44 84 L8 98 L44 108 Z" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>
    <ellipse cx="66" cy="70" rx="7" ry="9" fill="${P.eye}"/>
    <circle cx="63" cy="66" r="3" fill="#ffffff"/>
    <ellipse cx="72" cy="96" rx="11" ry="7" fill="${P.blush}" opacity="0.6"/>
    ${wing}`;
}

/** A party balloon with its string: something in the way that a touch pops. */
function party(color: string): string {
  return `<path d="M75 168 C66 190 86 206 74 236" fill="none" stroke="${P.woodDark}" stroke-width="4" stroke-linecap="round"/>
    <path d="M64 158 L86 158 L80 172 L70 172 Z" fill="${darker(color, 0.15)}" ${ownLine(color, 4)}/>
    <ellipse cx="75" cy="82" rx="64" ry="78" fill="${color}" ${ownLine(color, 6)}/>
    <ellipse cx="96" cy="104" rx="40" ry="52" fill="${darker(color, 0.25)}" opacity="0.22"/>
    <ellipse cx="50" cy="52" rx="13" ry="26" transform="rotate(24 50 52)" fill="#ffffff" opacity="0.6"/>`;
}

function hotAir(): string {
  const env = 'M115 8 C176 8 218 54 218 112 C218 168 172 214 130 240 L100 240 C58 214 12 168 12 112 C12 54 54 8 115 8 Z';
  return `<defs><clipPath id="e"><path d="${env}"/></clipPath></defs>
    <path d="M96 238 L86 276 M134 238 L144 276 M115 240 L115 276" fill="none" stroke="${P.woodDark}" stroke-width="5" stroke-linecap="round"/>
    <rect x="68" y="272" width="94" height="52" rx="14" fill="${P.wood}" ${ownLine(P.wood, 6)}/>
    <rect x="76" y="282" width="78" height="10" rx="5" fill="${lighter(P.wood, 0.4)}" opacity="0.8"/>
    <path d="${env}" fill="${P.teal}"/>
    <g clip-path="url(#e)">
      <path d="M115 0 C60 60 60 180 100 250 L130 250 C170 180 170 60 115 0 Z" fill="${P.cream}"/>
      <path d="M115 0 C90 60 90 180 108 250 L122 250 C140 180 140 60 115 0 Z" fill="${P.yellow}"/>
      <ellipse cx="170" cy="170" rx="70" ry="100" fill="${darker(P.teal, 0.3)}" opacity="0.25"/>
    </g>
    <ellipse cx="66" cy="70" rx="16" ry="34" transform="rotate(26 66 70)" fill="#ffffff" opacity="0.5"/>
    <path d="${env}" fill="none" ${ownLine(P.teal, 6)}/>`;
}

// --- Things to collect, the checkpoint and the goals -----------------------------------------------------------------

function ring(lit: boolean): string {
  const fill = lit ? P.sunGlow : CLOUD;
  const shade = lit ? lighter(P.yellow, 0.2) : CLOUD_SHADE;
  const line = lit ? P.yellow : CLOUD_LINE;
  const puffs: Circle[] = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    return [110 + Math.cos(a) * 64, 360 + Math.sin(a) * 322, 30 + (i % 3) * 4] as Circle;
  });
  return `${lit ? `<ellipse cx="110" cy="360" rx="104" ry="352" fill="${P.sunGlow}" opacity="0.5"/>` : ''}
    ${blob(puffs, shade, line, 8)}
    ${circles(puffs.map(([x, y, r]) => [x, y - 5, r - 4] as Circle), fill)}`;
}

/** A pointing hand with little rings: where to tap. */
function hand(): string {
  const skin = P.belly;
  const line = P.bellyLine;
  return `<circle cx="80" cy="70" r="46" fill="none" stroke="${P.skyTop}" stroke-width="8" opacity="0.8"/>
    <circle cx="80" cy="70" r="24" fill="none" stroke="${P.skyTop}" stroke-width="8" opacity="0.8"/>
    <ellipse cx="108" cy="188" rx="46" ry="8" fill="${P.shadow}" opacity="0.16"/>
    <path d="M62 72 C62 56 98 56 98 72 L98 118 L128 120 C148 122 154 140 150 158 C146 180 128 188 108 188 L82 188 C58 188 48 172 40 150 C38 138 52 132 62 142 Z" fill="${skin}" ${ownLine(skin, 6)}/>
    <path d="M62 72 C62 56 98 56 98 72 L98 120" fill="none" stroke="${line}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>
    <path d="M104 134 L130 136 M104 152 L132 154" fill="none" stroke="${line}" stroke-width="5" stroke-linecap="round" opacity="0.6"/>`;
}

function goalRainbow(): string {
  // Bands pastel and far from red: lilac, blue, teal, sage, yellow.
  const bands = [P.lilac, P.blue, P.teal, P.sage, P.yellow];
  const arch = bands
    .map((c, i) => {
      const r = 340 - i * 30;
      return `<path d="M${380 - r} 560 L${380 - r} 380 A${r} ${r} 0 0 1 ${380 + r} 380 L${380 + r} 560" fill="none" stroke="${c}" stroke-width="31"/>`;
    })
    .join('');
  const outer = 340 + 15;
  const inner = 340 - 4 * 30 - 15;
  return `<path d="M${380 - outer} 560 L${380 - outer} 380 A${outer} ${outer} 0 0 1 ${380 + outer} 380 L${380 + outer} 560 L${380 + inner} 560 L${380 + inner} 380 A${inner} ${inner} 0 0 0 ${380 - inner} 380 L${380 - inner} 560 Z" fill="none" stroke="#ffffff" stroke-width="10" opacity="0.5"/>
    ${arch}
    ${blob([[70, 570, 62], [150, 590, 56], [60, 616, 40]], CLOUD, CLOUD_LINE, 8)}
    ${blob([[690, 570, 62], [610, 590, 56], [700, 616, 40]], CLOUD, CLOUD_LINE, 8)}
    ${circles([[120, 560, 30], [640, 560, 30]], '#ffffff', ' opacity="0.9"')}`;
}

function goalCastle(): string {
  const wall = P.cream;
  const tower = (x: number, w: number, top: number, roof: string): string =>
    `<rect x="${x}" y="${top}" width="${w}" height="${560 - top}" rx="10" fill="${wall}" ${ownLine(wall, 6)}/>
     <rect x="${x + w - 22}" y="${top + 8}" width="14" height="${560 - top - 16}" fill="${darker(wall, 0.12)}" opacity="0.4"/>
     <path d="M${x - 14} ${top + 6} L${x + w / 2} ${top - 110} L${x + w + 14} ${top + 6} Z" fill="${roof}" ${ownLine(roof, 6)}/>
     <rect x="${x + w / 2 - 12}" y="${top + 40}" width="24" height="42" rx="12" fill="${P.blue}" ${ownLine(P.blue, 4)}/>`;
  return `${blob([[320, 640, 120], [180, 640, 90], [470, 646, 96], [90, 660, 56], [550, 664, 56], [320, 680, 80]], CLOUD_SHADE, CLOUD_LINE, 10)}
    ${blob([[320, 626, 118], [180, 628, 88], [470, 632, 94], [90, 648, 54], [550, 652, 54]], CLOUD, CLOUD, 0)}
    ${tower(60, 96, 300, P.lilac)}
    ${tower(484, 96, 330, P.teal)}
    <rect x="170" y="290" width="300" height="290" rx="14" fill="${wall}" ${ownLine(wall, 6)}/>
    <rect x="440" y="300" width="20" height="270" fill="${darker(wall, 0.12)}" opacity="0.4"/>
    <path d="M176 290 h26 v-30 h28 v30 h28 v-30 h28 v30 h28 v-30 h28 v30 h28 v-30 h28 v30 h24" fill="none" stroke="${wall}" stroke-width="6"/>
    <path d="M270 580 L270 470 C270 430 370 430 370 470 L370 580 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <rect x="200" y="350" width="34" height="56" rx="17" fill="${P.blue}" ${ownLine(P.blue, 4)}/>
    <rect x="406" y="350" width="34" height="56" rx="17" fill="${P.blue}" ${ownLine(P.blue, 4)}/>
    <rect x="262" y="140" width="116" height="440" rx="12" fill="${wall}" ${ownLine(wall, 6)}/>
    <rect x="352" y="150" width="18" height="420" fill="${darker(wall, 0.12)}" opacity="0.4"/>
    <path d="M246 150 L320 36 L394 150 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
    <rect x="304" y="190" width="32" height="56" rx="16" fill="${P.blue}" ${ownLine(P.blue, 4)}/>
    <path d="M320 36 L320 -2" fill="none" stroke="${P.slateLine}" stroke-width="7" stroke-linecap="round"/>
    <path d="M322 0 L388 18 L322 40 Z" fill="${P.sun}" ${ownLine(P.sun, 4)}/>`;
}

function goalRooftop(): string {
  const wall = P.cream;
  const roof = P.slate;
  return `<ellipse cx="350" cy="618" rx="300" ry="20" fill="${P.shadow}" opacity="0.18"/>
    <rect x="90" y="360" width="520" height="260" rx="14" fill="${wall}" ${ownLine(wall, 6)}/>
    <rect x="540" y="370" width="60" height="250" fill="${darker(wall, 0.12)}" opacity="0.4"/>
    <rect x="156" y="430" width="120" height="110" rx="20" fill="${P.blue}" ${ownLine(P.blue, 5)}/>
    <rect x="166" y="440" width="48" height="90" rx="12" fill="${P.blueLight}" opacity="0.7"/>
    <path d="M426 620 L426 480 C426 440 520 440 520 480 L520 620 Z" fill="${P.lilac}" ${ownLine(P.lilac, 6)}/>
    <rect x="468" y="190" width="68" height="120" rx="12" fill="${P.sage}" ${ownLine(P.sage, 6)}/>
    <rect x="456" y="176" width="92" height="30" rx="14" fill="${darker(P.sage, 0.12)}" ${ownLine(P.sage, 6)}/>
    <path d="M60 372 L350 120 L640 372 Z" fill="${roof}" ${ownLine(roof, 7)}/>
    <path d="M350 120 L640 372 L560 372 L350 192 Z" fill="${darker(roof, 0.18)}" opacity="0.35"/>
    <path d="M110 360 L346 156" fill="none" stroke="${lighter(roof, 0.4)}" stroke-width="12" stroke-linecap="round" opacity="0.7"/>
    <circle cx="350" cy="290" r="38" fill="${P.sunGlow}" ${ownLine(P.sun, 6)}/>
    <path d="M350 252 L350 328 M312 290 L388 290" fill="none" stroke="${P.sun}" stroke-width="7"/>
    <path d="M350 122 L350 -4" fill="none" stroke="${P.slateLine}" stroke-width="9" stroke-linecap="round"/>
    <path d="M354 -2 C396 -16 424 14 468 0 L468 62 C424 78 396 46 354 62 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
    <path d="M360 8 C396 -2 420 22 456 12" fill="none" stroke="${lighter(P.yellow, 0.5)}" stroke-width="8" stroke-linecap="round" opacity="0.8"/>`;
}

const SPARK_STAR = (r: number): string => star(r, r, r * 0.86, 0.52);

function iconFly(): string {
  // A cloud, the cat's head leaning forward with its red cape streaming behind, a star and wind.
  const fur = P.fur;
  return `<circle cx="150" cy="150" r="140" fill="${P.skyTop}" opacity="0.55"/>
    <circle cx="150" cy="150" r="118" fill="${P.skyHorizon}" opacity="0.8"/>
    ${blob([[70, 246, 38], [118, 232, 46], [176, 244, 40], [222, 250, 28]], CLOUD, CLOUD_LINE, 8)}
    <path d="M60 170 C20 140 8 100 10 70 C60 70 120 86 168 112 C150 150 110 170 60 170 Z" fill="${P.red}" ${ownLine(P.red, 6)}/>
    <path d="M40 150 C44 118 40 96 24 74" fill="none" stroke="${P.redLine}" stroke-width="6" stroke-linecap="round" opacity="0.5"/>
    <g transform="rotate(14 190 130)">
      <path d="M142 84 L152 40 Q156 28 166 36 L196 66 Z" fill="${fur}" ${ownLine(fur, 5)}/>
      <path d="M232 84 L226 40 Q222 28 212 36 L196 62 Z" fill="${fur}" ${ownLine(fur, 5)}/>
      <ellipse cx="190" cy="124" rx="68" ry="58" fill="${fur}" ${ownLine(fur, 6)}/>
      <ellipse cx="190" cy="148" rx="42" ry="28" fill="${P.belly}"/>
      <ellipse cx="168" cy="120" rx="8" ry="10" fill="${P.eye}"/>
      <circle cx="165" cy="116" r="3.4" fill="#ffffff"/>
      <ellipse cx="214" cy="120" rx="8" ry="10" fill="${P.eye}"/>
      <circle cx="211" cy="116" r="3.4" fill="#ffffff"/>
      <path d="M182 138 Q190 134 198 138 Q196 146 190 148 Q184 146 182 138 Z" fill="${P.nose}"/>
      <path d="M176 154 Q190 166 204 154" fill="none" stroke="${P.mouth}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <polygon points="${star(250, 70, 26, 0.5)}" fill="${P.star}" ${ownLine(P.star, 4)}/>
    <path d="M24 214 C60 200 92 222 124 206" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity="0.8"/>
    <path d="M214 214 C236 206 252 216 270 208" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.7"/>`;
}

// --- Tato flying ---------------------------------------------------------------------------------------------
// He flies like a superhero: lying forward, one paw stretched ahead, the legs and the tail trailing, the cape
// streaming behind, all seen in profile. The head is a separate drawing per face, put on by the scene.
// The body and the cape are separate drawings so the cape can flutter.

const stroke = (color: string, width: number): string => `stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const limb = (d: string, width: number): string =>
  `<path d="${d}" fill="none" ${stroke(P.furLine, width + 12)}/><path d="${d}" fill="none" ${stroke(P.fur, width)}/>`;
const HERO_BODY = 'M150 214 C150 160 222 134 312 137 C392 140 444 170 444 216 C444 262 384 286 302 286 C212 286 150 266 150 214 Z';
const HERO_TAIL = 'M176 196 C130 190 92 164 70 112';
const HERO_CAPE = 'M404 70 C300 34 170 48 24 22 Q50 66 20 104 Q54 146 26 196 C170 188 300 196 404 150 Z';

function heroBody(): string {
  return `
    <defs><clipPath id="hb"><path d="${HERO_BODY}"/></clipPath></defs>
    ${limb(HERO_TAIL, 36)}
    <path d="${HERO_TAIL}" fill="none" stroke="${P.furMark}" stroke-width="36" stroke-dasharray="0 52 14 34"/>
    <path d="M78 130 C74 122 72 116 70 112" fill="none" ${stroke(P.belly, 36)}/>
    ${limb('M206 250 L112 276', 42)}
    <ellipse cx="100" cy="279" rx="30" ry="23" fill="${P.belly}" ${stroke(P.bellyLine, 6)}/>
    ${limb('M196 226 L92 236', 42)}
    <ellipse cx="80" cy="237" rx="30" ry="23" fill="${P.belly}" ${stroke(P.bellyLine, 6)}/>
    <path d="${HERO_BODY}" fill="${P.fur}"/>
    <g clip-path="url(#hb)">
      <ellipse cx="306" cy="282" rx="130" ry="44" fill="${P.belly}"/>
      <path d="M214 132 Q224 158 212 180 M256 128 Q266 154 254 176" fill="none" ${stroke(P.furMark, 11)}/>
    </g>
    <path d="${HERO_BODY}" fill="none" ${stroke(P.furLine, 6)}/>
    <ellipse cx="372" cy="284" rx="34" ry="21" fill="${P.belly}" ${stroke(P.bellyLine, 6)}/>
    <path d="M362 150 Q388 216 360 282" fill="none" stroke="${P.redLine}" stroke-width="34" stroke-linecap="round"/>
    <path d="M360 150 Q385 216 358 282" fill="none" stroke="${P.red}" stroke-width="26" stroke-linecap="round"/>
    <polygon points="${star(378, 262, 27)}" fill="${P.star}" ${stroke(P.starLine, 5)}/>
    ${limb('M404 250 L604 238', 40)}
    <circle cx="616" cy="237" r="29" fill="${P.belly}" ${stroke(P.bellyLine, 6)}/>
    <path d="M622 222 L622 252 M634 228 L634 246" fill="none" ${stroke(P.bellyLine, 4)}/>`;
}

function heroCape(): string {
  return `
    <defs><clipPath id="hc"><path d="${HERO_CAPE}"/></clipPath></defs>
    <path d="${HERO_CAPE}" fill="${P.red}"/>
    <g clip-path="url(#hc)">
      <path d="M404 96 C290 70 160 86 30 74 L34 100 C160 110 290 100 404 122 Z" fill="${P.redLine}" opacity="0.4"/>
      <path d="M404 138 C300 172 170 166 30 170 L26 196 C170 190 300 196 404 152 Z" fill="${P.redLine}" opacity="0.4"/>
      <path d="M404 70 C300 34 170 48 24 22 L36 44 C170 66 300 56 404 88 Z" fill="${P.redLight}" opacity="0.7"/>
    </g>
    <path d="${HERO_CAPE}" fill="none" ${stroke(P.redLine, 7)}/>`;
}

// His head in profile, looking where he flies. One drawing per face.
const HERO_HEAD = 'M150 58 C215 58 262 100 262 150 C262 160 274 168 278 181 C283 201 262 214 238 215 C222 246 190 262 150 262 C88 262 44 222 44 160 C44 100 88 58 150 58 Z';
type HeroFace = 'awake' | 'talking' | 'happy' | 'surprised';

function heroHead(face: HeroFace): string {
  const eye =
    face === 'happy'
      ? `<path d="M186 152 Q205 128 224 152" fill="none" ${stroke(P.eye, 10)}/>`
      : face === 'surprised'
        ? `<ellipse cx="206" cy="142" rx="21" ry="27" fill="${P.eye}"/><circle cx="212" cy="131" r="8.5" fill="#fff"/><circle cx="199" cy="153" r="4" fill="#fff" opacity="0.85"/>`
        : `<ellipse cx="206" cy="146" rx="18" ry="24" fill="${P.eye}"/><circle cx="212" cy="136" r="8" fill="#fff"/><circle cx="200" cy="156" r="3.5" fill="#fff" opacity="0.85"/>`;
  const mouth =
    face === 'talking'
      ? `<path d="M262 194 Q262 226 238 222 Q226 206 240 196 Z" fill="${P.mouth}" ${stroke(P.mouth, 4)}/><ellipse cx="246" cy="213" rx="9" ry="6" fill="${P.tongue}"/>`
      : face === 'happy'
        ? `<path d="M266 192 Q256 222 226 208 Q246 206 266 192 Z" fill="${P.mouth}" ${stroke(P.mouth, 5)}/>`
        : face === 'surprised'
          ? `<ellipse cx="252" cy="206" rx="9" ry="11" fill="${P.mouth}"/>`
          : `<path d="M268 191 Q260 206 242 201" fill="none" ${stroke(P.furLine, 5)}/>`;
  return `
    <defs><clipPath id="hh"><path d="${HERO_HEAD}"/></clipPath></defs>
    <path d="M150 84 L174 22 Q182 8 196 20 L232 92 Z" fill="${P.furMark}" ${stroke(P.furLine, 6)}/>
    <path d="M70 118 L84 28 Q88 10 106 20 L176 72 Z" fill="${P.fur}" ${stroke(P.furLine, 6)}/>
    <path d="M94 100 L102 48 Q104 38 114 44 L150 74 Z" fill="${P.earInside}"/>
    <path d="${HERO_HEAD}" fill="${P.fur}"/>
    <g clip-path="url(#hh)">
      <ellipse cx="236" cy="206" rx="64" ry="46" fill="${P.belly}"/>
      <path d="M120 52 Q126 80 116 96 M156 50 Q164 78 154 94 M190 56 Q198 78 190 92" fill="none" ${stroke(P.furMark, 13)}/>
    </g>
    <path d="${HERO_HEAD}" fill="none" ${stroke(P.furLine, 6)}/>
    <ellipse cx="270" cy="179" rx="11" ry="8" fill="${P.nose}"/>
    <ellipse cx="192" cy="198" rx="20" ry="12" fill="${P.blush}" opacity="0.6"/>
    ${mouth}
    ${eye}
    <g ${stroke(P.furLight, 5)} fill="none"><path d="M226 198 L176 214"/><path d="M228 208 L184 232"/></g>`;
}

export const FLY_SHEET: Sheet = {
  'fly-hero-head-awake': { width: 300, height: 280, body: heroHead('awake') },
  'fly-hero-head-talking': { width: 300, height: 280, body: heroHead('talking') },
  'fly-hero-head-happy': { width: 300, height: 280, body: heroHead('happy') },
  'fly-hero-head-surprised': { width: 300, height: 280, body: heroHead('surprised') },
  // Tato flying: the body (the scene's Flyer puts the cape behind the head and the head on top).
  'fly-hero-body': { width: 660, height: 320, body: heroBody() },
  'fly-hero-cape': { width: 420, height: 220, body: heroCape() },
  'icon-fly': { width: 300, height: 300, body: iconFly() },

  // Below the gaps.
  'fly-tree-top': { width: 380, height: 320, body: treeTop() },
  'fly-trunk': { width: 96, height: 160, body: trunkTile() },
  'fly-lighthouse-top': { width: 240, height: 300, body: lighthouseTop() },
  'fly-lighthouse-body': { width: 172, height: 200, body: lighthouseTile() },
  'fly-sunflower-top': { width: 320, height: 320, body: sunflowerTop() },
  'fly-stem': { width: 56, height: 160, body: stemTile() },
  'fly-hill-top': { width: 420, height: 220, body: hillTop() },
  'fly-hill-body': { width: 340, height: 160, body: hillTile() },
  'fly-cloudbank-top': { width: 400, height: 230, body: cloudBankTop() },
  'fly-cloud-mass': { width: 400, height: 200, body: massTile(CLOUD, CLOUD_SHADE, CLOUD_LINE) },

  // Above the gaps.
  'fly-raincloud-bottom': { width: 400, height: 250, body: cloudBottom(STORM, STORM_SHADE, STORM_LINE, true) },
  'fly-storm-mass': { width: 400, height: 200, body: massTile(STORM, STORM_SHADE, STORM_LINE) },
  'fly-cloud-bottom': { width: 400, height: 230, body: cloudBottom(CLOUD, CLOUD_SHADE, CLOUD_LINE) },
  'fly-kite': { width: 240, height: 400, body: kite() },
  'fly-string': { width: 20, height: 200, body: stringTile() },
  'fly-vine-bulb': { width: 220, height: 260, body: vineBulb() },
  'fly-vine': { width: 84, height: 200, body: vineTile() },
  'fly-drop': {
    width: 28,
    height: 48,
    body: `<path d="M14 6 C26 22 26 34 14 42 C2 34 2 22 14 6 Z" fill="${P.blueLight}" ${ownLine(P.blueLight, 4)}/>`,
  },

  // Things that cross.
  'fly-bird-a': { width: 240, height: 180, body: bird(true) },
  'fly-bird-b': { width: 240, height: 180, body: bird(false) },
  'fly-hotair': { width: 230, height: 330, body: hotAir() },
  'fly-party-a': { width: 150, height: 240, body: party(P.blue) },
  'fly-party-b': { width: 150, height: 240, body: party(P.yellow) },
  'fly-party-c': { width: 150, height: 240, body: party(P.lilac) },

  // To collect, the ring of a checkpoint and the goals.
  'fly-star': {
    width: 96,
    height: 96,
    body: `<polygon points="${SPARK_STAR(48)}" fill="${P.star}" ${ownLine(P.star, 6)}/>
      <ellipse cx="36" cy="34" rx="11" ry="6" transform="rotate(-36 36 34)" fill="#ffffff" opacity="0.7"/>`,
  },
  'fly-fish': {
    width: 140,
    height: 96,
    body: `<path d="M18 48 L2 20 Q0 14 8 16 L40 34 Z M18 48 L2 76 Q0 82 8 80 L40 62 Z" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <ellipse cx="82" cy="48" rx="54" ry="36" fill="${P.teal}" ${ownLine(P.teal, 6)}/>
      <ellipse cx="86" cy="62" rx="36" ry="16" fill="${lighter(P.teal, 0.5)}"/>
      <path d="M70 14 C84 -2 104 6 108 22 L84 24 Z" fill="${P.yellow}" ${ownLine(P.yellow, 4)}/>
      <ellipse cx="108" cy="42" rx="7" ry="9" fill="${P.eye}"/>
      <circle cx="105" cy="38" r="3" fill="#ffffff"/>
      <path d="M126 56 Q120 62 114 58" fill="none" stroke="${P.mouth}" stroke-width="4" stroke-linecap="round"/>
      <path d="M58 30 C56 44 56 54 58 66 M70 28 C68 44 68 54 70 68" fill="none" stroke="${lighter(P.teal, 0.3)}" stroke-width="4" stroke-linecap="round" opacity="0.8"/>`,
  },
  'fly-ring': { width: 220, height: 720, body: ring(false) },
  'fly-ring-lit': { width: 220, height: 720, body: ring(true) },
  'fly-goal-rainbow': { width: 760, height: 640, body: goalRainbow() },
  'fly-goal-castle': { width: 640, height: 720, body: goalCastle() },
  'fly-goal-rooftop': { width: 700, height: 640, body: goalRooftop() },

  // Bits of the air.
  'fly-hand': { width: 170, height: 200, body: hand() },
  'fly-wind': {
    width: 240,
    height: 70,
    body: `<path d="M10 42 C60 10 120 62 170 32 C200 14 224 28 228 46" fill="none" stroke="#ffffff" stroke-width="12" stroke-linecap="round" opacity="0.8"/>
      <path d="M40 58 C80 40 120 66 150 52" fill="none" stroke="#ffffff" stroke-width="8" stroke-linecap="round" opacity="0.6"/>`,
  },
  'fly-puff': {
    width: 90,
    height: 70,
    body: `${blob([[28, 40, 20], [48, 30, 26], [66, 42, 18]], '#ffffff', CLOUD_LINE, 6)}`,
  },
  'fly-farcloud': {
    width: 520,
    height: 200,
    body: `${circles([[110, 130, 70], [220, 96, 92], [340, 124, 78], [430, 144, 50]], '#ffffff')}
      <rect x="60" y="130" width="420" height="64" rx="32" fill="#ffffff"/>`,
  },
};

// --- Painted with the 2D canvas ---------------------------------------------------------------------------------

/** Width of the strips of hills and ground: they repeat, so they are seamless at this width. */
export const STRIP_WIDTH = 1920;

export const SKY_COLORS = {
  day: { far: '#b3d1d9', near: '#9cc8c6', grass: [P.grass, '#8dbd7f'], shade: P.grassShade },
  dusk: { far: '#aaa6d2', near: '#938ec2', grass: ['#9cba9a', '#7da07e'], shade: '#6f9170' },
  mint: { far: '#a8d8c8', near: '#8ec8b6', grass: ['#a2d29a', '#82bf8a'], shade: '#6fae7c' },
} as const;
export type StripSky = keyof typeof SKY_COLORS;

/** Hills that repeat sideways: a few slow waves with whole numbers of turns across the strip. */
export function paintHillStrip(color: string, bottom: string, height: number, wave: number, seed: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = STRIP_WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const rnd = seeded(seed);
  const p1 = rnd() * Math.PI * 2;
  const p2 = rnd() * Math.PI * 2;
  const p3 = rnd() * Math.PI * 2;
  const edge = (x: number): number => wave * (0.55 + 0.4 * Math.sin((x / STRIP_WIDTH) * Math.PI * 2 * 2 + p1) + 0.28 * Math.sin((x / STRIP_WIDTH) * Math.PI * 2 * 5 + p2) + 0.12 * Math.sin((x / STRIP_WIDTH) * Math.PI * 2 * 9 + p3));
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= STRIP_WIDTH; x += 16) ctx.lineTo(x, edge(x));
  ctx.lineTo(STRIP_WIDTH, height);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, color);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fill();
  return canvas;
}

/** Height of the ground strip and where its surface is inside it. */
export const GROUND_STRIP_HEIGHT = 420;
export const GROUND_SURFACE = 40;

/** The ground in front: a grassy edge with tufts and flowers (never red), soil below. It repeats sideways. */
export function paintGroundStrip(sky: StripSky): HTMLCanvasElement {
  const c = SKY_COLORS[sky];
  const canvas = document.createElement('canvas');
  canvas.width = STRIP_WIDTH;
  canvas.height = GROUND_STRIP_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const rnd = seeded(31);
  const edge = (x: number): number => GROUND_SURFACE + 9 * Math.sin((x / STRIP_WIDTH) * Math.PI * 2 * 6) + 5 * Math.sin((x / STRIP_WIDTH) * Math.PI * 2 * 15 + 1);
  ctx.beginPath();
  ctx.moveTo(0, GROUND_STRIP_HEIGHT);
  for (let x = 0; x <= STRIP_WIDTH; x += 12) ctx.lineTo(x, edge(x));
  ctx.lineTo(STRIP_WIDTH, GROUND_STRIP_HEIGHT);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, GROUND_SURFACE - 10, 0, GROUND_STRIP_HEIGHT);
  grad.addColorStop(0, c.grass[0]);
  grad.addColorStop(0.25, c.grass[1]);
  grad.addColorStop(1, c.shade);
  ctx.fillStyle = grad;
  ctx.fill();
  // A lighter lip along the top.
  ctx.beginPath();
  for (let x = 0; x <= STRIP_WIDTH; x += 12) ctx.lineTo(x, edge(x) + 6);
  ctx.lineTo(STRIP_WIDTH, edge(STRIP_WIDTH) + 22);
  for (let x = STRIP_WIDTH; x >= 0; x -= 12) ctx.lineTo(x, edge(x) + 24);
  ctx.closePath();
  ctx.fillStyle = lighter(c.grass[0], 0.3);
  ctx.globalAlpha = 0.5;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Tufts, and flowers: yellow, cream, lilac and pale blue.
  const colors = [P.yellow, P.cream, P.lilac, P.blueLight];
  for (let i = 0; i < 70; i++) {
    const x = rnd() * STRIP_WIDTH;
    const y = edge(x) + 26 + rnd() * 130;
    ctx.fillStyle = darker(c.grass[1], 0.14);
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 20 + rnd() * 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i % 3 === 0) {
      ctx.fillStyle = colors[i % colors.length]!;
      ctx.beginPath();
      ctx.arc(x, y - 4, 7 + rnd() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}
