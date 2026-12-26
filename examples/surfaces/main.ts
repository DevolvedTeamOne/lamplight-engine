// A playground for walls and floors that age and get wet (src/patina): the same houses new, lived in and forgotten.
//   node build.cjs examples/surfaces     makes dist/surfaces.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { boot } from '../../src/boot';
import { land } from './map';
import { ageOf, row, stand } from './row';

boot({
  land, sound, atmosphere: atmos, saveKey: 'retro-engine-surfaces', peaceful: true,
  mods: [row, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  prepare: (g) => { g.patina = { ageOf }; g.flags.noFoes = g.flags.safe = true; }, // `g.patina = {}` is all a game needs. The ages of these houses stand in map.ts, ageOf lets a key change them all
  backdrop: { x: land.start.x - 2, y: land.start.y - 4, hour: 16.8, rain: 0, fog: 0.02 },
});
Object.assign(window as any, { STAND: (i: number) => stand((window as any).g, i) }); // for tests and pictures
