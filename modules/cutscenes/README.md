# Cutscenes module

Scenes written as plain text. The camera moves, people walk, speak and gesture, and afterwards the game goes on from there.

| File | What it holds |
|---|---|
| `game/scenes.ts` | The scenes, places and guests. Rewrite this one for a new game |
| `script.ts` | The format |
| `run.ts` | The order of things, skipping and saving. Needs no browser |
| `check.ts` | Finds mistakes in the scenes |
| `poses.ts` | Gestures. Add your own here |
| `index.ts` | The module: camera, bodies, picture |

## Writing a scene

```
:: arrival on=newGame needs=robin
cut tower zoom 0.7
title Lamplight Engine | One street, to try everything on &
pan porch zoom 1.4 4
walk robin path &
*: Late afternoon. The street has been quiet for an hour.
together
pose robin wave
robin: You are up!
[night] robin: And it is late.
~ give bandage 1
```

One step per line, one after the other. ` &` at the end goes on without waiting, and `together` waits for everything that is still going on. `[condition]` leaves a line out. Lines with `//` are notes.

| Step | What it does |
|---|---|
| `cut place zoom 1.5` | The camera is there at once. `zoom` can be left out. 1 is the usual distance, more is closer, 0.5 to 3 |
| `pan place zoom 1.5 4` | It glides there in 4 seconds |
| `follow person`, `zoom 1.5 2` | It stays on somebody. It moves closer in 2 seconds |
| `fade out 1`, `fade in 1`, `wait 2` | Seconds |
| `title Big words \| small words` | Across the picture |
| `robin: Hello.`, `*: Hello.` | Somebody speaks, or nobody. Stays as long as it takes to read, or until Enter, A or a click |
| `put person place`, `walk person place run` | Somebody is there, or goes there. `run` can be left out. Doors are opened, and somebody who gets stuck is put there after a while |
| `face person place` | Places and people both work |
| `pose person wave` | `wave point cheer handsup think crossed kneel sit work nod no down`, or `none` |
| `hide person`, `show person` | |
| `time 21` | The light of that hour, until the scene is over |
| `shake 0.4`, `sound door.open` | |
| `~ effect` | Changes the game, with the effects of the story module |

`player` is a person and a place too.

## When it starts

In the header, after the name:

- `on=newGame`: an event of the engine, or a signal from `events` in the content.
- `at=outside`: when the player comes to that place. `r` of the place says how close.
- `if="at(yard, take)"`: only then. The conditions are those of the story module.
- `needs=robin`: only while these people are alive and around.
- Neither `on` nor `at`: when something calls it, such as `~ scene tools` in a conversation, or `scenes.play('tools')`.

A scene waits until the player is free: no open menu, no fight, not in a vehicle. The word `any` lets it start in a fight, `riding` lets it start in a vehicle, on a horse or at the helm of a ship. It plays once, unless the header says `again`.

## People and guests

People of the game are used as they are, and stay where the scene left them. `cast` lists guests who exist only while the scene plays. `at` puts them somewhere from the start, otherwise `put` brings them in.

## What holds for every scene

- Esc or B shows "Skip", and pressed again skips. No scene has to prevent this or add it.
- **Watching a scene, skipping it, and loading a save from its middle lead to the same world.** Each step can also be applied at once, and skipping does that with the rest. Put whatever changes the game into `~` lines, never into a listener on `scene.line`.
- The player cannot act or be hurt, the clock stands still, and foes wait.
- It sends `scene.start { id }`, `scene.line { who, name, text }` and `scene.end { id, skipped }`.

## Using it

```ts
const scenes = cutscenes(content, { test: (g, cond) => ..., effect: (g, line) => ... }); // both optional
scenes.play('tools'); scenes.skip(); scenes.now; scenes.seen('arrival'); scenes.signal('clear yard');
```

`words: (g, text) => ...` changes a line or a title just before it is shown: `{name}` in a scene can become the name the player chose.

The same is on `g.scenes`. Two people who stand in line with the camera cover each other: put them side by side on the screen, which is x up and y down by the same amount.

`window.skipScenes = true` skips every scene the moment it starts. `tests/play.cjs` sets it, because a scene that opens a new game would hold up every test. `npm test -- cutscenes` runs the rules and the demo's scenes in the browser.
