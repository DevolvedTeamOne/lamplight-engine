# Looks: people with a face of their own

Bodies, ages, skin, hair and faces, layered clothes in a wardrobe's colours, coats and umbrellas when the weather turns, dirt that builds up and washes off, weapons on the back, and a screen where players make their character. Everybody is made from a number, so the same person looks the same in the street, on a card and after loading.

Try it: `npm run build -- examples/looks` makes `dist/looks.html`, a square full of people with the creator on C.

| File | What it holds |
|---|---|
| `types.ts` | The shape of a wardrobe and what can be known about a person. Read this first |
| `wardrobe.ts` | Three wardrobes: `town` (today), `keep` (swords and castles), `neon` (a city at night) |
| `make.ts` | Makes a person from a seed, dresses them for the weather, tells how alike two people are |
| `check.ts` | Finds wrong names in a wardrobe |
| `soil.ts` | How mud, blood, water, soot and snow come and go |
| `fields.ts` | Everything that can be chosen about a person, as a list |
| `creator.ts` | The screen that draws that list |
| `index.ts` | The links to the engine |
| `test.ts` | `npm test -- looks` |

Only `creator.ts` and `index.ts` need the engine. The shapes of hair, hats, glasses, bags and gear are in `src/wear.ts`, the drawing in `src/figure.ts`.

## Setting it up

```ts
import { looks } from '../modules/looks/index';
export const wear = looks({ everyone: true, carry: true, menu: 'Your looks', sinks: ['basin'], mirrors: ['dresser'] });
boot({ mods: [skills, goods, wear, atmosphere, soundModule] });
```

Put it before the atmosphere and the sound. Without options it changes nobody: a look is only drawn the new way when it has a `fig`, which `make()` gives it.

| Option | What it does |
|---|---|
| `wardrobe` | What there is to wear. `town` if left out |
| `everyone` | Also gives people and foes with a plain look a body and a face. They keep their colours, their hair and their clothes |
| `weather` | Coats, scarves, hoods and umbrellas, on by default. A function returns the weather as clothes should see it: `(g) => ({ rain: 0, cold: 1 })` |
| `dirt` | Mud, blood, water, soot and snow, on by default |
| `carry` | The weapon that is not in the hand hangs on the body |
| `worn` | `false` for foes who wash. By default they look as if they had been out there for years |
| `menu` | The name of a row in the pause menu that opens the creator |
| `sinks`, `mirrors` | Kinds of props to wash at, and to change at |
| `skip` | `(who) => true` leaves somebody alone |

## Making people

```ts
import { make } from '../modules/looks/make';
import { town } from '../modules/looks/wardrobe';
make({ seed: 7, age: 63, trade: 'cook', place: 'docks', side: 'reds', temp: 'cold' }, town); // a Look
```

Only `seed` is needed. The same seed with the same facts gives the same person, on every computer. `seedOf('Mara')` in `index.ts` makes a seed from a name. Save the seed or the look, whichever is handier.

For residents: `look: (r, p) => make({ seed: Math.floor(r(0) * 1e9), age: p.age, trade: p.trade }, town)` in `game/residents.ts`.

| Call | What it does |
|---|---|
| `wear.someone('guard-3', { trade: 'guard' })` | Somebody who does not look like the people nearby. The key gives the same person again after loading |
| `wear.create({ look, done })` | Opens the creator. Without options it starts from the player and changes the player |
| `wear.wear(look)` | Gives the player a look, also with gear of `modules/items` on top |
| `wear.seen(person)` | What somebody wears right now, coat and umbrella included, for a description |
| `wear.soil(person)`, `wear.dirty(person, 0.3)`, `wear.wash(pid)` | The dirt on somebody, whether there is much of it, and getting rid of it. Without a name `wash` is for the player |
| `wear.differ(a, b)` | 0 for twins, above about 0.25 nobody mixes them up |
| `wear.use(wardrobe)` | Another wardrobe from now on, for everybody new |

Other modules reach the same calls as `g.looks`. `lookChanged` on the bus says that the player has a new look.

Pictures: `portrait(look, w, h)` and `fullBody(look, w, h, { turn })` in `src/rig.ts` draw a person on a canvas. Keep the canvas, and draw it again only when the look changes.

## A wardrobe of your own

A wardrobe is data. The quickest way is to add to one that is there:

```ts
export const wardrobe: Wardrobe = {
  ...town,
  palettes: { ...town.palettes, mine: ['#4a4038', '#6a5a3a', '#2e3a44'] },
  outfits: { ...town.outfits, miner: {
    w: 2, for: { trade: ['miner'], place: ['quarry'] },            // who wears it. Leave parts out to fit more people
    top: ['overalls', 'jacket'], dyes: ['mine'], under: ['pale'], // cuts from CUTS, colours from the palettes or like '#a0b0c0'
    legs: ['cargo'], legDyes: ['mine'], shoes: ['boot'], shoeDyes: ['leather'],
    hat: [0.9, ['hardhat'], ['#d8b03a']],                           // how often, which ones, which colours
    gear: [0.6, ['radio', 'lantern']], worn: [0.2, 0.6],
  } },
  sides: { reds: { dyes: ['#a83a32'] } },                           // everybody of this group shows its colour
};
```

- An outfit for a `trade` is used by everybody who has that trade. Outfits without `for` fit anyone.
- `rain` and `cold` say what people pull over when the weather turns, `stars` who stands on the first page of the creator.
- `checkWardrobe(wardrobe)` in `check.ts` lists every name that does not exist. Put it in the test of your game.

New pieces are one line in `src/wear.ts`, or from your game: `HATS.mitre = piece('c 0 0 .24 .24 .22 .12 c|n 0 0 .36 .22 .1 .2 c|b .11 0 .3 .02 .03 .16 g')`. Each shape is its kind (`b` box, `o` ball, `c` cylinder, `n` cone), its middle, its size and its colour. The lines at the top of the file say the rest. The creator finds new pieces as soon as an outfit uses them.

## Dirt

Kept beside the look, on `person.soil`, from 0 to 1 each: `mud`, `blood`, `wet`, `soot`, `snow`. Rain soaks people and slowly washes them, water does it at once, a roof or a fire dries them. Walking on soft ground when it is wet makes mud climb up from the shoes. Blood comes from wounds and from fights at close range. `PACE` in `soil.ts` holds every speed. Foes get theirs once and keep it.

## Speed

A person has about 50 small shapes instead of 37. Above about 70 people in the picture everybody loses the parts nobody could make out in a crowd. 90 people take about a millisecond a frame to put together. Looks are worked out once and kept.

## In a game with a renderer of its own

`types.ts`, `wardrobe.ts`, `make.ts`, `soil.ts` and `fields.ts` need no browser and no engine, only `src/wear.ts`, `src/util.ts` and the type `Look`. `make()` answers with plain data, such as `{ skin, hair, top: '#3a5a6a', topKind: 'jacket', hat: 'cap', fig: { cut: 'bob', jaw: 1.1, ... } }`, which a game can draw its own way. `fields(wardrobe)` is the whole creator without the screen: for each field its page, its name, what there is to choose from, `get(look)` and `set(look, value)`. `shuffle()` is the random button. Nothing here takes numbers from a shared random stream, so adding it does not change anything else in a game.

## Saving

Under the key `looks`: how dirty the player and named people are, and which numbers `someone()` has given out. Older saves without it load as they are, and unknown or missing parts are ignored. The player's look is saved by the engine, as before.
