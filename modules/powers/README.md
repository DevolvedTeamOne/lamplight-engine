# Powers: skills, spells and afflictions as data

What the player, a foe or a piece of loot can set off on purpose, and what it leaves behind on those it strikes. (The *powers on loot*, which go off by themselves when you hit or dodge, are in `modules/items`. They can set off one of these.)

`examples/powers` is a page to try and change them: `node build.cjs examples/powers` makes `dist/powers.html`.

| File | What it holds |
|---|---|
| `data.ts` | Elements, ails, combinations, and a shelf of ready powers. Read this first |
| `core.ts` | The rules: who is struck, what follows, what two ails make. No engine, runs under node |
| `index.ts` | Carries that out in the running game |
| `turns.ts` | The same in a fight in turns |
| `cards.ts`, `look.ts` | Skill cards, and how it looks |
| `test.ts` | `npm test -- powers` runs this and the test in the running game |

## Setting it up

```ts
import { powers, POWERS } from '../modules/powers/index';
import { CARDS } from './skills';

const spells = powers({ powers: { spark: POWERS.spark, frostbite: { ... } } });
Object.assign(CARDS, spells.cards);                    // before boot, so chests and points can give them
boot({ mods: [skills, react, spells, atmosphere, soundModule] }); // after reactions
```

A mistake in the data stops the game at the start with a sentence that says which power it is and what is wrong.

## Writing a power

```ts
frostbite: {
  name: 'Frostbite', element: 'frost', shape: 'cone', target: 'foes',
  reach: 6, r: 3,                                       // 6 m far, 3 m to each side at the end
  cost: { stam: 14 }, time: { wind: 0.3, rest: 8 },     // seconds before it goes off, and until it can be used again
  do: [{ do: 'hurt', n: 12 }, { do: 'ail', ail: 'chill', secs: 4 }],
  then: [{ power: 'shards', after: 0.2 }],              // where this one ended
}
```

| Shape | Who it strikes |
|---|---|
| `touch` | the one in front |
| `bolt` | the first on the way, `n` of them, and everybody within `r` of where it ends |
| `ray` | everybody on a line, `r` wide |
| `cone` | everybody ahead, `r` to each side at the end |
| `ring` | everybody within `r` of a place. `reach: 0` is around yourself |
| `wall` | a line of `n` metres across |
| `chain` | from one to the next, `n` of them, `r` metres at a time |
| `self` | yourself |

Nothing goes through walls or thick smoke. `target` is `foes`, `friends`, `all` or `me`.

| Step | What it does |
|---|---|
| `hurt` `heal` `cure` `buff` | `n`, `ail`, or `stats` for `secs` |
| `ail` | gives an ail for `secs` |
| `push` `pull` | `n` metres a second |
| `burst` `arc` | `n` damage around, or leaping from body to body within `r`. `if: 'wet'` keeps to bodies that are wet |
| `fire` `cloud` `spill` `live` `blast` | on the ground, together with `modules/reactions`. Current shocks you too when you stand in the same water |
| `call` | a function of your game from `options.acts` |

A power, a step and what follows can have a condition: `if: 'rain'`, `if: '!indoor'`, `if: 'me.wet'`. The words are in `TAGS`: wet, oiled, cold, hit, heavy, hurt, strong, rain, storm, snow, frost, night, day, indoor, water, live, fire, metal, and the name of every ail.

## Ails and combinations

```ts
powers({
  powers: { ... },
  ails: { slime: { name: 'Slimed', element: 'toxin', icon: 'toxin', secs: 6, slow: 0.6 } },
  combos: [{ id: 'boil', name: 'Boils over', a: 'slime', b: 'burn', spends: ['slime'], do: [{ do: 'burst', n: 20, r: 2 }] }],
});
```

An ail can hurt, slow, hold (they lie down), make them flee, wake at a blow that counts more, echo what they suffered, share it with the others who have it, or spread. A combination goes off when both are there, once, and not again within `rest` seconds. `least` is how many seconds of `b` it needs. Yours come first, and one with the id of a default takes its place.

| Together | Become |
|---|---|
| frozen, shocked | shatters, and splinters hit the others |
| wet, shocked | conducts from one wet body to the next |
| wet, chilled | frozen stiff. The short chill of cold rain is not enough |
| burning, afraid | panic: they run and set others on fire |
| asleep, afraid | a nightmare that scares everybody around |
| chilled, afraid | stiff with fear |
| bound, shocked | all who are bound feel it |
| poisoned, shocked | twitches |

On the player, ails slow and drain stamina, and those with `hurt` cost health. They never take the controls away, and a bandage ends bleeding. Bosses shake off fear and sleep in a third of the time.

Townspeople and animals feel all of it too, although the engine keeps no ails for them. Whoever was frightened walks back to their place afterwards, and sits down on the same chair or goes on working. Somebody who falls asleep on the way walks on when they wake.

## From the outside

```ts
spells.cast('spark');                            // from the player to where they point. False when it cannot be paid for
spells.cast('spark', { by: foe, at: player });   // a foe
spells.ail(foe, 'fear', 4); spells.cure(foe); spells.has(foe, 'fear');
spells.on = false;                               // as if it were not there. Ends everything that is under way
spells.add('frostbite', { ... });                // a power while the game runs. Throws when it has a mistake
```

Events: `powerCast { id, by, x, y }`, `combo { id, who, x, y }`, `ailed { who, ail, secs }`, `ailEnded { who, ail }`. For loot, give `acts: spells.acts` to `items` and write `{ do: 'call', call: 'spark' }`. The stats `ailDur` and `comboPow` make ails last longer and combinations hit harder.

Options: `combos: false` for powers without combinations, `icons: false` for no pictures over heads, `names: false` for no names of combinations.

## In turns

```ts
import * as turns from '../modules/powers/turns';
let state = turns.begin([{ id: 'me', x: 1, y: 3, hp: 60, side: 'us' }, { id: 'a', x: 4, y: 3, hp: 34, side: 'them' }], { w: 9, h: 7 });
turns.aims(spells.book, state, 'me', 'spark');                 // tiles it can go to
const { state: next, events } = turns.use(spells.book, state, { who: 'me', power: 'spark', at: { x: 4, y: 3 } });
const { state: after, skip } = turns.tick(spells.book, next, 'a'); // their turn begins. skip: they sleep, freeze or flee
```

`state` is plain JSON and is never changed, so calling `use` and throwing the answer away is the preview. One turn is three seconds of the numbers above, and pieces take half the damage. `examples/powers/board.ts` shows it with the board of `modules/tactics`.

## What it does not do

Bodies are looked at ten times a second, so two ails that share a body for less than a tenth of a second can miss each other. In turns there are no walls of smoke, no items as a cost, and no `buff` or `call`.
