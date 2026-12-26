# Sharing your game

## In the browser

```
npm run export
```

This makes `dist/web/` with the game as one page of about 2 MB, or 1 MB with [English only](languages.md), and a zip of it.

- **itch.io:** make a new project, choose **HTML** as its kind, upload the zip and tick **This file will be played in the browser**. Set the size to 1280 x 720 and allow the fullscreen button. Some browsers do not pass a controller on to a game inside another page. If yours does not work, choose "Click to launch in fullscreen".
- **GitHub Pages:** put the contents of `dist/web` into a repository and switch on Pages in its settings. It is free for public repositories.
- **Any other web space:** upload the contents of `dist/web`. There is nothing to install there.
- **A friend:** send `index.html` from `dist/web`. It opens by double click.

Players need a computer with a graphics card and a current Chrome, Edge or Firefox, and a keyboard with mouse or a controller. There are no controls for touch screens yet, so phones can only look at the title.

## As a program

```
npm run export -- desktop                  for the computer you are on
npm run export -- desktop windows linux    for others
```

The zip in `dist/` holds a folder with the game inside. Players unpack it and start the program with the game's name. F11 switches between window and full screen. The first time, about 100 MB are fetched for each system, and the program is that big as well, because it brings its own browser along.

- **Windows** warns about programs from people it does not know: "Windows protected your PC". Players choose **More info**, then **Run anyway**. Only a paid certificate makes that go away.
- **Mac** programs can only be made on a Mac. Without a paid Apple account, players have to allow it under System Settings, Privacy & Security. The web version saves them that.
- **Linux:** unpack and start. If it complains about a sandbox, `--no-sandbox` behind the program's name helps on systems that forbid it.

The Linux version was tested, the Windows version was built but not yet started on a real Windows computer, and nobody has tried the Mac version yet.

## Name, icon, version

`package.json` has the name players see (`productName`) and the version. `icon.png` is the icon, 256 x 256.

## Saves

The browser keeps saves for each address. If the game moves to another address, or from the web into a program, players start over. After an update they keep their saves, as long as `SAVE_KEY` in `game/theme.ts` and the size of the map stay the same.

## What you have to mention

Your game is yours. You may sell it, and you do not have to show its source. The engine is under the MIT license and the typefaces under the SIL Open Font License. Both only ask that their text travels along. The build puts it into the page, and `npm run export` adds `LICENSES.txt`. A line in your credits is nice, but not required.
