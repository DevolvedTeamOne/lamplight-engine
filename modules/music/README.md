# Music that follows the game

Calm while the player wanders, uneasy when something is off, tense when they are hunted, big in a fight, and a real ending when it is over. The music is played live by a small band made in code, so nothing has to be recorded, licensed or downloaded, and every change comes on the beat. A game can write its own tunes in a few lines, bring recordings, or leave it out.

Hear it: `examples/music` is a page with every style, mood, tune, signal and radio. Build it with `node build.cjs examples/music`, then open `dist/music.html`.

| File | What it holds |
|---|---|
| `styles.ts` | Six bands: Dusk, Harbor, Neon, Hollow, Deep, Coin. Who plays, in which mood, in what pattern |
| `tunes.ts` | Ten themes: chords and tunes. Any band plays any theme |
| `stations.ts` | What is on the radio |
| `index.ts` | The conductor. Watches the game and decides what is played |
| `compose.ts` | Makes notes out of a style, a theme and a mood, a bar at a time. No sound in here |
| `player.ts` | Plays the notes on time |
| `radio.ts` | Radios, jukeboxes and car radios as things in the world |
| `room.ts` | Makes room for voices, engines and blasts |
| `test.ts` | `npm test -- music` |

The instruments and drums are in `modules/sound/src/recipes/notes.js`.

## Setting it up

```ts
import { music } from '../modules/music/index';
const band = music({ sound, style: 'dusk' });
boot({ mods: [/* ... */ soundModule, band] });
```

It takes the place of the two looping tracks of the sound module (`music()` in `game/sounds.ts`). Without it, those play as before. The demo's settings are in `game/music.ts`.

## What it does by itself

| Heat | When | What is heard |
|---|---|---|
| 0 calm | Nobody minds the player | A piece of 32 bars that fills up, thins out and ends, then silence for 45 to 110 seconds |
| 1 uneasy | A foe is awake far off, somebody searches, very low health | A low note, a few drops, a heartbeat. After a minute it rests |
| 2 hunted | Foes are after the player, guards search, an animal is angry, police look for them | A pulse and a running line |
| 3 fight | Foes are close, a gunfight, a chase | The whole band |
| 4 swarm | Twelve and more, or a named foe | More drums, brass, voices |

- **Hotter comes on the next beat**, cooler at the end of a line.
- **Endings.** After a fight that was won there is a cadence and a last chord. Getting away ends on an open question. Going down has a slow line of its own.
- **Silence.** The music stops before a horde arrives and comes back with it. Between two calm pieces there is only the world.
- **Signals** for finds, levels, places, dangers and losses use the notes of the chord that sounds at that moment. The list is `STINGS` in `index.ts`.
- **Night, rain and driving** add a layer to calm music. Night, fog and rain also take some treble away.
- **Voices, engines and blasts** go first: the music gives up the middle while somebody speaks, the bass while something heavy runs, and steps back from big noises.
- **Radios.** Every prop called `radio` or `jukebox` can be turned on. Walls muffle it, and it calls foes nearby. N changes the station in a car. A station plays on while nobody listens. While a radio is on, the score keeps quiet.

## Choosing music for places, people and factions

```ts
music({
  sound,
  style: (m) => (m.level < 0 ? 'deep' : m.district === 'harbour' ? 'harbor' : 'dusk'),
  theme: (m, g, heat) => (heat >= 3 && m.side === 'f:dogs' ? 'menace' : m.who === 'tamsin' ? 'home' : ''),
  rest: [60, 180],            // seconds of silence between calm pieces
  stings: { 'boat.sunk': 'grief', bodyFound: null }, // a signal for an event of yours, and one less
  heat: (h, m, g) => (g.flags.party ? 0 : h),        // a last word on how hot it is
  tags: (m, g) => (g.flags.fair ? ['fair'] : []),    // switches on layers with only: 'fair'
});
```

`m` says where the player is: `home`, `indoor`, `wild`, `night`, `rain`, `level`, `district`, `type`, `hour`, `vehicle`, `side` (who fights them), `who` (who they talk to) and more, see `Moment` in `index.ts`.

Other modules need no import. They send an event:

```ts
g.bus.emit('music', { sting: 'wonder' });        // find, rare, level, place, danger, wonder, grief, boss, done
g.bus.emit('music', { heat: 3, secs: 20 });      // at least this hot for a while
g.bus.emit('music', { quiet: 8 });               // silence
g.bus.emit('music', { theme: 'grief', secs: 90 }); // or style: 'neon'. '' lets go again
g.bus.emit('music', { finish: 'won' });          // won, away, rest
g.bus.on('music.end', ({ how }) => { /* won, away or down */ });
```

## A tune of your own

```ts
themes: {
  ferry: {
    key: 'D', scale: 'dorian', beats: 4,
    calm: [{ chords: '1 4 1 5m', tune: "1--23-5-|6-5-4---|5--31-2-|1------." }],
    tense: { chords: '1 1 b2 1' },
    fight: [{ chords: '1 7 4 1', tune: "1'-7-5-4-|7-5-4-2-|4-5-6-1'-|1'------." }],
  },
}
```

- **Chords** are steps of the scale, one for each bar: `1` to `7`, `b2` a half step lower, `5M` made major, `4m` made minor, `1.5` only root and fifth, `4.7` with the seventh, `1.9` with the ninth, `5.4` with the fourth. Lines have 4 or 8 bars.
- **Tunes** have one sign for each eighth: a step of the scale, `'` an octave up, `,` an octave down, `#` and `b`, `-` holds, `.` rests. `|` parts the bars.
- Use the keys D, A or G. The signals of cards, skills and levels in the sound module are made of D and A.
- `npm test -- music` plays it with every style and tells which bars are not full, which notes grate and what nobody can play. For that, put it into `tunes.ts`.

## A style of your own

Copy one in `styles.ts` and change it. A layer is one player: an instrument, what it plays, from which heat to which, how loud, and where it stands.

```ts
{ id: 'run', inst: 'stac', part: { k: 'line', p: '1.1.5.1.8.n.5.1.' }, on: [2, 4], vol: -6, pan: -0.2, room: 0.4, at: [50, 67] }
```

- **Parts** are `chord`, `line`, `arp`, `tune`, `drone`, `beat` and `loop`. Their patterns have one sign for each sixteenth and are explained in `types.ts`.
- **Every instrument is equally loud**, so `vol` in dB says how far back somebody stands.
- `full` from 0 to 3 lets a layer in only when the piece has filled up. `only` ties it to `night`, `rain`, `drive` or a word from `tags`.
- `trim` evens out the loudness for each heat. The styles here measure -29, -31, -27, -24.5 and -23.5 LUFS from calm to swarm.

## Your own recordings

A recording is a layer too. It starts on a bar, runs along with the others and leaves with its heat. Give all recordings of one style the same speed, and name the length in bars.

```ts
styles: { film: { ...STYLES.dusk, bpm: [90, 90, 90, 90, 90], layers: [
  { id: 'wander', part: { k: 'loop', sound: 'music.wander', bars: 16 }, on: [0, 1], vol: -6 },
  { id: 'drums',  part: { k: 'loop', sound: 'music.drums', bars: 8 },  on: [3, 4], vol: -4 },
] } }
```

`sound` is the name of any sound the mixer knows. How recordings get in is in `modules/sound/README.md`. Layers in code and recordings mix freely.

## Radio stations

```ts
stations: [{ id: 'sea', name: 'Sea FM', songs: [{ title: 'Fog Bell', style: 'harbor', theme: 'ferry', bpm: 100, heat: 0, shift: 2 }] }],
radios: 0.3, // so many of the radios on the map are on when nobody has touched them
```

`stations: []` leaves radios silent. Put a radio on the map with `p.prop('radio', x, y)` or `p.prop('jukebox', x, y)`.

## Turning it off

Leave `band` out of `mods`. Players have the music volume in the settings, and at 0 nothing is composed at all.

Nobody has judged this music by ear while it was made. Tuning, loudness, clashing notes and the beat were measured.
