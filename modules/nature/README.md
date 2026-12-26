# Nature

Plants that live, on every map as it is: grass bends under feet and stays trodden for a while, trees can be felled, the year changes the whole map, fire leaves black ground that turns green again, and small animals go about their day. How a plant looks is the job of `src/flora`; this module says how it is doing. Without it, plants stand still in midsummer.

```ts
import { nature } from '../modules/nature/index';
const green = nature();
boot({ ..., mods: [vehicles, green, ...] }); // before atmosphere and sound
```

See it: `npm run build -- examples/nature` makes `dist/nature.html`, a year in the woods with an axe.

| File | What it holds |
|---|---|
| `types.ts` | Everything a game can set. Read this first |
| `kinds.ts` | The kinds of plants as numbers: trunk, fruit, autumn colours, days to grow |
| `year.ts` | What leaves, grass and flowers wear on any day. No engine calls |
| `fall.ts` | How a tree tips over. No engine calls |
| `grove.ts` | What has happened to the plants of this game, and how it grows back |
| `tread.ts` | The map of bent grass that the graphics card reads |
| `fell.ts` | The axe, the fall, and what lies under it |
| `burn.ts` | Where fire goes next in grass and trees |
| `life.ts` | Butterflies, fireflies, fish, flocks of birds |
| `index.ts` | Joins them to the game |
| `test.ts` | The sums under node. `npm test -- nature` runs them and the game test |

## The year

Give the climate a year and the plants follow it, together with the weather:

```ts
atmos.climate = { year: 40, start: 0.3, cold: [-0.5, 0.8] }; // 40 days from winter to winter, the game starts in spring
```

A game without `modules/atmosphere` says `nature({ year: 40, start: 0.3 })`. A game where it is always autumn says `nature({ season: 0.76 })`. With neither there are no seasons, and nothing looks different from before.

0 is midwinter, .25 spring, .5 midsummer, .75 autumn. Buds, blossom, green, the turn of the colours, falling leaves and bare branches come at slightly different days for each tree. Grass changes colour and height, fields of corn and wheat grow in spring and are cut in autumn, and nine kinds of wild flowers each have their weeks.

## Trees

- An axe takes about five blows for an oak, a heavy blow counts for more than two, a bat takes forever. `chop` sets the damage by weapon.
- A tree falls away from the blow. Everything on the line is hit: foes, people, animals, cars, the player, fences, hedges, light furniture. Smaller trees go down with it, and against a house it stays leaning. With `g.breaking` on (docs/breaking.md) it breaks the wall it leans on, if that is weak enough.
- The trunk lies in the way, low enough to see and shoot over. Cut it up and it becomes wood (`wood`: which item, `'scrap'` when left out). The stump stays.
- Explosions, a car at full speed and storms bring trees down as well.
- After `regrow` days (a third of the year, or 10) a young tree has grown up. `0` keeps things the way the player left them.
- `green.fell(x, y, angle)` does it from a scene or a trap.

| Event | When |
|---|---|
| `timber { x, y, a, k, s, by }` | A tree starts to fall |
| `impact { x, y, z, r, dmg, kind: 'tree', by }` | It lands, on a wall or on the ground |
| `logs { x, y, a, n, len, r, kind }` | A trunk is cut up. Set `taken = true` on it to make something of the logs yourself; the player then gets no wood |
| `picked { k, x, y }` | Fruit or crops were picked |
| `birds { x, y }` | A flock has taken off: somebody is there |

## Fire

Any fire on grass blackens it. Dry grass passes it on with the wind, summer more than spring, wet or snowy ground not at all. It always burns itself out. Trees and bushes that stand in flames catch, and end up black. `fire: 0` keeps fire where it was lit, `fire: 2` makes a tinderbox.

## Growing

`green.sow('tomato', x, y)` plants any kind on open ground, crops and trees alike. It grows by the day, can be picked when it is ripe, and winter takes what is left of a field. Berry bushes, apple and cherry trees of the map bear fruit in their season.

`wild` lets weeds and ivy take over, 0 to 1, for the whole map or by place: `wild: (x, y) => (x > 900 ? 1 : 0)`.

A kind of your own, or other numbers for one that is there:

```ts
nature({ kinds: { oak: { wood: 12 }, moonberry: { shape: 'bush', name: 'Pick moonberries', fruit: { col: '#8fd0ff', give: 'food', n: 3, from: 0, to: 1 } } } });
```

A new kind is drawn as an oak unless `src/flora` knows its name. New words the player reads belong in `game/lang`.

## Small animals

Scenery that notices the player: nobody can hurt it and it is not saved. Butterflies on warm days, fireflies on summer nights, fish that flee and jump, sparrows, pigeons and crows that take off when somebody comes close or something is loud, geese on their way south. `life: { birds: 0 }` leaves one out, `life: false` all.

## What it costs

In a wood of 400 trees the module takes less than a tenth of a millisecond a frame. The turning year redraws one square of 32 metres now and then, never several in one frame. A save grows by about 40 characters for a felled tree and by a few for a burnt tile.
