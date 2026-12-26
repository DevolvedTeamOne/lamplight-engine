# Motion: people who move like people

One pose flows into the next instead of jumping. People lean into a turn, climb over a fence hand by hand, bend under a load, limp when they are badly hurt and trip when a foot catches. Coats, hair, packs and slung rifles come after them. From the game camera you can tell who is scared, hurt or suspicious.

It is a picture and nothing else. Where everybody is, how fast they are, where they aim and when a blow lands stay as the game says.

Try it: `npm run build -- examples/people` makes `dist/people.html`: two rows of the same people doing the same thing, before and now.

| File | What it holds |
|---|---|
| `blend.ts` | From the last pose to this one: what is left of the old one fades in .18 seconds, for a blow in .06 |
| `moods.ts` | How somebody feels, read from the game, and what fear, pain, distrust, a load, a bad leg, a trip and a fence do to a body |
| `swing.ts` | What hangs on a body, as pendulums: coat, hair, pack, slung weapon |
| `index.ts` | The links to the engine |
| `test.ts` | `npm test -- motion` |

Gestures are in `src/poses.ts`, shared with cutscenes. The faces are in `src/faces.ts`.

## Setting it up

```ts
import { motion } from '../modules/motion/index';
export const lively = motion();
boot({ mods: [wear, lively, atmosphere, soundModule] });
```

Put it after `modules/looks`. The options menu gets a row "Lively bodies" on the Comfort page: Off, Simple (only smooth movement) and Full. With "Movement and hits" on Plain it is off as well.

| Option | What it does |
|---|---|
| `skip` | `(o) => true` leaves somebody as they were |
| `near`, `reach` | How many bodies around the player get all of it (24), and how far away at most (16 metres). The others only move smoothly |
| `moods`, `limp`, `climb`, `idle`, `cloth`, `hips` | `false` leaves one of them out: feelings, a bad leg, climbing, small habits while they stand, what swings, and hips that turn after the head |
| `moodOf` | A game's own way to tell how somebody feels: `'fear'`, `'pain'`, `'doubt'`, `'joy'`, `null` for nothing special, `undefined` for as usual |

## What people do on their own

| What the game knows | What can be seen |
|---|---|
| They flee, give up or hide | Arms up and a look back while they run. Hands on the head when they cannot |
| They were hit just now | Bent over, hands on the belly |
| Less than 35 percent of their health | Bent over, a limp, a hand on the wound and clenched teeth |
| A guard has heard something | A craned neck, a hand over the eyes, looking to where it was |
| They step over a fence or a low window | Hands on the rail, legs to the side, a landing |
| They are talking | Hands that go along |
| They stand around | Now and then folded arms, hands on the hips, a stretch |

Foes only get the smooth movement, the climbing and what swings. Hands that hold something keep it, and a barrel points where the shot goes.

## From a game or another module

Other modules need no import. They send an event:

```ts
g.bus.emit('gesture', { pid: 'ada', k: 'wave', secs: 2 }); // any name from POSES
g.bus.emit('mood', { pid: 'ada', k: 'joy', secs: 4 });     // null: nothing special
g.bus.emit('stumble', { pid: 'ada' });                     // only a picture, nobody gets slower
```

`pid: 'player'` is the player. The module has the same as functions: `lively.gesture('ada', 'wave')`. They take the person as well as the `pid`.

Something heavy in somebody's arms: `person.pose = { hr, hl }` and `person.load = 1`. A load alone is on their back.

A gesture of your own: `POSES.salute = () => ({ hr: [.2, -.14, 1.68] })`, from `src/poses.ts`. Hands are in metres from the feet: forward, left, up. Cutscenes know it at once.

## Good to know

- Nothing is saved. What a body remembers lives beside the people, not in them.
- Fences are only drawn differently. In the engine people still cross in one step, so for .4 seconds they are drawn a little behind where they are.
- Coats and skirts are cut into pieces on people with a `fig` (see `modules/looks`): one goes with each leg, and a tail flies out behind. That is how `src/figure.ts` draws anybody whose pose has a `sway`, even an empty one; without it they hang as one, as before. Plain people have swinging hair and packs.
