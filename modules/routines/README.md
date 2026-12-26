# Routines: people who live in the town

Everybody has a home, most have a job, and each day is a little different. They sleep in their beds, walk to work, eat, shop, meet friends on a corner, sit on benches, go home when it rains, run from gunfire, and stay dead when they die.

| File | What it holds |
|---|---|
| `game/residents.ts` | What each building is for, names, clothes, lines. Rewrite this one for a new game |
| `core.ts` | Who lives where and what they do all day. Needs no browser |
| `ways.ts` | Where one can walk, on the whole map, loaded or not |
| `index.ts` | The module: bodies near the player, walking, rain, fright, talking |
| `test.ts` | `npm test -- routines` runs this and the test in the game |

## Setting it up

```ts
import { routines } from '../modules/routines/index';
import { lines, town } from './residents';
const folk = routines({ town, lines });
boot({ mods: [skills, folk, atmosphere, soundModule] }); // before atmosphere and sound
```

`town.use(building)` says what a building is for, or gives `null` when it has no part in this:

```ts
{ homes: 2 }                                                        // two households
{ jobs: [{ trade: 'clerk', from: 9, to: 17, n: 7, at: ['desk'] }],  // seven people at the desks. 22 to 6 is a night shift
  visit: { act: 'shop', from: 7, to: 23 } }                         // others come here: eat, shop or drink
```

A building needs a door that opens to the street. Jobs, friends and shops are found inside a block of 4 by 4 cells (256 m), so put homes and work in the same part of town.

## How it works

- **Nothing is stored that can be worked out.** People, jobs and days come from the map and a seed. A save holds only the dead, the posts handed out, who the player has talked to, and the places people avoid for now.
- **Changing the map changes the people.** The id of somebody is `r.<building>.<household>.<number>`, and `Building.id` comes from the map. Keep those ids when a finished game is updated.
- Everybody within 130 m is followed, without a body. Those within 48 m get one, 40 at most (`most`). Nobody appears in sight: they come around a corner, out of a door, or from beyond the picture.
- They walk on the pavement and cross roads where it is short. Ground prices are in `COST` in `ways.ts` and can be replaced with `price`.
- Finding a way is cut into slices, so a long one never holds up a frame.
- When hours pass at once, by sleeping or loading, everybody is put where they should be by then.
- The day has the length of `g.hourRate`. At 75 seconds an hour a walk of 100 m takes about an hour of the clock, and people leave home early enough for it.

## Giving people somewhere to be

One rule for residents, companions, members of a faction or anybody made with `g.spawnPerson`: a function that says who should be where.

```ts
g.folk.postsFrom.push((g) => [{ pid: 'wren', x, y, a: 1.2, lv: 0, from: 9, to: 17 }]);
```

Any module can add one in its `init`, without importing this one, or a game passes `posts` in the options. It is asked twice a second. Leave out `from` and `to` for the whole day.

- Residents drop what they are doing and go there.
- People of other modules walk there if they have a body. Whoever follows the player, waits, runs or rides is left alone.
- Fighters (`spawnFighter`) get it as their `post` and stay in charge of the rest.

`folk.place(pid)` gives the same answer for the `place` option of companions, so that somebody turns up at the right spot when the player arrives. `folk.enlist(pid, post)` gives a resident a post for good, kept in the save. `null` takes it away.

## Other calls

| Call | What it does |
|---|---|
| `folk.near(x, y, r)`, `folk.who(pid)` | Who lives around here, and who somebody is, dead or alive |
| `folk.doing(pid)` | What they are doing and where, also far away |
| `folk.fright(x, y, r, hours)` | Something bad happened: people run, and avoid the place for a while |
| `folk.crowd()` | How busy it is around the player, 0 to 1, for sound and music |

The same functions are on `g.folk`. Options: `out(g, person)` keeps people in, for a curfew or a raid. `talk(g, pid)` lets a dialogue system go first, `line(g, person, act)` supplies a line of its own.

Events: `residentTalk {pid, name, act}`, `residentDead {pid, how}`.

## Worth knowing

- Shots, explosions, a person hurt or killed, and monsters close by scare people. Those safe indoors duck and stay.
- Homes and jobs are on the ground floor. A post can be on any level.
- Residents do not fight. For guards use `src/humans.ts`.
