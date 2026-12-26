# Hacking: cameras, lights, doors and alarms

Devices hang on networks. A network has to be broken into once, then every device on it can be used from a distance: show a camera an old picture, switch off a light, open a roller door, lure a guard away with a speaker, silence the alarm, cut the power. Everything costs charge, which comes back, and adds to a trace. When the trace is full, the player is thrown out and the guards know where to look.

| File | What it holds |
|---|---|
| `types.ts` | The shape of the content, the options and a save, with a comment on every field. Read this first |
| `rules.ts` | The way into a network, charge, traces, what each kind of device can do, and `checkHacks`. No drawing and no engine, runs under node |
| `index.ts` | The devices in the world, what cameras see, the screens |
| `test.ts` | `npm test -- hacking` runs this and the test in the running game |

## Setting it up

```ts
import { hacking } from '../modules/hacking/index';
import { content as nets } from './hacks';
const hacks = hacking(nets);
boot({ mods: [skills, gangs, hacks, atmosphere, soundModule] });
```

A gate with a camera and a light, in `game/hacks.ts`:

```ts
import type { Content } from '../modules/hacking/types';
export const content: Content = {
  nets: [{ id: 'gate', name: 'Gatehouse', level: 1, camp: 'gate' }],
  devices: [
    { id: 'gate.cam', kind: 'camera', net: 'gate', x: 120.5, y: 88.5, a: 1.57 },
    { id: 'gate.lamp', kind: 'lamp', net: 'gate', x: 124.5, y: 88.5 },
    { id: 'gate.door', kind: 'door', net: 'gate', x: 122, y: 90, body: false, edges: [[122, 90, 'n'], [123, 90, 'n']] },
  ],
};
```

`camp` is the id of a group of armed people (`camp()` in `src/humans.ts`). They come when a camera sees the player or a trace is finished. A network without a camp still sends its events, so a game can answer in its own way.

## In play

`T` or a press of the left stick opens the view and stops the world. The nearest device is chosen; the arrows, the stick or the mouse choose another. The player can move the key, it is `hack` in `BINDS`.

- **Reach.** 20 m in plain sight, or 45 m through walls once the player is in the network. An act takes a moment, and leaving the device's reach breaks it off.
- **The way in.** A grid with hidden watchers. Each place tells how many sit next to it, as in a well-known puzzle with mines. There is always a way that meets none. A watcher adds 0.3 to the trace.
- **Trace.** Fades by 0.008 a second. At 1 the network throws the player out for a minute and tells the camp.
- **Power.** Without power (`g.power`, or a camp whose fuse box was cut) the devices are dead, and so are the cameras.

| Kind | What can be done |
|---|---|
| `camera` | Show it an old picture for 25 seconds, mark everybody it sees, switch it off |
| `lamp` | Off and on |
| `door` | Open and close the edges in `edges`. A door the map does not have yet is put in, closed |
| `speaker` | A noise that guards go to look at |
| `bell` | Silence the alarm of the camp for good |
| `power` | The power of the camp |
| `terminal` | Copy its data, once: things, a flag, a text to read |

## A kind of your own

```ts
kinds: { crane: { name: 'Crane', icon: 'pin', acts: [{ id: 'drop', label: 'Drop the load', about: 'Whatever hangs on it falls.', cost: 40, secs: 1, trace: 0.2, can: (_g, _d, s) => !s.done, run: (g, d, s) => { s.done = ['drop']; g.noise(d.x, d.y, 30, 'blast'); } }] } }
```

`s` is the state of that one device and is saved. Devices that come and go, such as parked cars, are returned by `more` in the options. They need a network that is listed in `nets`.

## Options

| Option | What it does |
|---|---|
| `most`, `regen`, `range` | How much charge fits (100), comes back each second (4), and how far the player reaches (20 m). Functions, so a skill or an upgrade can change them |
| `skill` | Takes that many watchers out of every way in |
| `can` | `true`, or what is missing, such as "You need a radio" |
| `minds` | Does this camera mind the player being there. For disguises, or a camp that is friendly now |
| `more` | More devices, asked twice a second |

## For other parts of a game

`hacks.run('gate.door', 'open')` does something at once, without cost or trace. `hacks.reach()` lists what can be reached, `hacks.eye(id)` says how sure a camera is, `hacks.hacks.dev(id)` and `hacks.hacks.net(id)` are the state.

| Event | When |
|---|---|
| `hack` | Something was done: `device`, `kind`, `act`, `net` |
| `hack.in` | The player got into `net` |
| `hack.traced` | A trace was finished: `net`, `x`, `y` |
| `camera.seen` | A camera is sure of the player: `device`, `net`, `x`, `y` |
