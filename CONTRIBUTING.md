# Helping out

Bug reports, fixes, new parts, better words in the guides: all welcome. You do not have to be a programmer, and it is fine to build with an AI, as long as you have run it and looked at it yourself.

## A change, step by step

1. For something bigger than a fix, open an issue first, so that two people do not build the same thing.
2. Fork the repository, then `npm install`. The browser tests also need `npm i --no-save playwright && npx playwright install chromium`.
3. `npm run dev` shows the demo and reloads it while you work.
4. `npm test` checks everything, which takes 10 to 15 minutes on four cores. `npm test -- unit look` runs only those parts.
5. Say what is new in a small file of its own in `changes/`, with what an older game has to do. [Its README](changes/README.md) shows how. Leave `CHANGELOG.md` and the version number alone.
6. Open a pull request. The tests run there again by themselves.

## What fits

- **Useful for more than one game.** A game's own story, map or characters stay in that game. `game/` here is a small neutral demo.
- **No packages in the game.** It builds with esbuild and TypeScript and runs with nothing. Tools may use what comes with Node.
- **Old saves load.** `load()` copes with missing fields.
- **Modules never import each other.** They talk over events, and the glue is in `game/main.ts`.
- **A new module** has its own README, a `test.ts` for its rules, a file in `tests/play/` for the running game, and a row in the table in `README.md`. `npm test` insists on the first and the last.
- **Only things you may give away.** Everything you add is published under the MIT license. No ripped sprites, sounds or fonts. Say so in the pull request if a picture or a sound came out of a generator, and out of which one.

## Style

The code is dense: long lines, short names, a comment for what a reader cannot see. Match the file you are in. Comments and texts are plain English in whole sentences.

## People

Be kind and stay on the subject. [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) says what that means here.
