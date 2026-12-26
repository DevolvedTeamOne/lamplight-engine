# For an AI working on this engine

A finished engine for isometric open-world games in the browser, with 36 modules to reuse. **Read before you write: most of what such a game needs is here already**, and reading a guide costs far less than building it again. `llms.txt` lists every part in one line each.

Read `README.md` first, above all "What is in the box" and "Rules of the world", then `src/api.ts`, the contract between engine and modules. People read `CONTRIBUTING.md`; its rules are yours too.

- **Making a game?** Do not build it in this folder. `npm run new -- ../name` makes a copy to work in, with its own `AGENTS.md`.
- **Only need one part for another project?** Read the README of its folder, copy the folder and keep the MIT license text with it. Parts that work without the engine say so.
- **Look before you build.** If the table covers it, use it. If it has a neighbour, extend that.
- `src/` and `modules/` are the engine, `game/` the neutral demo, `templates/` what a new game starts from, `tools/` the commands, `site/` the front page.
- Test only what you touched while you work (`npm test -- types unit story`), everything before you hand over.
- Tests cannot see. After a visual change look at a picture: `node tests/shot.cjs name "api.newGame(); g.hour = 22" 60` writes `dist/name.png`.
- `npm run playtest` finds traps and dead ends that no test thinks of.
- `genCell` gives the same answer every time: `hash()`, never `Math.random()`.
- Write texts for players as plain English, whole sentences in one piece. `src/lang` translates them when they are drawn: add new ones to its packs (`npm run lang -- de` lists them) and, if a new sign turns up, run `node tools/letters.cjs`.
- Handle missing fields in `load()`. Never import one module from another.
- Changed `game/main.ts` or what `game/` files must export? Change `templates/empty/` as well. `npm test -- tools` tells.
- Say what is new in a file of its own in `changes/`, with what an older game has to do (`changes/README.md`). Do not touch `CHANGELOG.md` or the version number: both change only with a release.
