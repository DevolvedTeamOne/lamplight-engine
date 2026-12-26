# Walls, roofs and floors that age and get wet

One line in `prepare` turns it on:

```ts
prepare: (g) => { g.patina = {}; }
```

`null` is the start value and leaves the world as it was, to the last byte. `node build.cjs examples/surfaces` makes `dist/surfaces.html`, a street with every material new, lived in and forgotten.

What it does:

- **No two pieces alike.** Bricks, cobbles, boards, shingles and slabs trade places within their picture and each has a tone of its own, so nothing repeats every two metres. Edges fall on the joints of the picture, so there are no seams.
- **Depth.** Every material has its own strength of relief: cobbles and logs stand out, plaster is flat.
- **Years.** Paint flakes off boards, metal rusts from the ends of its sheets, plaster falls off the bricks below it, stone cracks, wood greys board by board, shingles slip and go missing. Dirt climbs from the ground, streaks hang below window sills, moss grows on roofs and at the foot of walls beside soil.
- **Rain.** Walls and roofs get dark and shiny in about 40 seconds, streaks first, and dry in about four minutes, the foot of a wall last. Hours that are slept through count in full. Rooms stay dry. Water on paving fills the joints first.

## Settings

Everything may be left out.

| Field | Start | What it does |
|---|---|---|
| `age` | .35 | how old houses are on average, 0 new to 1 forgotten. Each differs by up to .25 |
| `damp` | .4 | how much grows: moss on roofs, in paving, at the foot of walls. A wet or a dry day of the game moves it a little |
| `depth` | 1 | strength of the relief, 0 to 2 |
| `shine` | 1 | how much wet walls shine |
| `shuffle` | true | false leaves every brick where the picture has it |
| `ageOf(b, x, y, lv)` | | your own answer for a house (or for a wall without one, then `b` is null), before `Building.age` |
| `skins` | | changes for single surfaces, by their name in `game/art.ts` |

`Building.age` in the map says how old one house is. Without it the engine picks one from the number of the house, always the same.

Set `g.patina` again while playing and the world is built anew, a few pieces in each frame. `g.aged.show = false` shows the old look at once, to compare. `g.aged.soak` (0 to 1) is how wet the walls are.

## A surface of your own

A new surface in `game/art.ts` takes over the skin of the pattern it is drawn with. To give it one of its own:

```ts
g.patina = { skins: { sandstone: { kind: 'stone', depth: 1.6, gloss: .3, moss: 0, cut: [8, 16, 8, 2, 0] } } };
```

- `kind`: `paint` peels to the colour `under` (a reddish one counts as steel and rusts), `rust`, `stone` (with `under` it is plaster over bricks of that colour), `wood`, `tile`, `soft`, `none`.
- `depth` 0 to 3, `gloss` when wet, `moss` 0 to 1.
- `cut`: how the picture falls into pieces, in its 32 pixels: height of a line, width of a piece, shift from line to line (255: every line starts somewhere else), lines until the shift repeats, and 1 when the pieces stand upright.

Pictures from painted sheets (`SHEETS`) keep every piece in its place, because nobody knows where their joints are. They still get wear and rain.

## How it works

`skins.ts` is the table, and makes two small pictures from it and from `hash()`. `glsl.ts` is the shader code that `index.ts` hands to `gfx.plug`. While a chunk is built, `World.wearOf` gives each face seven bits that were free: its age, damp, below a sill, beside a door. So there is no more memory, no draw call and no pass. It works in texels of the world, so wear stays where it is and stays square.

It is drawn from level Medium up. High and Full also tilt the edges of flakes and cracks, so they catch a passing lamp. Level Low is the plain picture. Saved are only `g.flags['patina.soak']` and `['patina.damp']`; a save without them starts from its weather.
