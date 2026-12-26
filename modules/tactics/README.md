# Fights in turns

What a game in turns on square tiles needs around its rules: moves that can be taken back, events that play as movement, the tile under the mouse, and marks on the floor that say what will happen. The rules themselves belong to the game. Nothing changes for games that do not use it.

`npm run build -- examples/tactics` makes a small fight with it, in two files: `rules.ts` has the rules, `main.ts` everything that is seen.

| File | What it holds |
|---|---|
| `index.ts` | `History`, `Reel`, `Board`, `Marks` |
| `test.ts` | `npm test -- tactics` |

## The idea

Write the rules as one plain function that never changes what it is given:

```ts
act(state, action) → { state, events }   // throws when the action is not allowed
```

Then everything else falls out of it:

- **Preview:** call `act` with the move the mouse points at and draw its events on the floor. It is the real thing, so what is shown is what happens.
- **What the others will do:** call `act` with "end the turn" on the state after that preview.
- **Taking back:** keep the old state.
- **Saving:** the state is plain JSON, so it goes into `save()` as it is.
- **Tests and bots:** thousands of fights a second in node, without a picture.

## The four parts

**`History`** holds the state. `push(next)` makes a move, `undo()` takes it back, `can` says whether there is anything to take back. `push(next, true)` is for a move that showed something hidden or gave the others their turn: nothing before it can be taken back.

**`Reel`** plays the events. Each becomes a beat of some seconds, and `run` is called with 0 to 1 while it lasts:

```ts
reel.add(0.3, (q) => { body.x = from + (to - from) * q; }, { start: () => sound.play('step.stone') });
reel.add(0.2, (q) => { other.x = 4 + q; }, { along: true });     // together with the beat before
reel.add(0.2, null, { gap: -0.1, start: () => reel.stop(0.06) }); // a little early, and it freezes for a blow
reel.done(() => settle());                                       // when the last one is over
```

Call `reel.update(dt)` in every frame. `reel.speed = 3` while a button is held makes the other side hurry, `skip()` plays all that is left at once and still calls every `start`, `run` and `end`. Look at `reel.playing` before you take the next click.

**`Board`** knows where the tiles are in the world. `mid(x, y)` is the middle of a tile, `pick(g)` the tile under the mouse, `toward(from, dx, dy, list)` the best tile of a list in a direction of the screen, for arrow keys and the pad.

**`Marks`** draws on the floor: `dot` (within reach), `corners` (can be chosen), `ring` (chosen), `danger` (will be struck), `path` (a way with a head, whole or dashed). Each has its own shape, so nobody has to go by colour. Colours are the game's.

## Joining it to the engine

A fight is a `Screen` with `live: true`, so the world, light, sound and music go on behind it, and the pause menu opens over it. Three things to know:

- **Drawing in the world** goes into `draw(g)` of a module, with `g.fx.parts`. The screen's own `draw` is for the flat things in front: cards, numbers, buttons.
- **The camera** stays where `g.cut = { x, y, ht }` puts it. Set it in every `update`.
- **The player** of the engine is not needed: `g.player.ghost = true` hides them, and `peaceful: true` for `boot` keeps foes away. Put `g.player.x` and `y` where the fight is, because sound is heard from there.

Each new game makes a new `g`, so make a new table when it changes.
