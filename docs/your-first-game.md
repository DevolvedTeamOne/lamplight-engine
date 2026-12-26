# Your first game

This starts where [First steps](first-steps.md) ends: with a game made by `npm run new`, and `npm run dev` running. Every step works by itself, so look at the game after each one.

## 1. Set the hour and the look

Open `game/theme.ts`. `START` is how a new game begins. Find `hour: 16.5` and make it evening:

<!-- step {"file":"game/theme.ts","replace":"hour: 16.5"} -->
```ts
hour: 20.5
```

Start a new game to see it. Above it in the same file are the colours of the interface, the typefaces, and `TITLE`, the name on the title screen. The colours are the fastest way to make the game look like yours.

## 2. Build something

`game/map.ts` holds the world. One unit is one metre, x runs to the lower right, y to the lower left. Find the line in `home()` with the `campfire`, and add this below it:

<!-- step {"file":"game/map.ts","after":"{ k: 'logs', x: 28, y: 33, rot: 0 });"} -->
```ts
  c.props.push({ k: 'bench', x: 30, y: 33.4, rot: 2 }, { k: 'tent', x: 26, y: 30, rot: 0 }, { k: 'crate', x: 32.6, y: 30, rot: 0 });
  c.trees.push({ k: 'oak', x: 44, y: 32, s: 1.2 }, { k: 'birch', x: 47, y: 24, s: 1 }, { k: 'bush', x: 12.5, y: 27, s: 1 });
```

`k` is the name of a thing, `rot` how many quarter turns it is turned. `src/props.ts` lists more than 80 things, one `def()` line each. `building()` in the same file puts up more houses.

## 3. Hide something

Clothes, loot, shops and chests are in `game/goods.ts`. First a table that says what is inside. Put it at the start of `tables`:

<!-- step {"file":"game/goods.ts","after":"tables: {"} -->
```ts
 camp: { rolls: [1, 1], always: [{ item: 'battery', w: 1 }, { gear: true, w: 1 }], rows: [{ item: 'scrap', n: [4, 8], w: 1 }] },
```

Then the chest, at the end of the same file. The numbers are places on the whole map, so this one stands nine metres right and six below the start:

<!-- step {"file":"game/goods.ts","replace":"chests: []"} -->
```ts
chests: [{ id: 'camp', name: 'the camp box', x: land.start.x + 9, y: land.start.y + 6, table: 'camp' }]
```

`land` comes from the map, so the file has to ask for it. Add this below the first `import`:

<!-- step {"file":"game/goods.ts","after":"import type { Content } from '../modules/items/types';"} -->
```ts

import { land } from './map';
```

## 4. Give somebody a job

Sam is waiting by the house. `game/story.ts` holds what people say, as plain text. Give Sam something to want. Replace `jobs: {}`:

<!-- step {"file":"game/story.ts","replace":"jobs: {}"} -->
```ts
jobs: {
    lamp: {
      title: 'A light for Sam', first: 'find',
      stages: { find: { note: 'Sam needs a battery. There is an old camp next to the house.', goal: 'Find a battery for Sam', at: 'gate', exits: [] } },
      outcomes: { done: 'Sam has light again.' },
    },
  }
```

A job is a list of stages. `goal` is the line on the screen, `at` is where the arrow points. Now the talking. Put this in front of `:: sam.tips`:

<!-- step {"file":"game/story.ts","before":":: sam.tips"} -->
```
:: sam.lamp who=sam once prio=5 if="seen(sam.hello)"
sam: My lamp is dead. You would not have a battery?
> I will look around. -> sam.start
> Not my problem. -> end

:: sam.start
~ start lamp
sam: There was a camp back there. Somebody left in a hurry.
-> end

:: sam.battery who=sam prio=9 if="active(lamp) && has(battery) > 0"
sam: Is that a battery?
> It is yours. #give one battery -> sam.thanks
> It is mine. -> end

:: sam.thanks
~ take battery 1
~ trust sam 2
~ end lamp done
sam: I can see my own feet again. Thank you.
-> end

```

`::` starts a part of a conversation, `>` is an answer the player can pick, `~` makes something happen, and `if` says when a part is open. The whole format is in `modules/story/README.md`.

Talk to Sam twice, open the box, and bring the battery back.

## 5. Write a module

Everything so far was content. For something the engine does not know, write a module: a small object with functions that the engine calls. Make a new file `game/fireflies.ts`:

<!-- step {"file":"game/fireflies.ts"} -->
```ts
// Fireflies around the camp. They come out at night, and go dark for a while when the player comes close.
import type { Module } from '../src/api';
import { land } from './map';

const flies = Array.from({ length: 12 }, (_, i) => ({ x: land.start.x + 8 + (i % 4) * 2.5, y: land.start.y + 3 + Math.floor(i / 4) * 2.5, seed: i * 1.7, dark: 0 }));

const fireflies: Module = {
  id: 'fireflies',
  update(g, dt) {
    for (const f of flies) { f.dark = Math.max(0, f.dark - dt); if (Math.hypot(f.x - g.player.x, f.y - g.player.y) < 2) f.dark = 4; }
  },
  draw(g) {
    if (g.night < 0.5) return;
    for (const f of flies) {
      const glow = f.dark ? 0 : Math.max(0, Math.sin(g.t * 1.5 + f.seed));
      g.fx.light({ x: f.x + Math.sin(g.t * 0.6 + f.seed), y: f.y + Math.cos(g.t * 0.5 + f.seed), z: 1 + Math.sin(g.t + f.seed) * 0.3, r: 2.5, c: [0.8, 1, 0.3], i: glow });
    }
  },
};
export default fireflies;
```

Now tell the game about it. In `game/main.ts`, below the other imports:

<!-- step {"file":"game/main.ts","after":"import { content } from './story';"} -->
```ts

import fireflies from './fireflies';
```

And in the list `mods`, before `atmosphere`:

<!-- step {"file":"game/main.ts","replace":"goods, atmosphere, soundModule"} -->
```ts
goods, fireflies, atmosphere, soundModule
```

`update` runs in every frame, `draw` puts lamps and shapes into the world. There is also `interact` for things to press, `hud` for the screen, and `save` and `load` for what has to be remembered. `src/api.ts` lists everything a module can ask for, and `modules/` is full of examples.

## 6. Check it

```
npm test
```

This looks for people who lead nowhere, things that cannot be found and mistakes in the code, then starts the game and plays a little. The part with the browser needs one more package, once: `npm i -D playwright && npx playwright install chromium`.

```
npm run playtest
```

This lets bots play for a few minutes. They write down where they got stuck, what was slow, and which content never came up.

Then [share it](sharing.md).

For how all of this looks in a finished game, read [Pebble Cove](../examples/cove/README.md) in `examples/cove`: a shop beside its keeper, jobs that wait for a catch, cutscenes, lessons, achievements and a module with a game of its own.
