# Creatures: animals and hordes that seem to think

Deer graze with one of them on watch, lift their heads at a sound, and run as one. Wolves creep up, close a ring and go in a few at a time. A horde walks to where something was loud, leans on the door until it breaks, and climbs in by the windows meanwhile. And a bear that somebody lets out of its cage goes through the camp that caught it.

Try it: `npm run build -- examples/creatures`, then open `dist/creatures.html`. There is a button for everything below.

| File | What it holds |
|---|---|
| `game/wild.ts` | How each kind behaves. Rewrite this one for a new game |
| `types.ts` | Every word of that content, and what the horde needs from a game (`Host`) |
| `rules.ts` | The rules that need no running game |
| `wild.ts` | Animals: bands, homes, fear, wants, hunting |
| `horde.ts` | Foes: noise, doors, ways in, flanking, retreat, searching. Asks a game only for a `Host` |
| `cages.ts` | Cages, pens and bait: what a player can turn on somebody |
| `index.ts` | The module, and this engine as a `Host` |
| `test.ts` | `npm test -- creatures` runs this, the test in the game and the one in the meadow |

## Setting it up

```ts
import { creatures } from '../modules/creatures/index';
import { content } from './wild';
const beasts = creatures(content);
boot({ mods: [skills, beasts, atmosphere, soundModule] }); // before atmosphere and sound
```

Without it, or for a kind that `content` does not list, animals and foes keep the simple ways of the engine. Speed, health and bite stay in `ANIMALS` in `game/data.ts`, and what lives where in `FAUNA`. `creatures(content, seed)` uses the same dice every time.

## Animals

```ts
animals: {
  deer: { ears: 25, bolt: 12, herd: [3, 7], home: 1, awake: 'day' },
  wolf: { ears: 24, bolt: 0, herd: [3, 5], home: 0.8, awake: 'dusk', style: 'pack', brave: 0.6, carrion: true, hunts: { deer: 1.4, player: 0.8 } },
}
```

| Word | What it means |
|---|---|
| `ears`, `bolt` | Metres at which it notices something, and at which it runs. Crouching halves both, running and cars stretch them |
| `herd`, `home`, `range` | How many live together, how common their homes are, how far they stray. Without `home` a kind only turns up where the game puts it |
| `awake` | `day`, `night`, `dusk` or `any`. The rest of the time it lies at home |
| `stand` | Metres at which the strongest of the herd turns on whoever comes near |
| `hunts`, `style` | What it goes for: other kinds, `player`, `people`, `foes`. `pack` stalks and circles, `lone` creeps up and pounces, `charge` warns once and then comes |
| `hungry`, `carrion` | Hours until it hunts again, and whether it eats what is dead already |
| `tramples` | Damage to whoever stands in its way when it runs. They go down as well |
| `brave` | 0 to 1. Pain, loud noise, fire and dead packmates wear a hunter down until it leaves |

A home belongs to a square of 80 x 80 m and is the same every time. A herd that was shot empty stays gone for a while, then grows back by one every second day. That count is all the module saves, by place.

Animals that a game keeps (`camp`, `tame`, `ally`) are left alone.

To send some, for a job or a director:

```ts
beasts.wild.hunt('wolf', 4, angle);              // a pack comes for the player from that direction, whatever the hour
beasts.wild.hunt('wolf', 4, angle, 40, 'deer');  // from 40 m away, after deer
beasts.wild.pass('deer', 7, angle);              // a herd crosses in front of the player
```

Both return the band, or `null` when the kind is unknown or there is no room.

## Turning them on somebody

```ts
cages: [
  { id: 'camp.bear', x: 620, y: 410, holds: 'bear' },                                     // 2 x 3 m, the gate in the south
  { id: 'camp.cows', x: 640, y: 420, holds: 'cow', n: 7, look: 'rails', gate: 'e' },      // a pen, 8 x 6 m with size: [8, 6]
  { id: 'lab.dead', x: 655, y: 402, holds: { foes: 6, as: { rank: 'marked' } }, size: [4, 3] },
],
bait: { item: 'meat', calls: ['wolf', 'bear'] },
```

- **Cages** open with the use key, by a shot at the lock from any distance, or by a blast beside them. Bullets do not get through the bars. What hunts goes for the armed people around, one after the other, for `rage` seconds (90). It leaves whoever opened the gate alone for `thanks` seconds (20), and for longer if it has somebody else to go for. Hurting it ends that at once. Foes do the same.
- **Pens** hold a herd. It runs out through the gate, straight ahead and over whoever stands there, so mind which way the gate looks. An open one stays open in the save.
- **Bait** is an item. While the player has some, the throw key throws it. Hungry hunters within `smell` metres (60) come, eat, and turn on anybody within 11 m of it, the player as well. When none is near, one of `calls` comes from further away. `when: (g) => boolean` in `bait` says whether the throw key throws bait just now or a bottle. Dead animals give some: "Cut some meat".
- **Prisoners** and others who should come to no harm: `spare: (o) => o.captive` beside `cages` keeps hunters and stampedes off them.
- **Stampedes** need no cage: a bang or a shot behind a herd that `tramples` drives it straight away from the noise.
- **Guards** see what is loose. Some shout and shoot, others run a few metres first, the less nerve they have (`nerve` in `spawnFighter`) the more of them. Kills count for the camp as any other, and give the player who opened the cage half of the experience.

From code, for a story or a map that is made up while playing:

```ts
beasts.cages.add({ id, x, y, holds: 'wolf', n: 3, size: [4, 3] });  // also remove(id), refill(id), isOpen(id)
beasts.cages.open(id);            // open(id, 'player') for the thanks
beasts.cages.bait(x, y);          // null as third argument when it was not the player
beasts.wild.loose(animals, angle, { secs: 60, thanks: 0 });   // animals of your own, without a cage
```

Trees and props of the map make room for a cage.

## Foes

```ts
foes: {
  all: { follows: true, joins: 0.75, spreads: true, remembers: 25, eats: 8 },
  quick: { flanks: 0.8 },                       // a trait or a rank adds to that
  caller: { calls: 26, retreats: 0.35 },
},
feuds: [['rust', 'ash']],                       // g.spawnFoe(x, y, { clan: 'rust' }) fights { clan: 'ash' }
```

| Word | What it means |
|---|---|
| `follows` | Walks to a loud noise around corners and through doors, until it gets there |
| `joins` | 0 to 1: how readily an idle one falls in behind others |
| `spreads` | In a crowd it takes another door or window instead of queueing |
| `flanks` | 0 to 1: how many of them go around to the player's back |
| `retreats` | Below this share of its health it runs once, then comes back with others |
| `calls` | Metres its call for help carries |
| `remembers` | Seconds it searches where it lost the player, first the way the player went |
| `eats` | Metres at which it goes for an animal |

Two at a door are nothing much. From three on they press together, so eight need about four seconds for a wooden door and twenty less than one, and twenty get through a steel one in three or four. Six get over a chain fence. Doors keep their damage in `g.doorHp`, as before.

`horde()` and `group()` in `src/actors.ts`, `g.spawnFoe()` and `g.noise()` work as they did, and whoever they bring thinks this way. Guards and other armed people belong to `src/humans.ts` and keep their own mind. Only `startle()` there is called from here, when something is let loose on them.

## Events

`herdBolts` { kind, n, x, y }, `predator` { a, n } when a hunter shows itself to the player, `hunted` { by, prey, x, y }, `packBreaks` { kind, n, x, y }, `foeRuns` { d }, `foeCalls` { d, n }, `hordeOver` { x, y, n } over a fence, `cageOpened` { id, kind, n, by, x, y }, `rampageOver` { kind, n, kills, by, x, y }, `trampled` { who, kind, x, y }, `baitLies` { x, y }, `doorStrains` { x, y, n, left, metal } and `doorBursts` { x, y, n }. The module listens to `noise`, and to `birds` { x, y }: small birds that fly up make a herd lift its heads.

`beasts.signs = true` writes a word over every head, for finding out why somebody does what they do.

## The horde in another engine

`horde.ts` and `rules.ts` use nothing of the picture, the sound or the page. With a world of your own:

```ts
const near = new Near(), beasts = new Near(), horde = hordes({ foes, feuds }, near, beasts);
horde.init(host);                             // host: Host, see types.ts
// every frame: near.fill(host.foes) a few times a second, horde.update(dt), and for each foe
const r = horde.foe(d, dt, speed, player);    // true: it moved by itself. somebody: go for them. undefined: your own way
horde.hear({ x, y, r: 40 });                  // a noise
```

- A foe is any object with `id x y r a st hp hpMax spd rank affix aware`. `st` is `idle`, `look` (go to `tx`, `ty` for `lookT` seconds) or `chase` (go for the player). Your game decides when somebody sees the player. `test.ts` has a whole small engine of that kind in thirty lines.
- **Heights:** everything here is flat, in metres. Ask your ground for the height when you draw, and hand over only those who are on the level the player is on.
- **The loaded part:** ways are searched in `host.size` x `host.size` tiles from `world.wx, wy`. Whoever is outside of it should not be handed over.
- **Pictures and sounds:** `host.tell(event, data)` gets the events of the table above. Nothing is shown without it.
- **Saving:** only `doorHp`, by place. What a foe is up to is worked out again after loading.
- **Dice:** `host.random` belongs to the horde alone, so seed it as you like.

## What it costs

Bands think two to five times a second and foes about three times, and neighbours are looked up in a table. 400 foes and 100 animals took as long per frame as without the module (2.6 and 2.7 ms on a small cloud computer).

## Limits

- Animals live on the ground floor. They do not go into cellars or upstairs, and homes only fill up outdoors.
- One horde goes for up to four noises at a time, the newest ones.
- What is in a cage cannot be hurt there, and exists only while the player is within 90 m.
- Wolves do not open doors. Inside with the door shut one is safe from them.
