# Items: clothes, loot, crafting, shops

What a player can find, wear, make and trade. All content is in `game/goods.ts`; nothing in this folder needs to change for a new game. The demo keeps what can be worn in a second file, `game/finds.ts`: 13 kinds of clothes, 15 powers, two sets and what is one of a kind. It knows nothing of the map, so a new game can start from it with `...finds` and change it bit by bit.

| File | What it holds |
|---|---|
| `types.ts` | The shape of the content and of a save, with a comment on every field. Read this first |
| `rules.ts` | Rolling, tables, improving and combining, recipes and prices, and `checkGoods`. No drawing and no engine, runs under node |
| `index.ts` | The screens, the chests and the links to the engine |
| `powers.ts` | What the powers do in the world |
| `cards.ts` | Turns a piece or a power into a card. `src/card.ts` draws it |
| `ground.ts` | Rare finds that lie on the ground under a pillar of light |
| `reveal.ts` | The screen where finds lie face down and are turned over |
| `test.ts` | `npm test -- items` runs this and the test in the game |

To see it at work, `npm run build -- examples/loot` makes a yard with five chests that are always full, a workbench and a bell that calls foes.

## Setting it up

```ts
import { items } from '../modules/items/index';
import { goods as content } from './goods';
const goods = items(content, { favor: (g, who) => 0 }); // favor: how a shopkeeper feels about the player, -100 to 100
boot({ mods: [skills, goods, atmosphere, soundModule] });
```

The items themselves (`scrap`, `food`) stay in `ITEM` in `game/data.ts`, and weapons stay in `BASES`. This module adds clothes, and ways to get, make and trade all of them.

## What the player gets

- **Clothes** in the pause menu: wear, compare, take apart. Pieces come in the rarities of the content. Cursed ones have stronger extras and one drawback. A card beside the list shows what would get better and worse. `look` in a base changes how the player looks while it is worn.
- **Make something** in the pause menu, at a workbench and at a campfire, depending on `at` in the recipe. Recipes with `secret` have to be found.
- **Alter clothes** at a workbench: pay, see two other extras, and take one of them or keep the old one. The price doubles each time. Here a piece is also made better, up to three times, which never fails.
- **Combine three** at a workbench: three equally rare pieces become one that is rarer. It keeps the best extra of all three.
- **Powers** at a workbench: taking a piece apart teaches the power it had. A power that is known can be put on another piece.
- **Shops**, kept by a person (`who`) or at a counter (`at`).
- **Chests**, placed on purpose, once or refilled after some days.

Everything in the next section is left out until the content asks for it.

## Rarities, powers, sets

```ts
rarities: { gold: { name: 'Gold', w: 5, luck: 1, extras: 3, power: 0.5, show: 2, next: '!', value: 30 }, ... },
mercy: { gold: [25, 60] },
powers: { wire: { name: 'Live wire', line: 'Every fourth hit jumps on to three others as lightning, with {n}% of its damage.', n: [40, 80],
  when: 'hit', every: 4, do: [{ do: 'bolt', share: true, n: 3, r: 4 }], w: 8, fits: ['hands', 'gun'], school: 'gun', names: ['Loose Wire'] } },
sets: { watchman: { name: 'The Late Shift', bonus: [{ n: 2, stats: { night: 12 } }, { n: 3, power: 'dark' }] } },
```

- **Rarities** say how often a thing comes up, how much luck helps, and how many extras it has. With `show` a find is an event: outdoors it falls under a pillar of light, and its card is turned over by hand. How a rarity looks on a card is in `FACE` in `src/card.ts`. Without `rarities` a game has steel, bronze, silver, gold and cursed, and no such moment.
- **Mercy** ends a run of bad luck. `[25, 60]`: from the 25th find without gold it gets likelier, and the 60th is gold for certain.
- **Powers** change how a thing plays: when something happens (`when`, `if`, `every`, `chance`, `rest`), something else happens (`do`). `types.ts` lists all of both. `do: 'call'` runs a function of your own from `acts`. A power gives the piece its proper name (`names`), and its school gives the card its colours. Powers fit on clothes and on weapons (`fits: ['melee', 'gun']`).
- **Sets** hold one-of-a-kind pieces that say `set: 'watchman'`. Wearing two or three of them gives a bonus.
- **`upgrade`** is what each step of making a piece better costs, `imprint` what putting a power on something costs. `upgrade: []` leaves that out of the workbench.
- **`places`** makes a type of building or a district worth a trip: `{ warehouse: { table: 'stockroom', luck: 25 } }`.
- **`art`** in a base or a one-of-a-kind piece is its picture on the card, built from boxes and balls.

Cards by the player's choice: with `show` in the content, Settings has "New finds", which turns cards over or slides them in at the side. While foes are near they always slide in at the side.

## Loot tables

A table rolls `rolls` times. Each roll picks one row by weight, or nothing. `always` rows come on top.

```ts
clothes: { rolls: [1, 1], nothing: 60, mercy: 0.12, rows: [{ gear: true, w: 18, luck: 1 }, { item: 'cloth', n: [2, 4], w: 30 }] }
```

- `luck: 1` doubles the weight of a row when the player's `loot` stat is 100.
- `mercy: 0.12` makes "nothing" 12% less likely after every empty search, until something is found.
- `if: 'night'` asks the function `night` in `when`.
- `unique` rows are found once in a game. `recipe: true` teaches something the player does not know.
- `containers` ties a table to a kind of container of the engine (the keys of `LOOT`). It comes on top of what `LOOT` gives. `drops` does the same for foes by rank, by trait (`burning`), and for `fighter` and `boss`.
- `luck: 60` on a table makes everything in it better. A row can ask for a `rarity`, a `power` or a piece of a `set` the player lacks.
- A chest with a `rarity` has metal of that colour, and a little light comes out.

## Prices

`value` is what one is worth. `lot` bundles small things, since money is whole. A shop asks more when it is running out and pays less when the player keeps bringing the same thing; both settle over the days. `local` makes a thing worth more or less at one shop, so carrying goods between two shops can pay. Within one shop, buying always costs more than selling brings.

## Using it from other modules

Modules never import each other. Glue goes in `game/main.ts`, or use `g.goods` and the bus.

| Call | What it does |
|---|---|
| `goods.open(table, x, y)` | Opens a table and hands over what is in it |
| `goods.gain(goods.goods.roll(rng, { base, luck, rarity }))` | Gives a piece, for a reward |
| `goods.trade(shopId)` | Opens a shop. `goods.shopOf(personId)` finds the shop of a person |
| `goods.craft(at, title)` | Opens crafting for a place of your own |
| `goods.turnOver(pieces, title)` | Shows pieces as cards to turn over |
| `reveal(g, title, finds, false, options)` in `reveal.ts` | The same screen for anything that has a card, also for finds that are not the player's yet: `hold` makes the last and best one wait, `all` takes everything, `leave` asks before the rest is left behind, `now` in a find shows what it would replace |
| `goods.card(piece)` | The card of a piece, for `drawCard` and `drawSmall` in `src/card.ts` |
| `goods.weaponOf({ weapon: true, luck, power: true })` | A weapon with a power, for `g.equipNew` |
| `goods.tailor()`, `goods.combine()`, `goods.imprint()` | Open the parts of the workbench |
| `goods.changed()` | Call it after changing `goods.goods.S.worn` yourself |

Events: `gearFound {gear}`, `gearChanged {worn}`, `recipeLearned {id}`, `made {id}`, `traded {shop, spent}`, `chestOpened {id}`, `powerLearned {id}`, `improved {gear}`, `combined {gear}`, `imprinted {id}`, `power {id, x, y}` when a power goes off, `splendid {rarity, x, y}` when something rare falls.

## Using the rules without the drawing

`rules.ts` and `types.ts` import nothing that draws, so a game with its own renderer and menus can take these two files and `src/util.ts` alone:

```ts
const goods = new Goods(content), rng = new Rng(seed);          // random numbers of its own: nothing else in the game changes
for (const got of goods.open('clothes', rng, luck)) ...         // { item, n }, { gear }, { weapon }, { card } or { recipe }
goods.take(piece); goods.wear(piece); goods.stat('armor');      // from everything worn, with sets
goods.powers();                                                 // what is at work, for the game to carry out
save.goods = goods.S; goods.load(save.goods);                   // one plain object. What is missing or no longer exists is left out
```

A piece is known by its `uid` and its `base`, chests, tables and shops by their names. Nothing is saved by its position in a list, so content can grow and be sorted anew.

## Worth knowing

- `checkGoods(content, names)` runs in `npm test -- unit`. It finds names that do not exist, things that cannot be found or learned, tables nothing opens, and recipes that earn money by buying and selling.
- The player's own look is kept in `g.flags['items.skin']`. A module that changes `player.look` for good has to change that too and call `changed()`.
- When the bag is full, a found piece is taken apart instead of lost.
- Clothes are not tied to a level, and there is no wear and tear.
