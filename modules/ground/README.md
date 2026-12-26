# Ground that remembers

Boots, paws, hooves and tires press real dents into grass, sand, mud and snow, with a lit edge. Where many walk, a bare path appears. Wheels cut ruts and blasts leave bowls, and rain fills both. Mud comes along on the soles and whoever is badly hurt leaves drops. All of it ages, and all of it can be read and followed.

```ts
import { ground } from '../modules/ground/index';
const earth = ground();
boot({ ..., mods: [vehicles, beasts, earth, green, atmosphere, soundModule] }); // before nature, atmosphere and sound
```

Without the module the engine leaves its flat marks, as before. See it: `npm run build -- examples/ground` makes `dist/ground.html`, with a switch between before and after.

| File | What it holds |
|---|---|
| `types.ts` | Everything a game can set |
| `trails.ts` | The records: who went where, on what, and when. The wear clock, paths, bowls, saving. No engine calls |
| `prints.ts` | How a record looks: soles, paws, tires, bowls |
| `follow.ts` | Going after somebody by prints or by scent. No engine calls |
| `index.ts` | Joins them to the game |
| `test.ts` | The rules under node: `npm test -- ground`, together with the game test |
| `src/press.ts` | The picture that wraps round the player, and the shader that makes dents of it |

## Records, not pictures

A step is one record of a few bytes, and the picture is drawn from the records. So what is seen, followed and saved always agrees, and a trail is still there when the player comes back from the other end of the map. The player, people, animals, foes and wheels each have room of their own: a horde cannot push out the trail of the player.

Everything ages on one clock, in hours of dry weather. Pouring rain makes it eight times as fast. Sleeping counts. A cutscene that plays at another hour does not. A flood deeper than 12 cm washes prints away in seconds, and blood and soot in a minute or two.

| Hours, dry | |
|---|---|
| gravel 4, grass 8, sand 14, dirt 20, mud 60 | feet. Ruts of wheels last four times as long |
| bowls 600, paths 600 | a path grows over once nobody uses it |
| blood 30, pools of it 90, skids 120, scorch 400, mud from soles 6 | flat marks on hard ground |
| tracks that a story placed | four times as long in soft ground, 120 on hard ground |
| glass, paper, casings, oil | stay for good |

Prints in lying snow belong to the snow: new snow covers them, and they go when it melts. `modules/atmosphere` draws them, this module reminds it of the old ones.

## Options

```ts
ground({
  blood: false,              // no drops from the wounded. Also the default in a peaceful game
  hunt: false,               // nobody follows tracks or scent
  people: false, animals: false, foes: false, paths: false, // leave some out
  rain: 7,                   // how much faster things go in pouring rain
  life: { grass: 24 },       // hours, see LIFE in trails.ts
  soft: { sand: 0.7 },       // how deep a foot sinks, by the name of the surface
  feet: { griffin: 'paw' },  // what a kind of animal leaves: boot, bare, paw, hoof, or '' for nothing
})
```

A new surface takes prints when `SURFACES` in `game/art.ts` says `soft` or `deep`. The player finds "Tracks on the ground" under Picture: Off, Simple (colors only) and Full. Being followed works at every level.

## Being followed

- Somebody who searches takes up prints within 2.6 m, less at night, and goes the way they were walked for a minute at most. More than three steps missing, over asphalt or through water, and they have lost it.
- An idle enemy who passes a fresh print goes to look where it leads.
- Hunters with `tracks: true` in `game/wild.ts` follow the scent, which lasts four hours, less in the rain. It ends at the water.
- The focus key makes the tracks of others glow, amber when fresh and blue when old, pointing the way they went, and says what left the nearest.

| Event | When |
|---|---|
| `trailFound { o, x, y }`, `trailLost { o }` | Somebody has taken up the player's trail, or lost it |
| `trackRead { kind, who, age, a }` | The player has read a track with the focus key: `who` is the number of the actor |

## For other modules: `g.ground`

`depth(x, y)` and `worn(x, y)`, 0 to 1. No grass stands where `worn` is 1, in a bowl or on a bare path: the module puts itself in front of `world.groundLook` for that. `newest(x, y, r, kind?)`. `lead(o, 'eyes' | 'nose')` sends somebody along the player's trail, `scent(x, y)` is how much of it hangs here. `press(x, y, r, k)` for anything heavy that lands, `bowl(x, y, r)`, `wipe(x, y, r)`. It is null when the module is left out: `g.ground?.depth(x, y)`.

A story can place tracks as before: `world.mark('pawtracks', x, y, 0.8, a)` becomes a print in soft ground.
