// The entry point: which map, which modules. Leave out a module you do not need, or add your own (see "Modules" in the engine's README).
import { boot } from '../src/boot';
import { achievements } from '../modules/achievements/index';
import atmosphere, { atmos } from '../modules/atmosphere/index';
import { building } from '../modules/building/index';
import { captions } from '../modules/captions/index';
import { companions } from '../modules/companions/index';
import { creatures } from '../modules/creatures/index';
import { cutscenes } from '../modules/cutscenes/index';
import { devtools } from '../modules/devtools/index';
import { factions } from '../modules/factions/index';
import { hacking } from '../modules/hacking/index';
import { items } from '../modules/items/index';
import { law } from '../modules/law/index';
import { looks } from '../modules/looks/index';
import { music } from '../modules/music/index';
import { routines } from '../modules/routines/index';
import skills, * as web from '../modules/skills/index';
import soundModule, { mix, sound } from '../modules/sound/index';
import { story } from '../modules/story/index';
import { tutorials } from '../modules/tutorials/index';
import vehicles from '../modules/vehicles/index';
import { nature } from '../modules/nature/index';
import { water } from '../modules/water/index';
import { addLang } from '../src/lang';
import languages from '../src/lang/all';
import { feats } from './achievements';
import { building as plans } from './building';
import { content as sides } from './factions';
import { goods as things } from './goods';
import { content as nets } from './hacks';
import words from './lang/all';
import { content as rules } from './law';
import { lessons } from './lessons';
import { land } from './map';
import { menus } from '../src/front/index';
import { plain } from '../src/styles/plain';
import { gifts, residents } from './people';
import { lines, town } from './residents';
import { scenes as reels } from './scenes';
import { content } from './story';
import { content as wildlife } from './wild';
import { animals } from '../modules/animals/index';
import * as rig from '../src/rig';
import { motion } from '../modules/motion/index';
import { POWERS, powers } from '../modules/powers/index';
import { CARDS } from './skills';

const tale = story(content);
/** what can be cast. Three from the shelf to start with: modules/powers/README.md says how to write your own */
const spells = powers({ powers: { spark: POWERS.spark, dread: POWERS.dread, venom: POWERS.venom } }); Object.assign(CARDS, spells.cards);
const goods = items(things);
const gangs = factions(sides);
/** cameras, lights and doors to break into */
const hacks = hacking(nets);
/** witnesses, officers, fines and arrest */
const watch = law(rules);
/** people who remember. Whoever has something to say in story.ts says that first */
const friends = companions({ people: residents, gifts, talk: (_g, who) => { if (!tale.now?.ready(who)) return false; tale.now.talk(who); return true; }, line: (_g, who) => tale.now?.bark(who) || null });
/** everybody else: homes, jobs and days of their own */
const folk = routines({ town, lines });
/** cutscenes know the conditions and effects of the story */
const scenes = cutscenes(reels, { test: (_g, c) => !!tale.now?.test(c), effect: (_g, src) => tale.now?.fx(src) });
/** bodies, faces, clothes for the weather, dirt, and a screen to make your character */
const wear = looks({ everyone: true, carry: true, menu: 'Your looks' });
/** one pose flows into the next, bodies lean, climb, limp and swing, and show how they feel. Only a picture */
const lively = motion();
/** swimming, waves and boats, wherever the map has water */
const lake = water();
/** herds, packs and hordes with a mind of their own */
const beasts = creatures(wildlife);
/** a coat, an age and habits of its own for every animal */
const fur = animals();
/** walls, roofs, power and gardens of the player's own, with the B key */
const base = building(plans);
/** plants that bend, turn with the year, fall and grow back */
const green = nature();
const school = tutorials(lessons), trophies = achievements(feats);
/** sounds as text, for whoever turns it on in the settings */
const written = captions(); mix.onPlay = (name, at) => written.hear(name, at);
/** calm, uneasy, hunted, a fight, and an end to it. style: 'dusk', 'harbor', 'neon', 'hollow', 'deep' or 'coin'. modules/music/README.md shows how to write your own */
const band = music({ sound, style: 'dusk' });

addLang(...languages, ...words); // the menus of the engine, then the words of your game: game/lang. Only English? Leave this line and its two imports out

boot({
  land, sound, menus: menus([plain]), /* the look of menus and display. src/styles has more, such as neon, haunted and cozy */ skills: web, vehicles, atmosphere: atmos,
  mods: [skills, vehicles, wear,
    lively,
    tale, friends, folk, gangs,
    watch, hacks, lake, beasts,
    fur,
    spells,
    base,
    green, scenes, school, trophies, written, goods, atmosphere, soundModule, band, ...(DEV ? [devtools()] : [])], // modules of your own go before atmosphere and sound, which look at what the others did
  prepare: (g) => { g.setStage(1); // how full the world is, 0 to 4: STAGE_FOES in data.ts. At 0 there are no foes at all
    g.patina = {}; // walls, roofs and floors age and get wet: src/patina
    g.hearing = {}; // everybody hears round corners and through open doors, src/earshot.ts
    // vehicles.life = {}; // vehicles fold where they are hit, lose parts, get flat tires, and a repair shows
  },
  soundOff: () => mix.ctx?.state !== 'running',
  hush: (on) => { const c = mix.ctx; if (c) (on ? c.suspend() : c.resume()).catch(() => {}); }, // no sound while nobody can see the page
  backdrop: { x: land.start.x + 6, y: land.start.y, hour: 19.1 }, // what the title screen looks at
});
// handy in the browser's console and used by the tests
Object.assign(window as any, { wear, web, mix, tale, friends, folk, gangs, watch, hacks, lake, beasts, base, green, scenes, school, trophies, goods, band });
Object.assign(window as any, { fur, rig });
Object.assign(window as any, { lively });
Object.assign(window as any, { spells });
