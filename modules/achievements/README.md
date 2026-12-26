# Achievements module

Counted from what happens in the game. A card slides in when one is earned, and the pause menu has a list with progress.

| File | What it holds |
|---|---|
| `game/achievements.ts` | The achievements. Rewrite this one for a new game |
| `rules.ts` | Counting and keeping. Needs no browser |
| `index.ts` | The module: card and list |

## An achievement

```ts
{ id: 'crowd', name: 'Crowd control', text: 'Put down fifty of them.', icon: 'skull', rank: 'silver', on: 'kill', n: 50 }
```

| | |
|---|---|
| `on: 'kill', n: 50` | fifty of these events. `on` can be a list |
| `if: (e, g) => e.quiet` | only those for which this is true |
| `each: (e) => e.v.model, n: 4` | four different ones. The same one again does not count |
| `value: (g) => g.day, n: 3` | a number of the game that has to reach three. Looked at once a second |
| none of these | only `trophies.give('id')` gives it |

`icon` is a name from `ICON` in `src/pix.ts` or a damage school. `rank` is `bronze`, `silver` or `gold`. `secret: true` hides it in the list until it is earned.

## What is kept where

- **Earned ones** belong to the player: they are kept in the browser beside the saves and stay when a new game starts. A save carries its own too, so they come along to another computer.
- **Progress** belongs to the game being played, and starts anew with a new one.
- Never change an `id` after release. The name and the text can change at any time.

## Using it

```ts
const trophies = achievements(list);
trophies.give('id'); trophies.has('id'); trophies.open();
trophies.cabinet.reset();   // forgets them all
```

It sends `achievement { id, name }`. A shop with its own achievements, such as Steam, can be connected there: listen to it and pass the id on.

`check(list)` finds mistakes, and `tests/unit.ts` runs it. `npm test -- achievements` runs the rules and earns some of the demo's in the browser.
