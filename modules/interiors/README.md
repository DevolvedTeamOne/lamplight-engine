# Interiors: buildings you can walk through

Plans whole buildings: rooms, doors, windows, stairs, cellars, a roof to stand on, and furniture in every room. The same record always gives the same building, so nothing is stored. It runs while a map cell is made and does nothing while the game is played.

| File | What it holds |
|---|---|
| `rooms.ts` | What rooms look like, and which rooms a kind of building has. A game adds to this, see below |
| `plan.ts` | The planner. Needs no browser |
| `index.ts` | Writes a plan into the cells of a map |
| `test.ts` | `npm test -- interiors` walks through 900 buildings. `LOOK=1` prints three of them as text |

## Using it in a map

```ts
import { interiors } from '../modules/interiors/index';
const planner = interiors();
// in genCell, for every cell the building touches
planner.draw(cell, building, { use: 'flats', facing: 's', storeys: 3, cellars: 1, deck: true });
```

`building` is the `Building` the map makes anyway. `draw` writes floors, walls, doors, windows, furniture and stairs over whatever was there, only inside this cell, and sets `building.H`. Give every call the same values.

| Field | Meaning |
|---|---|
| `use` | `house flats office shop food drink care work store fun`, or a program of your own |
| `facing`, `door` | The side with the front door, and how many tiles along it from the north or west corner |
| `storeys`, `cellars`, `deck` | Levels above and below, and a roof to walk on. Stairs need 8 tiles along the street and 9 in depth. Smaller houses get one level |
| `gate` | Three tiles of garage door in place of the front door |
| `back` | A second way out: `true`, `false`, or left out for some of the time |
| `blind` | Sides without windows, because a neighbour stands there |
| `seed` | Another number gives another plan of the same house |
| `print` | A plan drawn by hand |

`draw` and `planner.plan(spec)` return the plan: `rooms`, `doors`, `units` (homes, with their level, door and number of beds), `out` (a step outside the front door).

## Rooms and programs of your own

```ts
const planner = interiors({
  rooms: { lab: { floor: 'labtile', tint: 7, things: '#desk&chair serverrack*3 terminal vending?', lamp: 'tubelight' } },
  programs: { institute: { ground: { rooms: ['reception', 'store', 'wc'], open: 'lab' }, up: [{ rooms: ['lab', 'boss', 'wc'] }], glass: true } },
});
```

The first room of a storey is the big one. The rest go along its back or side while there is space, so put the important ones first. `open` is a second big room without a door between. `{ homes: true }` fills a storey with flats along a corridor.

`things` lists the furniture, the most important first:

| Written | Means |
|---|---|
| `shelf` | One, against a wall |
| `shelf*3` | Up to three |
| `tv?` | Half of the time |
| `+table` | Free in the room |
| `#desk` | Rows that fill the room |
| `desk&chair` | With a seat in front of it |

What does not fit is left out. A piece is never put where it would close off a door, a flight of stairs or a corner of the room.

## A plan drawn by hand

```ts
print: {
  levels: { 0: ['aaabbb', 'aaabbb', 'aaaccc', 'aaaccc'] },     // one letter is one tile, north is up
  rooms: { a: 'living', b: 'bedroom', c: 'kitchen' }, open: ['ac'],
  put: [{ k: 'stash', x: 1, y: 1, rot: 0, lv: 0 }], bare: 'b', // b stays empty
}
```

Doors and furniture are added as usual. Stairs are listed in `stairs`, in tiles from the corner of the building.

## Worth knowing

- A plan takes about 2 ms, and the last 300 are kept.
- Changing `rooms.ts`, a program or a seed changes finished buildings. Searched furniture is saved by position, so settle these before a game is out.
- Tests promise: every tile of every level can be reached from the front door, no two pieces stand in each other, every home has a bed.
- `modules/routines` finds beds, seats and desks on the ground floor only. Give the ground floor what its residents need.
