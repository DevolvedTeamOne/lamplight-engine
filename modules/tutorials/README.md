# Tutorials module

Lessons that are learned by doing. A small panel says what to try, with the right button for the pad or the keyboard, and notices when it was done.

| File | What it holds |
|---|---|
| `game/lessons.ts` | The lessons. Rewrite this one for a new game |
| `rules.ts` | Which lesson comes when, and when a step is over. Needs no browser |
| `index.ts` | The module: panel, arrow, list in the pause menu |

## A lesson

```ts
{ id: 'heal', title: 'Patching up',
  when: (g) => g.player.hp < 60 && g.has('bandage') > 0,   // left out: as soon as it can
  after: ['move'],                                          // these come first
  fight: true,                                              // may be shown in a fight
  first: true,                                              // takes the place of another lesson
  steps: [{ text: 'You are hurt. Use a bandage', keys: ['heal'], on: 'bandage' }] }
```

A step is over in one of four ways:

| | |
|---|---|
| `on: 'swing', if: (e) => e.heavy, n: 2` | when the event has come n times |
| `test: (g) => g.player.crouch` | when this is true |
| `meter: (g) => g.player.dist, n: 6` | when the number has grown by n |
| `secs: 6` | after six seconds, for something that only has to be read |

`at` puts an arrow over a place or a person. `start(g)` can prepare something to practise on. `keys` are names from `KEYS` in `src/pix.ts`: the panel draws the button, so leave it out of the text.

## How it behaves

- One lesson at a time, in the order of the list.
- Everything counts from the start of the game, also before a lesson has come up. Somebody who has already used a bandage is never told how. `fresh: true` on a step wants it done again anyway.
- In a fight only lessons with `fight` are shown. They take the place of a quieter one, which comes back later.
- A lesson nobody takes up goes away after 75 seconds, comes back once some minutes later, and then stays away.
- "How to play" in the pause menu starts any lesson again, and turns hints off for every game on that computer (`g.settings.hints`).

Teach a thing when the player can use it, one idea per lesson, in a few words. What the first five minutes do not need can wait for its `when`.

## Using it

```ts
const school = tutorials(lessons);
school.teach('heal');   // now, from its first step
school.list();          // the screen of the pause menu
```

It sends `lesson.done { id }`. `check(lessons)` finds steps that can never end, and `tests/unit.ts` runs it. `npm test -- tutorials` runs the rules and plays the demo's lessons with real keys.
