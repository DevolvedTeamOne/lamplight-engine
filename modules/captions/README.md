# Captions: sounds as text

Names what can be heard, with an arrow to where it came from: "Glass breaks →". For players who are deaf or hard of hearing, or play with the sound off. Subtitles for speech are part of the engine (`ui.caption`), this module is for everything else.

| File | What it holds |
|---|---|
| `words.ts` | What each sound is called, and whether it matters enough for the setting Important |
| `index.ts` | Which lines are on screen, the arrows, and the row on the Subtitles page of the settings |
| `test.ts` | `npm test -- captions` |

## Setting it up

```ts
import { captions } from '../modules/captions/index';
const written = captions({ words: { 'my.gong': ['Gong', 2] } }); // only for sounds of your own, or to call one something else
mix.onPlay = (name, at) => written.hear(name, at);
boot({ mods: [/* ... */ written, soundModule] });
```

The module does not know the mixer. With a sound module of your own, call `written.hear(name, { x, y })` whenever a sound is played that the player could hear.

- A word is `[text, weight]`. Weight 2 shows from Important on, 1 only with All, and `''` keeps the sound quiet.
- The start of a name is enough: `'foe'` counts for `foe.idle` and `foe.scream`, unless those have a word of their own.
- The same word is never on screen twice. The line stays and points at the nearest of them.
- Players find it under Settings, Subtitles, Sound captions. It starts as Off. Size and background follow the subtitles.
- The words are translated like every other text, see `src/lang/README.md`.
