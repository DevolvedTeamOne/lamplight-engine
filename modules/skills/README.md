# Skills module

A web of nodes bought with points, and skill cards that can sit in a web socket (a lasting bonus) or in one of four slots (a skill to use).

| File | What it holds |
|---|---|
| `game/skills.ts` | The content: nodes, links, cards, rarities, the curse. Rewrite this one for a new game |
| `game/stats.ts` | Every stat and rule a node may use, with the text the player reads |
| `index.ts` | The rules: buying, refunding, pins, slots, recharging, saving |
| `screen.ts` | The web screen, the card screen and the slots on the game screen |

- The demo web is laid out as nine spokes. `NODES` and `LINKS` are plain lists, so any shape works and hundreds of nodes are fine.
- A node may only use stats and rules that exist in `stats.ts`. The unit test checks that, and also that the engine reads each one somewhere. A new stat needs one line in `stats.ts` and one `g.stat('name')` where it matters.
- A rule is a stat that is 0 or 1: `g.rule('name')`.
- A card has `text(k)` and `play(g, k)`, where k is the power of its rarity. The numbers in both should come from the same expression.
- `rollCard(school, luck, rng)` makes one, `g.giveCard(card)` hands it over.
