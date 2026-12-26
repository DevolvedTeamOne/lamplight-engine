# The playtest bot

It plays the built game in a headless browser, several players at once, and writes `dist/playtest/report.md`: what crashed, where somebody got stuck, what got slow, and what leads nowhere.

```
npm run playtest                                       four players, five game minutes each, about half a minute of waiting
node tools/playtest.cjs --minutes 20 --seeds 1,2,3,4,5,6
node tools/playtest.cjs --seeds 3 --until 4120         play seed 3 again up to frame 4120. The picture is dist/playtest/player-3.png
node tools/playtest.cjs --setup "g.hour = 22"          run something first          --file other.html plays another build
```

A run repeats exactly from its seed, so every finding comes with the command that shows it again. After a change to the game the same seed plays differently.

| File | What it does |
|---|---|
| `playtest.cjs` | Starts the players and writes the report |
| `playtest/bot.js` | The player. Runs in the page and knows only `g`, `api`, `ui`, `inp`, `step` and the map |
| `playtest/audit.ts` | Reads source and content without playing |

**What it does:** walks, fights, loots, talks, drives, buys, presses every button and wanders through menus. It moves to another part of the map every 25 seconds, some hours later each time, and the game gets harder as it goes. The seed also decides its taste: fighter, looter or talker.

**Must be fixed** (the command ends with 1): a crash or an error in the console, a number that is no number, `undefined` in a text, a screen or vehicle without a way out, leaving the map.

**Worth a look:** a spot no direction leads out of, text that runs off a screen, values that change by saving and loading, events nobody sends, items without a source or a use, props that are never placed. Some are meant to be so. Say so in the game's notes, and they need no second look.

**Speed** is game code only, on the machine that ran it, without the picture. Compare it with the last run on the same machine. It says nothing about the graphics card.

It cannot tell whether something is fun, pretty, fair or clear. "What they got to" at the end of the report lists what the bots tried. What is missing there has not been tested by anybody.

For a new kind of screen or action nothing has to be added as long as it opens with `g.ui.open()` or comes from `interact()`.
