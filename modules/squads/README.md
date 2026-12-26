# Squads: enemies that fight as a team

Two or more armed people of one camp, or of one side within 18 m, become a squad. Nothing has to be placed: whoever `spawnFighter()` puts into the world joins by themselves.

```ts
import { squads } from '../modules/squads/index';
const crew = squads();                       // or squads({ ...what is different in your game })
boot({ mods: [..., gangs, crew, ...] });     // after the modules that bring armed people
```

To see all of it: `node build.cjs examples/squads`, then open `dist/squads.html`.

## What the player notices

| | |
|---|---|
| **They talk** | Somebody who sees the player shouts, and 0.6 seconds later everybody within 22 m knows. Stop the one who shouts and nobody does. |
| **They go around** | "Going left!" is said a second before it happens, and left is left on the screen. Two shoot at a time, at most half go around, and shots at a corner somebody hides behind never hit. |
| **They help** | One in three who would die lies wounded for 40 seconds. A friend drags them behind cover and gets them up, once. With nobody left they give up. |
| **They have a leader** | The one with the golden mark. Without them nobody gives orders for five seconds, then somebody else takes over. |
| **They call for help** | When a bell rings, or somebody falls back within 45 m, half of every other squad of their side comes running, once in two minutes. The posts they leave are only half guarded. |
| **They lose heart** | Beaten, they fall back half by half to a place further away in their camp. Beaten badly, they run or give up. |
| **They search** | Six places, shared out, each looked at once. Then one stays behind for a while. |
| **They are not all fooled at once** | A noise brings one, a loud one two. The rest watch the other side. |
| **They have other worries** | Two put out a fire in their camp, the rest look at it. A raging animal gets everybody's attention. |
| **They make mistakes** | A hothead charges alone, a jumpy one shoots at a noise, a lazy one stops searching, a greedy one can be paid. |

On every visit to a camp the squad is another one: other habits, another leader and plan, posts that have moved on, patrols that walk the other way. Two visits in a row never have the same plan.

## What a game can say

Everything is optional. `content.ts` holds what comes with it, `types.ts` says what each number means.

```ts
squads({
  plans: { pincer: 3, pin: 3, hold: 1.5, bait: 1.5, rush: 1.5 },   // how often, against each other
  traits: { ...DEFAULT.traits, drunk: { w: 1, nerve: .3, push: .8, ears: .3, bribe: .5, slips: ['charge', 'shot'] } },
  says: { left: ['Port side!'], right: ['Starboard!'] },           // translate your own lines in game/lang
  bribe: { pay: 'scrap', price: 20, secs: 45 },
  camps: { yard: { posts: 'keep' }, fort: { plan: 'hold' } },      // by the id of the camp
  without: ['bribes', 'slips'],
}, { skip: (o) => o.name === 'Ada' });
```

- `without` leaves parts out: `talk flank turns wounds morale search noises fires beasts bribes slips visits sign help`.
- `checkSquads(content, isItem)` finds mistakes in the content. Call it in a test.
- Left out by themselves: the player's side, `folk`, officers of `modules/law`, and whoever has an `order`.

## While playing

| | |
|---|---|
| `crew.on = false` | everybody thinks for themselves again, as without the module |
| `crew.squads`, `crew.of(person)` | the squads near the player, and what somebody does in theirs |
| `crew.order(squad, 'pincer')`, `crew.retreat(squad)`, `crew.shatter(squad)` | for a scene |
| `crew.visit('depot', 3)` | the next time the depot fills, it is the third visit |
| `crew.signs = true` | roles, plans and ways drawn over them, for making a game |

Events: `squadForms squadFights squadSays {o, k} squadMoves {o, x, y, line} squadThere squadPins squadWounded {o} squadDrags squadSaves squadHeadless squadLeader squadFallsBack squadComes {go, to} squadBreaks squadHunts {areas} squadSearched squadGivesUp squadSends {go} squadFire squadBeast squadOffers squadPaid squadRefused`.

## How it is built

`src/humans.ts` asks `g.squads` at a handful of places, and `false` or `undefined` means "go on as always". So one person still walks, aims, sees and hears as `humans.ts` says, and the squad only decides who does what. `rules.ts` holds the decisions and runs in node. A squad thinks five times a second in a fight, less often in peace, once a second when far away.

Saved under `squads`: how often the player came to each camp. Fights are not saved. Whoever lies wounded while the game is saved is well after loading.

Not in it: reserves who arrive from nowhere. Whoever comes to help was standing somewhere. `modules/factions` has raids for that.
