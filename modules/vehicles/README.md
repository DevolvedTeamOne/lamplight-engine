# Vehicles module

Default export of `index.ts` is the `Module`. Ten vehicles, five tracks, 34 parts, all in metres.

| File | What it holds |
|---|---|
| `data.ts` | Every number: vehicles, parts, tracks, ground types |
| `sim.ts` | Driving, damage, track points, offers. No drawing, runs under node |
| `models.ts` | The vehicles, built live from engine parts . `wear(hurt)` gives the damage stage |
| `partart.ts` | A picture of each of the 34 parts, for part cards and stickers |
| `cards.ts` | Registration card, pick-one-of-three screen, workshop, driving HUD |
| `index.ts` | Joins the above to the game |
| `scars.ts` | What a blow leaves behind, what that does to the driving, what a repair undoes. Rules only |
| `bend.ts` | Folds the finished body where it was hit |
| `life.ts` | Turns what happens in the world into blows; pieces on the road, steam, sparks, headlights |
| `test.ts` | Driving, damage, parts and offers under node. `npm test` runs it |

## What the engine does for it (already wired)
1. Call `update` every frame, not only while `player.vehicle` is set. It also spawns vehicles, makes parked ones solid and lets an empty one roll to a stop.
2. While `player.vehicle` is set, skip the player's walking, attacks and drawing. The module moves the player and draws riders on open vehicles.
3. While `player.vehicle.closed` is true, send damage to `player.vehicle.hurt(n)` instead of the player.
4. Skip AI and drawing for a person whose `riding` is set.
5. Read `flags.camHint = { ax, ay, zoom }`. Zoom goes down to 0.64 at top speed. It is deleted on getting out. A module of your own, for a ship or a plane, can give `ht` in place of `zoom`: whole pixels for each metre, from 6 (far away) to 44. A person on foot sees 22. The ground is then laid out around the middle of the picture. Keep `ax` and `ay` within about 40 m. `z` lifts the camera by so many metres, and `fast: true` goes to `ht` at once, one step after the other, instead of after half a second. Set `fly: true` on `player.vehicle` while it is in the air, with its height in `player.z`, and `vx`, `vy` if it does not go where it points: then roofs stay closed, walls hide nothing, nobody is run over and nothing leaves tracks.
6. Leave crash damage to the player at full strength. `hurtPlayer(n, null, "crash")` is already scaled for being inside a closed vehicle.

## What it uses beyond src/api.ts
- `world.addBox`, `world.cols`, `world.idx` for parked vehicles, `world.spots`, `world.breakProp`, `player.hideIn`, and `input.gp` for analog triggers.
- Item names `scrap`, `fuel`, `repairkit`. A spot tagged `mechanic` repairs for free within 22 m, until `flags['mechanic.gone']` is set.
- `ui.card({ kind: 'vehicle', name, rarity, art, draw, w, h })` on finding a vehicle.
- `KEYS['vehicles.card']` (B button, C key).

## What the map places
Spots `bike`, `moto`, `wagon` and `car.<model>`: `bicycle dirtbike cruiser wagon pickup muscle camper jeep bus classic`, with `data: { a?, name? }`. Props `pump` and `wreck`. A garage is a building whose type or name contains "garage".

## Vehicles that others drive
- `driven.set(v.uid, { throttle, brake, steer, hand })` moves a vehicle by the same physics as the player's. `rails.add(v.uid)` leaves its place to you. One on rails goes loose (into `driven`) when it is hit harder than 1.2 m/s, and `vehicleBump { a, b, speed, x, y }` is sent.
- `v.guest = true` keeps it out of the save until the player takes it, which sends `carjack { v }` if somebody was driving. `v.paint = [body, second]` colours it. `remove(v)` takes it away, `leave()` puts the player on the street.
- `modules/traffic` uses all of this.

## Vehicles that show their life
Off until a game asks for it, in `prepare`: `vehicles.life = {};`. `null` is off again: picture and driving are as they were before.

Every vehicle then remembers where it was hit. The body folds there. Glass cracks and falls out, headlights die one by one, bumpers, doors and the hood hang loose and end up on the road. A tire goes flat and pulls to its side until the rim throws sparks. A crushed nose steams, a dying engine smokes black. A repair kit leaves grey primer, the workshop makes the car whole, new paint covers the primer. Old damage rusts in the wet, from the sills and wheel arches up, over days and weeks.

| Setting | Start value | What it does |
|---|---|---|
| `handling` | 1 | how much flat tires and a crushed nose change the driving, 0 to 1 |
| `parts`, `tires`, `shots`, `blasts`, `rust`, `smoke` | true | each can be switched off |
| `keep` | 24 | pieces that lie around at most. They are gone after a minute and a half |
| `only(v)` | all | which vehicles have a life |

- From your own code: `strike(v, x, y, dmg, by)` leaves a mark at a place in the world, `flat(v, i)` lets the air out, `mend(v, 'kit' | 'shop' | 'paint')` repairs. None of them touches `v.hp`. `scars(v)` is what it has, `pieces()` what lies around.
- Events: `vehicleHurt { v, x, y, zone, k, by }` (zone 0 front, then around by the right to 7 front left; k is how bad, 0 to 1), `vehicleLost { v, part, x, y, a, vx, vy }`, `vehicleGlass` and `vehicleFlat { v, x, y, i }`, `vehicleMended { v, how }`.
- It listens to `impact`, so shots, blasts, thrown things and falling trees count without more work.
- Saved with the vehicle as `scars`. A vehicle from an older save that was already hurt gets fitting dents when it is loaded.
- Low quality draws the scars without folding, Medium folds what is within 15 m. A folded body is built once and kept, at most two a frame; a car that stands still is only copied. Parts thinner than 3 cm throw no shadow.
- To see it: `npm run build -- examples/crash`, then open `dist/crash.html`.

## Its own sounds
`car.gear` (one shot) and `car.skid` (loop). Engine loops change pitch from about 0.55 to 1.7.

## Drawing notes
- The driving display sits at the upper left, under the health and stamina strips (it starts at `ui.hudTop`). The module also draws the noise ring while driving, from `ringR`, `ringT` and `ui.scr`.
- `raster()` mirrors left and right compared with the world. Card photos go through `photoFrame()` in `cards.ts` to undo that.
- A parked vehicle that is only scenery can use `drawVehicle(P, F, { model, col, parts: [], mud: 0, seed, lights: false, wrecked: false })`, so it matches the ones you can drive.
- The registration card is 264 by 156.
