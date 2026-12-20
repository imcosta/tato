// Preview page for the drawings: open /preview.html during development.
// Everything is shown over the painted background and its paper grain, like
// in the game (docs/style.md).
import { CAT_SHEET } from './cat';
import { FIND_RED_SHEET } from './find-red';
import { HOUSE_SHEET } from './house';
import { MAZE_SHEET } from './maze';
import { NONSENSE_SHEET } from './nonsense';
import { TOYS_SHEET } from './toys';
import { DAY_SKY, gardenLayers, paintBackground, paintGrain } from './paint';
import { toSvg, type Sheet } from './svg';
import { PALETTE } from '../game/colors';
import { GRAIN_ALPHA } from '../game/backdrop';

const sheets: Array<[string, Sheet]> = [
  ['Cat', CAT_SHEET],
  ['Toys', TOYS_SHEET],
  ['House', HOUSE_SHEET],
  ['Maze', MAZE_SHEET],
  ['Find', FIND_RED_SHEET],
  ['Nonsense', NONSENSE_SHEET],
];

const garden = paintBackground({
  key: 'preview',
  sky: DAY_SKY,
  skyEnd: 900,
  glows: [{ x: 1700, y: 200, r: 420, color: PALETTE.sunGlow, alpha: 0.9 }],
  layers: gardenLayers(780),
}).toDataURL();
const grain = ((): string => {
  // CSS cannot fade one background layer: bake the scene's grain opacity in.
  const c = document.createElement('canvas');
  const source = paintGrain();
  c.width = source.width;
  c.height = source.height;
  const g = c.getContext('2d')!;
  g.globalAlpha = GRAIN_ALPHA;
  g.drawImage(source, 0, 0);
  return c.toDataURL();
})();
/** CSS background: grain over the painted garden, like a scene. */
const scenery = `url(${grain}) repeat, url(${garden}) center 62% / cover`;

const page = document.body;
page.style.cssText = `margin:0;background:${PALETTE.cream};font-family:system-ui;color:${PALETTE.ink};padding:16px`;

function section(title: string): HTMLElement {
  const h = document.createElement('h2');
  h.textContent = title;
  h.style.cssText = 'margin:24px 0 8px;font-weight:600';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end';
  page.append(h, row);
  return row;
}

/** The cat put together from its pieces, like Cat.ts does at rest. */
function assembledCat(head: string, tall: number, scale: number): HTMLElement {
  const box = document.createElement('div');
  const w = 600 * scale;
  const h = 620 * scale;
  box.style.cssText = `position:relative;width:${w}px;height:${h}px;background:${scenery};border-radius:16px;overflow:hidden`;
  const inner = document.createElement('div');
  inner.style.cssText = `position:absolute;left:0;top:0;width:600px;height:620px;transform-origin:0 0;transform:scale(${scale})`;
  const piece = (key: string, x: number, y: number, extra = ''): void => {
    const e = document.createElement('div');
    e.innerHTML = toSvg(CAT_SHEET[key]!);
    e.style.cssText = `position:absolute;left:${x}px;top:${y}px;line-height:0;${extra}`;
    inner.append(e);
  };
  const base = 580;
  const bodyHeight = 340 * tall;
  piece('cat-cape', 300 - 280, base - bodyHeight + 40, `transform-origin:50% 0;transform:scale(${tall === 1 ? 1 : 1.1},${tall})`);
  piece('cat-tail', 300 + 120, base - 190);
  piece('cat-body', 100, base - 340, `transform-origin:50% 100%;transform:scale(${1 / Math.sqrt(tall)},${tall})`);
  piece(head, 100, base - bodyHeight - 230 + (tall === 1 ? 0 : 60));
  box.append(inner);
  return box;
}

const faces = ['awake', 'asleep', 'happy', 'talking', 'surprised', 'yawning'];
const big = section('The cat, assembled');
for (const f of faces) big.append(assembledCat(`cat-head-${f}`, f === 'asleep' || f === 'yawning' ? 0.72 : 1, 0.5));
const small = section('The small cat (sizes in Mazes and Find)');
for (const s of [0.4, 0.27, 0.2, 0.14]) for (const f of ['awake', 'happy', 'asleep']) small.append(assembledCat(`cat-head-${f}`, f === 'asleep' ? 0.72 : 1, s));

for (const [title, sheet] of sheets) {
  const row = section(title);
  for (const [key, d] of Object.entries(sheet)) {
    const box = document.createElement('figure');
    box.style.cssText = `margin:0;background:${scenery};border-radius:16px;padding:8px;zoom:0.5`;
    box.innerHTML = `${toSvg(d)}<figcaption style="font-size:28px">${key}</figcaption>`;
    row.append(box);
  }
}
