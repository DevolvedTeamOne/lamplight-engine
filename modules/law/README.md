# Law: who saw it, who comes, and how it ends

Police, a sheriff, a town guard. A crime only counts when somebody alive sees it and reports it. Officers then set out from where they really are, look for the person who was described to them, and can be lost, paid, bought or given up to. Content goes in `game/law.ts`; nothing in this folder needs to change for a new game.

| File | What it holds |
|---|---|
| `types.ts` | The shape of the content, the options and a save, with a comment on every field. Read this first |
| `rules.ts` | What counts, who wants you for what, how a description fits, what money changes, and `checkLaw`. No drawing and no engine, runs under node |
| `index.ts` | Witnesses, calls, officers, searches, arrests, screens |
| `test.ts` | `npm test -- law` runs this and the tests in the game |

## Setting it up

```ts
import { law } from '../modules/law/index';
import { content as rules } from './law';
const watch = law(rules);
boot({ mods: [skills, gangs, watch, atmosphere, soundModule] });
```

A sheriff with two deputies, in `game/law.ts`:

```ts
import type { Look } from '../src/api';
import type { Content } from '../modules/law/types';
const deputy: Look = { skin: '#c89068', hair: '#3a2a20', hairStyle: 'short', top: '#8a6a42', top2: '#d8c8a0', topKind: 'uniform', legs: '#4a4038', shoes: '#2a2018', hat: 'brim', hatCol: '#6a5030' };
export const content: Content = {
  pay: 'scrap', call: 'foot', crimes: [],
  forces: [{ id: 'sheriff', name: 'The Sheriff', one: 'a deputy', color: '#d8a850', looks: [deputy], kits: ['pistol'], honest: 0.8, tiers: [
    { from: 10, n: 1, act: 'stop', name: 'Wanted for a word', search: 25 },
    { from: 30, n: 2, act: 'arrest', name: 'Wanted', search: 45 },
    { from: 60, n: 3, act: 'shoot', name: 'Dead or alive', search: 90 },
  ] }],
  stations: [{ id: 'jail', force: 'sheriff', name: 'The jail', x: 530, y: 536, staff: 3, desk: { x: 0, y: 2 }, out: { x: 0, y: 8 } }],
  areas: [{ id: 'town', name: 'Town', force: 'sheriff', districts: ['town'] }, { id: 'wild', name: 'The hills', districts: ['hills'] }],
};
```

Put `checkLaw(content, { item, kit, district })` in a test. It finds stations nobody can work in, tiers nobody reaches and names that do not exist.

## How it plays

1. **A crime happens.** Theft, taking a vehicle, assault and murder are noticed by themselves; anything else is one call, `watch.commit('poaching')`. If nobody sees it, nothing follows, except that a body may be found later.
2. **A witness calls.** A phone over the head shows it, and it takes some seconds. With `call: 'foot'` they run to the nearest officer or station instead. Until they are through they can be talked out of it: aim at them, pay them, or worse. Clothes the witness saw go into the description, and the face too if they were within nine metres and it was not covered.
3. **Officers come.** Every one of them is somebody with a post or a round, and walks there from it. They keep moving while the player is far away and only come into the picture where the player cannot see it. How many come, and whether they talk, arrest or shoot, depends on the heat in that area.
4. **They look.** Officers know where the crime was reported, not where the player is. The eye over an officer fills while they compare what they see with the description. Other clothes, a hat, another vehicle, distance and darkness all help. Who changes in front of them gains nothing.
5. **It ends.** After three seconds out of sight they search, in growing circles, and then go home. The player stays wanted there until it cools down, one area at a time. Serious crimes are known in the neighbouring areas of the same force too.

When they reach the player there is a choice: pay the fine, go along, bribe this one (some never take it, and always the same ones), talk, if the game says how well the player talks, or run. An arrest costs the fine or a trip to the locker and jumps `jail.hours` ahead. Nobody sits and waits.

At the front desk of a station fines are settled, locked up weapons come back, the captain can be bought for some days, and laws can be passed or repealed. Groups under `buyers` do the same with their own money, once a day, unless the player was first. Those who hate the player put money on their head.

## The content

| Field | What it is |
|---|---|
| `crimes` | Yours, beside `stole carTheft assault murder officer officerDead resist bribery broke`. One with the same id replaces it. `weight` heats an area up, 0 to 100, `fine` is money |
| `forces` | Looks, weapons, `honest`, `price` of the captain, and `tiers`: from which heat on, how many, `stop`, `arrest` or `shoot`, and how long they search |
| `stations` | Where officers live. `posts` and `beats` say where they stand and walk. `from` makes a special squad that stays inside until that tier |
| `areas` | Districts or circles, each with a force or with none. Nobody comes where there is none |
| `laws` | Things that are only a crime while the law stands: a curfew, weapons in hand. `when` is asked all the time, `event` listens to the bus. Breaking one gives a warning first |
| `buyers` | Groups with an income and wishes. `side` is the `side` of their people, `f:<id>` for the factions module. Harming them weighs more while they own the force |
| `without` | Switches parts off: `witnesses descriptions bribes talking buying laws beats bounties bodies arrest locker` |

## Tying it to the rest of the game

Modules never import each other, so the options in `game/main.ts` do that. All of them can be left out. The demo uses most.

| Option | What it answers |
|---|---|
| `tells(g, pid)`, `calls(g, pid)` | Would this person report the player, and how likely. A friend from the companions module does not |
| `knows(g, pid)` | Do they know the face already |
| `masked(look)` | Does this look hide the face |
| `owned(g, spot)` | Which crime it is to take from this container, or null |
| `theirs(g, vehicle)` | Does somebody miss this vehicle |
| `charm(g)` | 0 to 1, how well the player talks |
| `feels(g, id)`, `alive(g, id)` | What a buyer thinks of the player, and whether it is still there |
| `force(g, x, y)` | Who answers here right now, instead of `areas`: for places that change hands |
| `witnesses(g, x, y)` | More people who can see a spot |
| `drive` | Officers in cars, see below |

| Call | What it does |
|---|---|
| `watch.commit(crime, { x, y, against, loud, seenBy })` | The player did something. Returns who saw it |
| `watch.heat(area)`, `watch.tier(area)` | How badly they are wanted, here if left out. Tier -1: nobody would come |
| `watch.clear(force)` | Everything is forgotten |
| `watch.bounty(force, n, by)` | Money on the player's head |
| `watch.arrest(force)`, `watch.desk(station)`, `watch.book()` | The screens and the arrest itself, for a story |
| `watch.law` | The rules and the state, `law.buy()`, `law.pass()` and `law.S` among them |

Events: `law.crime {crime, x, y, area}`, `law.seen {crime, by}`, `law.report {crime, area, desc}`, `law.booked {area, crime, heat}`, `law.silenced`, `law.chase`, `law.spotted {force}`, `law.search`, `law.lost {how}` with how one of `lost paid bribed talked caught off`, `law.resist`, `law.arrest {force, paid, hours}`, `law.paid`, `law.bribe`, `law.talked`, `law.bought {force, by}`, `law.lapsed`, `law.law {id, on, by}`, `law.bounty {force, by, n}`, `law.overlooked`, `law.forgotten {area}`, `law.body`.

Officers are the engine's armed people (`src/humans.ts`), with `side` set to `law:<force>`. Choking, uniforms as a disguise, fire and vehicles work on them as on everybody else.

## Officers in cars

This module does not drive. Without `drive` officers walk, and a player in a fast car simply gets away. `modules/traffic` drives: pass its `drive`, as the demo does. Any other module that drives gives the five functions of `Drive` in `types.ts`:

- `send(g, unit, goal)`: a car with up to four officers leaves from `unit.x, unit.y`. False if there is no way by road, then they walk.
- `steer(g, id, goal)`: four times a second. `goal.mode` is `go`, `chase`, `search`, `home` or `wait`. `goal.x, y, vx, vy` is where the player was last seen and which way they went. Only while `goal.contact` is true does this car see the player, and only then may it use the real position. `goal.lead` is true for one car; the others can cut off the way.
- `at(g, id)`: where it is, `stopped`, and `boxed`, the seconds it has held the player's car in. Null when it is gone.
- `sees(g, id)`: 0 to 1, how clearly the car could see the player.
- `recall(g, id)`: it is home, take it off the road.

The law decides when officers get out, and gets them back in when the player drives off. They get out where the road comes closest to the place, up to 45 metres away, and walk the rest. It listens for `drive.wrecked {id, taken}`, where `taken` means the player has the car and the crew is standing beside it, and `carjack {v}`. When a driver is stopped it sends `getOut`, which the vehicles module obeys. A module that starts after this one can set `watch.options.drive`.

## Worth knowing

- Officers need a walkable way from their station to the areas they cover. A post is an offset from the station, in the same building.
- The engine's own places with guards are not the law's business: fighting armed groups is no crime, except against a group that owns the force.
- Two forces can stand side by side. Each has its own books, and only one of them hunts at a time.
- Saves without this module load, with a clean record.
- Not in here: driving, and impounding vehicles.
