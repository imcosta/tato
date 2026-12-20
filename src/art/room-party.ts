// Drawings of the sleeping cat's room (the speaker and the party): the speaker with its cone and its
// button, the floating notes, the mirror ball, a glint and the big soft spot of light. Painted look
// (docs/style.md): fat rounded shapes, borders in each shape's own darker tone.

import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';
import type { Drawing, Sheet } from './svg';

/** Where the parts sit inside the speaker's drawing (the speaker's own pixels, from its top-left corner). */
export const SPEAKER_ART = { width: 300, height: 410, bodyBottom: 394, cone: { x: 150, y: 190 }, button: { x: 150, y: 336 }, dotsY: 52, dotsX: [84, 128, 172, 216] } as const;

/** The mirror ball's drawing: its centre inside the texture and its radius. */
export const BALL_ART = { size: 240, cx: 120, cy: 128, radius: 104 } as const;

export const NOTE_COLORS = { blue: P.blue, lilac: P.lilac, teal: P.teal, yellow: P.yellow } as const;
export type NoteColor = keyof typeof NOTE_COLORS;

const SPEAKER_BODY = P.blue;

function speaker(): Drawing {
  const { cone, button, dotsY, dotsX } = SPEAKER_ART;
  const well = darker(SPEAKER_BODY, 0.28);
  return {
    width: SPEAKER_ART.width,
    height: SPEAKER_ART.height,
    body: `<defs><clipPath id="sp"><rect x="14" y="14" width="272" height="380" rx="70"/></clipPath></defs>
      <ellipse cx="150" cy="398" rx="132" ry="11" fill="${P.shadow}" opacity="0.18"/>
      <rect x="14" y="14" width="272" height="380" rx="70" fill="${SPEAKER_BODY}"/>
      <g clip-path="url(#sp)"><rect x="0" y="318" width="300" height="90" fill="${darker(SPEAKER_BODY, 0.1)}"/></g>
      <rect x="44" y="28" width="212" height="18" rx="9" fill="${lighter(SPEAKER_BODY, 0.45)}" opacity="0.8"/>
      <circle cx="${cone.x}" cy="${cone.y}" r="114" fill="${lighter(SPEAKER_BODY, 0.3)}" opacity="0.7"/>
      <circle cx="${cone.x}" cy="${cone.y}" r="108" fill="${well}"/>
      <circle cx="${button.x}" cy="${button.y}" r="62" fill="${darker(SPEAKER_BODY, 0.22)}"/>
      ${dotsX.map((x) => `<circle cx="${x}" cy="${dotsY}" r="15" fill="${well}"/>`).join('')}
      <rect x="14" y="14" width="272" height="380" rx="70" fill="none" ${ownLine(SPEAKER_BODY, 7)}/>`,
  };
}

/** The speaker's cone: it is a separate picture so it can beat. 220 x 220, centred. */
function cone(): Drawing {
  return {
    width: 220,
    height: 220,
    body: `<defs><radialGradient id="cg" cx="42%" cy="38%" r="70%">
        <stop offset="0" stop-color="${P.cream}"/><stop offset="1" stop-color="${P.blueLight}"/></radialGradient></defs>
      <circle cx="110" cy="110" r="100" fill="${P.cream}" ${ownLine(P.cream, 6)}/>
      <circle cx="110" cy="110" r="80" fill="url(#cg)" ${ownLine(P.blueLight, 5)}/>
      <circle cx="110" cy="110" r="62" fill="none" stroke="${lighter(P.blue, 0.4)}" stroke-width="5" opacity="0.7"/>
      <circle cx="110" cy="110" r="28" fill="${P.yellow}" ${ownLine(P.yellow, 5)}/>
      <ellipse cx="100" cy="100" rx="11" ry="7" fill="#fff" opacity="0.6" transform="rotate(-30 100 100)"/>`,
  };
}

const BUTTON_GREEN = P.sage;

function buttonBase(figure: string): string {
  return `<defs><clipPath id="bb"><circle cx="60" cy="60" r="52"/></clipPath></defs>
    <circle cx="60" cy="60" r="52" fill="${BUTTON_GREEN}"/>
    <g clip-path="url(#bb)"><rect x="0" y="82" width="120" height="40" fill="${darker(BUTTON_GREEN, 0.1)}"/></g>
    <ellipse cx="46" cy="30" rx="22" ry="8" fill="${lighter(BUTTON_GREEN, 0.5)}" opacity="0.8"/>
    ${figure}
    <circle cx="60" cy="60" r="52" fill="none" ${ownLine(BUTTON_GREEN, 6)}/>`;
}

const triangle = (points: string, width: number): string =>
  `<polygon points="${points}" fill="${P.cream}" stroke="${P.cream}" stroke-width="${width}" stroke-linejoin="round"/>`;

/** One eighth note, or two joined by a beam, in a colour of its own. 96 x 110. */
function note(color: string, double: boolean): Drawing {
  const line = ownLine(color, 5);
  const body = double
    ? `<polygon points="42,20 88,10 88,32 42,42" fill="${color}" ${line}/>
       <rect x="36" y="22" width="12" height="62" rx="6" fill="${color}" ${line}/>
       <rect x="82" y="14" width="12" height="62" rx="6" fill="${color}" ${line}/>
       <ellipse cx="28" cy="86" rx="21" ry="15" fill="${color}" ${line} transform="rotate(-20 28 86)"/>
       <ellipse cx="74" cy="78" rx="21" ry="15" fill="${color}" ${line} transform="rotate(-20 74 78)"/>`
    : `<path d="M50 16 C66 22 84 32 78 60 C74 46 62 40 50 42 Z" fill="${color}" ${line}/>
       <rect x="40" y="14" width="12" height="66" rx="6" fill="${color}" ${line}/>
       <ellipse cx="32" cy="84" rx="23" ry="16" fill="${color}" ${line} transform="rotate(-20 32 84)"/>`;
  return { width: 96, height: 110, body };
}

/**
 * The tiles of the mirror ball, as seen from the front: rows of little squares that get narrower
 * towards the edge and the poles. `shift` moves the columns by a fraction of a column, so two
 * drawings with different shifts, faded one into the other, look like a ball turning.
 */
export function ballTiles(shift: number): string {
  const { cx, cy, radius } = BALL_ART;
  const colors = [P.blueLight, lighter(P.lilac, 0.5), P.cream, lighter(P.teal, 0.5), lighter(P.blue, 0.35)];
  const rad = Math.PI / 180;
  const rowStep = 20;
  const colStep = 24;
  const tiles: string[] = [];
  for (let row = -4; row <= 4; row++) {
    const lat = row * rowStep;
    const top = cy - radius * Math.sin((lat + rowStep / 2) * rad);
    const bottom = cy - radius * Math.sin((lat - rowStep / 2) * rad);
    const ring = radius * Math.cos(lat * rad);
    const stagger = row % 2 === 0 ? 0 : 0.5;
    for (let col = -5; col <= 5; col++) {
      const from = Math.max(-90, (col + shift + stagger) * colStep);
      const to = Math.min(90, (col + 1 + shift + stagger) * colStep);
      if (to <= from) continue;
      const x1 = cx + ring * Math.sin(from * rad);
      const x2 = cx + ring * Math.sin(to * rad);
      const colour = colors[Math.abs(row * 3 + col * 2 + Math.round(shift * 4)) % colors.length]!;
      tiles.push(`<rect x="${x1.toFixed(1)}" y="${(top + 1.5).toFixed(1)}" width="${Math.max(0.5, x2 - x1 - 3).toFixed(1)}" height="${Math.max(0.5, bottom - top - 3).toFixed(1)}" rx="3" fill="${colour}"/>`);
    }
  }
  return tiles.join('');
}

function ball(shift: number): Drawing {
  const { size, cx, cy, radius } = BALL_ART;
  return {
    width: size,
    height: size,
    body: `<defs><clipPath id="bl"><circle cx="${cx}" cy="${cy}" r="${radius}"/></clipPath></defs>
      <rect x="${cx - 9}" y="8" width="18" height="26" rx="8" fill="${P.slate}" ${ownLine(P.slate, 5)}/>
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="${P.slate}"/>
      <g clip-path="url(#bl)">
        ${ballTiles(shift)}
        <circle cx="${cx + 34}" cy="${cy + 40}" r="${radius}" fill="${P.shadow}" opacity="0.2"/>
      </g>
      <ellipse cx="${cx - 38}" cy="${cy - 52}" rx="24" ry="14" fill="#fff" opacity="0.55" transform="rotate(-35 ${cx - 38} ${cy - 52})"/>
      <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" ${ownLine(P.slate, 6)}/>`,
  };
}

export const ROOM_PARTY_SHEET: Sheet = {
  'party-speaker': speaker(),
  'party-cone': cone(),
  'party-button-play': { width: 120, height: 120, body: buttonBase(triangle('48,38 48,82 86,60', 12)) },
  'party-button-next': { width: 120, height: 120, body: buttonBase(`${triangle('32,42 32,78 58,60', 9)}${triangle('58,42 58,78 84,60', 9)}`) },
  // A little light for each song, white so that it can be tinted with the song's colour.
  'party-dot': {
    width: 36,
    height: 36,
    body: `<circle cx="18" cy="18" r="14" fill="#ffffff" stroke="#c9c9c9" stroke-width="4"/>
      <ellipse cx="14" cy="13" rx="5" ry="3" fill="#fff" opacity="0.9"/>`,
  },
  ...Object.fromEntries(
    (Object.keys(NOTE_COLORS) as NoteColor[]).flatMap((name) => [
      [`party-note-a-${name}`, note(NOTE_COLORS[name], false)],
      [`party-note-b-${name}`, note(NOTE_COLORS[name], true)],
    ]),
  ),
  'party-ball-a': ball(0),
  'party-ball-b': ball(0.5),
  // A fat, soft four-point glint on the ball.
  'party-glint': {
    width: 80,
    height: 80,
    body: `<defs><radialGradient id="gl"><stop offset="0" stop-color="#fff" stop-opacity="0.95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <circle cx="40" cy="40" r="38" fill="url(#gl)"/>
      <path d="M40 6 Q46 34 74 40 Q46 46 40 74 Q34 46 6 40 Q34 34 40 6 Z" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>`,
  },
  // The big soft spot of coloured light: white, faded to nothing at the edge, tinted when used.
  'party-spot': {
    width: 400,
    height: 400,
    body: `<defs><radialGradient id="sg">
        <stop offset="0" stop-color="#fff" stop-opacity="0.9"/>
        <stop offset="0.45" stop-color="#fff" stop-opacity="0.5"/>
        <stop offset="0.75" stop-color="#fff" stop-opacity="0.15"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
      <circle cx="200" cy="200" r="200" fill="url(#sg)"/>`,
  },
};
