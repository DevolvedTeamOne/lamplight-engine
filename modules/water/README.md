# Water

Waves, swimming and boats, on every tile of water the map has. With the option `flow` the water moves as well: rivers have a current, streets and cellars flood and drain, dams break. Without this module water stays as it was: flat, and nobody gets in.

```ts
import { water } from '../modules/water/index';
const lake = water();
boot({ ..., mods: [vehicles, lake, ...] }); // before atmosphere and sound
```

| File | What it holds |
|---|---|
| `types.ts` | Everything it takes. Read this first |
| `swim.ts` | How a body moves in water. No engine calls |
| `boat.ts` | How a boat moves, and the three kinds. No engine calls |
| `look.ts` | Boats and swimmers as parts |
| `flow.ts` | Moving water on the map: what is a wall to it and what a hole, sources, tides, saving. The arithmetic itself is in `src/flood.ts` |
| `wade.ts` | What moving water does to people, animals, cars and loose things |
| `index.ts` | Joins them to the game: getting in and out, wakes, sounds, saving |
| `test.ts` | The rules under node. `npm test -- water` |

The swell itself is in `src/waves.ts`, because the ground shader draws it from the same table the boats ride on. `src/shore.ts` knows how far it is to the bank.

## Water

- Depth follows the distance to the bank: 0.3 m at the edge, 0.42 m more for each metre, at most 4. `depth: (shore, x, y) => metres` replaces that.
- `look: (x, y) => 'swamp'` says what kind of water is where. The kinds are in `src/water/looks.ts`.
- The swell grows with wind and rain, and from the bank outwards, with its full height 14 m from any bank. Ponds only ripple. `swell: (g) => metres` sets it yourself.
- `lake.depth(x, y)` and `lake.wave(x, y)` answer for any place. `lake.sea.ring(x, y, strength)` makes a ring, for a stone or a fish.
- Pools in cellars and upstairs are shallow and have no waves.

## Swimming

Walk into the water. Up to 1.15 m people wade, slower with every step, then they swim. Sprint swims faster and costs stamina. Holding crouch goes under where it is 1.6 m deep or more, letting go comes up. Whoever is under water is not seen. The air lasts 24 seconds, less when swimming fast, then it hurts.

- `gift: (g) => ({ swim, breath })` makes somebody faster or gives them more air, for clothes and skills.
- `swim: false` keeps people out of the water. Boats still work. A function decides it from moment to moment: `swim: (g) => g.player.y > 0`.
- Foes, animals and companions do not swim. A flood they are caught in lifts and carries them. Friends wait at the bank, or come along in a boat.

## Boats

Put a spot on the water in `genCell` or in the map editor, with the tag `boat.` and the kind. `a` is the direction, `name` and `col` are optional:

```ts
spots.push({ tag: 'boat.rowboat', x, y, data: { a: 0 } });
```

| Kind | Top speed | Seats besides yours | |
|---|---|---|---|
| `rowboat` | 2.9 m/s | 2 | Makes no noise |
| `motorboat` | 13 m/s | 3 | Climbs onto its own wave and planes |
| `launch` | 7.5 m/s | 7 | Heavy, hardly minds the waves |

They are driven like cars: gas, brake and reverse, left and right, handbrake for a tight turn. Getting out next to land puts you ashore, otherwise you jump in. A boat the player has used stays where it is left.

More kinds, or other numbers for these:

```ts
const lake = water({ boats: { ferry: { ...BOATS.launch, name: 'Ferry', L: 14, W: 4.5, seats: 12 } } }); // BOATS is in boat.ts
```

`style` is `oars`, `motor` or `cabin` and decides the shape and the sound. `lake.add(kind, x, y)`, `remove(id)`, `board(boat)`, `leave()` and `helm({ throttle, brake, steer, hand })` are there for stories and tests.

## Water that moves

```ts
const lake = water({ flow: { rivers: [{ pts: [[0, 300], [900, 340]], w: 20, speed: 1.5 }] } }), flow = lake.flow!;
```

Without `flow` nothing here applies, and a game plays as before. With `flow: {}` this happens by itself:

- Water runs downhill, around walls, through doors, windows and holes, and down stairs into cellars. It finds its level, and drains or seeps away again. What leaves one place arrives in another, so nothing is lost on the way.
- A closed door leaks, and gives way under half a metre of water. Glass takes a little less, a garage door more. An event says so: `floodBreak { x, y, code }`.
- Long, hard rain gathers on streets and in hollows. Grass and earth drink it.
- Wading slows people down, a strong current takes them along, and where it is deeper than 1.08 m the player swims, in the street as well. Animals look for the shallows, and nobody picks a path through more than 0.85 m.
- An engine takes in water at 0.6 to 0.95 m, depending on the car, and stalls until the car stands dry for a while: `carStalled { v }`. In deeper or faster water cars drift.
- Boats run over flooded streets, and lie on the ground when the water has gone. A boat somebody has used goes with the current, unless `moored` is set. Going ashore from it ties it up.
- Bodies, dropped things and everything from `modules/loose` float, sink or roll along by weight.

What a game can do with it:

| | |
|---|---|
| `flow.source({ id, x, y, lv, rate, left, r })` | Water that keeps coming, in cubic metres a second: a burst main 0.4, a broken dyke 10. Below 0 it is a pump. `left` is how much there is in all. `flow.stop(id)` ends it |
| `flow.add(x, y, litres, lv)` | A bucket or a tank, all at once |
| `flow.raise(metres, secs)` | High water: rivers and lakes rise, leave their banks above 0, and go back |
| `flow.at(x, y, lv)` | `{ depth, top, vx, vy }` at a place. The same as `g.waters?.at(x, y)`, which any module may call |
| `flow.pool(n).level` | How high the water behind a dam still stands |
| `flow.dry()` | All of it is gone |

And what it takes, all optional:

- `rivers`, or `current: (x, y) => [vx, vy]` by your own rule. Strongest in the middle, weak at the banks.
- `tide: { metres, hours }` for the sea.
- `pools: [{ x, y, w, h, level, area }]` for water behind a dam. Break the wall with `world.setEdge`, or with `src/wreck.ts`, and it runs out and sinks.
- `ground: (x, y, level) => metres` for hollows and banks of earth. Only water knows them, the picture stays flat.
- `rain`, `drain` and `push` make rain, drying and the strength of a current stronger or weaker. A spot with the tag `drain` swallows water around it.

`g.waters` holds the water around the player for whoever draws or uses it: height of the surface, depth and flow for each tile, with mud, kind, wetness and foam. `g.waters.splash(x, y, kilograms, speed)` makes rings and the sound, and sends `splash { x, y, z, k, kind }`. `buoy()` in `src/flood.ts` floats anything of your own.

Only blocks of 16 x 16 tiles where something moves are worked on. A flooded street takes about 0.3 ms a frame, a window under water from edge to edge about 2 ms, still water and dry land nothing. A flood that the player leaves behind is kept in the save, in a few kilobytes, and dries by the clock.

`examples/flood` has a dam, a river, cellars and a button for everything here.

## Events

`swim { in }`, `boatIn { boat, fresh }` (fresh: for the first time), `boatOut { boat, ashore }`, `boatBump { boat, k }`.

While somebody swims or sails, `player.vehicle` is set, with `afloat: true` and `kind` `'swim'` or `'boat'`.

## Limits

- The world is flat, so a bridge is a bank to a boat. Leave a gap where boats should pass.
- Floods are worked out for the 160 x 160 tiles around the player. Water that reaches the edge of that runs off.
- How the water looks is told in `src/water/README.md`. With the Plain level there is nothing to see below the surface.
- Boats have no fuel and take no damage. Listen to `boatBump` if yours should.
