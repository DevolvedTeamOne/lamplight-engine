# First steps

From nothing to a small world of your own, in about ten minutes. You need no experience for this page.

## 1. Get Node

Node runs the tools. Take the version marked **LTS** from [nodejs.org](https://nodejs.org) and install it with everything as suggested. It has to be version 22 or newer.

Then open a terminal: on Windows press the Windows key and type `powershell`, on a Mac open "Terminal". This should print a number:

```
node --version
```

## 2. Get the engine

Press the green **Code** button on the front page of this repository, then **Download ZIP**, and unpack it. With git, `git clone` does the same and makes updates easier.

Go into that folder in the terminal. You can type `cd `, with a space behind it, and drag the folder into the window.

## 3. Make your game

```
npm run new -- ../my-game --name "Moon Bus"
```

That makes a folder `my-game` next to the engine, with one house, one car, one person and a lot of grass. If you would rather start from the demo town and change it, add `--from demo`.

## 4. Look at it

```
cd ../my-game
npm install
npm run dev
```

Open the address it shows, usually http://localhost:8000, in Chrome, Edge or Firefox. Leave that terminal open: whenever you save a file, the game reloads by itself. `Ctrl+C` in the terminal stops it.

| | Keys and mouse | Xbox controller |
|---|---|---|
| Walk | W A S D | Left stick |
| Use, open, talk | E | A |
| Menu | Esc | Menu button |

The rest is in the game under "Controls".

## 5. Change something

You need an editor for text. [Visual Studio Code](https://code.visualstudio.com) is free and marks mistakes while you type.

Open the folder `my-game` in it, then `game/map.ts`. Find the line with `campfire` and change `x: 30` to `x: 24`. Save, and look at the game: the fire has moved.

If the screen stays dark or the change does not show, look in the terminal. A mistake is named there with its file and line.

Then press **F9** in the game. The developer tools open: click on a thing to see what the game knows about it, put a car in front of you, or stop time. They help you find out what something is called, and players never see them, because `npm run export` leaves them out.

## Next

- [Your first game](your-first-game.md): a chest, a job, a person and a module of your own
- [Samples](../examples/README.md): small finished games to play and to copy from. They are in your game's folder too
- [Sharing your game](sharing.md): on a website, on itch.io, as a program
- [Working with an AI](with-ai.md): the engine is built for that too
- [When something goes wrong](trouble.md)
