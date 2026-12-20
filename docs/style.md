# Visual style

How the game looks. These rules apply to any new drawing or background.

The look is inspired by the general visual language of painted preschool series: fat, friendly shapes, warm pastel colour and painted light. **Nothing concrete is copied from any of them**: no characters, animals, houses, places, objects, logos, typefaces or framings. The hero is the game's own blue-grey cat with a red cape, collar and star. If something in the game made someone think "this is from that series" because of a particular object, that object should be changed.

## Rules

1. **No common dark outline.** A shape that needs a border gets a darker tone of its own colour, 5 to 7 px wide (`outlineOf`, `ownLine`). The cat, whatever can be touched and whatever must be found get a border; backgrounds and scenery do not. Dark navy (`#3d405b`, `#2b2d42`) is not used.
2. **Blocks of colour, not line drawing.** Each thing is a few big patches: body, belly, inside of the ear. Detail goes in as a shape of colour (stripes, folds), not as a line.
3. **Fat, rounded geometry.** Rectangles with very round corners. Nothing thin or pointed.
4. **A minimal face.** Small oval eyes with a big white highlight, a small nose, a one-line mouth. Expression lives in the shape of the eyes (∪ asleep, ∩ happy). The highlight is what keeps the charm, and what is still visible when the cat is small.
5. **Warm, slightly muted pastel.** The hero red is the only saturated colour on screen, and it belongs only to the cat and to what must be found. Everything else stays away from red: blue, yellow, sage, lilac, slate. Roofs are never terracotta; nothing is orange.
6. **Painted light.** Soft gradients (sky from blue to cream, a lighter wall where the window lets light in), a halo around the sun, a patch of sun on the floor, big diffuse washes.
7. **Tinted shadows.** A blue-violet ellipse, `PALETTE.shadow`, at 16 to 20% (`SHADOW_ALPHA`), or the darker tone of the floor (`shadowOn`). Never grey or black.
8. **A light paper grain** over backgrounds, never over characters or touchable things, so that those read crisply.
9. **A frontal, layered scene.** Hills in layers, a wide band of ground, things seen from the front.

## Palette

Everything lives in `src/game/colors.ts`. `PALETTE` holds the colours as `'#rrggbb'` strings (for SVG and canvas) and `COLOR` holds the same colours as numbers (for Phaser). Some older `COLOR` names (`red`, `sky`, `cream`, `ink` and so on) still exist and point into the new palette.

| Group | Swatches |
|---|---|
| Sky and light | `skyTop` `skyHorizon` `haze` `sun` `sunGlow` `cloud` `cloudShade` |
| Garden | `farHill` `hill` `grass` `grassShade` `leaf` `leafLight` `trunk` |
| Warm neutrals | `cream` `wall` `wallLow` `wood` `woodDark` `path` |
| Cat | `fur` `furLine` `furMark` `furLight` `belly` `bellyLine` `earInside` `nose` `blush` `eye` `mouth` `tongue` |
| Hero red | `red` `redLine` `redLight` `star` `starLine` |
| Decoys and doors | `blue` `yellow` `sage` `lilac` `slate` `teal`, each with its own `…Line` (and `blueLight`). The doors use `DOOR_TONES` (`src/art/house.ts`) |
| Night | `nightTop` `nightLow` `nightHill` `nightHillFar` `moon` |
| Shadows and text | `shadow` `asphalt` `ink` (only for text on the adult screens, never as an outline) |

Helpers: `darker(color, amount)` and `lighter(color, amount)` keep the hue; `outlineOf(fill)` gives the shape's own border; `ownLine(fill, width)` gives the SVG attributes for that border; `shadowOn(ground)` gives the opaque shadow on a ground; `shadowEllipse(cx, cy, rx, ry)` gives the tinted shadow ellipse in SVG. For the hero red use `PALETTE.redLine` as the border, not `outlineOf`.

## How to draw a new thing

Write SVG as text in the scene's sheet (`src/art/<name>.ts`). Models: `src/art/cat.ts` and `src/art/toys.ts`.

```ts
import { PALETTE as P, darker, lighter, ownLine } from '../game/colors';

'toy-cube-blue': {
  width: 150, height: 150,
  body: `<rect x="7" y="7" width="136" height="136" rx="30" fill="${P.blue}"/>
    <rect x="26" y="22" width="98" height="20" rx="10" fill="${lighter(P.blue, 0.45)}" opacity="0.8"/>
    <rect x="7" y="7" width="136" height="136" rx="30" fill="none" ${ownLine(P.blue, 6)}/>`,
},
```

- Start with the big patch of colour; on top of it a lighter band at the top and, if volume is needed, a darker one at the bottom (clipped with a `clipPath`); the shape's own border goes last, as an unfilled stroke, so that it covers the joins.
- Leave 6 to 8 px of margin inside the canvas so that the border is not cut off.
- No SVG filters (`feTurbulence`, blurs) in the sheets: they are expensive to load.
- **Never repeat an attribute on the same tag** (for example `ownLine(...)` and another `stroke=`): the browser will not load the drawing. `tests/art.test.ts` checks this.

## How to make a scene's background

Use `paintedBackground` (`src/game/backdrop.ts`). It paints once with the 2D canvas, puts the result below everything and extends it to cover any screen:

```ts
import { paintedBackground } from './backdrop';
import { DAY_SKY, gardenLayers, roundRect } from '../art/paint';
import { PALETTE as P } from './colors';

paintedBackground(this, {
  key: 'bg-garden-street',            // unique per background; reused when the scene is entered again
  sky: DAY_SKY,                       // gradient from top to bottom
  skyEnd: 900,
  glows: [{ x: 1650, y: 170, r: 320, color: P.sunGlow, alpha: 0.9 }],
  layers: gardenLayers(640),          // hills from back to front; or your own list of { y, color, wave }
  washes: [{ seed: 9, count: 10, area: [0, 720, 1920, 160], color: P.grassShade, alpha: 0.4 }],
  paint: (ctx) => roundRect(ctx, 0, 868, 1920, 40, 0, P.path), // the fixed scenery, in canvas coordinates
});
```

- The grain goes on top by itself (option `grain`, 0.4 by default; `0` for none). For two backgrounds that fade into each other (day and night in the goodbye), paint both with `grain: 0` and call `addGrain(this)` once.
- Everything fixed that is not touched (window, rug, pavement, hills) goes in `paint`, so that it gets the grain and costs nothing per frame. What moves or can be touched goes separately, as an image on top.
- `resolution` is 0.5 by default: the background is painted at half size and stretched, which softens the edges on purpose. If there are big sharp shapes, raise it to 0.75.
- The colours of `glows` and `washes` must be `'#rrggbb'`.
- The canvas is painted plus 600 px at the sides and 360 above and below; beyond that the edges are stretched and filled with the first colour of the sky and the last of the ground. Always check at 2400×1080 and 1600×1200.

## Do and do not

| Do | Do not |
|---|---|
| A border in the shape's own tone, 5 to 7 px | A common navy or black outline |
| Small oval eyes with a white highlight | Big eyes with a coloured iris |
| Red only on the cat and on what must be found | Red or orange on backgrounds, roofs or decoys |
| Blue-violet shadows at 16 to 20% | Grey or black shadows |
| Grain only on the background | Grain on the cat or on touchable things |
| Soft gradients and washes | SVG filters in the sheets |
| The caped cat as the hero | Any character, object or place from another series |

## Reviewing

`/preview.html` shows every sheet over the painted background, the cat assembled with its six faces, and the cat at the small sizes used in the maze and in find-it scenes.
