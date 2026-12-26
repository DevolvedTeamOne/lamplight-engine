// How the animals live and how clever the foes are. modules/creatures/README.md explains every word. What an animal is made of (speed, health, bite) is in ANIMALS in data.ts, what lives where in FAUNA.
import type { Content } from '../modules/creatures/types';

export const content: Content = {
  animals: {
    deer: { ears: 25, bolt: 12, herd: [3, 7], home: 1, awake: 'day', range: 45 }, buck: { ears: 24, bolt: 10, home: .8, awake: 'dusk', stand: 3 },
    wolf: { ears: 24, bolt: 0, herd: [3, 5], home: .8, awake: 'dusk', range: 60, style: 'pack', tracks: true, brave: .6, hungry: 10, carrion: true, hunts: { deer: 1.4, buck: .8, goat: 1.3, raccoon: .5, fox: .5, coyote: .6, player: .8, people: .3, foes: .4 } },
    bear: { ears: 18, bolt: 0, home: .6, awake: 'day', range: 35, style: 'charge', brave: .9, carrion: true, hunts: { player: .5, people: .4, foes: .8 } },
    coyote: { ears: 24, bolt: 8, herd: [1, 3], home: .8, awake: 'night', style: 'lone', carrion: true, hunts: { rat: 1, cat: .7, rooster: 1.2 } }, fox: { ears: 22, bolt: 9, home: .8, awake: 'dusk', style: 'lone', carrion: true, hunts: { rat: 1, rooster: 1.4 } },
    raccoon: { ears: 15, bolt: 5, home: .6, awake: 'night', carrion: true, range: 30 }, dog: { ears: 18, bolt: 4, awake: 'any', herd: [1, 3] }, cat: { ears: 14, bolt: 4, awake: 'any', style: 'lone', hunts: { rat: 1.4, crow: .5 }, range: 20 }, rat: { ears: 9, bolt: 4, herd: [2, 6], awake: 'night', carrion: true, range: 14 },
    horse: { ears: 22, bolt: 8, herd: [2, 5], awake: 'day', range: 40, tramples: 26 }, cow: { ears: 14, bolt: 4, herd: [3, 7], awake: 'day', range: 30, stand: 2, tramples: 32 }, goat: { ears: 18, bolt: 5, herd: [3, 6], awake: 'day', range: 30, stand: 1.6 }, rooster: { ears: 10, bolt: 3, herd: [2, 5], awake: 'day', range: 12 },
    crow: { ears: 16, bolt: 6, herd: [3, 7], awake: 'day', carrion: true, range: 50 },
  },
  foes: { all: { follows: true, joins: .75, spreads: true, remembers: 25, eats: 8 }, quick: { flanks: .8, remembers: 50 }, silent: { flanks: 1, remembers: 60 }, caller: { calls: 26, retreats: .35 }, marked: { flanks: .3 }, grim: { flanks: .4, retreats: .3, calls: 20, remembers: 60 }, heavy: { joins: 1 } },
  bait: { item: 'meat', calls: ['wolf', 'bear'] },
};
