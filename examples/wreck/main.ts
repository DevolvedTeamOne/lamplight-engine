// A playground: one street where everything breaks. Walls of wood, brick, concrete, metal and glass, and all it takes to bring them down.
//   node build.cjs examples/wreck     makes dist/wreck.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { captions } from '../../modules/captions/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { boot } from '../../src/boot';
import { land } from './map';
import { playground } from './play';

const written = captions(); mix.onPlay = (name, at) => written.hear(name, at);
boot({
  land, sound, vehicles, atmosphere: atmos, saveKey: 'retro-engine-wreck',
  mods: [vehicles, playground, written, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  prepare: (g) => { g.breaking = {}; }, // this one line is what makes everything break. See docs/breaking.md
  backdrop: { x: land.start.x - 4, y: land.start.y - 5, hour: 13, rain: 0, fog: 0.02 },
});
