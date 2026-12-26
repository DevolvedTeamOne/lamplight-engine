# Trees and plants

Everything green, drawn in code: 12 kinds of trees, bushes, crops, and a floor of grass, flowers, ferns, moss, mushrooms and fallen leaves. No picture files. Look at all of it with `npm run build -- examples/forest`.

| File | Holds |
| --- | --- |
| `art.ts` | The pictures: clumps of leaves, boughs, bark, tufts, flowers. They are painted in shades only, and the plant brings the colour, so one clump serves spring and autumn |
| `trees.ts` | Every kind of tree and bush: how it is built, how tall it gets, how no two come out alike |
| `ground.ts` | What grows by itself: grass, flowers, weeds along kerbs, ferns and mushrooms under trees, lilies, fallen leaves, ivy, hedges |
| `build.ts` | The strokes: a card that faces the camera, a limb, a flat picture, a lump that only throws a shadow |
| `plain.ts` | The simple plants of earlier versions, for games that painted their own leaves |
| `portrait.ts` | One plant as a picture for a menu or a palette: `portrait('oak', 104, 84)` |

## On a map

```ts
cell.trees.push({ k: 'willow', x: 12, y: 30, s: 1 });   // s is the size, 1 is a grown one
```

| Trees, with a trunk to bump into | Shrubs, walked through | Low plants |
| --- | --- | --- |
| `oak` `maple` `birch` `poplar` `willow` `cherry` `apple` `pine` `fir` `scots` `palm` `dead` | `sapling` `bush` `berry` | `fern` `reed` `flower` `grass` `shroom` `corn` `wheat` `tomato` `cabbage` `pumpkin` |

Size, age, lean and colour follow from the place, so the same map always looks the same. Grass, flowers and forest floor need no entry: they follow from the ground, from the trees above and from how much is paved nearby. Lawns are short in town, meadows high in the country.

## Seasons, growth, fire, felling

Set these on `g.world` and call `g.world.fill(true)` when their answers change. They are asked when a piece of the map is built, never every frame.

```ts
g.world.plantLook = (t) => t.k === 'oak' ? { leaf: .6, tint: ['#b8702c', .8] } : undefined;
g.world.groundLook = (x, y) => ({ h: .4, bloom: 0, tint: ['#a08a4a', .4] });
g.world.litter = { k: 4, cols: ['#c0702c', '#d09a38'] };
```

- `plantLook(tree)` returns what is different about that plant, all of it optional: `leaf` (share of leaves left), `tint`, `bloom`, `fruit`, `age` (0 sapling, 1 old), `size`, `char` (burnt), `fall: { a, k }` (leaning over towards the angle a, k from 0 to 1), `part` (`'stump'` or `'log'`).
- `groundLook(x, y)` does the same for a tile: `h` (height of the grass, 0 bare), `tint`, `char`, `bloom`, `flower: { col, tall }` (one of your own), `wild` (left to itself: weeds between the stones, ivy on the walls).
- `litter` says how many leaves lie about, and in which colours.
- The soil between the tufts takes its colour from `g.gfx.groundCol`. Tufts follow it at their feet.

`plant(mesh, x, y, tree, look)` draws one plant into a mesh of your own, for a tree that is falling right now.

## Your colours, your pictures

- `game/art.ts` has the palette: `GRASS` for the grass, `LEAVES` for crowns, `LITTER` for how many leaves lie about.
- A game whose picture sheets paint `leaves`, `needles` or `bark` keeps the plain plants those were painted for. `export const PLANTS = 'drawn'` in `game/art.ts` switches to these, `'plain'` switches back.
- The pictures take 13 of the 255 layers. If a game has so many of its own that they do not fit, it gets the plain plants too.

## A new kind

Add it to `KINDS` in `trees.ts`: bark, height and width of the trunk, a leaf picture, two greens, and a list of lumps that make the crown. Then add its name to `TALL`, `REACH`, `SOLID` if it has a trunk, the list in `src/api.ts`, and the palette in `modules/editor/catalog.ts`. A new leaf goes into `art.ts` as a few characters: each digit is a shade.

## What it costs

A dense wood is about 3,300 rectangles for every 32 by 32 metres, slightly fewer than the plain plants took. They are built once, 2 ms for each piece of the map, and a crown hands the lamps and the sun a few large rectangles for its shadow instead of its leaves. In the vertex data, bit 128 marks a plant card (texture place packed in `aB`), and the fourth byte of the normal says whether it is only seen (above 0) or only throws a shadow (below 0).
