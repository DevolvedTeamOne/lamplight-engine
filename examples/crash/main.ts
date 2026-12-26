// A test ground for vehicles.life: two of the same car take the same blows. The upper one is as it was before, the lower one shows its life.
//   node build.cjs examples/crash     makes dist/crash.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { captions } from '../../modules/captions/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { boot } from '../../src/boot';
import { X0, Y0, land } from './map';
import { ground, plain } from './play';

const written = captions(); mix.onPlay = (name, at) => written.hear(name, at);
boot({
  land, sound, vehicles, atmosphere: atmos, saveKey: 'retro-engine-crash',
  mods: [vehicles, ground, written, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  prepare: () => { vehicles.life = { only: (v) => !plain.has(v.uid) }; }, // in a game this is just: vehicles.life = {}
  backdrop: { x: X0 + 27, y: Y0 + 33, hour: 16, rain: 0, fog: 0.02 },
});
