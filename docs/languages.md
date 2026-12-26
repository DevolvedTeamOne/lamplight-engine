# Languages and settings

Your game comes with eight languages and a full settings screen. This page is about making both your own. How it works inside is in [src/lang](../src/lang/README.md).

## Your own texts in other languages

Write everything in English, as you would anyway:

```ts
g.ui.toast('The lamp is lit', 'star');
```

A player with a German computer sees German menus, and this line in English, because nobody has translated it yet. Ask what is missing:

```
npm run lang -- de
```

It prints lines like these:

```ts
    // game/lamp.ts
    'The lamp is lit': '',
```

Paste it into `words` in `game/lang/de.ts` and fill in the right side. That is all. Conversations, jobs, item names and cutscenes work the same way.

Three things to know:

- Write sentences in one piece. `'Found ' + n + ' keys'` is fine and becomes `'Found {n} keys'`. A sentence put together from single words cannot be translated well.
- Numbers can change words: `'{n} keys': '{n} {n:Schlüssel|Schlüssel}'`.
- Russian, Japanese and Chinese need `node tools/letters.cjs` after new words, because the game only carries the letters it uses. The first lines of that file say what to install. `npm test` reminds you.

**Fewer languages:** delete lines from `src/lang/all.ts` and `game/lang/all.ts`. Each language makes the game about 100 KB bigger. For English only, take `addLang` out of `game/main.ts`.

**Better words:** the translations were written by an AI. If you speak one of the languages and something sounds odd, change the text on the right in `src/lang/`, and please [send it back](../CONTRIBUTING.md).

## A setting of your own

One line in a file of `game/` or in a module, outside of any function:

```ts
import { OPTIONS } from '../src/options';

OPTIONS.push({ page: 'Comfort', key: 'fireflies', name: 'Fireflies', note: 'Small lights around the camp.', choices: ['Off', 'On'], start: 1 });
```

It appears on that page of the settings, is saved, and is read with `g.settings.fireflies`. In place of `choices`, `range: [0, 1, 0.1]` makes a slider. `set(value, g)` runs when it changes, `draw` shows a small picture of what it does. All fields are explained at the top of `src/options.ts`.

## A button of your own

```ts
import { BINDS } from '../src/binds';

BINDS.push({ id: 'whistle', name: 'Whistle', key: 'KeyV' });
```

Players can now move it to another key. Your code keeps asking for the standard one, `g.input.hit('KeyV')`, and gets the key the player chose. A button of the controller is `pad: 'ls'`.

## Being kind to players

The engine takes care of most of it. In screens and modules of your own:

- Do not tell things apart by colour alone. Add a shape, an icon or a word.
- Flash and shake the screen with `g.fx.flash()` and `g.fx.shake()` only, so the settings reach them.
- Anything said out loud goes through `g.ui.caption` as well. Name your own sounds for the captions, see [modules/captions](../modules/captions/README.md).
- A screen that fits into 480 x 270 can say `big: true` and grows with "Text size: Large". Screens made with `menu()` do so already.
