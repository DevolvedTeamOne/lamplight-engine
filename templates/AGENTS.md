# Working on {name} with an AI

This is a game built on an engine that comes as source. Read `docs/ENGINE.md` first, then `src/api.ts`, the contract between engine and modules.

- The game lives in `game/`. Prefer changing content there over changing `src/` and `modules/`.
- Before building a system, look in the table "What is in the box" in `docs/ENGINE.md`. It may be there already.
- After a change run `npm test -- unit types` (seconds). Before handing over run `npm test` and `npm run playtest`.
- After a visual change look at a picture: `node tests/shot.cjs name "api.newGame(); g.hour = 22" 60` writes `dist/name.png`.
- `genCell` in `game/map.ts` must give the same answer every time: `hash()`, never `Math.random()`.
- Texts for players are plain English in the code. Translations are in `game/lang/`, and `npm run lang -- de` lists what is missing: see `docs/languages.md`.
- `load()` of a module has to cope with missing fields, so old saves keep working. Never change `SAVE_KEY`.
- Write down what a new part does in the README of its folder.
