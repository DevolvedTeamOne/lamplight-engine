# Water you can see into

Turned on for every game that uses `modules/water` (or sets `g.waters`). The player picks the level under Settings, Picture, Water: Plain is the flat water of older versions, Auto follows the level of the lighting. Without a graphics card Auto takes Plain.

`node build.cjs examples/water` makes `dist/water.html`: nine kinds of water, a slider for the time of day, and a switch between old and new.

## How a frame goes

1. The ground of a map cell with water is drawn with its **bed** let down to the right depth, and lit like any other ground. So are posts, rocks, fish and legs that reach below the surface.
2. The **surface** is drawn over it, moved by the same swell the boats ride on: slope, foam and kind of every dot of it.
3. The lamps and the sky are worked out once more for the surface (High and Full).
4. One pass over the whole picture puts it together: what lies below is bent, loses its red first and gets the moving net of light; the surface mirrors the sky, clouds, stars and whatever stands above it on the screen; then glitter, what floats, foam, wet banks, and light that dances on walls and hulls.

Everything sits on 16 dots a metre that stay put in the world, so it stays pixel art while the camera moves.

## Kinds

`looks.ts` lists them: `lake river sea swamp flood cellar pool toxic`. Tell the module which is where:

```ts
water({ look: (x, y) => (x > 900 ? 'sea' : 'lake'), depth: (shore) => Math.min(4, 0.2 + shore * 0.3) })
g.waterFlow = (x, y) => (inRiver(x, y) ? [0, 1.4] : null); // for the picture: metres a second
```

Your own, before `boot()`, up to sixteen in all:

```ts
LOOKS.lagoon = { ...LOOKS.sea, name: 'Lagoon', fade: [0.5, 0.08, 0.05], bedTint: '#f2e2b4' };
```

`fade` does most of the work: how much red, green and blue is lost for each metre. Small numbers are clear water, large ones murk.

## Water that moves

A module that floods streets or runs rivers fills a `WaterField` (`field.ts`; `modules/water` does it with its option `flow`) and sets `g.waters`: for every tile the height of the surface, the depth, the flow, and mud, kind, damp and foam. Raise `version` after a change. Dry tiles have a depth below 0; `spread()` gives those beside water the height of its surface, so that the waterline runs between them. Where a wall, a quay or a jetty stands between wet and dry, the water ends in a straight line.

- `g.bus.emit('splash', { x, y, k })` throws drops and rings, `k` from 0 (a step) to 1 (a car).
- `g.weather.ice` from 0 to 1 freezes the water from the banks. It is only a picture: whether ice carries anybody is up to the game.
- `g.sea.ring(x, y, strength)` makes a ring.

## Limits

- Mirrors only show what is on the screen. What is outside it is left out, and the sky takes its place.
- The surface has at most one height on a tile, so waterfalls are not part of it.
- `g.gfx.timing = true` fills `g.gfx.ms.water` with the milliseconds it takes on the graphics card.
