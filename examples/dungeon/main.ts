// The Bell Below: a small, finished dungeon crawler. README.md beside this file says what is where.
//   node build.cjs examples/dungeon     makes dist/dungeon.html
//   npm run editor -- examples/dungeon  opens its map
import { achievements } from '../../modules/achievements/index';
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { captions } from '../../modules/captions/index';
import { cutscenes } from '../../modules/cutscenes/index';
import { devtools } from '../../modules/devtools/index';
import { life } from '../../modules/editor/life';
import { items } from '../../modules/items/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { story } from '../../modules/story/index';
import { tutorials } from '../../modules/tutorials/index';
import { boot } from '../../src/boot';
import { feats } from './achievements';
import { dungeon } from './dungeon';
import { goods as things } from './goods';
import { lessons } from './lessons';
import { land, map } from './map';
import { scenes as reels } from './scenes';
import { content } from './story';

const tale = story(content), goods = items(things), crypt = dungeon(tale);
/** cutscenes know the conditions and effects of the story */
const scenes = cutscenes(reels, { test: (_g, c) => !!tale.now?.test(c), effect: (_g, src) => tale.now?.fx(src) });
const school = tutorials(lessons), trophies = achievements(feats), written = captions(); mix.onPlay = (name, at) => written.hear(name, at);

boot({
  land, doc: map.doc, sound, skills: web, atmosphere: atmos,
  // life() wakes the foes, animals and notes that were put down in the editor
  mods: [skills, tale, goods, life(() => map.doc), crypt, scenes, school, trophies, written, atmosphere, soundModule, ...(DEV ? [devtools()] : [])],
  prepare: (g) => { g.setStage(1); },
  soundOff: () => mix.ctx?.state !== 'running',
  backdrop: { x: land.start.x, y: land.start.y - 12, hour: 23, fog: 0.5 },
});
Object.assign(window as any, { web, mix, tale, goods, scenes, school, trophies, map });
