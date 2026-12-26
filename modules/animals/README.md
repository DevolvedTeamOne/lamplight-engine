# Animals: coats, gaits and small habits

No two deer alike, and the same scarred old buck in the same wood each time. Fawns with spots, grey muzzles, winter coats. Mud climbs up the legs, rain darkens and clumps the fur, snow lies on the back, wounds show. Flanks breathe, faster after a run. Ears turn to a noise, tails swish, a hind leg rests. A foot on the ground stands still, in walk, trot and gallop.

It decides how animals **look and move**. What they do stays with `modules/creatures`, or the plain ways of the engine.

Try it: `npm run build -- examples/animals`, then open `dist/animals.html`. B switches between before and after.

```ts
import { animals } from '../modules/animals/index';
const fur = animals();
boot({ mods: [beasts, fur, atmosphere, soundModule] }); // after creatures, before atmosphere and sound
```

| File | What it holds |
|---|---|
| `coat.ts` | `COATS`: how each kind can come. Who an animal is, from its kind and a number |
| `gait.ts` | Strides, and where each foot is |
| `life.ts` | Breath, ears, tail, weight, blinking, shaking dry |
| `draw.ts` | The body, as parts |
| `index.ts` | The module, and dirt from the rules in `src/soil.ts` |
| `src/pelt.glsl.ts` | Fur, feathers, scales and hide in the shader |
| `test.ts` | `npm test -- animals` runs this and the test in the game |

## Options

All of them can be left out: `animals({ dirt: false, seasons: false })`.

| Option | What it does |
|---|---|
| `on` | `false` draws everything as without the module. `g.pelts.on` does the same while the game runs |
| `dirt` | mud, rain, snow and wounds |
| `seasons` | winter coats, and antlers that fall in spring and are full by autumn |
| `ages` | young and old ones. Young ones are only in herds, and never the first of one |
| `gaits` | feet that stand still, breath, ears and tails. `false` is the plain swing of the legs |
| `detail` | the most there is: 2 with ragged edges, 1 without them, 0 the least. By itself it takes less when they are small or more than 9, 26 or 60 are in the picture |
| `season` | a number or a function: 0 midwinter, .5 midsummer. Left out it is the year of `modules/nature`, then of the climate. A game without a year has no seasons |
| `coats` | more kinds, or others in place of those in `COATS` |

## A kind of your own

A kind in `BEASTS` (`src/rig.ts`) and `ANIMALS` (`game/data.ts`) works at once: its coat comes from its colours there. For more, write how it can come:

```ts
animals({ coats: { sheep: {
  feet: 'hoof', lies: true, ruff: .45, young: {},
  morphs: [{ w: 4, base: '#cdc4ae', pattern: 'wool', legs: '#3a3230', face: '#3a3230' }, { w: 1, base: '#5a4a40', pattern: 'wool' }],
} } });
```

`morphs` are the coats it can have, `w` how common each is. Patterns: `none belly spots stripes patches dapple flecks wool`. `nose` is the soft muzzle of cattle and horses. Skins: `fur hide feather scale`. Every word stands in `types.ts`.

## One animal

`animal.coat = { seed, age, scars, morph }` fixes how one looks, for a pet or a story. It is plain JSON, so a game can keep it. Without it the looks follow from the home of the animal: nothing is saved.

| `g.pelts` | |
|---|---|
| `of(a)` | how it looks: colours, age, marks, scars |
| `soil(a)`, `wash(a)` | its dirt, to read and to change |
| `gait(a)` | `stand`, `walk`, `trot` or `gallop` |
| `year(s)` | holds the season, `null` lets go of it |
| `on` | off and on again |

On `g.bus`: `animalStep { a, x, y, foot, run }` for each foot that comes down within 20 m of the player, and `animalShakes { a }`.

## Good to know

- Only the picture changes. Health, reach and the size of a body in the world stay as they are.
- Animals that glow or are tinted, such as summoned ones, keep plain fur, so they still glow.
- A picture made with `raster()` and the map editor draw the body without the coat of the shader.
- Its dice are its own, so the world rolls the same numbers with and without it.
