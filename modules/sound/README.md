# Sound module

Hear it at work: `node build.cjs examples/earshot` makes `dist/earshot.html`, a yard where you see the way a sound takes to your ear.

Hear it all: `node build.cjs examples/sounds` makes `dist/sounds.html`, a small place to walk through and a button for every sound.

Everything is made in code, so the game has sound from the first minute with no audio files. Recordings replace those sounds one by one, by name.

| File | What it holds |
|---|---|
| `game/sounds.ts` | Which sound a weapon, floor, place and hour uses, and which music fits. Start here |
| `index.ts` | `sound.play` and `sound.loop` for the whole game, and what each bus event sounds like |
| `src/life.ts` | What lives where and when: `COUNTRY`, `FARM`, `TOWN` and `HOUSE`, lists that `LIFE` in `game/sounds.ts` is made of |
| `src/mixer.ts` | Buses, distance, walls and open doors, delay, echo (`SPACES`), ducking, muffling |
| `../../src/earshot.ts` | The one rule for ears: walls by what they are made of, the way round through open doors, how far the land carries. The mixer and everybody who listens use it |
| `src/scene.ts` | The soundscape: beds, far-off life, weather, the echo of a place, music |
| `src/rain.ts` | What the rain falls on: `roofOf(building)`, tin and glass close by, open water |
| `src/engines.ts` | Engines that blend by revs (`MOTORS`), and which vehicle has which (`MOTOR_OF`) |
| `src/recipes/` | One function for each sound made in code, by theme |
| `src/worker.gen.js` | Generated. The recipes run in a worker in the background |

## Using it
- `g.sound.play('door.open', { x, y, vol, pitch })`. Without x and y it is heard everywhere.
- `g.sound.loop('my.fan', 'machine.hum', { x, y })` every frame, and `null` instead of the options to stop it.
- `g.sound.prepare?.(['loose.wood.break'])` in `init` makes sounds ahead. Without it a sound is made when it is first asked for, and the first one can be left out if that takes longer than a quarter of a second.
- `scene.own.add('water')` keeps the soundscape from playing a bed (`'wind'`, `'water'`, `'out'` and so on, the slots in `src/scene.ts`), for a game that plays its own there.
- `z` in the options is a height in metres. It counts while the player is in a vehicle with `fly: true`, whose own height is `player.z`. From 3 m up walls no longer muffle, and over a roof is not indoors.
- `LOOPS['my.engine'] = MyLoop` (from `index.ts`) gives a loop a class of its own, made with `(mix, name, def)`. It needs `name`, `set(o)` and `stop(seconds?)`, and `set` gets everything the caller passes to `g.sound.loop()`, every frame.
- `mix.paths = false` puts walls, doors, places and rain back to how they were before: every wall alike, one open door at most, no corridors or tunnels. `mix.speed = 0` lets everything be heard at once. `scene.own.add('raintin')`, `'rainglass'` and `'rainwater'` switch off one kind of rain.
- `g.hearing = {}` in `prepare` gives everybody else the same ears: foes, guards and animals hear round corners and through open doors, and walls hold a noise back. `{ matter: { wood: 0.5 } }` says how much of a wall each material counts. Without it they hear as before. In a module, `e.seems?.(x, y)` of the event `noise` says how far away it seems from a place.
- `mix.scale = 2.6` makes 2.6 metres count as one, for a game seen from high above, with ships or planes. The distances of all sounds are made for somebody on foot, and ambience keeps them.
- A loop, such as `siren`, only sounds through `sound.loop()`. Asked for with `play()` it stays silent and says so once in the console.
- An unknown name is silent and never an error. `npm test -- sounds` lists names the game asks for that nothing makes.
- Browsers keep sound off until the first click or key.

## What happens by itself
- **Music** is two looping tracks chosen by `music()` in `game/sounds.ts`. `modules/music` takes their place with music that follows the game. Its instruments and drums are in `src/recipes/notes.js`.
- **Walls and doors.** A sound takes the easier of two ways. Straight through the walls it loses level and most of its treble, by what they are made of (`EARSHOT.matter`): plaster holds back less than brick, concrete more, a closed door or a window less still. The bass gets through. Or it goes round through open air: any number of open doors, broken windows, arches and holes one after another, up to 32 metres. Then it comes from the last opening the player can see, a little duller with every corner. A sound on another floor is dull.
- **Late.** Sound travels 343 metres a second, so a blast 300 metres off is seen first and heard almost a second later. Within 12 metres it is there at once. The caption, the ducking and the birds that fly up wait with it.
- **Thunder** beside you (`thunder.strike`) tears first and then falls, and windows close by rattle. From 700 metres on only `thunder.roll` is left, eleven seconds of it.
- **Land.** Woods swallow sound, open land carries it farther, most of all on a still night. Lying snow and wind take some of it.
- **Rain** is heard by what it falls on: `rain.tin`, `rain.glass` and `rain.water` beside `rain.roof` and `rain.leaves`, each from its own side. A roof is tin when the walls are metal. A building says otherwise with the tag `roof:tin`, `roof:glass` or `roof:soft`. Every floor above takes some of the rain away.
- **Echo.** The scene looks around the player: closet, room, big room, corridor, tunnel, tiled or carpeted floor, cellar, alley, street, woods, open field. An `INDOOR` line with another echo than `'room'` wins.
- **Blasts and shots** get an answer from the place (`tail.street`, `tail.field`, `tail.cellar` ...). A close blast adds `blast.chest` and `blast.debris`, a far one `blast.far`. Birds take off, and then it is quiet for a while.
- **Birds** sing most around sunrise and again towards evening, less in rain and cold, not at night. Owls, frogs and crickets take over. Wind moves the leaves and whistles around houses, and after rain it drips.
- **Other people's cars** are heard with their engine and tires, higher as they come and lower as they go.
- **Your own engine.** `sound.loop('veh.eng', 'engine.car', { x, y, vol, pitch })` with `pitch` from 0.55 (idle) to 1.7 (full). The motor follows from the model of the vehicle. For another one add `car: { motor: 'electric' }` with a name from `MOTORS`.

Farms are not in the demo: put `...FARM` into `LIFE` for a rooster, cows, sheep and horses.

## A new sound in code
Add a recipe next to a similar one in `src/recipes/`, then run `node modules/sound/tools/build-worker.mjs`. `npm test -- sound` fails when the worker is older than the recipes.

`node modules/sound/tools/measure.mjs loose. hit.metal glass` prints numbers for every sound whose name starts that way: peak, loudness, length, how much lies below 120 Hz, how bright it is, and which of the others is most like it. Compare a new sound with its neighbours before you call it done.

## Loose things
`src/recipes/smash.js` has a set for everything `modules/loose` knows: `loose.<stuff>.hit`, `.break` and `.roll`, for wood, metal, glass, pottery, stone, plastic, card and cloth. `.roll` is a loop for as long as the thing slides or rolls. Some things have a voice of their own: `loose.drum`, `loose.can`, `loose.rubber` and `loose.keg`.

| Name | What it is |
|---|---|
| `loose.heavy` | The deep thump under something heavy that lands. Play it on top of the hit |
| `loose.pile` | A stack that comes down |
| `loose.bits` | Small debris raining down |
| `loose.drum.leak` | A loop: a drum with a hole in it |
| `loose.fuse` | The hiss before a drum goes up |

## Recordings
1. Make a folder outside the project with `raw/<id>.mp3` and `index.json`: `{ "<id>": { "prompt": "the words it was made from" } }`.
2. Say what each one is for in `tools/map.mjs`. The options are explained there. One take with several hits in it can be split into variations with `n`.
3. Run `node modules/sound/tools/pack.mjs <folder>`. It needs `ffmpeg`. It cuts, levels and encodes, then writes `packs/` and `src/manifest.gen.js`.
4. `npm run build` puts the packs inside the one HTML file. Expect the file to grow by about the size of the packs plus a third.

A recording takes the place of the code-made sound with the same name. With `under`, both play together.

Nobody has judged these sounds by ear while the kit was made. Levels were set by meter.

`WAV=<folder> node examples/earshot/play.cjs` writes what the mixer makes of an open and a shut door, a tunnel, thunder and rain into WAV files.
