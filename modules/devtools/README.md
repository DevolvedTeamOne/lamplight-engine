# Developer tools

Look under the hood while the game runs. Press **F9** (or the key left of 1) in any game you build with `npm run dev` or `npm run build`.

| Page | What it is for |
|---|---|
| Look | Choose anything with the mouse: a foe, a person, a car, a chair, a house, a piece of ground. Every value the game keeps about it is listed, stays up to date, and can be changed. Bring it here, heal it, take it away |
| Add | Foes of any rank, armed fighters, people, animals, vehicles, things, weapons with chosen extras, items and cards. In front of you, or wherever you click |
| Go | Click on the map, or pick a place or a person by name. Up and down between floors |
| World | Stop time, slow it down, or go on picture by picture. Hour, weather, stage, power. Be safe, unseen or tireless. Draw walls, spots, lamps, cells and names over the world |
| Director | Only in games with `modules/director`: tension and danger as a line, the phase, what it would choose now and why not the rest, and buttons to make it happen |
| Log | How long each picture takes, how much there is in the world, modules that failed, and every event with what came with it |
| Values | Flags, items and lists, with a search |

The game goes on while the tools are open, and the keys still move the player. A click into a field takes the keyboard; Enter or Escape gives it back.

## In your game

`main.ts` adds them for you:

```ts
mods: [skills, vehicles, /* yours */ atmosphere, soundModule, ...(DEV ? [devtools()] : [])],
```

`DEV` is true in the builds you work with and false in what `npm run export` makes, so players never get them. To give them to players on purpose, write `devtools()` without the condition.

The map editor has them too, while you play a map.

## From the console

Keep what `devtools()` returns to use it from code or tests:

```ts
const dev = devtools();
dev.open();                                                  // or dev.open(false)
dev.go(512, 480);                                            // x, y and, if you like, the level
dev.spawn('foe', 515, 480, { rank: 'marked', n: 5 });        // foe, guard, person, animal, vehicle, thing, weapon, card
dev.speed(0.25);                                             // 0 stops the game, 1 is normal
dev.see.walls = true;
```

"To the console" on the Look page puts what you look at into the variable `it`.

Things added here are gone after a new start, and a saved game keeps what it would keep anyway. To change the map for good, use the [map editor](../editor/README.md).

| File | What is in it |
|---|---|
| `look.ts` | What lies under the mouse, and values as fields |
| `index.ts` | The pages, adding and jumping, time, what is drawn over the world |

The buttons and fields come from `src/kit.ts`, which the map editor uses as well.
