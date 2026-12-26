# Breaking buildings

Windows shatter, doors splinter, fences fall over and walls get holes. A hole is a real one: people walk, look, shoot and hear through it, and it is still there when the game is loaded again.

## 1. Try it

```
npm run build -- examples/wreck
```

This makes `dist/wreck.html`. Open it by double click: one street with a house of every material, a hammer, a shotgun, charges, and cars to drive into things. `7` builds everything up again.

## 2. Switch it on

A new game has it off. One line in the setup for `boot()` in `game/main.ts` turns it on:

```ts
prepare: (g) => { g.breaking = {}; },
```

That is all. Weapons, explosions and vehicles that are in the game already now break what they hit. Without the line everything stays as solid as before.

## 3. Decide what may break

Most games have a wall that has to stay: the vault of the last job, the edge of the map. `can` is asked for every metre of wall that is struck. Say `false`, and nothing happens to it.

**A house that the story still needs.** Give the building a tag in `game/map.ts`, for example `tags: ['keep']`, and ask for it:

```ts
g.breaking = { can: (p) => !p.building?.tags?.includes('keep') };
```

**Concrete only with the right tool.** A number says how much of the damage counts. Here concrete takes a tenth of it until the player has found the drill, and cellars hold for good:

```ts
g.breaking = {
  can: (p) => {
    if (p.lv < 0) return false;
    if (p.matter === 'concrete' && !g.flags.drill) return 0.1;
    return true;
  },
};
```

`p` holds the place (`x`, `y`, and `d`, which is `'n'` or `'w'` for the side of the tile), the floor `lv`, the kind of edge `code` (`Edge` in `src/api.ts`), the material `matter`, and the `building`, which is null for fences in the open. `can` is asked often, so keep it short. It can be changed while the game runs, and `g.breaking = null` turns everything off again. What is broken stays broken.

## 4. Materials

The outside of a building decides. `ext` is what you already set for its look:

| `ext` or what it is | Material | What gets through |
|---|---|---|
| Windows | `glass` | Anything |
| Walls between rooms | `plaster` | A few blows, shots only with patience |
| `siding`, `planks`, `logs`, wooden doors and fences | `wood` | Two or three heavy blows with a sledgehammer |
| `corrugated`, `metal`, `plate`, `steelpanel`, `rust`, chain fences, bars, gates | `metal` | Many blows, one charge |
| `brick` | `brick` | Charges and fast cars |
| `stone`, `cobble` | `stone` | Charges and heavy cars |
| `concrete`, `block`, `labtile`, high walls, rooms in a police station, a bunker, a factory and the like | `concrete` | Two charges, or a big one |
| Hedges | `hedge` | Nearly anything, fire above all |

Any other `ext` counts as wood. For a look of your own, say what is behind it with `OUTSIDE.adobe = 'stone'`, from `src/damage.ts`.

A wall goes in steps: first it is cracked, then there is a hole to climb through, then a way to walk through. Damage adds up, so three weak charges do what a strong one does. A blow below `min` does no damage at all, however often it comes: it only leaves a mark to look at (step 9).

The numbers are in the table `MATTER` in `src/matter.ts`. A game can change them in `game/main.ts`, outside of any function:

```ts
import { MATTER } from '../src/matter';

MATTER.brick.tough = 60; // old, crumbling houses
MATTER.wood.weak.gun = 0.5; // shots tear up planks
```

## 5. Hear about it

These events tell what happened:

| Event | When | What comes with it |
|---|---|---|
| `broke` | A piece got worse by a step | `x`, `y`, `lv`, `piece` (the side of a tile), `building` (its id, or null), `stuff` (the material), `by` (what struck), `stage`: 1 cracked, 2 a hole, 3 open |
| `breach` | An explosion broke something | `x`, `y`, and `n`, how many pieces |
| `glass` | A window went | `x`, `y` |
| `giving` | Part of a house begins to give way, about a second before it falls | `b` (the building), `lv`, `tiles` |
| `collapse` | It is down | `b`, `lv`, `x`, `y` (the middle), `n` (how many tiles), `tiles`: a list of `[x, y, level]`, where everything above that level is gone. Without `b` it is something a player built (`modules/building`) |
| `live` | A wire in a broken wall is live, and later it is not | `id` (made from the place, the same each time), `x`, `y`, `lv`, `on`: true once when it starts, false once when it ends |
| `spill` | Water runs from a broken pipe, about four times a second | `what`: `'water'`, `x`, `y` (where it lands), `lv`, `n` (litres since the last time), `by` (who broke the wall, null for the player and for things) |

```ts
g.bus.on('broke', (e) => { if (e.stage === 3 && e.by === 'melee') g.ui.toast('Who needs doors?', 'house'); });
```

The other way round, `impact` is how something strikes. A module with a weapon, a machine or a monster of its own sends it, and the wall in front takes the damage:

```ts
g.bus.emit('impact', { x, y, a: angle, dmg: 60, kind: 'thrown' });
```

`kind` is `melee`, `gun`, `blast`, `car`, `thrown`, `claw`, `fire`, `acid`, `tree` or `water`. With `r` it reaches everything that far around the place. Each material takes some of them better than others. A whole explosion, which hurts people too and sets off what stands near, is `g.blast(x, y, radius, damage)`.

## 6. Mend it

`g.world.setEdge(x, y, d, code)` puts a wall, a door or a window up again and forgets the damage. In a map that is drawn in `genCell`, use the same `code` as there.

## 7. What holds a house up

Walls stand in metres, and each one breaks for itself. Where one is open, what is above the opening stays, as over a door. A wider gap brings down more:

- **A gap of four metres in the outer walls** takes the roof over it along. Under another floor it has to be five metres wide, and then everything above goes too: floors, walls, furniture and people.
- **With nearly all outer walls gone** the whole house comes down.
- **Stairs hold** what they lead to, so nobody is cut off by it.
- **A big blast right under a roof** goes through it.

It creaks and rains dust for about a second first. That is the moment to run. Whoever stands below is hurt, whoever stands above falls, and from then on rain and daylight reach the room.

`g.breaking = { falls: false }` keeps roofs and floors up. To keep only one building up, say `false` in `can` when `p.matter` is `'roof'`: that is asked before anything of a house comes down, and `p.building` is the house.

`g.world.fallen(x, y)` tells whether a place has come down: the lowest level with nothing over it, or -1.

## 8. What a broken house does next

`src/aftermath.ts` adds what follows a hole. It comes with `g.breaking` and needs nothing from you.

- **Wires.** While there is power, about one in five broken house walls has a live wire. It sparks and crackles for two to five minutes, or until somebody mends the wall, the power goes or the house comes down on it.
- **Pipes.** About one in nine walls of brick, concrete, stone or plaster has a pipe, and fewer of wood and metal. It sprays for 40 seconds, some 60 litres, and leaves a puddle.
- **Glass.** Broken glass crunches under everybody's feet. A step on it carries nearly twice as far, 9 metres instead of 5 when walking and under 3 when sneaking. Guards hear foes on it, too. `TREAD.brokenglass` in `src/stealth.ts` is the number.
- **People.** When a roof begins to give way, most people below run for the nearest place it will not hit. Some notice too late. When walls burst from a blast or a car, or a roof lands, whoever stands close runs, and others duck and stare. They go back to what they did after some seconds.
- **Vehicles.** A roof dents whatever is parked under it (`modules/vehicles`).

Which walls have a wire or a pipe follows from their place, so it is the same in every game on the same map. Nobody is hurt by a wire or by water: listen to `live` and `spill` if your game wants that.

```ts
g.bus.on('live', (e) => { if (e.on) wires.set(e.id, e); else wires.delete(e.id); });
```

Wires and pipes are not saved. After loading, the holes are there and quiet, and no `live` with `on: false` is sent, so forget your list when a game is loaded. `g.breaking = { life: false }` switches all of this off.

## 9. What a fight leaves behind

This comes with `g.breaking` and needs nothing from you. It is only to look at and to listen to, and changes no rule:

- **Marks where a blow landed.** Dark holes with a pale rim in plaster, splinters in wood, chips in brick and stone, dents with bare metal around them, claw marks, and a star in a pane that holds. They sit on the side that was struck, at the height it was struck, also on walls that `can` protects. The newest 240 stay. They go when their piece breaks or is put up anew, and are not saved.
- **Dust that hangs.** A fallen roof leaves a cloud that drifts and thins out for ten to twenty-five seconds and shows in every lamp. A new hole leaves a little of it, and crumbs that trickle for some seconds. It needs `modules/atmosphere`, without it the dust is short. It takes at most a quarter of the puffs there are, and none when a fight fills the air.
- **Sounds for each material.** `wreck.<material>.hit`, `.shot` and `.break`, `wreck.creak.wood` and `wreck.creak.stone` before a fall, `wreck.fall` and `wreck.fall.small` for the fall, and `wreck.settle` for the rubble afterwards. To use others, change `hit` and `snap` in `MATTER`, or make your own sound under the same name.

`g.breaking = { marks: false }` leaves out the marks, the hanging dust and the crumbs. The sounds stay.

To take the marks off one metre of wall, call `g.signs.clear({ x, y, d })`. `g.signs.at({ x, y, d })` lists them, so a detective can count the shots.

## 10. In a game with a world of its own

The rules do not need this engine. `src/damage.ts` and `src/matter.ts` import nothing else, draw nothing and use no chance, so the same blows always give the same ruin. Copy both and ask them:

```ts
import { blow, counts, matterOf, toughness, unheld } from './damage';
import { MATTER } from './matter';

const stuff = matterOf(1, null, { type: 'house', ext: 'brick' }); // 'brick'
const d = counts(stuff, 90, 'blast'); // the damage that counts
const next = blow(piece, toughness(MATTER[stuff], piece.code), d); // piece is { code, scar, worn }
if (next.stage) drawItAnew(next); // it got worse by a step

const down = unheld(walls, tiles, false); // the tiles [x, y] that lose what is over them
```

Keep `code` and `scar` of each broken piece in the save, under its place and floor. `scar` is one byte, 0 for a whole piece. `unheld` looks at one floor of one house, so it does not matter how high above the sea that house stands. For a cellar or a floor higher up, call it with the walls of that floor.

## Good to know

- **Leave a way that does not need breaking.** Players who have no charges left, or do not think of it, still have to get everywhere.
- **Locked doors are only as good as the wall beside them.** If a key matters, make the building concrete, or keep it whole with `can`.
- **Holes make noise.** Guards hear it, and a room that was safe has a new way in.
- **Walls break by the metre.** Floors come down with the walls that carried them, but nobody can dig through one.
- **Furniture goes its own way.** It breaks as it always did, whatever `g.breaking` says.
- Nobody repairs anything. If your town should, use step 6 at night.
