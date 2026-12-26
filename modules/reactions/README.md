# Reactions: what happens when things meet

Fuel spills, runs, and burns along the trail. Water puts out fire and makes steam, carries current, and freezes in the cold. Gas fills a room and goes off. Oil and ice make people slip, acid eats metal. The player, foes, people and animals get wet, cold, oily, burned and shocked. There are no special cases for any of it: only a list of stuffs, and a list of rules that say what happens where two things meet. Everything else follows, accidents included.

`examples/reactions` is a yard to try it in: `node build.cjs examples/reactions` makes `dist/reactions.html`.

| File | What it holds |
|---|---|
| `data.ts` | The stuffs, the rules, what solid things do, what runs out of a broken prop. Pure data with a comment on every field. Read this first |
| `sim.ts` | The ground of one level: running, spreading, burning, current. No engine, no drawing, runs under node |
| `bodies.ts` | What it does to somebody standing in it, as numbers. No engine either |
| `look.ts` | Puddles, flames, steam and sparks |
| `index.ts` | Joins all that to the game |
| `test.ts` | `npm test -- reactions` runs this and the test in the running game |

## Setting it up

```ts
import { reactions } from '../modules/reactions/index';
const react = reactions();
boot({ mods: [skills, react, atmosphere, soundModule] }); // before atmosphere and sound
```

From then on drums, pumps, hydrants, sinks and fuse boxes spill or spark when something breaks them, fire runs along what was spilled, and the player can pour out a can of `fuel` with the `O` key and light it with `E`.

## Making things happen

```ts
react.pour('fuel', x, y, 4);              // litres. It runs on by itself
react.ignite(x, y);                       // true when something caught
react.wire('fence', x, y);                // a bare live place, under a name of your choice
react.wire('fence', x, y, { on: false }); // and dead again
react.at(x, y);                           // { stuff: { water: 0.4 }, fire: 0, live: 0.8 }
react.of(g.player);                       // { wet, cold, oil } from 0 to 1, burn in seconds
```

Other modules do not import this one. They send events, which nobody hears when it is not there:

| Event in | What it does |
|---|---|
| `spill` `{ what, x, y, lv, n, by }` | Puts `n` litres down. A leak sends a little about five times a second |
| `live` `{ id, x, y, lv, on, own }` | A bare wire, or no longer. All of them are dead while `g.power` is false, except those with `own: true`, such as a generator's. They are not saved: whoever sends them sends them again after loading |

| Event out | When |
|---|---|
| `react` `{ rule, x, y, lv, by }` | Something happened. `rule` is an id from the list of rules, or `spread`, `caught`, `soaked`, `slip`, `lit` |
| `short` `{ id, x, y, lv }` | A live place touched water or metal. A game can blow a fuse |
| `shocked` `{ a, k }` | Somebody was shocked, `k` from 0 to 1 |
| `exploded` `{ x, y, kind: 'gas' }` | Gas went off |
| `impact` `{ x, y, z, r, dmg, kind }` | Fire or acid touches whatever stands here. `kind` is `fire` or `acid` |

## A stuff and a rule of your own

```ts
reactions({
  stuffs: { slime: { phase: 'liquid', tags: ['burns', 'coats'], film: 0.6, runs: 0.1, goes: 0, slip: 0.8, burn: { jump: 0.4, use: 0.02 }, look: { col: ['#2c4a1c', '#4f8a2c', '#a8e06a'], glow: 0.3 } } },
  rules: [{ id: 'curdle', a: 'slime', b: 'acid', rate: 0.5, takes: 1, gives: { gas: 2 } }],
  leaks: { vat: { what: 'slime', n: 20 } },
});
```

Read a rule as a sentence: where `slime` meets `acid`, half a litre a second goes, takes as much acid with it, and every litre of it gives two litres of gas. `a` and `b` are the name of a stuff, a tag that several stuffs have, or one of `fire`, `shock`, `cold`, `warm` and `metal`. `does` can `ignite`, `douse`, `flare`, `blast` or `eat`. Because of its tags the slime above already burns, spreads fire, and keeps people burning, without a rule for it. Rules of a game come first, and one with the `id` of a rule in `data.ts` takes its place. A mistake in a list stops the start with a sentence that names it.

| Option | What it does |
|---|---|
| `stuffs`, `rules` | More of them, or others in their place |
| `matter`, `floors`, `props` | How a material burns, soaks and conducts; which ground and which prop is made of what |
| `leaks` | What runs out of a prop that breaks. `null` for nothing |
| `pour` | What the player can pour: `{ item, stuff, litres }`, or `false` |
| `wreck` | `false` keeps fences and barrels whole, whatever acid does |

## How it fits the rest

- **Fire.** Ground that burns keeps a few of the engine's own fires (`g.fx.fires`, with `react` set) on it, at most 24. Light, smoke, fire that jumps to furniture and everybody's fear of it come from there. Any other fire lights what is spilled near it, and goes out in water.
- **Plants.** Grass, hedges and trees do not burn here. That is for a module that looks at `g.fx.fires`.
- **Weather.** Rain wets people, thins out fuel and carries current close to a wire. Frost turns puddles to ice, a warm day thaws them.
- **Moving water.** Where a game has `g.waters`, its depth counts as water, and what is more than a puddle is handed to `g.waters.add`.
- **The player's home** does not catch fire from the ground.
- **Levels.** Every level has a ground of its own, which stands still while the player is elsewhere. What runs into a hole lands on the level below.
- **Cost.** Only places with something on them are looked at, ten times a second, and those at rest once a second. Nothing spilled costs nothing. A level holds at most 6000 places of half a metre, after that the thinnest go.
- **Saves** hold what lies where, by place and by name, so lists can change. Live places made with `react.wire` are saved too, those that came as an event are not. A stuff that no longer exists is left out.

## In a game with its own renderer

`data.ts`, `sim.ts` and `bodies.ts` import nothing of the engine. A `Field` asks for the map one square metre at a time, so it does not matter how the map is stored:

```ts
import { Book, Field } from './sim';
const field = new Field(new Book(), { tile: (x, y) => ({ take: { burns: 0.5 }, indoor: true, n: 0, w: 0, z: groundHeight(x, y) }) });
field.pour('fuel', 10.2, 4.5, 3); field.ignite(10.2, 4.5);
field.step({ rain: 0, cold: 0, wet: 0, wind: 0 });          // ten times a second
for (const e of field.happened) { /* draw it, play it, hurt somebody */ } field.happened = [];
for (const c of field.all) { /* c.i / 2, c.j / 2 is the place, c.n the litres, c.fire the flame */ }
```

`n` and `w` say what the north and west side of a square let through: 0 everything, 1 gas only, 2 a trickle, 3 nothing. `tile` returns `null` where the map is not loaded: things there wait. With a `z` everything runs downhill. Use one `Field` for each floor and cellar. The chance in it comes from a stream of its own (`stream(seed)`), and `field.save()` and `field.load(data, names)` keep it, with `book.names` beside it.
