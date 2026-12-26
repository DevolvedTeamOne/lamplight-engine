# Map editor

Click, drag and paint a town, press Play, walk through it, come back and change it. The editor is a page of its own, made from the same game: what you see while you work is what the player sees.

```
npm run editor        makes dist/editor.html, open it by double click
```

It reads and writes the map format of `modules/towns` (`MapDoc`, plain JSON), so a map can start as a few lines of code and be finished by hand, or the other way round.

## Using it

Pick a tool on the left, choose what to put down in the panel beside it, and work on the map. What you select can be changed in the panel on the right.

| Tool | Key | What it does |
|---|---|---|
| Select | V | Click a thing, or drag across empty ground to take many. Drag to move, pull the corners to resize a building. The roof under the mouse opens |
| Towns | N | A whole town in one click, in one of nine styles, or a park, market, farm or camp. R gives another version |
| Ground | G | Paints grass, sand, stone, water and everything else. Shift drags a box, `[` and `]` change the brush |
| Roads | B | Click point after point, Enter ends it. Roads that meet join by themselves. The panel on the right can put houses along a road |
| Buildings | H | One click puts up a furnished house whose door faces the nearest road. Drag to choose its size |
| Walls | F | Walls, fences, hedges and gates, as lines or boxes. Click on a wall to put a door or a window into it |
| Stairs | U | Up or down from the floor you are on, anywhere |
| Things | T | Furniture, lamps, signs, wrecks. Drag for a row |
| Trees | Y | One by one, or a forest with a wide brush |
| People | P | People with something to say, guards, foes, animals, vehicles, notes, markers for your code, and where the game starts |
| Erase | X | Drag over what should go |

Anywhere: W A S D or a drag with the right button moves the view, the wheel zooms, Ctrl Z and Ctrl Y undo and redo, Ctrl C, V and D copy, R turns, Del deletes. F5 plays from the start, Shift F5 plays from where you look, F2 comes back.

**World** makes a whole country from a few sliders, with its plan beside them while you move them (`modules/worldgen`). On a country made that way it can also grow it again: other sliders, and everything you changed by hand stays.

**Rooms:** a building gets its rooms and furniture by its kind. Select it for other rooms or a cellar, or press "Take apart" to move every wall and chair yourself.

**Floors:** Page up and Page down, or the arrows at the top, go from floor to floor. What you place belongs to the floor you are on. Stairs lead to the next one, and where nothing is there yet they bring a room or a platform along. Painting ground in a cellar digs, and the walls follow.

**Check** walks the whole map and lists doors nobody can reach, houses that stand in each other and names nobody knows. Click a line to go there.

**Look closer:** F9 while playing opens the [developer tools](../devtools/README.md). A page made for sharing has none.

**Save and share:** the map is kept in the browser while you work. "Save and share" makes a map file (`.json`), or a playable page: one HTML file that starts your map as a game, with its own saves.

## Putting a map into your game

Save the map file into `game/` and use it instead of the demo's map:

```ts
import doc from './my-town.json';
import { landOf, type MapDoc } from '../modules/towns/index';
import { life } from '../modules/editor/life';
import { rooms } from '../modules/editor/rooms';

const map = landOf(doc as unknown as MapDoc, { inside: rooms() });
boot({ land: map.land, mods: [skills, vehicles, life(() => map.doc), atmosphere, soundModule], /* and the rest as in game/main.ts */ });
```

`rooms` plans the same rooms as in the editor. It takes rooms and programs of your own, see `modules/interiors`. Without it every house is one plain room per floor.

Give `boot()` the map as `doc: map.doc` as well, and `npm run editor` opens it again, with your game's own things, people and foes in it. A sample's map opens with `npm run editor -- examples/dungeon`. What you change goes back the same way: "Save and share", then put the file in the place of the old one.

A **marker** (People) is a place with a name and nothing else: where a chest stands, where the boss waits, where a gate is. Your code looks it up by that name, so that a room can move without a line of code changing: `map.doc.spots.find((q) => q.tag === 'chest')`. `examples/dungeon/map.ts` has a small `at(name)` for it.

`life` brings the people, guards, foes, animals and notes of the map to life. They are spots with the tags `person`, `guard`, `foe`, `animal` and `note`; what is in their `data` is described at the top of `life.ts`. A game that has its own people can leave `life` out and read the spots itself. To send the player somewhere by code, look a place up with `map.site(id)` or `map.near(x, y, r)`, see `modules/towns`.

## Making it know your game

The palettes come from the engine's own tables, so what a game adds shows up without a change here:

- things from `src/props.ts` and surfaces from `game/art.ts`. `catalog.ts` sorts them into drawers; what it does not know lands under "More"
- kinds of buildings from `KINDS`, styles from `STYLES`, places from `GROUNDS` in `modules/towns`
- modules: `page.ts` lists the ids of the modules that work on any map. Add yours there, unless it needs places of the demo

The page is `page.ts` followed by the game's own `main.ts`. Through `before` in `src/boot.ts` it changes the setup that `main.ts` gives to `boot()`: another map, fewer modules, no saves.

## Files

| File | What is in it |
|---|---|
| `state.ts` | The document, undo, brushes. No screen in here |
| `make.ts` | New buildings, copies, whole towns, houses along a road |
| `world.ts` | The dialog behind "World" |
| `rooms.ts` | For games as well: rooms for the buildings. Taking a building apart, and digging |
| `tools.ts` | The eleven tools, and what the keys do to a selection |
| `forms.ts` | The panel on the right |
| `index.ts` | The page around it: bars, dialogs, camera to mouse, playing and stopping |
| `view.ts` | The camera, and what lies under the mouse |
| `catalog.ts`, `thumbs.ts` | What is in the palettes, and the little pictures |
| `life.ts` | A module for games: people, foes, animals and notes from the map |
| `files.ts` | Keeping maps, map files, playable pages |

A new tool is an object with `down`, `drag`, `up`, `draw` and `panel` in `tools.ts`. Change the map only through `store.edit()`, or `begin()`, `show()` and `end()` for a drag: then undo, saving and the picture follow by themselves. Entries are never changed in place; put a new one where the old one was.

The world behind the editor is the running game, so `World.refresh(x0, y0, x1, y1)` is all it takes to show a change.

## Limits

- Made for a mouse and a keyboard. A game controller works while playing, not while editing.
- Floors go from -3 to 8. Stairs inside a building that is not taken apart need 8 m along the street and 9 m in depth.
- Maps up to 4 km come from the dialog; the format allows more.
- Open country (wild trees, fields) is drawn from the number and the land of the map, wherever nothing else lies. Erase takes single trees away, and "Clear the land" in the ground tool a whole piece.

`npm test -- editor` runs the rules without a browser and then every tool with a real mouse.
