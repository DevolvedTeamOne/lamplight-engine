# Towns: roads, neighbourhoods, landmarks and whole maps

A few lines of text become a map of any size: towns in very different styles, the roads between them, houses with rooms and furniture, squares, parks, rivers and open country. The result is what the engine asks for (`land`), plus the lists a game needs: every building with its use, every street, and a road network to find a way on.

`examples/towns` is a working example: seven towns in seven styles on 3 x 3 km, in 25 lines. `node build.cjs examples/towns` makes `dist/towns.html`.

| File | What it holds |
|---|---|
| `types.ts` | Everything you can write and everything you get, with a comment on every field. Read this first |
| `styles.ts`, `kinds.ts`, `grounds.ts` | The nine styles and sixteen lands, the 26 kinds of buildings, the eight grounds. Pure data, copy a line to make your own |
| `streets.ts` | The six ways to lay out streets |
| `plan.ts` | `layMap(spec)`: from a `MapSpec` to a `MapDoc` |
| `land.ts` | `landOf(doc)`: from a `MapDoc` to the `Land` for `boot()` |
| `roads.ts` | The road network and `route` |
| `lie.ts` | Many countries on one map, with a sea: `lieOf(doc)`, and `currents` and `waterLook` for `modules/water` |
| `rocks.ts` | Shapes of natural rock, for crags and caves |
| `check.ts` | `checkMap(land)`: walks any map and says what is wrong with it |
| `picture.ts` | A map as an image, without a browser. `tools/map.cjs` uses it |

## A map in one minute

```ts
import { townMap } from '../modules/towns/index';
export const map = townMap({
  cells: 16, region: 'home', land: 'green', start: 'square', home: 'home',
  towns: [
    { id: 'ash', name: 'Ashford', style: 'midtown', x: 300, y: 520, r: 170,
      landmarks: [{ id: 'square', name: 'Market Square', ground: 'marketplace' }, { id: 'home', name: 'Your place', kind: 'house', at: 'se', sign: false }] },
    { id: 'mill', name: 'Millbrook', style: 'village', x: 780, y: 420, r: 110 },
  ],
  places: [{ id: 'camp', name: 'Ridge Camp', x: 560, y: 820, ground: 'camp' }],
});
export const land = map.land;
```

Then look at it, before starting the game:

```
node tools/map.cjs game/map.ts                       the whole map in dist/map.png, what is on it, and all checks
node tools/map.cjs game/map.ts --town ash            one town, 3 pixels for a metre
node tools/map.cjs game/map.ts --at 560,820,120      120 x 120 m around a point
```

It exits with an error when a door, a landmark or a place cannot be reached on foot. `NOTE` lines say what did not fit. **Look at the picture after every change**, and change `seed` when a town came out dull: the same seed always gives the same map, another one gives another map with the same places.

The size (`cells`) is part of every save, and so is where things stand. Settle the map before people start long games.

## Styles

| Style | Streets | Looks like |
|---|---|---|
| `midtown` | grid | brick and siding, shops along the main street, houses with gardens |
| `oldtown` | crooked lanes | stone and timber on cobbles, a wall around it |
| `suburb` | loops and dead ends | houses with lawns and hedges |
| `neon` | grid, wide main streets | tall blocks, lit signs, arcades and bars |
| `canals` | grid with water | narrow brick houses along quays |
| `rings` | rings and spokes | pale offices and villas around one square |
| `village` | one winding road | cottages and barns |
| `frontier` | wide grid | planks, sand, boardwalks |
| `works` | large grid | halls, yards and warehouses |

Lands for the country between them: `green`, `pines`, `desert`, `snow`, `waste`, `jungle`, `farmland`, `marsh`, `crag`, `snowcrag`, `beach`, `shingle`, `meadow`, `woods`, `oasis`, `scrub`.

A map has one land, or many: `lie` in a `MapSpec` or `MapDoc` says which country lies where, where the sea is and how high the ground is. `modules/worldgen` writes it from a number, `lieOf(doc)` in `lie.ts` reads it. Without it a map is laid out as it always was.

Within a town, `quarters` give neighbourhoods their own name, school, foes, mix of buildings and walls (`look`), on the same streets. To make a style of your own, start from one that is close:

```ts
styles: { harbour: { ...STYLES.works, pattern: 'lanes', walls: { ext: ['brick'], cols: ['#7a4a40'], roofs: ['#3a414e'] }, mix: { ...STYLES.works.mix, main: { bar: 3, inn: 1, shop: 2 } } } }
```

Do that for every game. Two games with the built-in styles as they are will look like siblings.

## Landmarks and places

- A landmark with a `kind` is a building on a street, as near as possible to `at`. With a `ground` it is an open piece of land with a street around it: in a grid it fills the block that fits best, so its size can differ from what was asked.
- A place stands outside of towns and gets a track to the nearest road.
- Both end up in `map.sites` as `{ id, name, kind, x, y, w, h, at }` and as a spot with the id as its tag, so `world.find('camp', x, y)` works. `at` is a point somebody can walk to.
- `yard` and `camp` have cover and more than one way in, for guards and for modules that let sides hold places.
- `roads` replaces the automatic roads. `via` leads one around a lake.
- `drive: { models, share }` turns some of the parked cars into ones to drive (`car.<model>` spots, see `modules/vehicles`).

Kinds of buildings: cottage, villa, rowhouse, flats, house, shack, shop, market, bakery, diner, bar, inn, office, tower, garage, warehouse, factory, workshop, barn, clinic, police, school, church, hall, station, arcade. Grounds: square, marketplace, park, yard, graves, parking, camp, farm.

## What a game can ask

```ts
map.near(x, y, 80, 'food')        // buildings by use, nearest first: home shop food drink work store care faith order fun
map.building(id).out, .hall       // a step outside its front door, and a step inside
map.streetAt(x, y)?.name          // "Main Street"
map.route(x, y, tx, ty)           // from crossing to crossing, for traffic, deliveries and people on long walks
map.nodes, map.links              // the network itself, with the line of every stretch
map.lane(link.id, node.id)        // the line a vehicle follows along that stretch, leaving that crossing
map.site('camp')
```

Roads are stored as centre lines with a half width (`street.look.half`), not as lanes. Every road has one lane each way, and `lane()` works its line out: on the right of the middle (`left` as third argument for the other side), clear of parked cars, from a little after one crossing to a little before the next, so that there is room for the turn. For traffic: drive along `lane(link, a)`, pick another link of the node at its end, and join the two lines with a curve.

Routines, crowds and traffic can be built on these lists. `world.path()` is still the way to walk the last 60 m.

## The document

Between the spec and the game stands `map.doc`, a `MapDoc`: plain JSON with one list for each sort of thing (streets, patches of ground, buildings, walls, props, trees, spots, sites), all in whole-map metres. An editor can load it, change it and call `landOf(doc)` again. That takes a few milliseconds, because cells are only drawn when somebody comes near.

- Later entries win. `of` ties an entry to its owner: everything with `of: 'b12'` goes with building 12.
- Furniture is not in the document. It comes from the kind of the building. `bare: true` leaves it out, and `furniture(placed, kind)` returns it as props to put in the list instead. `bare: 'all'` leaves out the stairs as well.
- `lv` puts ground, walls, props and spots upstairs (1, 2, ...) or into a cellar (-1). `stairs` lists flights besides those in the buildings: `{ x, y, lv, up }`, from `lv` to the next floor.
- Ground lies under the buildings. With `floor: true` it is laid inside them instead, and `tint` gives it a color of `GTINT`.
- Names the engine does not know are skipped, so a document from a newer version still opens.
- To keep a generated map and change it by hand from then on, save `JSON.stringify(layMap(spec))` to a file and use `landOf(file)`. About 1.5 MB for 1,650 buildings.

## Adding what the format cannot do

```ts
townMap(spec, {
  inside(p, b) { /* furnish b yourself. p is a pen in world metres that leaves out what lies in other cells */ p.prop('sofa', b.x + 2, b.y + 1); },
  finish(p) { /* the last hand on every cell */ },
});
```

Both run again whenever a cell is loaded, so use `hash()` or `p.rnd()`, never `Math.random()`. `shell()` and `plain()` in `land.ts` show how the walls and the plain rooms are drawn.

## Limits

- Buildings stand along the axes, also on slanted streets. The engine's walls do.
- Rooms are plain: one room on each floor with furniture along the walls, and stairs. For real ones, `townMap(spec, { inside: rooms() })` with `rooms` from `modules/editor/rooms.ts`, or furnish them yourself in `inside`.
- Rivers are crossed by roads as flat bridges. Nothing drives or sails under them.
- Around 1,650 buildings on 3 x 3 km are laid out in about a second at the start. For something much larger, make the document once and save it.
