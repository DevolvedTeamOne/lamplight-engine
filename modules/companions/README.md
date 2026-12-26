# Companions module

Named people with a memory. They see what the player does, tell their friends, make up their minds, travel along, live at the player's home, and stay dead when they die.

| File | What it holds |
|---|---|
| `game/people.ts` | The people. Rewrite this one for a new game |
| `core.ts` | The rules: facts, memory, opinions, travelling. Needs no browser |
| `index.ts` | The module: bodies, witnesses, screens |

## How somebody makes up their mind

Three things are kept apart:

- A **fact** happened once: what, who, about whom, where, on which day, why, and how much it weighs.
- **Knowing** it is personal: they `saw` it, were `told`, or heard it on the `news`, and it is more or less blurred.
- An **opinion** is worked out from what they know, from -100 to 100, with its reasons. It is never stored.

So nobody is angry about something they have not heard of. Every day people tell their circle the two things that move them most, one person further each day. Past a blur of 0.5 a story has lost its names and its excuse, so a killing in self-defence arrives as a killing. Small deeds fade, big ones do not.

`trust` is a second number, from -100 to 100, for what the player built up on purpose: gifts, help, promises. It decides who comes along (`joinAt`). Everything somebody sees moves it a little. Opinion and trust together give the `stance`: hates, cold, neutral, warm, close.

## A person

```ts
{ id: 'tamsin', name: 'Tamsin', about: 'Repairs bikes.', x, y, look, weapon: 'crowbar',
  circle: 'street',             // who they talk to
  ties: { tomas: 1 },           // friends count double, enemies the other way round
  values: { stole: -4 },        // their own view of a deed, in place of the usual one
  joinAt: 15,                   // trust needed to come along. Left out: never
  perk: { loot: 12 },           // stats while they are with the player
  work: { scrap: 3 },           // every morning while they live at the player's home
  lines: { neutral: [...], hates: [...] } }
```

## Using it

```ts
const friends = companions({ people: residents, gifts: { food: 6 }, party: 2 });
friends.deed('stole', { about: 'tamsin', cause: 'hungry' }); // everybody who can see the player remembers it
friends.people.opinion('tamsin');       // { n, why: [{ text, feel, ... }] }
friends.people.knows('tamsin', 'stole');
friends.people.broadcast(fact.id);    // it was on the news
friends.open('tamsin'); friends.list(); friends.join('tamsin'); friends.send('tamsin', 'home');
```

The same functions are on `g.ppl`, for scripts and other modules.

- These deeds are noticed without any help: `hurt murder executed spared saved gift healed cleared`. `stole` and `abandoned` are ready for your own rules. Add or change deeds with the `deeds` option.
- `talk` lets a dialogue system go first, `line` supplies what they say in passing, `place` says where somebody is now (for daily routines, or `null` to hide them).
- People can live, wait and travel on any level. Give `lv` beside `x` and `y`, 0 is the ground.
- `friends.people.trust` can be replaced, so that a story and this module share one number. `game/main.ts` does this with the story module, whose trust runs from -10 to 10.
- A person may be in `game/story.ts` too. Leave out their `look` there, because this module puts them in the world.
- It sends `deed personMet companionJoined companionSent companionLeft companionDied said`.
- Somebody who ends up hating the player walks out. Somebody who dies on the road leaves a quarter of their perk behind, unless the player killed them.

`npm test -- companions` runs the rules and the demo's neighbours in the browser.
