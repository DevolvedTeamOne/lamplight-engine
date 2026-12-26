// The smallest game around a map made with modules/towns: walk, drive and fight your way through seven towns.
//   node build.cjs examples/towns     makes dist/towns.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { map } from './map';

// foes only come out from stage 1 on, and how many live where is up to the styles and quarters of the map
const night: Module = { id: 'night', init(g) { if (!g.stage) g.setStage(1); } };
const square = map.site('plaza')!.at;
boot({
  land: map.land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-towns',
  mods: [skills, vehicles, night, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  backdrop: { x: square.x, y: square.y - 14, hour: 20.4, rain: 0.3 },
});
// for the console: map.route([x, y], [x, y]), map.near(x, y, 60)
Object.assign(window as any, { map });
