# The Bell Below

A small, finished dungeon crawler, about twenty minutes long: a ruined abbey, three floors under it, a boss, and two endings. Take it apart, or start your own game from it.

```
npm run build -- examples/dungeon           dist/dungeon.html, open it by double click
npm run editor -- examples/dungeon          its map in the map editor
npm run new -- ../my-dungeon --from dungeon  a game of your own that starts as this one
```

The map was drawn by mouse in the [map editor](../../modules/editor/README.md), all four floors of it. There is no code that builds walls.

## What is where

| File | What it shows |
|---|---|
| `abbey.json` | The map, as "Save and share" wrote it |
| `map.ts` | Loads the map, finds markers by name, and gives every floor its title |
| `props.ts` | Fourteen new things made of boxes: torches, coffins, a gate, a lever, the bell. The editor lists them under Things |
| `theme.ts`, `data.ts` | Title, colours and start. Weapons, traits and foes of the demo under new names, some with new numbers |
| `goods.ts` | Clothes, chests, a locked chest, loot from graves, and a shop |
| `skills.ts` | A skill web with five arms, and six cards |
| `story.ts` | Two people, one job in seven steps, and the choice at the end |
| `scenes.ts` | The opening, the keeper, and an ending for each choice |
| `lessons.ts`, `achievements.ts` | What a new player is told, and what can be earned |
| `dungeon.ts` | The rules only this game has: resting at braziers, gates, levers, the bell, the fight with the keeper, the last screen |
| `main.ts` | Puts it together |

A file with the name of one in `game/` takes its place in this build, for the engine as well. Everything that is not here, such as `sounds.ts`, comes from the demo.

## Things worth copying

- **Places have names.** The map has markers such as `gate.crypt` and `chest.vault`, put down in the editor with People, "Marker". The code only knows the names (`at('gate.crypt')`), so a room can move without a line changing.
- **A gate is a thing on the map.** `world.breakProp()` takes it away for good, and the save remembers that by itself.
- **A checkpoint is one line:** `g.flags.homeAt = { x, y, lv }`. Whoever falls wakes up there.
- **A boss** is a foe with the rank "named" in the editor. The bar at the top of the screen comes with the name. `fight()` in `dungeon.ts` looks at how much life is left and calls helpers from the markers `rise.1` to `rise.8`.
- **The story knows nothing of the rules, and the other way round.** `dungeon.ts` says what happened over `g.bus`, and `events` in `story.ts` turns that into steps of the job.
- **Build on the demo's tables.** `export * from '../../game/data'` keeps everything, and the file changes only what is different.

`play.cjs` plays it from the first step to both endings.
