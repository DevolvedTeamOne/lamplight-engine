# Lamplight Engine

**[Play the demo in your browser](https://devolvedteamone.github.io/lamplight-engine/play/)** · [Draw a map](https://devolvedteamone.github.io/lamplight-engine/editor/) · [Front page](https://devolvedteamone.github.io/lamplight-engine/)

A free engine for games like the old isometric classics: a town seen from above at an angle, with day and night, weather, people who live there, fights, cars, and houses that fall down. It runs in the browser and turns your whole game into one file you can send to a friend.

![A corner shop at night, neon light on the wet street](site/img/front.jpg)

| | |
|---|---|
| ![A thunderstorm in town](site/img/storm.jpg) | ![Foes running into a fire](site/img/fight.jpg) |
| ![A house with its front blown open](site/img/broken.jpg) | ![A garden in the late sun](site/img/day.jpg) |
| ![A talk with a neighbour in the evening](site/img/talk.jpg) | ![The skill web](site/img/skills.jpg) |

## If you build games with an AI and don't write code

This is made for you. It was built the same way: by AI agents, with one person telling them what they wanted.

An AI that starts from nothing spends most of its effort on things every game needs: lighting, saving, menus, weather, foes that find their way. All of that is here, tested and free, so your AI can start with *your* game. Paste this into a coding assistant that can work with files, such as Claude Code:

> Get https://github.com/DevolvedTeamOne/lamplight-engine and read its AGENTS.md. Make a new game from it with `npm run new`, in a folder of its own, and start it so I can walk around. Before you build anything, look in "What is in the box" in the README for a part that already does it. My game is about: ...

Then say what you want to see, one thing at a time. [Working with an AI](docs/with-ai.md) has more tips, and [First steps](docs/first-steps.md) starts from zero.

**Already have a game?** The parts are folders that can be read and copied one by one. Some of them are plain rules that need neither the engine nor its drawing: how walls break (`src/damage.ts`), loot (`modules/items/rules.ts`), materials that react (`modules/reactions`), the look and wardrobe of people (`modules/looks`). The license is MIT, so you may use it for anything, also in games you sell.

**What to expect.** It is TypeScript and WebGL2, without a framework, and needs no image or sound files, because everything can be drawn and played in code. It has been tested by bots and automatic tests, not yet by many people: see [Honest limits](#honest-limits). It wants a computer with a graphics card. For phones, 3D worlds you look around in, or playing over a network, take another engine.

## Start here

You need [Node](https://nodejs.org) 22 or newer.

```
npm run new -- ../my-game --name "Moon Bus"
cd ../my-game
npm install
npm run dev
```

Open the address it shows, and you walk through a small world of your own that reloads while you change it.

| Guide | For |
|---|---|
| [First steps](docs/first-steps.md) | Everybody. From nothing to a first change, no experience needed |
| [Your first game](docs/your-first-game.md) | A chest, a job, a person and a module of your own |
| [Samples](examples/README.md) | Small finished games to play, read and copy from |
| [Drawing a map](docs/map-editor.md) | A town made with the mouse, played at once, and used in your game |
| [Sharing your game](docs/sharing.md) | A website, itch.io, a program for the desktop |
| [Breaking buildings](docs/breaking.md) | Walls that crack, holes to walk through, and how to say what stays whole |
| [Languages and settings](docs/languages.md) | Translating your game, a new language, settings and buttons of your own |
| [Working with an AI](docs/with-ai.md) | The engine is laid out for that. AIs start with [AGENTS.md](AGENTS.md) |
| [When something goes wrong](docs/trouble.md) | Dark screens, silent games, slow computers |
| This page, from here on | The reference |

To try the demo or work on the engine itself, stay in this folder:

```
npm install
npm run dev        the demo at http://localhost:8000
npm run build      dist/index.html, open it by double click
npm run build -- examples/cove       dist/cove.html, a small finished game about fishing, without fighting
npm run build -- examples/towns      dist/towns.html, seven towns made from 25 lines
npm run build -- examples/creatures  dist/creatures.html, a meadow to watch herds, packs and hordes in, and an enemy camp to turn them on
npm run build -- examples/dungeon    dist/dungeon.html, a small finished dungeon crawler with a map from the editor
npm run build -- examples/smash      dist/smash.html, a yard full of things to throw and smash
npm run build -- examples/wreck      dist/wreck.html, a street of houses to break
npm run build -- examples/base       dist/base.html, a base to build and defend
npm run build -- examples/loot       dist/loot.html, chests that are always full, to try the loot cards
npm run build -- examples/sounds     dist/sounds.html, every sound on one page
npm run build -- examples/menus      dist/menus.html, every look and every screen of the menus, one click each
npm test           types, unit tests, then the game itself in a headless browser (10 to 15 minutes on four cores)
npm test -- unit look    only those parts, while you work
npm run playtest   bots play and report what is wrong
npm run lang -- de    what the German translation still lacks
npm run editor     dist/editor.html, the map editor
```

The browser tests need Playwright with a Chromium: `npm i --no-save playwright && npx playwright install chromium`. In a Claude cloud session one is found on its own.

## What is in the box

**Look here before building a system for a game.** If a row covers it, read the README of that folder and fill in content. If it is listed under "Not in the engine yet", build it so that other games can use it too, and send it back.

| Part | Where | What it does |
|---|---|---|
| Picture | `src/gfx.ts`, `mesh.ts`, `parts.ts`, `draw.ts` | Deferred lighting, coloured lamps, reflections in wet ground, a black outline around every person, animal, vehicle and thing (`g.gfx.ink`, and a setting), roofs that open around the player |
| Light and shadow | `src/light/` | Shadows of sun, moon and lamps that soften with distance, lamps that see the world in 3D, light that bounces and takes on colour, relief read out of the pictures, sunlight through windows, wide glow. Four levels, the lowest is the plain light. Its README says how to describe a lamp |
| Trees and plants | `src/flora/` | Twelve kinds of trees with their own outline, bark and leaves, bushes, crops, and a floor of grass, flowers, ferns, moss and fallen leaves that grows by itself. Seasons, growth, fire and falling trees through two hooks. All drawn in code. `npm run build -- examples/forest` shows every kind |
| Worn and wet surfaces | [`src/patina/`](src/patina/README.md) | Walls, roofs and floors that age and get wet. No two bricks or boards in a row look the same, paint peels, metal rusts, plaster falls, stone cracks, wood greys, moss grows where it is damp, and rain darkens walls that then dry slowly. `g.patina = {}` in `prepare` turns it on, `age` on a building says how old it is. `npm run build -- examples/surfaces` shows every material |
| Light of the world | `src/sky.ts`, `lamps.ts` | A sun and a moon that move, colours for every hour, clouds, rain, fog and storm. Lamps with habits: street lamps that warm up one by one, neon that stutters, tubes, bulbs that sway, screens, living flames. Windows that go dark at bedtime, daylight and lightning that come into rooms, power cuts |
| World | `src/world.ts`, `floors.ts`, `props.ts` | Streams a map of any size in cells of 64 m. Upper floors, cellars, tunnels, stairs and roofs to walk on. Walls, doors, windows, fences, sight, noise, path finding, broken things that stay broken |
| Breaking | `src/wreck.ts`, `matter.ts`, `ruins.ts`, `aftermath.ts`, `signs.ts` | If a game wants it, windows, doors, fences and walls break by what they are made of, on every floor. A hole is a real one for walking, sight, sound and shots, and it stays. Shots and blows leave marks, dust hangs in the light, cut wires spark, pipes burst, glass crunches, and people run from a falling roof. A game says piece by piece what may break. See [the guide](docs/breaking.md) and `examples/wreck` |
| Art | `src/drawn.ts`, `tex.ts`, `rig.ts` | Every surface, door, window, sign, person, animal and weapon is drawn in code. Painted sheets can replace the flat ones |
| Play | `src/game.ts`, `actors.ts`, `fx.ts` | Walking, sprinting, crouching, dodging, climbing, melee and guns, grabbing, hiding bodies, statuses, looting, crafting, levels, simple foes, crowds, animals, people |
| Feel | `src/feel.ts` | Weight in walking and stopping, feet that stay put, leaning, flinching, falls that follow the blow, recoil, muzzle flash, the push of the camera, presses kept until their turn. A setting turns it off. `npm run build -- examples/feel` makes a yard to try it in |
| Armed people | `src/humans.ts`, `gunfire.ts`, `stealth.ts` | Guards that patrol, see, hear steps by the ground they fall on, notice, search, take cover, call for help, run and give up. If a game wants it, a line warns before each shot and a step aside makes it miss |
| Input | `src/input.ts`, `binds.ts` | Controller and keyboard with mouse at the same time. Prompts follow the last one used, with the names of Xbox, PlayStation or Nintendo buttons. Players can move every key and button |
| Interface | `src/ui.ts`, `screens.ts`, `pix.ts`, `menu.ts` | Pixel fonts, panels, card frames, game screen, map, bag, workbench, settings, title. `menu()` is a ready-made list screen with details beside it |
| Menu looks | `src/style.ts`, `src/styles/`, `src/front/` | The finished menus and display in six looks: plain, neon city, haunted, cozy, field-worn, terminal. Colours, typefaces, frames, icons, sounds and motion of a look are one object, and everything drawn with `pix.ts` or `menu()` follows it. `menus: menus([neon])` in `boot()` picks one, several let the player choose |
| Blocks for screens | `src/blocks.ts`, `spots.ts` | Boards, rows, tabs, slots, bars, tips, a yes or no question, buttons that can be clicked, and `Spots`: whatever a screen lists there works with mouse, keyboard and pad, dragging included |
| Settings and comfort | `src/options.ts`, `comfort.ts` | Large text, help for three kinds of colour blindness, highlighting, aim and sprint by one press, sticks and dead zone, flashes, shake, game speed, mono sound, subtitles, menus read aloud. A module adds a setting with one line |
| Languages | `src/lang.ts`, `src/lang/` | English, German, Spanish, French, Brazilian Portuguese, Russian, Japanese and simplified Chinese, with the letters the pixel fonts lack. Texts stay plain English in the code. `npm run lang` lists what is not translated yet |
| Towns | `modules/towns` | Whole maps from a few lines: towns in nine styles, neighbourhoods, landmarks, roads, rivers, country. Lists of buildings and streets, and ways by road. The map as plain JSON. `node tools/map.cjs` draws any map to a picture and finds doors and places nobody can reach |
| Whole countries | `modules/worldgen` | A number and a few sliders become a map of any size up to 8 km: sea, hills, rivers that run downhill, farmland, woods, crags, towns with roads and bridges between them, farms, caves and landmarks. Green, desert, jungle, snow, islands or all in one. The same number always gives the same map. `node tools/world.cjs` writes one as a file, the map editor makes them with a preview, and what was changed by hand stays when a country is made again |
| Interiors | `modules/interiors` | Plans whole buildings: flats, houses, offices, shops, with rooms, furniture, stairs, cellars and roofs, on any plot. Room lists are data, and a plan can be drawn by hand |
| Map editor | `modules/editor` | Click, drag and paint a town, or start from a whole country, upstairs rooms and cellars included, play it at once, save it as a file or as a page that plays by itself. `npm run editor` makes `dist/editor.html`. Its `life.ts` brings a map's people, foes and animals into any game, its `rooms.ts` real rooms into every house of `modules/towns` |
| Building | `modules/building` | Players build a base while playing: rooms in one drag, walls, floors, stairs and roofs in four materials, furniture that works, electricity with wires, a garden, traps, guards. It is real for light, weather, sight and paths, foes tear at it, and roofs fall when their walls do. A game sets what can be built and what it costs |
| Traffic | `modules/traffic` | Cars on the streets that keep to lanes and lights, stop for people, steer around what is parked in the way, and can be hit or taken. Taxis or deliveries that come when they are sent for. Police cars, rivals or ambulances that drive where you send them, and whole pursuits with ramming and roadblocks in one call |
| Start and saving | `src/boot.ts` | Title, new game, saving to the browser and to a file, a spare save for when one is damaged, up to six earlier games kept, one tab at a time, a pause when nobody is looking, the frame loop |
| Atmosphere | `modules/atmosphere` | Weather that travels over the map and announces itself, seasons, own climates, a forecast. Rain, storms, fog, dust, snow that settles, takes tracks and thaws. Fire and explosions by fuel, from petrol to gas, with embers and columns of smoke; smoke that fills rooms, pours out of doors and hides whoever stands behind it. People, animals, cars, sight and hearing react |
| Vehicles | `modules/vehicles` | Ten to drive, with damage, fuel, parts and upgrade cards. With `vehicles.life = {}` they show where they were hit: folded bodies, broken glass, flat tires, bumpers on the road |
| How water looks | `src/water` | A bed you can see, waves you can see into, light that dances on the bottom, surf, foam round posts and hulls, mirrors that break up, rain rings, ice, wet banks. Lake, river, sea, swamp, flood, cellar, pool, sludge, and your own in one line. `node build.cjs examples/water` shows all of them |
| Loose things | `modules/loose` | Crates, barrels, chairs, bottles and more to shove, carry, throw, stack and smash. Shelves spill, tables tip over into cover, drums leak, burn and blow up. They block doors, hurt whom they hit and stay as they were left. Costs nothing for what lies still |
| Water | `modules/water` | A swell that grows with the wind and away from the bank, on every river and lake. Wading, swimming and diving with limited air. Rowboat, motorboat and launch that ride the waves, leave a wake and carry friends. More boats in a few lines. As an option water that moves: currents, floods that run into streets and cellars and drain again, dams, tides, pumps, cars that stall and float |
| Nature | `modules/nature` | Trees to fell that crush what they hit, grass that stays trodden, seasons from blossom to bare branches, grass fires that grow back green, crops to sow, fruit to pick, butterflies, fireflies, fish and birds that take off |
| Ground | `modules/ground` | Ground that remembers: boots, paws and tires press lit dents into grass, sand, mud and snow, bare paths and ruts that fill with rain, drops from the wounded, tracks that age, are saved, and that guards and wolves follow |
| Skills | `modules/skills` | Skill web, sockets, skill cards |
| Story | `modules/story` | Conversations with choices, jobs with several ends, later consequences, calls, a journal |
| Cutscenes | `modules/cutscenes` | Scenes written as plain text: camera moves, people who walk, speak and gesture, titles, fades. Always skippable, and safe to save in |
| Tutorials | `modules/tutorials` | Lessons that come up when they fit and notice when the player has done the thing. What somebody can already do is not taught |
| Achievements | `modules/achievements` | Counted from events of the game, with a card, a list, progress and secrets. Kept across saves |
| Items | `modules/items` | Clothes and weapons as cards with rarities, extras, powers that change how they play, sets and one-of-a-kind finds. Loot tables with luck and an end to bad luck, a workbench to swap, improve and combine, recipes, shops with stock and moving prices, chests |
| People and clothes | `modules/looks` | People with bodies, ages, faces, hair and layered clothes of their own, from a wardrobe written as data: today, swords or neon. Coats and umbrellas when the weather turns, mud, blood and rain that build up and wash off, weapons on the back, and a character creator for mouse and pad. `npm run build -- examples/looks` makes a square full of them |
| Motion | `modules/motion` | People who move like people: poses that flow into each other, leaning into turns, climbing over fences, bending under a load, limping and tripping. Coats, hair, packs and slung weapons swing. From the game camera one can tell who is scared, hurt or suspicious. Only a picture: nothing in the game changes. `npm run build -- examples/people` shows before and after |
| Factions | `modules/factions` | Groups that hold places, grow, feud and raid each other hour by hour. They greet, charge, warn or shoot the player, hand out jobs, lose their leaders and can be wiped out. The player can take places, hire guards and earn from them |
| Squads | `modules/squads` | Armed people fight as a team: they say what they saw, go around while others keep the player busy, drag the wounded behind cover, follow a leader, fall back in turns, share out a search, put out fires and take money. Every order is said before it happens. Another leader, other habits and another plan on every visit |
| Law | `modules/law` | Police, a sheriff or a town guard. Crimes need a witness who reports and describes the player. Officers come from their posts, search, and can be lost, paid, bribed or bought, by other groups too. Wanted by area, fines, arrest, laws that change, special squads. Cars plug in |
| Reactions | `modules/reactions` | Spilled fuel, oil, water, acid, ice and gas that run, burn along the trail, freeze, evaporate and explode. Current runs through water and metal. People, animals and foes catch fire, get wet, cold, oily or shocked, and slip. One list of rules, and a game adds its own in a line. The grid knows nothing of the engine and runs anywhere |
| Powers workshop | `modules/powers` | Skills, spells and afflictions written as data: eight shapes, eight elements, costs and wind-ups, and ails that make something new when they meet on one body: wet and shocked conducts, frozen and shocked shatters, burning and afraid is panic. They come out as skill cards, for foes and loot as well, and the same data works in a fight in turns with a preview. `examples/powers` is a page to make them on |
| Fights in turns | `modules/tactics` | What a game in turns on square tiles needs around its own rules: a preview that is the real move, moves that can be taken back, events that play as movement, the tile under the mouse, keys or pad, and marks on the floor |
| Hacking | `modules/hacking` | Networks to break into, then their cameras, lights, doors, speakers, alarms and terminals work for the player from a distance, for charge and at the risk of being traced. Devices of a game's own in a few lines |
| Companions | `modules/companions` | Named people who see what the player does, gossip, form opinions with reasons, take gifts, travel along, fight, live at home and die for good |
| Creatures | `modules/creatures` | Animals and hordes that seem to think. Herds listen, take turns on watch and bolt together. Packs stalk, close a ring and go in a few at a time. Animals have homes, hunger, a day and a night. Hordes follow a noise, lean on doors until they break, pour in by other windows and climb fences over each other. Cages to open and meat to throw turn them on an enemy camp. Clever foes go around the player, run when hurt, call for help and search. Sides can fight each other. All of it is data, and other games can take the horde alone |
| Animals | `modules/animals` | A coat, an age and markings for every animal, the same ones each time you come back. Mud, rain, snow and wounds show on the fur. Feet that stand still in walk, trot and gallop, breath, ears and tails, winter coats and fawns with spots |
| Routines | `modules/routines` | Residents with homes, jobs, friends and days that differ. They walk the whole town, fill the streets at the right hours, flee from danger and stay dead. Moves the people of other modules to their posts too |
| Sound | `modules/sound` | Over 400 sounds made in code: deep blasts, engines by revs, birds and animals by hour, place and weather, steps by ground. Sound finds its way round corners through every open door, walls hold it back by what they are made of, far thunder and blasts arrive late, rain drums on tin, glass and water from its own side, and rooms, corridors, tunnels, streets and woods echo as they are. With `g.hearing = {}` foes, guards and animals hear by the same rule, `src/earshot.ts`. See and hear it in `examples/earshot`, and every sound in `examples/sounds`. Takes recordings too |
| Music | `modules/music` | A band made in code that follows the game on the beat: calm, uneasy, hunted, a fight, a big one, and an ending that fits how it went out. Six styles, ten themes for places, sides and people, signals for finds and losses, silence on purpose. Radios, jukeboxes and car radios that stand in the world. Makes room for voices and blasts. Takes recordings as layers. Hear it in `examples/music` |
| Captions | `modules/captions` | Sounds as text with an arrow to where they came from, for players who hear little or play without sound |
| Director | `modules/director` | Watches how the player is doing and shapes what happens next: build up, peak, a moment to breathe. 24 events that fit place, hour, weather and what happened before, with consequences days later, and your own as data. From kind to cruel, or off |
| Developer tools | `modules/devtools` | F9 in a running game: look at anything and change its values, add foes, people, vehicles and weapons, jump around, stop or slow down time, see walls, spots and lamps, read every event, see what the director thinks. Left out of what `npm run export` makes |
| Playtest bots | `tools/playtest` | `npm run playtest`: bots play a built game and report crashes, traps, slow places, broken texts and content that leads nowhere |
| Benchmark | `tools/bench.cjs` | `npm run bench`: crowds, lamps, a storm of fires, a fast car, long play and old saves, measured. Also makes a page that measures a real graphics card |
| Light comparison | `tools/light.cjs` | `npm run light`: the lighting of two versions side by side on seven hard scenes, with a line to drag, a clock, and what each costs on the graphics card of the computer that opens the page |
| Samples | `examples/` | Small games that show how the parts fit together. `examples/cove`: a fishing village with four people, a shop, a story with two ends, and fishing as a module of its own. `examples/dungeon`: a haunted abbey drawn in the map editor, with fights, a boss and a skill web |
| Tests | `tests/` | `npm test`: types, content checks, the rules of each module, then the running game with keys pressed |

Each folder in `modules/` has its own README. `CHANGELOG.md` says which version brought what.

### Not in the engine yet

Network play.

## One engine, many games

A game starts as a copy of the engine, so it can change anything and never breaks because the engine moved on.

- **`npm run new -- <folder>`** makes that copy. It starts from one house in a field, or with `--from demo` from the demo town. `ENGINE_VERSION` in it notes where it came from.
- **`npm run update`**, inside a game, brings in a newer engine. What you changed in `src/` and `modules/` is kept, and where both changed the same lines it says so. `game/` is never touched. `--check` only tells what would happen.
- **`npm run export`** makes a zip for a website or itch.io, and with `-- desktop` a program.
- **Giving something back:** when your game fixes or adds something any game could use, [send it here](CONTRIBUTING.md).
- `CHANGELOG.md` says what each version brought and what an older game has to do.

## Making the game yours

`src/` and `modules/` are the engine. `game/` is the game. Work through `game/` in this order and the demo turns into something new, playable at every step.

1. `theme.ts`: name, `SAVE_KEY`, colours, typefaces, damage schools with their icons, the look and items of a new player. Choose `SAVE_KEY` once and never change it.
2. `art.ts`: the pictures the world is built from, the palette of walls, roofs and leaves, and `SHEETS` for painted art.
3. `map.ts`: the map. `modules/towns` makes one from a few lines, see its README and `examples/towns`. How maps work inside: see "The map" below.
4. `data.ts`: weapons, weapon traits, foes and their traits, items, crafting, loot tables, difficulty, experience.
5. `stats.ts` and `skills.ts`: what can be upgraded, the web and the cards.
6. `sounds.ts` and `barks.ts`: what things sound like, and what armed people shout.
7. `story.ts`: people to talk to, conversations and jobs. See `modules/story/README.md`. `people.ts`: who remembers and who comes along. See `modules/companions/README.md`. `goods.ts`: clothes, loot tables, recipes, shops and chests. See `modules/items/README.md`. `factions.ts`: who holds which place. See `modules/factions/README.md`. `law.ts`: who comes when somebody sees a crime. See `modules/law/README.md`. `hacks.ts`: what can be hacked. See `modules/hacking/README.md`. `scenes.ts`: cutscenes. `lessons.ts`: what the player is taught. `achievements.ts`. Each has a README in its module.
8. `street.ts`: the demo's own happenings, and an example of a module. A game made from the empty template does not have it.
9. `main.ts`: the list of modules that `boot()` starts.

Give the game its own palette, type and interface early, or it will look like the demo with other words. `PANEL` in `theme.ts` switches between clean plates and worn paper. Other panel styles go in `paper()` in `src/pix.ts`.

Changing the engine itself is fine too. It is source, not a library.

## Rules of the world

- One unit is one metre and one tile. x runs to the lower right, y to the lower left, z up. The camera never turns: it sees the +x and +y sides of things.
- The picture is about 640 x 360 and scaled up by whole pixels. Draw interface at that size. A game with painted portraits or cards can say `fine: 3` in its setup: places, words and lines stay as they are, but a painting drawn smaller than it is keeps up to three dots for each pixel (`c.imageSmoothingEnabled = true; c.drawImage(painting, x, y, w, h)`).
- `src/api.ts` is the contract between engine and modules: map, actors, world, effects, input, `Game` and `Module`. Read it first. It is short and says more than this file.

## Modules

A module is one object: `{ id, init, update, draw, hud, interact, save, load }`, all optional but the id. Modules never import each other. They talk through:

- **Events**: `g.bus.on('kill', (e) => ...)` and `g.bus.emit('mine.thing', {...})`. The engine sends, among others: `newGame loaded save step swing hit kill playerHurt playerDown wake door glass noise loot levelUp newDay dusk stage enterBuilding leaveBuilding weaponFound weaponChanged crafted cardFound cardPlayed nodeBought vehicleIn vehicleOut ram personAt personHurt personDead spotted alarm campClear bodyFound yield lightning exploded react short shocked screen scene.start scene.end lesson.done achievement`. Send `splash { x, y, k }` to make something fall into water. Search for `bus.emit` to see what each one carries.
- **Flags**: `g.flags['mine.thing']` is saved with the game. Put the module's name in front.
- **Stats**: read `g.stat('speed')`, lend one for a while with `g.buff(id, stats, secs)`.
- **Things to press**: return them from `interact(g)`: `{ x, y, r, label, go }`. The nearest one in front of the player wins and shows a prompt. `pr` moves one back in that order, about half a metre for each 1, so a wide offer ("Cast a line") does not hide a person or a door.
- **Menu rows**: in `init`, `g.menuRows.push(() => [[label, note, go], ...])` puts rows into the pause menu and `g.campRows` into the menu at a campfire.
- **Keys**: `g.input.ah('use')` is true in the frame an action is pressed, `g.input.a('use')` as long as it is held, on keys, mouse and controller. The names are in `KEYS` in `src/pix.ts`.
- **Busy hands**: `g.player.anim = { k: 'fish', t: 0, d: 3 }` with a name of your own keeps the player from using anything else for three seconds. Set `k: 'none'` to end it early.

Lists of the engine take additions from any file of a game, so nothing in `src/` has to change and updates stay easy: `def('rowboat', ...)` from `src/props.ts` for a thing on the map, `Object.assign(ICON, { fish: '...' })` from `src/pix.ts` for a small picture, `BEASTS.gull = { ... }` from `src/rig.ts` for how an animal looks, a line in `STATS` in `game/stats.ts` for a number that clothes and skills can change. Import that file where the things are used, for example in `map.ts`. `examples/cove` does all four.

`save()` returns plain JSON and `load()` gets it back. Handle missing fields in `load()`, so old saves keep working. An error inside a module is caught, counted in `g.errs` and logged the first three times, and the game goes on. The tests fail on it.

Draw things in `draw(g)` by adding boxes, balls, cylinders and cones to `g.fx.parts`, and lamps with `g.fx.light()`. `human()`, `beast()` and `weapon()` in `src/rig.ts` do that for bodies. Call `P.reset()` before each thing: it then gets a black outline of its own. What has `P.shadow = 0` counts as light or smoke and gets none.

A screen is `{ id, draw, update }`, opened with `g.ui.open()`. Use `text`, `icon`, `rect`, `paper`, `frame` and `prompts` from `src/pix.ts`, and `inp.nav`, `inp.ok`, `inp.back` for input, which already merge controller, keys and mouse. For a plain list with details beside it, use `menu()` from `src/menu.ts`.

A game without fighting starts with `boot({ peaceful: true, ... })`: no health, stamina, weapons, crosshair or blows, and a bag that is a plain list. Leave out the modules it does not need, such as skills and vehicles, and set `foes: 0` in every cell.

Switches worth knowing: `flags.noFoes`, `flags.noHorde`, `flags.freezeClock`, `flags.weather = { rain, fog, ... }`, `g.power = false` for a city without electricity, `g.setStage(n)` for a world that changes: props and spots can say in which stages they exist, and `STAGE_FOES` says how full the streets are.

## The map

`land` in `game/map.ts` is the only thing the engine asks for. It requests one cell of 64 x 64 m at a time and forgets cells that are far away.

You can write it by hand, as the demo does, or let `townMap()` in `modules/towns` make it. Either way, `node tools/map.cjs game/map.ts` draws it and checks it.

- `genCell(ci, cj)` must give the same answer every time. Use `hash()`, never `Math.random()`. What the player changes is stored apart from it.
- A cell holds a ground material for each tile, walls on the north and west side of each tile (`Edge` codes in `api.ts`), buildings, props, trees, painted lines and tagged spots.
- A building id is unique on the whole map and below 16 million. Above 8 million use even ones only, because the graphics card keeps them as 32-bit floats.
- `spots` connect the map to modules: `world.find('tag', x, y)`. The vehicles module looks for `car.pickup`, `bike`, `moto` and `mechanic`, the atmosphere for `fx.steam`, `fx.vent`, `fx.mist` and `fx.fire`.
- A new prop is one `def()` line, in `src/props.ts` or better in a file of your game: size, then boxes as `x y z width depth height colour [picture] [glow]`. Search there for a similar one. `cont` makes it something to loot, `light` makes it a lamp.
- `N` is the size in cells. Saves remember it and refuse another size, so settle it before anybody starts a long game, or give `boot()` a `convert(save)` that changes old saves and sets `map` to the new size.
- Upper floors, cellars and tunnels: see below.

### Levels

The ground is level 0, upper floors are 1, 2, 3 and so on, cellars and tunnels are -1 and below. A storey is 3 m high (`LH`). A map without levels needs no change.

- `cell.floors[lv] = newFloor()` (from `src/floors.ts`) adds a level to a cell. It has the same tiles, walls, props and spots as the ground, plus `foes`: how many live there. A tile whose material is `VOID` has no floor.
- `cell.stairs` lists the stairs: `{ x, y, lv, up, len?, w? }`. `lv` is the lower end, `up` the direction that climbs. The engine makes the hole in the floor above and the rail around it.
- `Building.H` is the height of all storeys together, so a house with two floors has `H: 6`. A roof to walk on is `roof: 'none'`, a level above the last storey and `Rail` edges around it.
- `world.level` is the level the player is on, and it is always at z = 0. Everything that asks the world (`mat`, `edge`, `path`, `find`, ...) answers for that level. Ask about another one with `world.at(lv, () => ...)`.
- `g.deep` is the light that is always there below the ground, as red, green and blue.
- `g.goLevel(lv, x, y)` moves the player. `g.people`, `g.foes` and the other lists hold only who is on this level. The rest wait in `g.floors`: `g.person(pid)` finds someone anywhere, and `g.floors.each()` goes through all levels.
- Whoever hunts or follows the player takes the stairs. Climbing over a rail is a fall of one storey or more, and it hurts.
- Events: `level { from, to }` and `fell`. Vehicles stay on the ground.
- The demo shows all of it: a house with a balcony and a cellar, offices with a roof, and a passage between two cellars.

## Light

Nothing has to be set up: the hour, the weather and the props of a map light the world by themselves.

- **The day** is the list `SKY` in `src/sky.ts`: the colour of the sun and of the sky for some hours, where the sun rises and sets, how bright the moon is. Change entries before `boot()` for a red planet or a polar night. `sky(hour, weather, day)` answers what the light is.
- **A lamp** is a prop with `light: { z, r, c, i, kind }`: height, reach, colour, strength and habit. The kinds are functions in `LAMPS` in `src/lamps.ts`: `street`, `neon`, `home`, `tube`, `bulb`, `screen`, `camp`, `army`, `fire`, `candle`. A lamp of any other kind simply shines. Your own: `LAMPS.beacon = (l, c, o, h) => c.t % 2 < 1 ? 1 : 0;`, where `h` is a number that differs from lamp to lamp. `flame()`, `dance()`, `stutter()` and `mains()` are there to build on.
- **A light for one frame** comes from `g.fx.light({ x, y, z, r, c, i })` in `draw()`. `size` is how big the glowing thing is, for softer shadows, and `air` how much it counts in fog. Give a light that stays in one place a name in `still`, then its shadows are worked out only once.
- `g.power = false` puts everything on the mains out, one after the other. `g.lamps.jolt(x, y, r, g.t)` makes the lamps around a place flicker. Lightning and explosions do that already.
- Lamps that cannot reach the picture are not asked at all, and daylight through windows is only worked out for the house the player is in.

## Armed people and places

`game/street.ts` shows all of it in about 20 lines.

```ts
camp(g, { id: 'yard', side: 'reds', name: 'The yard', x, y, r: 24, lvl: 1, alarms: [{ x, y }], power: { x, y } });
spawnFighter(g, { pid: 'yard.gate', side: 'reds', camp: 'yard', hostile: true, kit: 'rifle', x, y, look, job: 'patrol', route: [{ x, y }, ...] });
```

- Call both when the player comes near (about 75 m). The engine remembers who is dead, fled or gave up, so calling again is safe.
- `kit`: club, blade, pistol, shotgun, rifle, fire, bomb. `job`: patrol with `route`, sit, work, sleep, or none to stand at `post { x, y, a }`. `tough` 1 to 3, `boss`, `nerve` 0 to 1.
- Everybody with the same `side` is on one team. `setFeud(g, 'reds', 'blues')` makes two sides fight each other. Side `folk` is ordinary people, `player` is yours.
- The place can be taken loudly, silently, by cutting the alarm, by cutting the power, with fire or with a vehicle. `campClear` is sent when nobody is left.
- `prepare: (g) => { g.warnShots = true; }` in the setup for `boot()` makes everybody with a gun, officers included, show a line before a shot at the player. Without it they just shoot.
- What guards hear depends on the ground (`TREAD` in `src/stealth.ts`: carpet and grass swallow steps, gravel and metal carry them), and walls and closed doors muffle it. With `g.hearing = {}` in `prepare` an open door round the corner lets it through, and brick holds back more than plaster. When they lose the player, they search on in the direction the player was heading.
- With a gun in hand the crosshair tells what the next shot meets: a filled middle for somebody, a small cross where something is in the way, and arms as wide as the gun strays.

For somebody to talk to, add them to `people` in `game/story.ts`. For a person without a story, use `g.spawnPerson({ pid, look, x, y })` and return an entry from `interact()`. `g.marks[pid] = 'gold'` puts a floating light over them.

## Painted art

Everything has a drawn version under a stable name, so the game never waits for art. When a board arrives:

1. Ask for boards of isolated subjects on flat #808080, 8 to a row, without text. Surfaces are squares that fill their cell.
2. `node tools/cut.cjs surface board.png 8x6 game/art/surfaces.png` (or `front`, or `mark`). Grids painted by an image model drift, so look at the result and pass `--rows` and `--cols` when a cell is off.
3. Import the sheet and add it to `SHEETS` in `game/art.ts` with the names in reading order. `-` skips a cell.

Surfaces are used as light and dark only: the colour comes from `SURFACES` and from each building, so one brick serves every wall. Fronts and marks keep their colours.

New pictures need a line in `SURFACES`, `FRONTS` or `MARKS`. A new front with no painted sheet yet gets a drawing in `src/drawn.ts`.

## Looking and testing

`npm run playtest` lets bots play the game and writes down what is wrong with it. Run it after every larger change and before handing over a build. See `tools/playtest/README.md`.

```
npm test -- unit look                                      only these parts
LANES=6 npm test                                           up to six browsers at once instead of three
node tests/shot.cjs night "api.newGame(); g.hour = 22" 60  a picture in dist/night.png after 60 frames
```

- Look at a picture after every visual change. Tests cannot tell whether something is pretty.
- In the page: `manual = true` stops the clock, `step(frames, seconds)` runs it by hand, `nodraw = true` skips the picture and is many times faster, and `skipScenes = true` skips every cutscene the moment it starts (tests and pictures do that). `g`, `api`, `ui`, `inp`, `land`, `web` and `mix` are there too.
- After a change to light, shadow, sky or weather run `npm run light -- --shots`. It puts the last published version (`origin/main`, or `--old <version>`) beside this folder on seven hard scenes: `dist/light/shots` has the pictures, `dist/light/index.html` the page to play with. Without a change both sides are the same to the pixel, so whatever differs is your doing. Open the page on a computer with a graphics card to see what each version costs there. The scenes are places in the demo, in `tools/light/scenes.js`.
- Every file in `tests/play/` is a test of its own. `tests/play.cjs` gives it a started page, keys and `ok()`. Copy a short one for each new module. A `test.ts` in a module's folder runs under node without a browser. For more than one, `<name>.test.ts` there runs under node and `<name>.page.cjs` in the browser. A game keeps its own tests the same way, in `game/<part>/`. A sample has both beside it: `examples/cove/test.ts` and `play.cjs`.
- `tests/unit.ts` checks the content of `game/`: every stat, card, loot table and picture name must lead somewhere. Keep that habit for new lists.

## When a game gets big

`npm run bench` plays 16 heavy scenes in a town of 256 x 256 cells (16 km a side) and prints what a frame costs. Run it before and after a change to the engine, on the same computer:

```
npm run bench -- --out before.json          then change something
npm run bench -- --compare before.json      the two side by side
npm run bench -- fire drive                 only these scenes
npm run bench -- --profile fire             which functions the time goes to
npm run bench -- --work crowd               counts instead of times, by module
npm run bench -- --work --against old.html  the same beside another build
```

It measures the processor only, because a computer that runs tests often has no graphics card. `dist/bench.html`, made by the same command, measures the rest: open it on the computer the game is for, press Start, and copy the numbers after about two minutes. Times differ by a third from run to run. The counts (draws, lights, rays) do not.

What the engine takes, in a cloud computer with four cores and no graphics card, in milliseconds of game code for a middle frame, out of the 16.7 that 60 frames a second allow:

| Scene | Time | What limits it |
|---|---|---|
| Quiet street | 2 | |
| 230 foes chasing, the most the engine sends out by itself | 4 to 5 | their thinking and their poses, about equal |
| 600 foes | 5 to 6 | the same. They have to be put there by the game |
| 60 people in a gunfight | 3 to 4 | |
| 200 lamps and 60 moving lights | 2 to 3 | the 128 nearest are drawn, 16 of them throw the shadows of people |
| Storm, 40 fires, two blasts a second | 5 | fire, smoke and moving lights |
| 200 loose things, a blast a second | 4 to 5 | how many move at once |
| Fast car | 2, and up to 15 once a second | a new row of the map |
| Save of a hundred evenings (2.4 MB) | 15 to 20, once | the game stops for that moment |

### The budget of a frame

Times wobble, so the tests count: `--work` counts how much code runs in a frame, in steps, and books it on the module it belongs to. The same build gives the same number on every computer. A million steps are about one millisecond of the table above.

`npm test -- budget` plays five scenes and fails when a part takes more than `tests/budget.json` allows. It names the functions, so you know where to look. A part that is not listed there may take 250,000 steps, a quarter of a millisecond, which is plenty for a module that thinks a few times a second. If more work is worth its price, `node tests/play/budget.cjs --accept` writes new limits, and the pull request says what they buy.

| Part of a frame, in the heaviest scene | Should take | Out of 16.7 ms |
|---|---|---|
| Play: foes, people, fighting | 2.5 million steps | 2.5 |
| World: sight, ways, streaming the map | 2 | 2 |
| Picture: poses, lamps, handing it to the card | 2 | 2 |
| Weather, fire and smoke | 1 | 1 |
| All other modules together | 1.5 | 1.5 |
| Free, for the browser, slower computers and what comes next | | 7.7 |

Rules that keep it fast:

- **Lights:** give `fx.light()` a name in `still` when the light stays where it is, for example `still: 'forge' + x`. Its shadows are then worked out once and not in every frame. Lamps of props have this already.
- **Saving:** `g.saveSoon()` instead of `g.save()` for things that can happen several times in a row.
- **Lists that grow for the whole game** belong in the save only if the player would notice them missing. Marks on the ground are capped at 2,500 pages of 32 x 32 m, the oldest go first.
- **Effects:** the level "Full" costs about twice as much of the graphics card as "High", because of the fog that has volume and the air that swirls. Auto starts at Full, steps down within seconds on a slow computer, and remembers it. "Low" also shrinks the shadows.

## Honest limits

- Tested only with bots in a software renderer. Not measured: frame rate on a real graphics card, a physical controller, and how it sounds.
- Built for a strong desktop card. Settings, "Fog, fire and rain" goes from Low to Full, and Auto picks a level by itself. Laptops without a graphics card of their own will probably end at Low, and nobody has tried one yet. Without any graphics card it is a slide show, and the title says so.
- Only Chromium is tested (Chrome, Edge and others share it). Firefox and Safari have what the engine needs, WebGL 2, but nobody has played it there. Phones are not supported: there are no touch controls.
- Controllers are often blocked when the page runs inside another page. Opened as a file of its own it works with the standard gamepad interface.
- Foes are many before they are clever. The game keeps up to about 230 near the player, and how they think is in `modules/creatures`: without it they come straight at you.
- One player, no network play.

## License

[MIT](LICENSE). Use it for anything, also for games you sell. The typefaces are under the SIL Open Font License, see `fonts/LICENSES.txt`. Both ask that their text travels with the game, and the build puts it into the page. Keep the credit line in `theme.ts` for the typefaces you use.
