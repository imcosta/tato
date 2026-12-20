// Toys to stack and throw, food to give to the cat, and the basket they come out of. Painted look:
// chunky rounded blocks, a border in the toy's own darker tone, a lighter
// band on top and a darker one below for volume.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import { star } from './cat';
import type { Sheet } from './svg';

function cube(color: string, figure: string): string {
  return `<defs><clipPath id="k"><rect x="7" y="7" width="136" height="136" rx="30"/></clipPath></defs>
    <rect x="7" y="7" width="136" height="136" rx="30" fill="${color}"/>
    <g clip-path="url(#k)">
      <rect x="0" y="112" width="150" height="40" fill="${darker(color, 0.1)}"/>
    </g>
    <rect x="26" y="22" width="98" height="20" rx="10" fill="${lighter(color, 0.45)}" opacity="0.8"/>
    ${figure}
    <rect x="7" y="7" width="136" height="136" rx="30" fill="none" ${ownLine(color, 6)}/>`;
}

export interface Toy {
  key: string;
  shape: 'box' | 'circle';
  width: number;
  height: number;
  bounce: number;
  /** Food: the cat eats it when it reaches its mouth while awake. */
  food?: boolean;
}

export const TOYS: Toy[] = [
  { key: 'toy-cube-blue', shape: 'box', width: 150, height: 150, bounce: 0.15 },
  { key: 'toy-cube-yellow', shape: 'box', width: 150, height: 150, bounce: 0.15 },
  { key: 'toy-cube-green', shape: 'box', width: 150, height: 150, bounce: 0.15 },
  { key: 'toy-ball', shape: 'circle', width: 140, height: 140, bounce: 0.75 },
  { key: 'toy-can', shape: 'box', width: 120, height: 170, bounce: 0.1 },
  { key: 'toy-brick', shape: 'box', width: 240, height: 90, bounce: 0.1 },
  // Toys that do their own thing with Tato (src/game/room/toys.ts).
  { key: 'toy-yarn', shape: 'circle', width: 130, height: 130, bounce: 0.35 },
  { key: 'toy-mouse', shape: 'box', width: 180, height: 120, bounce: 0.1 },
  { key: 'toy-box', shape: 'box', width: 300, height: 230, bounce: 0.1 },
  { key: 'toy-feather', shape: 'box', width: 200, height: 70, bounce: 0.2 },
];

/** What comes out of the food plate (D-41): never out of the basket. */
export const FOODS: Toy[] = [
  { key: 'food-fish', shape: 'box', width: 200, height: 120, bounce: 0.2, food: true },
  { key: 'food-cookie', shape: 'circle', width: 130, height: 130, bounce: 0.3, food: true },
];

const FISH = 'M10 60 C10 30 44 12 84 12 C118 12 140 32 150 48 L182 18 Q194 12 193 26 L184 60 L193 94 Q194 108 182 102 L150 72 C140 88 118 108 84 108 C44 108 10 90 10 60 Z';


/** One big soft puff-of-cloud shape: all the circles outlined first, then all filled, so only the outside gets the border. */
function cloud(circles: Array<[number, number, number]>, fill: string, border: string, width: number): string {
  return (
    circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${border}" stroke="${border}" stroke-width="${width * 2}"/>`).join('') +
    circles.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('')
  );
}

const BUBBLE_CIRCLES: Array<[number, number, number]> = [
  [112, 154, 68],
  [166, 104, 78],
  [246, 104, 80],
  [290, 160, 62],
  [196, 180, 70],
  [200, 142, 92],
];

/** The tinted line of a thick curve, drawn twice: darker below, the colour on top. */
function fatStroke(path: string, color: string, width: number): string {
  return `<path d="${path}" fill="none" stroke="${darker(color, 0.25)}" stroke-width="${width + 12}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/** A pretend feather: a plump leaf shape with a lighter vein. */
const FEATHER = 'M14 42 C50 6 128 4 186 28 C150 62 70 74 14 42 Z';

const SKIN = lighter(P.wood, 0.55);
const BOX_TOP = lighter(P.wood, 0.3);
const BOX_DARK = darker(P.woodDark, 0.2);

const CAN = 'M10 22 Q10 8 24 8 L96 8 Q110 8 110 22 L110 148 Q110 162 96 162 L24 162 Q10 162 10 148 Z';

export const TOYS_SHEET: Sheet = {
  // The cat's bowl: touching it gives a piece of food.
  'food-plate': {
    width: 300,
    height: 130,
    body: `<ellipse cx="150" cy="118" rx="136" ry="10" fill="${P.shadow}" opacity="0.18"/>
      <path d="M18 40 L282 40 L250 108 Q246 118 234 118 L66 118 Q54 118 50 108 Z" fill="${P.blue}" ${ownLine(P.blue, 6)}/>
      <ellipse cx="150" cy="40" rx="134" ry="22" fill="${P.blueLight}" ${ownLine(P.blue, 6)}/>
      <ellipse cx="150" cy="42" rx="104" ry="13" fill="${P.wood}"/>
      <path d="M112 84 C112 74 124 68 138 68 C150 68 158 75 162 80 L174 70 L171 84 L174 98 L162 88 C158 93 150 100 138 100 C124 100 112 94 112 84 Z" fill="${P.cream}"/>`,
  },
  'toy-cube-blue': {
    width: 150,
    height: 150,
    body: cube(P.blue, `<circle cx="75" cy="82" r="27" fill="${P.cream}"/>`),
  },
  'toy-cube-yellow': {
    width: 150,
    height: 150,
    body: cube(P.yellow, `<path d="M75 54 L104 104 L46 104 Z" fill="${P.cream}" stroke="${P.cream}" stroke-width="10" stroke-linejoin="round"/>`),
  },
  'toy-cube-green': {
    width: 150,
    height: 150,
    body: cube(P.sage, `<rect x="50" y="57" width="50" height="50" rx="10" fill="${P.cream}"/>`),
  },
  // The red ball is the cat's own toy: the hero red is allowed here.
  'toy-ball': {
    width: 140,
    height: 140,
    body: `<defs><clipPath id="o"><circle cx="70" cy="70" r="62"/></clipPath></defs>
      <circle cx="70" cy="70" r="62" fill="${P.red}"/>
      <g clip-path="url(#o)">
        <circle cx="86" cy="92" r="70" fill="${P.redLine}" opacity="0.25"/>
        <path d="M2 50 Q70 88 138 50" fill="none" stroke="${P.cream}" stroke-width="13"/>
        <path d="M2 104 Q70 66 138 104" fill="none" stroke="${P.cream}" stroke-width="13"/>
      </g>
      <ellipse cx="44" cy="32" rx="14" ry="9" fill="#fff" opacity="0.55" transform="rotate(-30 44 32)"/>
      <circle cx="70" cy="70" r="62" fill="none" stroke="${P.redLine}" stroke-width="6"/>`,
  },
  'toy-can': {
    width: 120,
    height: 170,
    body: `<path d="${CAN}" fill="${P.slate}"/>
      <rect x="10" y="20" width="100" height="10" fill="${lighter(P.slate, 0.3)}"/>
      <rect x="10" y="50" width="100" height="70" fill="${P.cream}"/>
      <path d="M32 85 Q52 62 78 78 L94 67 L94 103 L78 92 Q52 108 32 85 Z" fill="${P.blue}"/>
      <circle cx="47" cy="82" r="5" fill="${P.blueLine}"/>
      <path d="${CAN}" fill="none" ${ownLine(P.slate, 6)}/>`,
  },
  'toy-brick': {
    width: 240,
    height: 90,
    body: `<defs><clipPath id="r"><rect x="7" y="7" width="226" height="76" rx="24"/></clipPath></defs>
      <rect x="7" y="7" width="226" height="76" rx="24" fill="${P.lilac}"/>
      <g clip-path="url(#r)"><rect x="0" y="62" width="240" height="30" fill="${darker(P.lilac, 0.1)}"/></g>
      <rect x="28" y="20" width="184" height="16" rx="8" fill="${lighter(P.lilac, 0.45)}" opacity="0.8"/>
      <rect x="7" y="7" width="226" height="76" rx="24" fill="none" ${ownLine(P.lilac, 6)}/>`,
  },
  'food-fish': {
    width: 200,
    height: 120,
    body: `<defs><clipPath id="ff"><path d="${FISH}"/></clipPath></defs>
      <path d="${FISH}" fill="${P.blue}"/>
      <g clip-path="url(#ff)">
        <path d="M0 74 C40 96 100 96 150 70 L150 130 L0 130 Z" fill="${lighter(P.blue, 0.4)}"/>
      </g>
      <ellipse cx="72" cy="30" rx="28" ry="7" fill="${lighter(P.blue, 0.55)}" opacity="0.8"/>
      <circle cx="44" cy="52" r="9" fill="${P.cream}"/><circle cx="43" cy="52" r="5" fill="${P.eye}"/>
      <path d="${FISH}" fill="none" ${ownLine(P.blue, 6)}/>`,
  },
  'food-cookie': {
    width: 130,
    height: 130,
    body: `<defs><clipPath id="fc"><circle cx="65" cy="65" r="57"/></clipPath></defs>
      <circle cx="65" cy="65" r="57" fill="${P.wood}"/>
      <g clip-path="url(#fc)"><circle cx="80" cy="86" r="62" fill="${P.woodDark}" opacity="0.45"/></g>
      <ellipse cx="44" cy="34" rx="16" ry="8" fill="${lighter(P.wood, 0.5)}" opacity="0.8" transform="rotate(-30 44 34)"/>
      <g fill="${darker(P.woodDark, 0.3)}">
        <circle cx="46" cy="62" r="9"/><circle cx="82" cy="46" r="8"/><circle cx="86" cy="86" r="9"/><circle cx="56" cy="94" r="7"/>
      </g>
      <circle cx="65" cy="65" r="57" fill="none" ${ownLine(P.wood, 6)}/>`,
  },

  // A ball of yarn: teal, wound in bands, with a loose end.
  'toy-yarn': {
    width: 130,
    height: 130,
    body: `<defs><clipPath id="yb"><circle cx="65" cy="65" r="57"/></clipPath></defs>
      ${fatStroke('M96 100 C112 104 124 112 120 122', P.teal, 10)}
      <circle cx="65" cy="65" r="57" fill="${P.teal}"/>
      <g clip-path="url(#yb)">
        <circle cx="84" cy="88" r="66" fill="${P.tealLine}" opacity="0.28"/>
        <g fill="none" stroke="${lighter(P.teal, 0.4)}" stroke-width="9" stroke-linecap="round">
          <path d="M6 46 Q58 90 124 36"/><path d="M2 78 Q62 116 126 68"/><path d="M34 6 Q84 44 100 124"/>
        </g>
      </g>
      <ellipse cx="42" cy="32" rx="14" ry="8" fill="#fff" opacity="0.55" transform="rotate(-30 42 32)"/>
      <circle cx="65" cy="65" r="57" fill="none" ${ownLine(P.teal, 6)}/>`,
  },
  // The yarn wound round Tato: rings that cross his body (drawn over him).
  'toy-yarn-loops': {
    width: 420,
    height: 460,
    body: `${fatStroke('M30 120 C120 200 300 200 390 110', P.teal, 36)}
      ${fatStroke('M26 232 C120 150 300 150 394 240', P.teal, 36)}
      ${fatStroke('M40 348 C130 420 290 420 380 336', P.teal, 36)}
      ${fatStroke('M372 340 C404 380 396 420 368 440', P.teal, 22)}
      <ellipse cx="120" cy="170" rx="30" ry="8" fill="${lighter(P.teal, 0.4)}" opacity="0.8"/><ellipse cx="290" cy="300" rx="30" ry="8" fill="${lighter(P.teal, 0.4)}" opacity="0.8"/>`,
  },
  // A wind-up toy mouse, from the side, looking left: slate body, round ear, yellow wheels.
  'toy-mouse': {
    width: 180,
    height: 120,
    body: `${fatStroke('M150 84 C176 86 178 58 166 50', P.blush, 9)}
      <defs><clipPath id="mb"><path d="M18 68 C18 30 66 14 112 22 C146 28 158 54 156 76 C154 94 140 100 124 100 L52 100 C30 100 18 88 18 68 Z"/></clipPath></defs>
      <path d="M18 68 C18 30 66 14 112 22 C146 28 158 54 156 76 C154 94 140 100 124 100 L52 100 C30 100 18 88 18 68 Z" fill="${lighter(P.slate, 0.3)}"/>
      <g clip-path="url(#mb)">
        <rect x="0" y="78" width="180" height="30" fill="${lighter(P.slate, 0.6)}"/>
        <circle cx="132" cy="80" r="50" fill="${P.slateLine}" opacity="0.18"/>
      </g>
      <circle cx="92" cy="26" r="25" fill="${lighter(P.slate, 0.3)}" ${ownLine(P.slate, 6)}/>
      <circle cx="92" cy="28" r="14" fill="${P.earInside}"/>
      <path d="M18 68 C18 30 66 14 112 22 C146 28 158 54 156 76 C154 94 140 100 124 100 L52 100 C30 100 18 88 18 68 Z" fill="none" ${ownLine(lighter(P.slate, 0.3), 6)}/>
      <ellipse cx="52" cy="56" rx="9" ry="12" fill="${P.eye}"/><circle cx="49" cy="51" r="4" fill="#fff"/>
      <circle cx="18" cy="70" r="9" fill="${P.nose}"/>
      <circle cx="54" cy="100" r="15" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/><circle cx="54" cy="100" r="5" fill="${P.yellowLine}"/>
      <circle cx="124" cy="100" r="15" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/><circle cx="124" cy="100" r="5" fill="${P.yellowLine}"/>`,
  },
  // Its key: a butterfly that spins on the mouse's back.
  'toy-mouse-key': {
    width: 70,
    height: 70,
    body: `<rect x="31" y="34" width="8" height="34" rx="4" fill="${P.yellowLine}"/>
      <circle cx="18" cy="22" r="15" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <circle cx="52" cy="22" r="15" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <rect x="28" y="12" width="14" height="30" rx="7" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>`,
  },
  // An open cardboard box, from the front: Tato hops into it.
  'toy-box': {
    width: 300,
    height: 230,
    body: `<path d="M10 70 L70 22 L100 60 Z" fill="${BOX_TOP}" ${ownLine(P.wood, 6)}/>
      <path d="M290 70 L230 22 L200 60 Z" fill="${BOX_TOP}" ${ownLine(P.wood, 6)}/>
      <rect x="46" y="40" width="208" height="60" rx="26" fill="${BOX_DARK}"/>
      <rect x="14" y="70" width="272" height="148" rx="26" fill="${P.wood}"/>
      <rect x="14" y="70" width="272" height="30" rx="15" fill="${BOX_TOP}"/>
      <rect x="116" y="70" width="68" height="148" fill="${P.cream}" opacity="0.8"/>
      <rect x="14" y="190" width="272" height="28" rx="14" fill="${darker(P.wood, 0.1)}"/>
      <rect x="196" y="120" width="56" height="26" rx="13" fill="${BOX_DARK}"/>
      <rect x="14" y="70" width="272" height="148" rx="26" fill="none" ${ownLine(P.wood, 6)}/>`,
  },
  // The same box, big, in two parts: the back goes behind Tato and the front covers him up to his nose.
  'toy-box-back': {
    width: 520,
    height: 190,
    body: `<path d="M20 150 L96 20 Q104 8 118 12 L190 40 Z" fill="${BOX_TOP}" ${ownLine(P.wood, 6)}/>
      <path d="M500 150 L424 20 Q416 8 402 12 L330 40 Z" fill="${BOX_TOP}" ${ownLine(P.wood, 6)}/>
      <rect x="40" y="86" width="440" height="104" rx="40" fill="${BOX_DARK}"/>
      <rect x="40" y="86" width="440" height="104" rx="40" fill="none" ${ownLine(BOX_DARK, 6)}/>`,
  },
  'toy-box-front': {
    width: 520,
    height: 400,
    body: `<rect x="20" y="8" width="480" height="384" rx="44" fill="${P.wood}"/>
      <rect x="20" y="8" width="480" height="52" rx="26" fill="${BOX_TOP}"/>
      <rect x="196" y="8" width="128" height="384" fill="${P.cream}" opacity="0.8"/>
      <rect x="20" y="340" width="480" height="52" rx="26" fill="${darker(P.wood, 0.1)}"/>
      <rect x="338" y="150" width="104" height="44" rx="22" fill="${BOX_DARK}"/>
      <rect x="20" y="8" width="480" height="384" rx="44" fill="none" ${ownLine(P.wood, 6)}/>`,
  },
  // A feather: light and floaty.
  'toy-feather': {
    width: 200,
    height: 70,
    body: `<path d="${FEATHER}" fill="${P.blueLight}"/>
      <path d="M40 40 C70 44 130 40 176 28" fill="none" stroke="${lighter(P.blue, 0.2)}" stroke-width="9" stroke-linecap="round"/>
      <path d="M10 44 L38 40" fill="none" stroke="${P.blue}" stroke-width="9" stroke-linecap="round"/>
      <path d="M60 18 C86 12 130 12 160 22" fill="none" stroke="${lighter(P.blueLight, 0.6)}" stroke-width="7" stroke-linecap="round"/>
      <path d="${FEATHER}" fill="none" ${ownLine(P.blue, 6)}/>`,
  },
  // A puff of air from a sneeze.
  'toy-puff': {
    width: 90,
    height: 90,
    body: `${cloud([[34, 46, 24], [56, 40, 26], [46, 58, 22]], '#ffffff', P.blue, 5)}`,
  },
  // Tato's thought: a cloud with two little ones leading to his head. What he feels like goes inside it.
  'wish-bubble': {
    width: 360,
    height: 310,
    body: `${cloud([...BUBBLE_CIRCLES, [66, 252, 26], [30, 290, 14]], P.cream, P.lilac, 6)}
      <ellipse cx="150" cy="70" rx="70" ry="14" fill="#fff" opacity="0.7" transform="rotate(-12 150 70)"/>`,
  },
  // A hand petting: a mitten with four fingers, a heart and two strokes of movement.
  'wish-caress': {
    width: 200,
    height: 200,
    body: `<g fill="${SKIN}" ${ownLine(SKIN, 6)}>
        <rect x="38" y="78" width="26" height="62" rx="13"/><rect x="66" y="58" width="26" height="82" rx="13"/>
        <rect x="94" y="64" width="26" height="76" rx="13"/><rect x="122" y="84" width="24" height="56" rx="12"/>
        <rect x="46" y="104" width="112" height="72" rx="34"/>
        <rect x="132" y="104" width="46" height="26" rx="13" transform="rotate(24 150 117)"/>
      </g>
      <rect x="48" y="106" width="108" height="66" rx="31" fill="${SKIN}"/>
      <path d="M14 40 Q28 18 50 22" fill="none" stroke="${P.lilac}" stroke-width="9" stroke-linecap="round"/>
      <path d="M30 56 Q42 38 60 42" fill="none" stroke="${P.lilac}" stroke-width="9" stroke-linecap="round"/>
      <path d="M150 54 C126 34 128 12 148 12 C158 12 162 20 164 24 C166 20 172 12 182 12 C202 12 200 34 176 54 L164 66 Z" fill="${P.blush}" ${ownLine(P.blush, 5)}/>`,
  },
  // A music note (two beamed notes).
  'wish-music': {
    width: 200,
    height: 200,
    body: `<g fill="${P.blue}" ${ownLine(P.blue, 6)}>
        <ellipse cx="62" cy="146" rx="32" ry="24" transform="rotate(-18 62 146)"/>
        <ellipse cx="144" cy="128" rx="32" ry="24" transform="rotate(-18 144 128)"/>
        <rect x="80" y="32" width="16" height="116" rx="8"/><rect x="160" y="14" width="16" height="116" rx="8"/>
        <path d="M84 30 L176 10 L176 52 L84 74 Z"/>
      </g>
      <path d="M88 38 L170 20 L170 34 L88 54 Z" fill="${lighter(P.blue, 0.4)}"/>`,
  },
  // A bar of soap and its bubbles.
  'wish-bath': {
    width: 200,
    height: 200,
    body: `<rect x="34" y="124" width="132" height="62" rx="30" fill="${P.teal}" ${ownLine(P.teal, 6)}/>
      <rect x="48" y="132" width="104" height="14" rx="7" fill="${lighter(P.teal, 0.45)}" opacity="0.8"/>
      <g fill="${P.blueLight}" ${ownLine(P.blue, 5)}>
        <circle cx="76" cy="84" r="34"/><circle cx="132" cy="64" r="28"/><circle cx="148" cy="116" r="18"/><circle cx="100" cy="30" r="16"/>
      </g>
      <g fill="#fff" opacity="0.85">
        <ellipse cx="64" cy="72" rx="10" ry="6" transform="rotate(-30 64 72)"/><ellipse cx="123" cy="53" rx="8" ry="5" transform="rotate(-30 123 53)"/>
      </g>`,
  },
  // A crescent moon and two stars: bedtime.
  'wish-bed': {
    width: 200,
    height: 200,
    body: `<path d="M112 22 A78 78 0 1 0 178 130 A62 62 0 0 1 112 22 Z" fill="${P.yellow}" ${ownLine(P.yellow, 6)}/>
      <path d="M44 100 Q54 62 84 46" fill="none" stroke="${lighter(P.yellow, 0.55)}" stroke-width="9" stroke-linecap="round"/>
      <polygon points="${star(150, 52, 22, 0.52)}" fill="${P.star}" ${ownLine(P.star, 5)}/>
      <polygon points="${star(170, 98, 13, 0.52)}" fill="${P.star}" ${ownLine(P.star, 4)}/>`,
  },
  basket: {
    width: 360,
    height: 260,
    body: `<defs><clipPath id="w"><path d="M32 70 L328 70 L298 238 Q294 254 278 254 L82 254 Q66 254 62 238 Z"/></clipPath></defs>
      <path d="M32 70 L328 70 L298 238 Q294 254 278 254 L82 254 Q66 254 62 238 Z" fill="${P.wood}"/>
      <g clip-path="url(#w)">
        <g fill="${P.woodDark}">
          <rect x="0" y="116" width="360" height="12" rx="6"/><rect x="0" y="164" width="360" height="12" rx="6"/><rect x="0" y="210" width="360" height="12" rx="6"/>
        </g>
        <g stroke="${P.woodDark}" stroke-width="12" stroke-linecap="round">
          <path d="M112 78 L124 250"/><path d="M180 78 L180 250"/><path d="M248 78 L236 250"/>
        </g>
        <rect x="0" y="228" width="360" height="40" fill="${darker(P.wood, 0.12)}"/>
      </g>
      <path d="M32 70 L328 70 L298 238 Q294 254 278 254 L82 254 Q66 254 62 238 Z" fill="none" ${ownLine(P.wood, 6)}/>
      <rect x="12" y="44" width="336" height="44" rx="22" fill="${lighter(P.wood, 0.3)}" ${ownLine(P.wood, 6)}/>`,
  },
};
