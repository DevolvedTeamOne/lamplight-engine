# Drawing a map

You can build a town with the mouse, walk through it a second later, and use it as the world of your game. No code until the last step.

## 1. Open the editor

```
npm run editor
```

This makes `dist/editor.html`. Open it by double click. You see a small town called Firstbrook, there to be changed or thrown away. "New" makes another map, empty or with a town of any size on it.

### Or start with a whole country

"World" makes one from a few sliders: sea, hills, rain, how many towns, farms, caves and landmarks. Pick a kind, press "Another one" until the plan beside it looks right, then "Make a new world". The map you had is kept: "Open", then "The map from before".

Everything in it can be changed like a town you drew yourself. Later "World" can also grow the country again with other sliders. Houses you moved, trees you took away and ground you painted stay as they are, and the towns they are in stay where they are. Only the size is fixed once there is a country. More about it is in [the guide of the generator](../modules/worldgen/README.md).

## 2. Change something

- Move around: hold the right mouse button and drag, or W A S D. The wheel zooms.
- Take the **Roads** tool, click a start, click an end, press Enter.
- With the road still selected, press "Add houses" on the right.
- Take **Things** and put a bench in front of one of them. R turns it.
- Take **People**, click on the pavement, and write what they say.

Ctrl Z takes back anything, as often as you like, so try whatever you want.

## 3. Walk through it

Press **Play**, or Shift F5 to start right where you are looking. F2 brings you back to the editor. The town is as you left it, whatever happened while you played.

## 4. Furnish a house

Take **Select** and move the mouse over a house: the roof opens. It has rooms already. Click it, and on the right "Other rooms" plans it anew, and "Cellars" gives it one.

"Take apart" makes single pieces of all that: now every wall and chair can be moved, turned and deleted, and the **Things** tool adds more. A click on a wall with the **Walls** tool makes a window or a door, and **Ground** lays another floor.

**Page up** and **Page down** go to the other floors of the house. Everything works there as it does on the ground.

## 5. Dig a cellar

Take **Stairs**, choose "Down", and click anywhere, even in the middle of a field. A small room is dug for them. Page down goes there, and painting with **Ground** digs on: the walls make way by themselves. Put a lamp and somebody with a secret into it. "Up" builds a platform instead, with a rail around it.

## 6. Show it to somebody

"Save and share" has two buttons. The **playable page** is one file that starts your map as a game. Send it to a friend, or put it on a website. The **map file** is for you: open it again later, or use it in your game as below.

## 7. Use it in your game

Save the map file as `game/town.json`. Then replace everything in `game/map.ts` with:

```ts
import { rooms } from '../modules/editor/rooms';
import { landOf, type MapDoc } from '../modules/towns/index';
import town from './town.json';

export const map = landOf(town as unknown as MapDoc, { inside: rooms() });
export const land = map.land;
```

If the map came from "World", add `import '../modules/worldgen/props';` as well, for the shapes of its landmarks and caves.

The people, foes, animals and notes you placed come to life with one module. In `game/main.ts`, add the import and put `life(() => map.doc)` into the list `mods`:

```ts
import { life } from '../modules/editor/life';
import { land, map } from './map';
```

Files in `game/` that used places of the old map, such as a chest at a certain spot, need new places. The bar at the bottom of the editor shows `x` and `y` under the mouse; those are the numbers a game uses.

Everything else the editor can do is in [its README](../modules/editor/README.md). To make whole countries from a few lines of code, and then finish them by hand, see [the town tools](../modules/towns/README.md).
