# Factions: who holds what

Groups that move into places, grow, fight each other and remember what the player did. Content goes in `game/factions.ts`; nothing in this folder needs to change for a new game.

| File | What it holds |
|---|---|
| `types.ts` | The shape of factions, places and a save, with a comment on every field. Read this first |
| `sim.ts` | The world of factions, one hour at a time, and `checkFactions`. No drawing and no engine, runs under node |
| `index.ts` | People at their posts, tolls and warnings, fights the player can see, flags, screens, map pins |
| `test.ts` | `npm test -- factions` runs this and the test in the game |

## Setting it up

```ts
import { factions } from '../modules/factions/index';
import { content } from './factions';
const gangs = factions(content);
boot({ mods: [skills, gangs, atmosphere, soundModule] });
```

A **site** is `{ id, name, x, y, kind }`, plus what it `gives` its holder every day. Sites need at least 45 m between them and some open ground around the middle, because the flag stands there. `posts` says exactly where people stand; without it they form a loose ring.

A **faction** has a leader, looks, weapons (`kits`) and a `temper`:

| Temper | To a stranger |
|---|---|
| `open` | Greets them |
| `toll` | Asks for money, waits a while, then shoots |
| `guard` | Warns twice, then shoots |
| `raid` | Shoots. Starts most of the feuds |

`reserve: true` keeps a faction back until fewer than `least` others are left, so the world never runs empty.

## How it plays

- Every hour of the game they gain strength, replace the dead, take free places and start or end feuds. Hours slept through count too.
- Feuds lead to raids. If the player is far away, the outcome is rolled. If the player is near, the attackers walk in and both sides fight it out.
- Opinion runs from -100 to 100. Hurting somebody lowers it and makes them shoot for some hours. Gifts help up to a point, jobs help a lot. Enemies of a friend think less of you.
- Killing a leader hands the faction to the `heir`, or ends it. Losing the seat moves the leader to another place, if there is one.
- An empty place can be claimed at its flagpole. It brings in what it `gives` every morning, guards can be hired, and enemies come for it.
- Nothing changes within `near` metres of the player, 120 when left out. In a small map lower it, but keep it above 90, because people are put out at 85.

## Using it from other modules

Modules never import each other. Glue goes in `game/main.ts`, or use `g.factions` and the bus.

| Call | What it does |
|---|---|
| `gangs.world.like(id, n)`, `anger(id, n, hours)` | Moves their opinion |
| `gangs.world.stance(id)` | `yours friend open toll warn shoot` |
| `gangs.world.startFeud(a, b)`, `endFeud(a, b)`, `raid(by, on)`, `behead(id)` | Stirs things up, for a story |
| `gangs.world.S.held[site]`, `places(id)` | Who holds what |
| `gangs.posts(site)` | Who stands where, for a module that gives people daily routines |
| `gangs.talk(id)`, `gangs.list()`, `gangs.claim(site)` | The screens, and claiming a place |

Events: `faction.take {by, at}`, `faction.lose {by, at, why}`, `faction.rise`, `faction.fall {id, why}`, `faction.feud {a, b}`, `faction.peace`, `faction.coming {raid, on}`, `faction.raid {by, at, won}`, `faction.leader`, `faction.job {by, at}`, `factionWarns`, `factionJob`, `factionLeaderDown`, `raidArrives`, `placeCleared {at, from, quiet}`, `placeClaimed {at}`.

## Worth knowing

- The fighting is the engine's own (`src/humans.ts`), so everything that works on armed people works here: choking, disguises, cutting the alarm, fire, vehicles.
- People are called `f:<site>:<holder number>:<n>`. The holder number changes with every new holder, so the dead of one never count for the next. Raiders are `f:raid:...`.
- `checkFactions(content, names)` runs in `npm test -- unit`.
- Places are on the ground floor, or on the level given as `lv`.
