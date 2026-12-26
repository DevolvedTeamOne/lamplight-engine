// Pebble Cove: a small, finished game without fighting. Catch, sell, help three people, light a lighthouse.
//   npm run build -- examples/cove     makes dist/cove.html
// It uses six of the engine's modules and brings one of its own, fishing.ts.
import { achievements } from '../../modules/achievements/index';
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { cutscenes } from '../../modules/cutscenes/index';
import { devtools } from '../../modules/devtools/index';
import { items } from '../../modules/items/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { story } from '../../modules/story/index';
import { tutorials } from '../../modules/tutorials/index';
import { boot } from '../../src/boot';
import { BEASTS } from '../../src/rig';
import { feats } from './achievements';
import fishing from './fishing';
import { goods as things } from './goods';
import { lessons } from './lessons';
import { AT, land } from './map';
import { scenes as reels } from './scenes';
import { content } from './story';

BEASTS.gull = { ...BEASTS.crow, len: .34, ht: .2, w: .15, c: '#f0f0ea' }; // an animal of our own: how it looks. How it lives is in data.ts

const tale = story(content), goods = items(things), school = tutorials(lessons), trophies = achievements(feats);
const scenes = cutscenes(reels, { test: (_g, c) => !!tale.now?.test(c), effect: (_g, src) => tale.now?.fx(src) });

boot({
  land, sound, atmosphere: atmos, peaceful: true, // no skills, no vehicles: what is left out here is not in the game
  mods: [tale, goods, fishing, scenes, school, trophies, atmosphere, soundModule, ...(DEV ? [devtools()] : [])],
  soundOff: () => mix.ctx?.state !== 'running',
  backdrop: { x: AT.pier.x - 1, y: AT.pier.y - 9, hour: 18.6 },
});
Object.assign(window as any, { mix, tale, scenes, school, trophies, goods, fishing, AT });
