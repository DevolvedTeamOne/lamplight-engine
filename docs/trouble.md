# When something goes wrong

**`npm` or `node` is not found.** Node is not installed, or the terminal was open while you installed it. Close it and open a new one.

**PowerShell says that running scripts is disabled.** Use `npm.cmd` in place of `npm`, or the "Command Prompt" in place of PowerShell.

**The page is dark and says that the game could not start.** The engine needs WebGL2. Try a current Chrome, Edge or Firefox, switch on "Use graphics acceleration" in the browser's settings, and update the driver of the graphics card.

**The page is dark and says "The game could not start" with a message.** Something in the game's own files stopped it before the first picture, often a cutscene or a conversation with a line that cannot be read. The message says what and where. Pressing F12 shows the file and line under "Console".

**The page is dark and says nothing at all.** Look at the terminal of `npm run dev` first, then under "Console" after F12.

**It is slow.** In the game, open Settings and lower "Light and shadow" and "Water", then "Fog, fire and rain". On a laptop with two graphics cards, tell the system to use the strong one for the browser. A smaller window helps as well.

**There is no sound.** Browsers keep a page silent until the first click or key.

**The controller does nothing.** Press a button after the page has loaded: browsers only show a controller once it was used. Inside another page, as on itch.io, full screen often helps.

**My change does not show.** Look in the terminal where `npm run dev` is running. A mistake is listed there with file and line, and the last version that worked stays on the screen. Things that are set at the start of a game, like the hour or the first items, only show in a new game.

**Something in the game behaves oddly.** Press F9 and choose "Look", then click on it: the values it has right now are listed. "World" draws walls and spots over the picture and stops time, and "Log" lists what just happened and which module failed.

**"That save would not open", or "Continue" is gone.** The map has another size than when the game was saved. While you are still building, start over. Later see `N` in "The map" in the reference.

**The tests say that no Playwright was found.** Once: `npm i -D playwright && npx playwright install chromium`.

**After `npm run update` a file is full of `<<<<<<<`.** The engine and you changed the same lines. Between `<<<<<<< this game` and `|||||||` or `=======` is yours, below is the engine's. Keep what is right and delete the marks. `git checkout .` takes the whole update back.

**Something else.** `npm run playtest` often says more than the screen. If it looks like a mistake in the engine, open an issue with the line that shows it again.
