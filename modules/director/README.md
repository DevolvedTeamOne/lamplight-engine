# Director module

It watches how the player is doing and shapes what happens next: things build up, come to a peak, and then the player may breathe. It picks events that fit the place, the hour, the weather and what happened before, puts them where the player cannot see them, and lets them have consequences days later.

A game without it is not changed in any way. To try it: `npm run build -- examples/director`, then open `dist/director.html`.

| File | What it holds |
|---|---|
| `game/director.ts` | The events of your game and how hard it is. Rewrite this one for a new game |
| `events.ts` | 24 events that work in every game made with the engine: `stock` |
| `types.ts` | What an event is made of, with a comment for every field |
| `rules.ts` | Phases, choosing, remembering. Needs no browser and no renderer |
| `stage.ts` | Puts events into the world and watches how they end |
| `index.ts` | The module |

## Adding it

```ts
import { director } from '../modules/director/index';
import { stock } from '../modules/director/events';

const chance = director({ events: [...stock, ...mine], mood: 'fair', choice: true, first: 3 });
boot({ mods: [/* yours */ chance, atmosphere, soundModule] });
```

| Setting | |
|---|---|
| `mood` | `'kind'`, `'fair'`, `'cruel'`, or anything from 0 to 1. A kind one leaves long pauses and stops early for somebody who is badly off. A cruel one does not care |
| `choice: true` | The player can change it in the settings, page Comfort |
| `on: false` | It watches and shows what it would do, and does nothing |
| `first` | Minutes of play before the first event |
| `pace` | 2 means twice as often |
| `facts: (g) => ({ yard: true })` | More facts for `when` |
| `hold: (g) => g.flags.mission && 'a mission'` | Reasons to leave the player alone for now |
| `read: (g) => ({ danger, tension })` | Your own measure in place of `g.pulse` |
| `pieces: { bell: (g, p, at) => { ... } }` | Kinds of pieces of your own |

## What it goes by

`g.pulse` is in every game, with or without a director. All of it goes from 0 to 1 except `quiet`:

| | |
|---|---|
| `danger` | What threatens the player right now: foes, fighters, predators, police, fire. Rises within a second, falls within three |
| `tension` | What has built up. Fights, wounds and scares push it, some minutes of peace let it sink |
| `need` | How badly off the player is: health, food, bandages, ammunition |
| `quiet` | Seconds since the last scare |
| `shock(n)` | Something of yours scared the player. 0.1 is a good start |

| Phase | What happens in it |
|---|---|
| `calm` | Ordinary life. Pleas, wonders, a little trouble |
| `build` | More trouble, closer together |
| `peak` | Only trouble, until it is over or the player has had enough |
| `breathe` | No trouble at all. Gifts, wonders, silence, and fewer foes in the streets. Longer when the streets stay dangerous, four minutes at most for a fair director |

It is fair on purpose. Nobody ever appears in view or right beside the player. Trouble is announced by a sound or a sign. Nothing begins during a cutscene, in a menu, in a fight, or while the player is down, upstairs or under the ground. The same event rests for hours of the game, the same tone twice in a row is less likely, and what has been seen before gives way to what has not.

## An event

```ts
{ id: 'stranger', name: 'A stranger in need', tone: 'plea', when: { inside: false, home: false }, rest: 26,
  at: { from: 25, to: 42, ahead: true },
  stage: [{ do: 'person', as: 'stranger', to: 'player', say: 'Hey! Wait!', ask: { text: 'Can you spare something?', answers: [
    { label: 'Take this food.', end: 'helped', cost: { food: 1 }, says: 'I will remember you.' }, { label: 'I have nothing.', end: 'refused' }] } }],
  ends: { helped: { xp: 40 }, refused: {}, dead: { if: 'dead', of: 'stranger', shock: 0.1 } }, lasts: 130 },
```

And what comes of it, ten hours to a week later, with the same person:

```ts
{ id: 'stranger.back', name: 'Somebody remembers', tone: 'gift', after: { id: 'stranger', end: 'helped', hours: [10, 160] }, at: { from: 26, to: 44 },
  stage: [{ do: 'person', as: 'friend', same: 'stranger', to: 'player', say: 'There you are!' }, { do: 'give', items: { food: 2 }, wait: 12 }] },
```

| Field | |
|---|---|
| `tone` | `danger`, `plea`, `gift`, `wonder`, `grief` or `hush`. Decides which phases it fits into |
| `heat` | How hard it is, 0 to 1. Hard ones wait for the peak and for somebody who can take it |
| `when` | What has to be true: `{ night: true, hour: [21, 5], foes: [3, 99], weather: ['storm', 'rain'] }`. All facts are in `Facts` in `types.ts` |
| `if: (f, g) => ...` | Anything else |
| `weight`, `rest`, `once` | How often, hours of the game before it may come again (48), only one time |
| `after` | Only as a consequence of another event that ended this way |
| `at` | Where: metres `from` and `to`, `ahead` of the player, `on` a `road`, `open` ground, `soil`, among `trees`, `inside` or beside a `house`, or `spot:tag` of your map, with `room` around it |
| `omen`, `lead` | Pieces that announce it, and how many seconds before |
| `lasts`, `alone` | Seconds until it is over by itself (180), nothing else while it runs |

### Pieces

They happen one after the other, `wait` seconds apart. `as` gives a name to what comes, and `$name` speaks of it. `chance` and `when` work on every piece.

| `do` | |
|---|---|
| `person` | Somebody. `to: 'player'`, `run`, `near`, `say`, `ask`, `same: 'name'` for a person of the event before, `living: true` for a resident who is close by anyway |
| `gang` | `n` armed people of a `side`. `hostile`, `kits`, `wear`, `to: 'player'`, `'past'` or `'$name'` |
| `foes`, `horde`, `stir` | New foes of a `rank`, a wandering horde, or foes that are there already and wake up |
| `animals`, `stalk` | A `kind` that comes or passes `by`, or predators on the player's trail: living ones if there are any |
| `raid` | Two gangs of `modules/factions` that are enemies fight it out |
| `vehicle` | A `model`, with `hp` and `fuel` as parts of the whole |
| `props`, `mark` | Things and marks on the ground. Things stay for good and are saved |
| `fire`, `noise`, `sound` | `within` keeps a sound close enough to be heard. A sound that is a loop needs `secs`, how long it lasts |
| `weather`, `power` | A front that may follow the one there is, and a power cut for some `secs` |
| `say`, `toast` | `who` is `$name`, `company` or `resident`. A list of texts means one of them |
| `drop`, `give` | On the ground there, or to the player: `items`, `card`, `weapon`. `n: [2, 5]` is a number by chance |
| `deed` | The people of `modules/companions` hear of it |
| `send` | Gives those of `who` another aim |
| `hush` | Nearly no foes while the event runs |
| `run` | `go(g, at)`: code of your own |

### Ends

An answer ends the event by its `end`. The others have an `if`: `gone` (nobody of `of` is left), `dead` (one of them died), `near` and `left` (closer or further than `r` metres), `hurt` (by the player), `late` (after `secs`). The first that is true counts, and `over` is what it is called when time ran out. An end can have `then` with more pieces, `xp`, and `shock`.

`checkEvents(content)` finds mistakes: names nobody has, ends nothing leads to, events that wait for something that cannot happen. `tests/unit.ts` runs it.

## Using it from code

```ts
g.director?.hold('the finale', true);   // leave the player alone. Say it again with false afterwards
g.director?.trigger('crash');           // now, whatever the rules say. Gives back why not, or null
g.director?.mood = 0.8;                 // the player's own choice in the settings goes first
```

`phase`, `mood`, `on`, `end(id)`, `go(phase)`, `hurry()`, `facts()`, `table()`, `held()`, `past` and `running` are there too.

| Event | |
|---|---|
| `director.phase { phase, was }` | For music and light |
| `director.event { id, tone, x, y }` | It begins there, out of sight |
| `director.end { id, tone, end }` | And ended this way |

**Developer tools:** F9 has a page Director in games that have one: tension and danger as a line, the phase, what it would choose and with what chance, why everything else does not fit, and buttons for all of it.

## Only the rules

A game with a renderer and a world of its own can take `rules.ts`, `types.ts` and `src/tension.ts`. With `src/util.ts` that is all they need. They say what should happen and when, and your game stages, draws and sounds it:

```ts
import { Judge } from './rules';
import { Meter } from './tension';

const events = [{ id: 'ambush', name: 'Ambush', tone: 'danger', heat: 0.5, when: { night: true, district: ['docks'] }, stage: [] } /* ... */];
const judge = new Judge({ events }, 0.5), meter = new Meter();

// every frame, or some times a second
meter.step(dt, { threat: combatLevel + police * 0.3, health: hp / hpMax, need: 0.2 });   // your numbers. 0.4 is one enemy close by
const v = judge.tick(dt, meter, () => ({ now: hoursPlayed, night, district, weather, danger: meter.danger, tension: meter.tension, need: meter.need, x, y }),
  { held: inCutscene, can: (e) => (placeFor(e) ? null : 'no place'), phase: (p) => music.mood(p) });
if (v) stage(v.id, v.from);                       // v.from is the earlier event this one is a consequence of

judge.ended('ambush', 'won', { boss: { name: 'Kade' } });   // how it went, and who later events may bring back
meter.shock(0.1);                                 // something scared the player
```

`judge.tick` needs `now` in the facts, in hours of the game. All others are yours: `when` compares whatever you hand it. `stage` can stay empty or hold data your game understands.

To save, keep `{ ...judge.S, seed: judge.R.s }` under a key of your own, and give it back with `judge.load(data)`. Everything in it goes by the id of the event, never by its place in a list, so events can be added, moved and taken out. Missing or older data is filled in. The director draws from a stream of chance of its own, so maps and people made with yours stay as they were.

## Good to know

- Saves hold the last 80 events, the things left behind, and what goes on right now. People and foes of a running event are made again after a load.
- Never change the `id` of an event after release.
- It raises and lowers `g.foeK`, how full the world is, by the phase. If a game changes that number itself while it runs, let it do so through `hold` or a fact.
- Tests of other things want peace: `window.noDrama = true` rests it. `tests/play.cjs` sets it.
