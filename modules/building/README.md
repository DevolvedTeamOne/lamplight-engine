# Building

Players put up a base of their own in the running game: walls, floors, roofs, stairs, furniture, power, a garden and traps. What they build is an ordinary part of the world. It throws shadows, keeps the rain and the wind out, stops sight, sound and shots, leads or blocks paths, breaks by what it is made of, and is there again after loading.

```ts
import { building } from '../modules/building/index';
import { building as plans } from './building'; // game/building.ts: what this game allows
const base = building(plans);
boot({ ..., mods: [vehicles, friends, base, ...] }); // before atmosphere and sound
```

| File | What it holds |
|---|---|
| `types.ts` | Everything it takes. Read this first |
| `stock.ts` | The pieces, the materials and the tabs of the build bar |
| `rules.ts` | What may stand where, what it costs, what holds a roof up. No engine calls |
| `power.ts` | Who gets electricity. No engine calls |
| `does.ts` | What the furniture does: power, plants, traps, guards |
| `screen.ts` | Build mode |
| `look.ts` | Furniture, preview, wires and the pictures in the bar |
| `index.ts` | Joins it to the game: building, wear, sieges, saving |
| `test.ts` | The rules under node. `npm test -- building` also plays the game |

`npm run build -- examples/base` makes a playground with a small base that can be attacked at the press of a key.

## Playing

`B`, or down on the pad, opens build mode. The game goes on meanwhile, and walking works as always.

| | Mouse and keys | Pad |
|---|---|---|
| Build: press, drag, let go | Left button | A, with the right stick |
| Take down | Right button | X |
| Next piece, next tab | Wheel, 1 to 7 | LB and RB, left and right |
| Material, turn | Q, R | Y, LT |
| Take the piece under the cursor | Middle button | |
| Leave | B or Esc | B |

The preview is green where it can stand and red where it cannot, with the reason and the price beside it. Everything stands at once, nobody waits for a bar to fill, and an undamaged piece that is taken down gives back all it cost.

## What a game can change

All of it is optional. `game/building.ts` holds these options, and leaving the module out of `mods` turns building off.

```ts
export const building: Options = {
  free: false,                                            // true: nothing costs anything
  reach: 11,                                              // metres from the player
  refund: 1,                                              // share that comes back
  can: (p, x, y, lv, g) => y > 100 || 'Too close to town', // true, false, or a sentence that says why
  knows: (p, g) => p.id !== 'sentry' || !!g.flags.manual,  // pieces that have to be found first
  salvage: null,                                          // no scrap from furniture of the map
  night: (size, g) => (size > 30 ? { n: 8 } : null),      // an attack when it gets dark
};
```

`g.flags.noBuilding = 1` stops it for a while, for a scene or a chapter.

**A piece of your own** is a line in `pieces: [...PIECES, { ... }]`:

```ts
{ id: 'statue', name: 'Statue', info: 'Everybody should see who lives here', tab: 'home', how: 'thing', of: [], prop: 'my.statue', hp: 200, needs: { scrap: 12 } }
```

`prop` is any name `def()` from `src/props.ts` knows. `does` gives it a job from the list in `types.ts`, `gives`, `takes` and `keeps` make it electric. A prop with `use: 'bench'` or `use: 'stash'` opens the workbench or the storage.

**A material** is a line in `materials`: which stuff of `src/matter.ts` it is, how much it takes, how it looks and what it is paid with. Name another item than `scrap` and that is what players have to look for.

| Material | Claws | One metre costs |
|---|---|---|
| Wood | get through after a while | 1 scrap |
| Brick, concrete | do nothing. Explosions and trucks do | 2, 3 scrap |
| Steel | need very long | 4 scrap |

## What holds

- A flat roof or an upper floor reaches three metres past the last wall below it. It can be walked on, and the next storey stands on it. There are three storeys at most.
- A pitched roof wants walls on two of its sides.
- A wall that holds a roof cannot be taken down. It can be broken, and then the roof falls on whoever is there: see `src/falls.ts`. Mending the pitched roof closes the hole.
- Boards go over any door or window, also in houses of the map, and plates onto any wall or door. When the boards are gone, what was under them is there again.

## Power

A generator burns fuel and is loud. Solar panels work by day and less in the rain, and a battery box keeps what is left over. New electric things look for the nearest one by themselves. The wire tool joins and cuts by hand, and a switch cuts off everything behind it. Where there is too little, the oldest things get it first.

## Being attacked

`base.raid(12)`, or `base.raid({ n: 12, from: angle, far: 30 })`, sends foes that do not lose interest. With no way in they claw at wood, then go for the generator, the lamps and the garden outside. Spikes, shock plates, a sentry gun and the alarm bell work against every foe, and a friend at a guard post fights and then mends what broke, for nothing.

No foe is put inside a base while the player is away.

## From code

- `base.plan(piece, material, [x, y], [x2, y2], rot)` says what a drag would do, with `bad` on what cannot be, and `base.build(ops, true)` does it for nothing. A game can put up a first base this way.
- `base.target(x, y)`, `remove(t)`, `mend(t)`, `wear(t)`, `damaged(x, y, r)` work on what stands there.
- `base.open('wall')` opens build mode with a piece in hand. `base.size` counts all there is.
- Events: `built {n, ops}`, `unbuilt {is}`, `raid {n}`, `baseAlarm`, `harvest`, `boardsOff`, and the engine's own `broke`, `giving` and `collapse`. For modules that make things react: `live {id, x, y, lv, on, own}` where current is bare, `spill {what, x, y, lv, n}` where something leaks, and `short {id}` is listened to.

## For the engine

Walls are ordinary edges. What they are made of and look like is in `world.made`. Floors, rooms and stairs are laid over the map's cells in `world.patches`, as buildings of the type `base` with even ids from 15,000,000 on. Things are props from `world.put()`. The save holds only what was built, a few hundred bytes for a house.
