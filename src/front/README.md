# The front of a game: menus, display and looks

One line in `game/main.ts` gives a game finished screens in a look of its own:

```ts
import { menus } from '../src/front/index';
import { neon } from '../src/styles/neon';
boot({ land, sound, mods, menus: menus([neon]) });
```

- The first look is the one the game starts with. With several, such as `menus([neon, plain])`, players find **Look of the menus** in the settings under Picture. `styles` from `src/styles/all` is every look there is.
- A game that leaves the line out keeps the old screens and the colours of its own `game/theme.ts`.
- Only the looks you import are packed, each with 15 to 80 KB of typefaces.

| Look | File | Made of |
|---|---|---|
| Plain | `plain.ts` | The colours and typefaces of `game/theme.ts` on calm slate |
| Neon city | `neon.ts` | Dark glass, pink and cyan tubes, slanted edges |
| Haunted | `haunted.ts` | Ironwork, burnt parchment, blackletter, a flame at the chosen row |
| Cozy | `cozy.ts` | A wooden sign, stitched cream paper, honey and leaves |
| Field-worn | `field.ts` | Olive canvas, steel corners, brown card, masking tape, stencils |
| Terminal | `terminal.ts` | One green phosphor, double lines, a blinking block |

See them all: `npm run build -- examples/menus`, then open `dist/menus.html`.

## What the screens do

Everything below works with the mouse, the keys and a pad, in every language and with large text.

| Screen | What is in it |
|---|---|
| Display | Health, weapon, cards, clock and goal slide in when they change, in a fight, and while Focus is held. **Display** in the settings under Picture keeps them there or takes them away. It uses the four corners and the top middle, so put things of your own elsewhere |
| Bag | Hands, bag, storage at home and pockets. Drag with the mouse, or X (key X) picks up and A puts down. Y drops or stores. Sorting by rarity, kind or damage. The card beside it compares with what is in the hand |
| Map | Zoom to the pointer with the wheel, + and - or the triggers. A place can be marked, and one mark can be the way to go: an arrow on the display points there. A filter hides kinds of places. Landmarks get their names once the player has been near |
| Weapon bench | Weapons, what the chosen one can do, and what can be done to it with the price. New parts say what they bring before one is picked |
| Journal | Jobs in the words they were told, open ones first. It needs `modules/story` |
| Title, pause, resting, going down, credits, controls | As before, in the look, with a word about where the player stands |

Bag, map, journal and skills are pages of one book: LB and RB, or Z and V, turn them.

## A look of your own

A look is one object of the type `Style` in `src/style.ts`. Every part may be left out. The shortest one takes another look and changes its colours:

```ts
export const ember: Style = { ...neon, id: 'ember', name: 'Ember', colors: { ...neon.colors, PICK: '#ff6a2b', LAMP: '#ffc04f' } };
```

`src/styles/plain.ts` shows a small one with painters, `brush.ts` has what painters share: dithering, drawn signs, pictures that are painted once and kept. `npm test -- looks` says when a typeface lacks signs of a language and when words are hard to read on what they stand on.

## Building blocks for a screen

The shortest way to a screen is `menu()` in `src/menu.ts`: a list with details beside it. It is used for settings, shops, people and more, and follows the look by itself.

For another layout, draw with `src/blocks.ts` and list what can be pressed in `Spots`:

```ts
import * as pix from '../../src/pix';
import { board, foot, head, row, rowInk } from '../../src/blocks';
import { Spots } from '../../src/spots';

const S = new Spots(g);
g.ui.open({
  id: 'oven', big: true,
  draw(c, W, H, t) {
    pix.dim(c, W, H, 0.8); head(c, 'Oven', 16, 9, t); board(c, 12, 36, 200, 120); S.begin();
    recipes.forEach((r, n) => {
      const x = 20, y = 44 + n * 24, on = S.add({ id: r.id, x, y, w: 184, h: 22, go: () => bake(r), off: r.missing });
      row(c, x, y, 184, 22, { on, hit: S.hit(r.id), t }); pix.text(c, r.name, x + 9, y + 4, { c: rowInk({ on }) });
    });
    foot(c, [['ok', 'Bake'], ['back', 'Close']], 16, H - 19, g.input, { spots: S }); S.end();
  },
  update(i, dt) { if (!S.update(i, dt) && i.back) g.ui.close(); },
});
```

That is all it takes for mouse, keyboard and pad: arrows and stick go to the nearest thing in that direction, a click presses, prompts at the bottom can be clicked.

- **Dragging:** give a spot `carry` (what is picked up) and others `drop(what, from)`. `S.lift()` picks up the chosen thing for keys and pad, A puts it down.
- **`board`** is dark and carries `CREAM`, `DIM` and `LAMP`. **`sheet`** and `paper()` carry `INK` and `SOFT`. Which of them is light depends on the look, the names always fit.
- **Colours change while the game runs.** Read `pix.INK` while drawing, never into a constant at the top of a file, and import from `src/pix.ts`, not from `game/theme.ts`. Pictures you keep need `pix.era` in their key.
- **Sizes change too:** other typefaces, large text, long translated words. Use `pix.width()`, `pix.wrap()`, `pix.cut()` and `pix.LH`. `big: true` promises that a screen works on 480 x 264.
- `tabs`, `slot`, `meter`, `scrollbar`, `tip`, `corners`, `Glide` (a mark that glides), `Count` (a number that runs) and `ask()` (a yes or no question) are there as well. Each has a comment.
- **Pressed before it is drawn:** `Spots` learns from `draw()` where things are. In a test with `nodraw` the engine still draws the menus when a look is on, so stepping works as in play.

## Sounds

`sounds: menuSounds('neon')` in a look gives its own sound to moving, choosing, going back, lifting and dropping. There are sets for `neon`, `haunt`, `cozy`, `field` and `term`. Name single ones with `sounds: { 'ui.ok': 'my.click' }`. A name the game has no sound for falls back to the usual one.
