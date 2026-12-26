# Light and shadow

`gfx.ts` draws the surfaces, this folder lights them. The setting "Light and shadow" has four levels. Auto takes the one your computer can keep up with.

| Level | What it does |
|---|---|
| Low | The plain light of older versions, drawn by `gfx.ts` alone. Also what a computer without a graphics card gets |
| Medium | Relief on every surface, soft shadows from sun, moon, walls and people, sunlight through windows, wide glow, a softer curve for bright light |
| High | Lamps that see the world in 3D: people, cars, trees, fences and furniture throw their shadows on ground and walls. Light bounces from surface to surface and takes on its colour, corners darken |
| Full | The same with finer shadows, more lamps and a smoother bounce |

## Describing light

A lamp needs a place, a reach, a colour and a strength: `g.fx.light({ x, y, z, r, c: [1, .8, .5], i: 1 })`. The rest can be left out:

- `size`: how big the thing is that glows, in metres. The bigger, the softer its shadows. 0.12 unless you say otherwise, a torch 0.05.
- `dir` and `cone`: a beam. `sh: 0`: throws no shadows, for a faint glow.
- `still`: a name for a light that stays where it is. Its shadows are then kept even when its place wavers a little. A light without a name keeps them as long as it stands still.

What glows by itself (`em` of a box, a neon sign, a lit window) lights its surroundings at High and Full without any lamp.

A scene (`Scene` in `gfx.ts`) can also say how soft the sun is (`sunSize`), what the sky and the ground give (`skyUp`, `ground`), and set exposure, glow and tone.

## How it stays fast

- The still world is drawn into the sun's map and into the tiles of each lamp once, and again only when a wall, a door or the sun has moved. What moves is laid over it.
- Of the sun's map only the squares that something moves through are put back in every frame.
- Bounced light is worked out at half size and in every second frame. In between, the last one moves along with the picture. A flash or a jump to another place does not wait.
- How steep a surface picture is at every texel is worked out once, when it is loaded (`slopes`).
- Only the lamps that matter most get tiles of their own, 12 at High and 25 at Full. The others stop at walls, but not at people or furniture.

## Looking inside

`g.gfx.force = 4` sets a level whatever the settings say. `g.gfx.show.bounce = false` turns one part off (`relief`, `soft`, `lamps`, `bounce`, `glow`, `tone`). `g.gfx.timing = true` fills `g.gfx.ms` with the time of each pass on the graphics card, where the browser tells. `g.gfx.stats` counts what was drawn: `sun` is 1 when the sun's map was drawn anew, `faces` the lamp tiles.

If a graphics card cannot run these shaders, the engine says so in the console and stays with Low.
