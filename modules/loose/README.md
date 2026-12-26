# Loose things

Crates, barrels, chairs, bottles and about forty other things can be shoved, carried, thrown, stacked and smashed. What moved or broke stays that way. Without this module they stay where the map puts them.

```ts
import { loose } from '../modules/loose/index';
const things = loose();
boot({ ..., mods: [skills, things, vehicles, ...] }); // before vehicles
```

`npm run build -- examples/smash` makes a yard full of them to try it out.

| File | What it holds |
|---|---|
| `kinds.ts` | What is loose, how heavy it is, what it is made of and how much it takes |
| `sim.ts` | How boxes, drums and balls fall, slide, tip over and pile up. No engine calls |
| `index.ts` | Joins it to the game: hands, blows, cars, pieces, noise, saving |
| `test.ts` | The rules under node. `npm test -- loose` |

A thing nobody has touched is an ordinary prop of the map. One that has come to rest is a prop again: it blocks the way of the player, foes and path finding, and can be searched. Only what moves is worked out.

## In play

- **Shove:** walk against it. The lighter it is, the faster it goes. Above 75 kg it does not move.
- **Carry:** the use key picks it up. Attack throws it, the use key puts it down. Large things are held with both arms and slow you down. A hard hit, going down, two foes holding on, a car, another level or a cutscene open the hands.
- **Smash:** bats, bullets, blasts, cars and a hard landing. It falls into the boxes it is drawn with. What was still inside drops out, but only if nobody has searched it yet.
- **Tip over:** the use key tips a table, a desk, a bench or a shelf onto its side, away from you. A table on its side is cover: crouch behind it and most bullets go into the wood, until it breaks. A tall shelf bars the way.
- **Spill:** books, tins, bottles and boxes come off a shelf one by one when it is struck and all at once when it falls. The tins and bottles can be picked up and thrown.
- **Leak and burn:** a bullet makes a hole in a drum and it runs out. The next one, or a fire nearby, lights it: it shoots off with a jet of flame and blows up, the harder the more was left in it. An empty drum is only a drum.
- **Wear:** what is half gone has lost a leg, a lid or a board. Wood, card and cloth burn to black pieces, acid eats metal.
- **Hold a door:** a foe that cannot get past a crate hammers at it until it gives. How long depends on the crate.
- **Fall:** when a floor goes (`giving` and `collapse`, see [breaking](../../docs/breaking.md)), what stood on it rattles, falls and lands on the level below.
- Whoever is in the way of a thrown thing is hurt, and the crash lures foes. `barrel` and `redbarrel` go up in flames.

## Your own kinds

```ts
const things = loose({
  kinds: {
    statue: { mass: 70, hp: 120, stuff: 'stone' },   // any prop by its name
    crate: { mass: 40 },                             // other numbers for one of these
    bench: null,                                     // stays where it is
  },
  can: (prop, g) => prop.tag !== 'altar',            // asked before a prop of the map is touched for the first time
});
```

`stuff` is `wood`, `metal`, `glass`, `pottery`, `stone`, `plastic`, `card` or `cloth`. `carry` is `'hand'` or `'arms'`; left out, it can only be shoved. `shape` is `'cyl'` or `'ball'`; left out, it is a box. `blast: [radius, damage]` makes it go up. `tip: true` lets it be tipped over. `holds: { from: 7, as: 'books' }` says which boxes of its model come off, from that number on, and as what: `books`, `goods`, `boxes` or `desk`. `leak: { what: 'fuel', n: 12 }` is what runs out of a hole, in litres. `carry: false` as an option keeps the player's hands empty, `pieces` is how many bits of broken things stay lying (300, the oldest go first), and `logs: 'scrap'` turns the logs of a felled tree into logs that roll and can be carried, each worth one of that item when it breaks.

## For stories and tests

| | |
|---|---|
| `spawn(kind, x, y, { z, a, lay, vx, vy, vz, lv, tint, tag, by })` | Puts one into the world. With a speed it flies, with `lay` it lies on its side |
| `wake(prop)` | Turns a prop of the map into a thing that moves |
| `knock(thing, vx, vy, vz)` | A push, in metres a second for 25 kg |
| `smash(thing)`, `remove(thing)` | Breaks it, or takes it away without a trace |
| `tip(thing, angle)` | Over it goes |
| `pierce(thing)`, `ignite(thing)` | A hole in a drum, and fire in it |
| `pick(thing)`, `hurl(x, y)`, `drop()`, `held` | The player's hands |
| `owns(prop)` | Whether this module moves and breaks it. Other modules ask through `g.loose` and then leave it alone |
| `things` | All that were moved or put there, by number |

`by` says who set it moving: `'player'` makes the player answer for whom it hits.

It listens to `impact` (melee, gun, blast, shove, claw, car, fire, acid, tree, water), `giving`, `collapse` and `logs`. A leak sends `spill { what, x, y, lv, n, by }` five times a second, for a module that draws and burns what lies on the ground.

Events: `pickedUp { thing }`, `threw { thing }`, `broke { what: 'thing', x, y, lv, stuff, by, thing }`.

## Limits

- A thing that lies still blocks a rectangle along the map's axes. One that lies askew takes up a little more than it seems to.
- What is wider than a door does not go through it, and nobody climbs over a crate.
- In a shallow river (`g.waters`) heavy things lie on the bed. In water without a bed they are gone.
- Outdoors a fast thing can fly over a wall 3 m high.
- The map may squeeze furniture into a gap too narrow for it. When it is touched it can hop up onto its neighbour.
