# Pebble Cove

A small, cozy game about fish. You move into a cabin by the sea, learn to fish from Osk, sell your catch, help three neighbours, and bring back the light of the old lighthouse. Then something comes to it that nobody has seen for forty years.

```
npm run build -- examples/cove      then open dist/cove.html
```

Walk with W A S D, press E at the water to cast, again when it bites, then hold E to reel and let go when the fish darts. A controller works too.

## What to look at

| File | What it shows |
|---|---|
| `main.ts` | A game that leaves out what it does not need: no weapons, no skills, no vehicles, `peaceful: true` |
| `icons.ts` | Three pictures of its own for the bag, drawn as text |
| `fishing.ts` | A module of your own, in about 100 lines: things to press, keys that are held, drawing in the world and on the screen, a page in the menu, events for others to listen to, saving |
| `fish.ts` | Its rules, apart from everything that draws. That is why `test.ts` can fight 200 fish in a blink and tell whether slow hands have a chance |
| `map.ts` | A village written by hand: a coast from two sine waves, houses from one function, and a lighthouse that changes with `g.setStage(1)` |
| `props.ts` | Boats, fish racks and a lighthouse as `def()` lines, in the game's own file |
| `story.ts` | Four people and five jobs that wait for a catch or for something in the bag, an effect and a value of the game's own, and an end with a choice |
| `goods.ts` | A shop beside its keeper, clothes that change how you fish, a locked chest, a recipe |
| `scenes.ts`, `lessons.ts`, `achievements.ts` | Cutscenes, what the player is taught, and what is counted |
| `theme.ts`, `data.ts`, `stats.ts` | Name, colours, items, animals, and two numbers that only this game has |

## Good to know

- A shop with `at` and a person who talks both want the same key. Marit stands beside her counter, not behind it, so that both can be reached.
- Everybody can take worms from the bucket when they have no bait left. Whatever a game needs to go on should never run out.
- Osk's first job starts by itself. The other three can be done in any order, and the fifth waits for the light.
- `play.cjs` plays the whole story with keys and takes both ends. Change something and `npm test -- cove` tells you whether it can still be finished.

## Ideas

A boat to row out with, a cat that wants its share, a market day, a fish of your own: add a line to `FISH` in `fish.ts`, and it bites, sells and stands in the book. Raise `n` of "The whole book" in `achievements.ts` by one, which the test will tell you too.
