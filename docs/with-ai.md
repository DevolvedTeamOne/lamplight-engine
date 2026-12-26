# Working with an AI

The engine was written by an AI with a person directing it, and it is laid out so that the next AI finds its way: short files with a contract in `src/api.ts`, content apart from rules, a README in every folder, and tests that say what is wrong in words. None of that is needed to use it by hand.

## Setting it up

A game made by `npm run new` has an `AGENTS.md`, which most coding assistants read by themselves, and a `CLAUDE.md` that points to it. Open the game's folder in your assistant and say what you want.

An assistant that only chats and cannot see your files needs to be shown some: `docs/ENGINE.md`, `src/api.ts`, and the file in `game/` you want to change.

## Asking

Say what a player should see and feel, and let it find the place in the code.

> Put a small lake behind the house, with reeds and a jetty. At night there should be fog on it.

> Add a woman who runs a petrol station down the road. She sells fuel, and she gets cheaper once I have helped her. Give her a job with two ways to end it.

> When it rains, foes should hear less. Tell me which file you change and why.

- **One thing at a time.** Look at it in the game before the next one.
- **Ask for a picture.** It can take one with `node tests/shot.cjs`, and it sees mistakes there that no test finds.
- **Ask for `npm test` and `npm run playtest`** before you believe that something works.
- **Commit after every step that worked.** Then a bad step costs nothing.
- **"Is there something like that in the engine already?"** is a good first question. Often there is.

## Painted art

Everything is drawn in code, so a game never waits for pictures. If you have an image generator you may replace surfaces, doors, windows and marks with painted ones. "Painted art" in the reference describes the boards to ask for and the tool that cuts them.

Check what the generator's terms allow before you publish.
