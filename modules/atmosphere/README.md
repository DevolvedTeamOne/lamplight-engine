# Atmosphere: weather, fog, smoke, fire, explosions, lightning
Already plugged in: `game/main.ts` calls `atmos.weather()` every frame and `atmos.tick(ms)` for the automatic quality level; `src/fx.ts`, `src/draw.ts` and `src/game.ts` call it where it takes over their drawing. Tests run with `npm test`.

## Files
field.ts the air as a 128 x 128 grid of half metres (fog, smoke, rot) that walls and shut doors hold back · fronts.ts the kinds of weather, climates, and the bands that travel over the map · weather.ts what of it reaches the player: rain, wet ground, puddles, snow, thunder · settle.ts how deep snow lies, and on which car · outdoors.ts umbrellas and animals · fuels.ts what burns and how it looks · blast.ts explosions, their front and the light inside smoke · embers.ts what smokes on afterwards · vents.ts smoke that leaves rooms · hazards.ts fire spreading, fuel and gas tanks, breaking glass, backdraft, burning wrecks · puffs.ts particles · pass.ts and glsl.ts the drawing · index.ts the module and its API.

## For other modules (`g.atmos`)
- `front(kind, secs?)` clear, haze, grey, drizzle, rain, storm, fog, dust, blizzard: its edge is just reaching the player. `approach(kind, lead, secs?)` the same, but it is here in `lead` seconds and announces itself on the way. `g.flags.weather = {...}` still overrides everything; add `storm: 1` for lightning.
- `forecast(x?, y?)` what is coming, as `[{ k, secs }]`, for a radio or an old sailor. `weatherAt(x, y)` the weather at any place of the map. `season` 0 midwinter, .5 midsummer. `hush` 0..1, how much the weather drowns out.
- `puff(kind, x, y, z, {vx, vy, vz, s, s1, life, c, a, heat, delay})` smoke, soot, dust, steam, fog, spore, frost, fireball, splash. `s` and `s1` are radius at birth and death in metres.
- `tongue(x, y, z, w, h)` one steady flame for this frame, call from draw(). `smoke(x, y, r, amount)` adds to the air. `boom(x, y, r, { fuel })` looks only; `g.blast` does looks and damage.
- `clear(x0, y0, x1, y1)` 1 = clear view, 0 = none. `smokeAt`, `fogAt`.
- `haz.light(prop, secs)` sets off a pump, tank, barrel, transformer or grill.
- fx.burst smoke, dust, steam, spore, spark and ember, fx.fire, fx.cloud and fx.flame are drawn by this module with no change to the caller.

## Events on the bus
`lightning {x, y, dist, near}` (dist in metres; thunder should follow at dist / 343 s), `front {k}`, `exploded {x, y, kind: petrol|gas|fuel|power}`, `backdraft {x, y}`, `cough {}`, `blastfront {x, y, lv, r, fuel}` once at the start of every blast, and the existing `glass {x, y}`.

## Fire, smoke and blasts
```ts
g.blast(x, y, 4, 80, { fuel: 'petrol' });      // a rolling orange ball under black smoke
g.fx.fire(x, y, 1, 30, 1, 'world').fuel = 'gas'; // a blue flame; can be changed while it burns
g.atmos.tongue(x, y, 0, .2, .6, 1, 0, 'chemical'); g.atmos.puff('soot', x, y, 1, { fuel: 'oil' });
```
- Fuels: `wood petrol oil gas grass cloth plastic chemical power`. Without one, or with a name nobody knows, it looks as it always did (`plain`). A fire with `wild` set burns as grass. `modules/reactions` and `modules/loose` name the fuel of what they spill and blow up.
- A fuel is data, see `Fuel` in fuels.ts: three colours of flame, the light, height, width and flicker of the tongues, soot and its colour, embers, smoke, and the six parts of a blast. A game changes single fields or adds fuels, 16 in all:
```ts
g.atmos.fires = { fuels: { petrol: { sootC: '#3a2030' }, ghost: { hot: [1, 1.2, 1.2], mid: [.4, .9, 1], edge: [.1, .3, .6], light: [.5, .9, 1], soot: 0 } } };
```
- The front of a blast of radius r is `r * 3.7` metres out after half a second. Grass bows, and what lies on the ground jumps as it passes: dust, blades, spray on water and wet streets, powder on snow. Walls stop it.
- A blast with r over 2 in the open, or a fire over 1 m that goes out, leaves embers and a column of smoke: 20 to 90 s, a third of that in the rain, 4 / 6 / 8 / 12 places by level. Gas burns clean and leaves none. Saved in `g.flags.atmosEmbers`.
- Smoke in a room goes out by every open door, archway and broken window, and play reads the same air: opening a door really clears the room. `g.atmos.pours` lists where it comes out right now.
- Every level of the map has air of its own. Smoke waits in the room where it was, thinner by the minute, some of it goes upstairs ahead of the player and none into the cellar.
- Coals and their smoke go out within seconds under water, in a flood as in a lake.
- Smoke between two of them hides anybody from anybody (`src/veil.ts`), except closer than 1.5 m.
- Off: `g.atmos.fires = { plain: true }` is everything as before fuels. `front`, `columns`, `vents`, `sight` and `glow` (fire that lights the smoke round it), each `false`, turn off one part. Can be changed while the game runs.
- Try it: `npm run build -- examples/fire`, then open `dist/fire.html`.

## Map spots read
fx.vent {r, hot}, fx.steam {r, h}, fx.mist {r}, fx.fire {r}.

## Rules
Smoke indoors fills from the ceiling down: crouching stays under it. Thick smoke drains stamina, very thick smoke indoors hurts. Foes lose sight through fog and smoke (daylight, open ground, tested: 11 m clear, 8 m thick fog, under 5 m through a smoke cloud). The player's own house never catches from spreading. Rain shortens outdoor fires.

## Cost
Settings, "Fog, fire and rain": Auto, Low, Medium, High, Full. On the software renderer High adds about as much as the rest of the frame, Medium two thirds of that, Low (half-size fog) two fifths. Never timed on a real graphics card.

## Weather that travels
- Sleep counts: on `campRest { hours }` and `wake` the weather goes on by those hours, and the streets dry, the puddles sink and the snow falls or melts with it. A module that skips time in another way calls `g.atmos.later(hours)`.
- A kind of weather is a band of land behind an edge. Edges travel with the wind, 7 m/s by default, and the next one is always on its way. Clouds come up to 480 m ahead of the edge, lightning shows from 700 m, the wind drops, then a gust hits 90 m ahead, and the rain has an edge that sweeps through the picture. Who drives towards it meets it sooner, and who drives with it stays dry.
- `g.weather` is what reaches the player: `rain`, `snow` (falling), `cover` (snow lying), `wet`, `pool` (puddles, slower than the wet), `fog`, `wind`, `storm`, `over` (clouds), `dust`, `cold`.
- Snow that falls lies after a minute or two, on ground, roofs and trees, and melts away in patches when it gets warmer than about `cold` .5, faster in the rain. It leaves puddles.
- Snow also builds up, slowly: about ten minutes of steady snow make 34 cm, the most there is. It lies thick on whatever faces up and has nothing above it: roofs, cars, trees, fences, benches, crates, fallen bodies, hats and shoulders. On leaves it catches in clumps, with green between them. Icicles hang under the eaves. Below a porch, a canopy or a bridge the ground stays bare. A car that drives sheds its snow in a few seconds, a running engine clears the hood first, a garage thaws it, and a parked car leaves a bare patch behind. The roof of a house with people or a fire in it holds less. `g.atmos.snowDepth()` tells how many metres lie, `snowDepth(car.uid)` how many on one car, and `g.atmos.snowRush = 30` makes it all go 30 times faster, for a cutscene or a time lapse. The picture is made in `deepFS` in glsl.ts from the finished frame, so new props and models need nothing.
- What reacts: foes see less through rain, snow and dust, noises carry less far, and thunder covers nearly any noise for two seconds. Wind leans flames and carries fire along, rain keeps it from spreading. Cars grip less on snow (chains help), and traffic slows down. Half of the people carry an umbrella and put it up. `person.umbrella = true` or `false` decides for one of them; guards and people with a weapon never do. In a game with `modules/looks` that module decides, and draws the umbrella in the hand. Animals go under trees and run from lightning.
- All of it is saved with the game. A save from before this simply goes on with the weather it had.

## A climate of your own
Set it in `main.ts` before `boot()`. Everything is optional, and the fields are explained in fronts.ts.
```ts
import { atmos, CLIMATES } from '../modules/atmosphere/index';
atmos.climate = CLIMATES.temperate; // or north, desert, tropics
atmos.climate = { cold: [0, .7], year: 12, start: .7, more: { storm: 2, fog: 0 } }; // twelve days a year, from autumn on
atmos.climate = { fronts: { spores: { fog: .5, wind: 1, dust: .4, secs: [60, 90], next: { clear: 1 } }, clear: { next: { spores: 1, clear: 3 } } } };
atmos.climate = { ...CLIMATES.tropics, mist: .2 }; // hardly any mist in the mornings and at night, 0 for none
atmos.climate = { off: true }; // the sky stays as it is until front() is called
```
Without a climate there are no seasons, and it snows only where `land(x, y).cold` says so. `npm run build -- examples/weather` makes a page with a button for every kind of weather.

## Weather by place
- An optional `land(x, y)` on the map steers it. It returns `{ cold, ash, misty }`, 0..1 each: `cold` turns rain into snow and lays snow on ground, roofs and trees, `ash` drops ash and embers and hangs a smoke haze, `misty` lays banks of ground fog.
- New on `g.weather`: `snow` (0..1 falling), `ash` (0..1), and `cold` now follows the land. Where it is cold `rain` is 0 while it snows, so nothing that listens for rain needs a special case.
- `g.atmos.lying` gives `{ snow, ash }`, how deep it lies underfoot (0..1): for footstep sounds and tyre grip.
- `tracks.ts` keeps footprints, tyre tracks, melted ground round fires and blast craters in a 64 m square round the player. Fresh snow fills them in. Not saved.
- Lying snow is drawn by multiplying the lit picture by new colour over old, so lamps, shadows and fire light it like any other ground. It reads `g0` and skips wet ground, glowing things and blood.
- `fx.mist` is now a standing bank of any size (`k` for thickness, .7 by default). `fx.steam` with `h` over 12 is a chimney or tower plume.

## Full, the top level (made for a strong card such as an RTX 3070; Auto starts here)
- `settings.fx`: 0 Auto, 1 Low, 2 Medium, 3 High, 4 Full. `g.atmos.level` is the text for the settings screen: the level in use, and the milliseconds it takes on the card where the browser can measure that.
- `flow.ts` runs the air as a fluid on the card (512 x 512 cells of 12.5 cm, walls included). The CPU `Field` still decides how much fog and smoke there is, and play reads only that, so every level plays the same.
- `g.atmos.push(x, y, r, kind, vx, vy, k, fog, smoke, clear)` stirs it for one frame: kind 0 drags the air along (vx, vy), 1 blows outward (k below 0 sucks in), 2 spins. Call it every frame from draw(). It does nothing below Full.
- Also only on Full: 36 steps through the fog instead of 16, smoke that shades itself, 512 lamp map, five layers of rain, water off the eaves, snow blown off roofs, climbing fireballs, blast rings and heat shimmer that bend the picture. High and Full both get drifting cloud shadows.
- Rough cost of Full: about 175 million texture reads a frame at 640 x 360. Estimated at under 3 ms on an RTX 3070, not measured. On the CPU the busiest scene tried (1,700 puffs, five fires, four blasts) took about 1.9 ms a frame.
- Auto drops a level only after four seconds in a row slower than 24 ms a frame, and tries the higher level again twice.

## Mood
`g.atmos.mood = { amb: [r, g, b], sun: [r, g, b], haze }` multiplies the sky light and the sun and adds haze over the whole scene. Set it to `null` to end it.
