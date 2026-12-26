# Traffic

Cars on the streets, cars with an order (police, rivals, ambulances), and whole pursuits in one call. It works on any road network and moves the vehicles of `modules/vehicles`.

```ts
import { traffic } from '../modules/traffic/index';
const wheels = traffic({ roads, cars: vehicles, mix: { wagon: 6, pickup: 3, bus: 1 } });
boot({ ..., mods: [vehicles, wheels, ...] }); // after vehicles
```

| File | What it holds |
|---|---|
| `types.ts` | Everything it takes and gives. Read this first |
| `roads.ts` | Lanes, turns, crossings, lights and routes. No engine calls |
| `pilot.ts` | Following a way, with physics or without |
| `flow.ts` | Everyday traffic, and cars on an errand: `g.trips` |
| `drivers.ts` | Cars with an order: `g.drive` |
| `chase.ts` | A pursuit in one call: `g.chase` |
| `test.ts` | Lanes, an hour of traffic, pursuits and roadblocks under node |

## Roads

`roads` is `{ streets, nodes, links }`: crossings and the stretches between them, in metres. A map made with `modules/towns` is one already, so pass the map itself. For a map drawn by hand, list the streets and let `network(streets)` from `modules/towns/roads.ts` find the crossings, as `game/roads.ts` does.

- Every stretch gets one lane each way. `look.lanes: 2` gives two, `look.speed` sets a speed in metres a second. `look.cars` keeps lanes clear of cars parked at the kerb.
- `left: true` drives on the left.
- Lights stand where a main street or highway meets at least three others. `lights: (node, net) => boolean` decides otherwise. Without lights, the bigger street goes first, then whoever arrives first.
- For a map too big to know all its roads at once, call `setRoads(net)` as the player moves. Keep the roads for at least 200 m around the player.

## Everyday traffic

Cars keep their distance, stop for people and at red lights, wait when the far side of a crossing is full, and make room for a beacon. They appear and vanish out of sight only. After a hard knock, a car obeys the same physics as the player's, sits for a moment, and finds its way back.

- **Something in the lane** (a parked car, a wreck, a row of them): they steer around it while driving, only as far as needed, when nobody comes the other way. Who stopped too close backs up first. Where the whole road is blocked, they turn around in the road. Drivers who all wait for each other sort it out: one backs up and lets the others go.
- `most` is the largest number at once (32). `busy: (g) => 0..1` replaces the curve over the day.
- Take a car from its driver with the prompt beside it. `driver: (car) => ({ look })` puts the driver on the street.
- Cars of other people are not saved. One the player took is.

## Cars on an errand: `g.trips`

For a taxi, a bus with stops, a delivery, somebody who picks the player up. The car is part of everyday traffic: it keeps to its lane, waits at red lights, and can be stopped, hit or taken.

```ts
g.trips.send(g, 'cab', x, y, 'wagon'); // comes from out of sight, pulls over at that place and waits
g.bus.on('traffic.arrived', (e) => e.id === 'cab' && ...);
g.trips.send(g, 'cab', x2, y2);        // the same car goes on to the next place
g.trips.at('cab');                     // { car, there, left } or null: gone, wrecked or taken
g.trips.release('cab');                // drives off with the others
```

It stops at the kerb next to that place, or a little before it when something stands there, and keeps about 20 m from crossings so that nobody queues behind it. Errands are not saved: send the car again after loading.

## Cars with an order: `g.drive`

For a police system that decides who is wanted, what they know and how many come. This module only drives. `modules/law` takes it as it is: `law(rules, { drive: wheels.drive })`, as in the demo.

```ts
g.drive.send(g, { id: 'car7', x, y, tier: 2, car: { model: 'wagon', cols: ['#e8ecf2', '#1c2436'] } }, goal); // x, y: its station
g.drive.steer(g, 'car7', { mode: 'chase', x, y, vx, vy, contact, lead }); // about four times a second
g.drive.at(g, 'car7');   // { x, y, a, speed, stopped, boxed, car } or null
g.drive.sees(g, 'car7'); // 0 to 1
g.drive.recall(g, 'car7');
```

- **Modes**: `go`, `chase`, `search`, `home`, and `wait` for people to get in and out.
- **Nobody comes from nowhere.** A unit starts at its station and drives all the way. Far from the player it glides along the lanes. From 46 m on, it is a real car, as soon as there is room for one. With `haste: true` in a goal it makes up time while nobody can see it; `g.chase` does that until the first unit is there.
- **Drivers do not cheat.** `x, y` is where the target was last seen. Only while `contact` is true, and for 0.6 s after the last `steer`, does the driver use the real position. `sees` tells how well the player could be seen from that car, from distance, light, fog and what stands between. Whether they are recognised is up to you: another car or other clothes belong there.
- **Tier**: 1 follows, 2 comes up beside, 3 leans on the target and sets up roadblocks, 4 rams, 5 rams more often.
- **Roadblocks** go up out of sight on the way the target is going, if a unit can get there first. Below tier 4 one gap stays open. Barriers fly when they are hit.
- When the target is on foot, units stop about 11 m away. Send people from there.

## A pursuit in one call: `g.chase`

```ts
g.chase.start({ id: 'patrol', level: 2, from: [{ x, y }], unit: (n) => ({ model: 'wagon' }), catchAfter: 3.5 });
g.chase.start({ id: 'patrol', level: 4 }); // the same pursuit, harder
g.chase.end('patrol', 'off');
```

It looks for the player, searches around the last place, and gives up after a while. Somebody in another car than the one they look for is only recognised up close. `knows` replaces that rule. `from` is where units set off, out of sight on some road when missing.

## Events

| Event | When |
|---|---|
| `carjack { v }` | the player takes a car with a driver in it |
| `traffic.hit { v, by, speed }` | something hits a car in traffic; `by` is `'player'` or the id of a vehicle |
| `traffic.arrived { id, v }` | a car on an errand has pulled over |
| `vehicleBump { a, b, speed, x, y }` | any two moving vehicles meet (from the vehicles module) |
| `drive.block { id, x, y, a, posts }` | a roadblock stands; `posts` are places for people behind it, with the direction they look |
| `drive.unblock { id }` | it is given up |
| `drive.wrecked { id, taken }` | a unit is out: wrecked, or taken by the player |
| `chase.start`, `chase.unit`, `chase.search`, `chase.spotted`, `chase.boxed` | on the way |
| `chase.end { id, how }` | `lost`, `caught` or `off` |

## Good to know

- Only what is near the player costs much. In the demo with 32 cars, a whole frame of game code took under 2 ms on average.
- Pursuits are not saved. Start them again after loading, if your game wants that.
- Traffic stays on the ground level.
- `route(x, y, tx, ty)` gives a way along the lanes, for a taxi or a line on the map. `census()` counts what is on the road.
