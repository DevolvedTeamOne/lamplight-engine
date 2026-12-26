# {name}

A game made with version {version} of the engine described in `docs/ENGINE.md`.

```
npm install        once
npm run dev        play at http://localhost:8000, it reloads when a file changes
npm test           checks the content and plays the game in a headless browser
npm run playtest   bots play it and write down what is wrong
npm run export     a version to put on a website or on itch.io
npm run export -- desktop    a program for this computer
npm run update     takes in a newer version of the engine
```

- `game/` is this game. Start with `map.ts`, then `theme.ts` for name, colours and typefaces.
- `src/` and `modules/` are the engine. It is source, so change it when you have to. `npm run update` merges your changes with new versions.
- `docs/` has the guides, `docs/ENGINE.md` the reference.
- Never change `SAVE_KEY` in `game/theme.ts` once people play the game, or they lose their saves.

This game is yours, under any license you like. The engine and the typefaces keep theirs: `ENGINE_LICENSE` and `fonts/LICENSES.txt`. The build puts both into the page, which is all they ask for.
