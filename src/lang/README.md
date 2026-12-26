# Languages

The engine, its modules and a game write plain English. A pack in this folder maps those texts to another language, and `src/pix.ts` looks every text up at the moment it is measured, wrapped or drawn. A module needs nothing special to be translated.

| File | What it holds |
|---|---|
| `de.ts`, `es.ts`, `fr.ts`, `ja.ts`, `pt-BR.ts`, `ru.ts`, `zh-Hans.ts` | The words of the engine and its modules, one text per line |
| `all.ts` | The list a game hands to `addLang()` |
| `letters/`, and `fonts/letters/` | Signs the game's typefaces do not have. Written by `tools/letters.cjs`, not by hand |
| `../lang.ts` | How a text is found |

The words of a game are in `game/lang/` and laid over these: `addLang(...languages, ...words)` in `game/main.ts`. A game can say something of the engine another way by using the same key.

## A line of a pack

```ts
'Settings': 'Einstellungen',
'Day {n}': 'Tag {n}',
'Give {thing} to {who}': '{who} {thing} geben',
'{n} hours ago': 'vor {n} {n:Stunde|Stunden}',
```

- The key is the English text exactly as it appears on screen, whole, with `{}` where it changes.
- `{n}`, `{v}` and `{m}` stand for a number, any other name for a text, which is then looked up as well. So `'{a} of Embers'` works for every weapon.
- `{n:Stunde|Stunden}` picks the form for the number. The forms stand in the order one, two, few, many, other, without those the language does not have. Russian has three in use (`час|часа|часов`), Japanese needs none.
- Where that is not enough, the right side can be a function: `(v) => ...` gets the numbers and texts.
- Capitals take care of themselves: `'lamp'` also serves "Lamp".
- Where two lines fit, the one with more fixed letters wins.
- A sentence is translated whole or not at all. What has no line stays in English and is written down in `lang.missing`.

A name that must stay as it is gets `raw: true` in `pix.text()`.

## What is still missing

```
npm run lang                 how far each language is
npm run lang -- de           what German lacks, ready to paste
npm run lang -- de --play    walks through the built game and lists what still appeared in English
```

The first two read the source, so they also name texts no player sees, such as warnings for whoever builds a map. Leave those out.

## Letters

The pixel fonts cover western Europe. For other signs, `node tools/letters.cjs` finds the ones the packs use and cuts exactly those out of open pixel fonts, which keeps Chinese at about 60 KB. The first lines of the tool say what to install. `npm test` fails when a word uses a sign nobody can draw.

A game that adds words with new signs, or picks other typefaces in `game/theme.ts`, runs it again. After `npm run update` too, because the update brings the letters of the engine's own words.

## A new language

1. Copy `de.ts` to `pl.ts`. Change the name of the constant, `id` (as browsers write it) and `name` (as its speakers write it), and translate the right side. `clock24` gives 18:30 instead of 6:30 pm. `capitals` is for languages that write nouns large, like German.
2. Add it to `all.ts`, and do the same in `game/lang/`.
3. `node tools/letters.cjs pl`, then `npm test -- settings letters`.
4. Look at it: Settings, Language. Long words are what breaks a screen, so look at the bag, the workbench and the controls, also with Large text.

Korean works the same way, its pixel font is among the sources. Arabic and Hebrew do not work yet: they run from right to left, and `pix.ts` does not.

The seven translations here were written by an AI and not yet read by native speakers. Corrections are very welcome, even of one word.
