# World generator: a number becomes a country

A seed and a few settings give a whole country: sea with beaches and bays, hills, rivers that run downhill and reach the water, farmland, woods, marsh and crags, towns joined by roads that look for a place to cross, farms, caves to walk into and landmarks that stand alone. **The same recipe always gives the same map.** What comes out is a map of [`modules/towns`](../towns/README.md), so everything that works there works here: the lists of buildings and streets, ways by road, the picture tool and the map editor. A designer can generate, change things by hand, and generate again without losing them.

`examples/worldgen` is a country to walk through, with a button for every kind and for the next number: `node build.cjs examples/worldgen` makes `dist/worldgen.html`.

## Three ways to use it

**In the map editor.** `npm run editor`, then "A whole world". Pick a kind, move the sliders, watch the plan change, press the button. Everything can be changed by hand afterwards, and "Grow it again, keep my changes" moves the sliders under a map you already worked on.

**On the command line.** The way for a game that is going to be released, and for large worlds:

```
node tools/world.cjs --kind jungle --seed 7                                  dist/world.json, and a picture of the plan beside it
node tools/world.cjs --kind mixed --seed 7 --cells 64 --out game/world.json  4 x 4 km, where the game can import it
node tools/world.cjs --plan --seed 8                                         only the picture, to look for a good number
node tools/world.cjs --again game/world.json --wet 0.8                       the same map with more rain, changes by hand kept
```

It walks the finished map and exits with an error when a door, a cave or a landmark cannot be reached. `node tools/map.cjs game/world.json --town town1` shows a part of it closely.

**In code.** For a new country in every game:

```ts
import { recipe, worldMap } from '../modules/worldgen/index';
export const map = worldMap(recipe({ kind: 'islands', seed: 7 }), { inside: rooms() });
export const land = map.land;          // for boot()
```

A map in a file is read with `landOf`, as any other: `landOf(file as unknown as MapDoc, { inside: rooms() })`. If it came from this generator, add `import '../modules/worldgen/props';`: it holds the shapes of the standing stones, the lighthouse and the rocks. Without it they are simply not drawn.

## The recipe

`recipe({ ... })` fills in what is left out, from the kind and the size.

| Field | What it does |
|---|---|
| `kind` | `temperate`, `desert`, `jungle`, `snow`, `islands`, or `mixed`: snow in the north, desert in the south |
| `seed` | another number, another country |
| `cells` | the side of the map in cells of 64 m, 12 to 128. 32 is 2 km. It cannot change once a map has been worked on |
| `sea`, `hills`, `wet` | 0 to 1: how much is water, how high and steep it is, how much rain falls on it. Rain makes rivers, lakes, marsh and woods |
| `towns`, `farms`, `caves`, `marks` | how many. What does not fit is left out, and `notes` says so |
| `region`, `name`, `drive` | as in a `MapSpec` of `modules/towns` |
| `pins` | towns and places with a position of their own. They stay there, and the rest of the country keeps out of their way |
| `keep` | squares of 64 m where nothing new may be planned. `regrow` fills this in |

Each stage has its own chance: a sixth town leaves the other five and every river where they are.

**A place of your own** goes into `pins`:

```ts
recipe({ seed: 7, pins: [{ place: { id: 'camp', name: 'Ridge Camp', x: 900, y: 640, ground: 'camp' } }] })
```

It gets a road, and where the sea would have been there, there is land. For a ground you drew yourself, lay the map out in two steps: `layMap({ ...specOf(plot(r)), grounds: { ...MARKED, mine } })`.

## What comes out

`generate(recipe)` gives a `MapDoc`, plain JSON. `worldMap(recipe, hooks)` gives a finished `TownMap` with `plot` and `notes` beside it. `plot(recipe)` is the plan alone, fast enough for a preview while a slider moves; `picture(plot, size)` draws it without a canvas.

- `doc.lie` holds the lie of the land in three small grids: which country is where, the shore, the height. `lieOf(doc)` from `modules/towns` reads it. `world.land.land(x, y)` tells the game: `{ cold, clime, high }`. Weather uses `cold`, so it snows in the north of a mixed country and rains in the south.
- The ground stays flat to walk on. Height decides where rivers run, what grows and where roads go, and shades the map; it is not a slope under the feet.
- Rivers and sea for `modules/water`: `water({ look: waterLook(doc), flow: { rivers: currents(doc) } })`, both from `modules/towns`.
- Every town, farm, cave and landmark is a site, `map.site('cave1')`. Fixed names: `square`, `home` and `inn` in the first town, `lighthouse`, `stones`, `ruin`, `oasis`, `camp`, `cave1` and on, `farm1` and on, `town1` and on.
- In each cave the spot `cave.cave1` is at the mouth and `cave.cave1.end` at the far end, beside a chest that can be searched like a crate.
- No people, no foes and no story come with it. Towns have the foes their style has in `modules/towns`; a game fills the rest.

## Changing it by hand, then again

`regrow(doc, recipe)` compares the map with what the generator had made, and keeps every difference: houses moved, trees taken away, ground painted, people placed, names changed. Then it makes the country again around them.

- A town or a place with a change in it stays where it is, with its name.
- A house you touched keeps its garden and everything in it.
- Where something new would stand in something of yours, yours wins. `dropped` counts these, `kept` counts your changes.
- What you removed does not come back, as long as the new country would put the same thing there.
- A map made by another version of the generator is left alone, with an error that says so. It still plays and can be edited. For this reason a released game ships the file, not the recipe.

## Cost

Nothing per frame. Measured on the four cores of a cloud computer: a plan of 2 km in 0.1 to 0.4 s, a finished map of 2 km in 0.4 to 1.2 s and under 0.9 MB, a plan of 8 km in 3 s.

A map without `lie` is laid out exactly as before this module existed.

## Files

| File | What it holds |
|---|---|
| `types.ts` | The recipe and the plan, with a comment on every field. Read this first |
| `index.ts` | `recipe`, `plot`, `generate`, `worldMap`, `picture`, the six kinds |
| `ground.ts`, `rivers.ts`, `climes.ts` | Height and sea, where water runs, what grows where |
| `sites.ts`, `roads.ts`, `names.ts` | Where towns, farms, caves and landmarks go, the roads between them, their names |
| `marks.ts`, `caves.ts`, `props.ts` | How landmarks and caves look |
| `again.ts` | `regrow`: again, with the changes kept |
| `test.ts` | `npm test -- worldgen` |

To take the module out, delete `modules/worldgen`, `examples/worldgen`, `tools/world.cjs`, `modules/editor/world.ts` with its button in `modules/editor/index.ts`, and `tests/play/editor-world.cjs`.
