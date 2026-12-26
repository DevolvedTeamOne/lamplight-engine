// The entry point: which map, which modules. Everything that happens after this is in src/boot.ts.
import { boot } from '../src/boot';
import { achievements } from '../modules/achievements/index';
import atmosphere, { atmos } from '../modules/atmosphere/index';
import { building } from '../modules/building/index';
import { captions } from '../modules/captions/index';
import { companions } from '../modules/companions/index';
import { creatures } from '../modules/creatures/index';
import { cutscenes } from '../modules/cutscenes/index';
import { director } from '../modules/director/index';
import { devtools } from '../modules/devtools/index';
import { factions } from '../modules/factions/index';
import { hacking } from '../modules/hacking/index';
import { items } from '../modules/items/index';
import { law } from '../modules/law/index';
import { looks } from '../modules/looks/index';
import { reactions } from '../modules/reactions/index';
import { music } from '../modules/music/index';
import { loose } from '../modules/loose/index';
import { routines } from '../modules/routines/index';
import skills, * as web from '../modules/skills/index';
import soundModule, { mix, sound } from '../modules/sound/index';
import { story } from '../modules/story/index';
import { traffic } from '../modules/traffic/index';
import { tutorials } from '../modules/tutorials/index';
import vehicles from '../modules/vehicles/index';
import { nature } from '../modules/nature/index';
import { water } from '../modules/water/index';
import type { Module } from '../src/api';
import { addLang } from '../src/lang';
import languages from '../src/lang/all';
import { hash } from '../src/util';
import { feats } from './achievements';
import { TEX } from '../src/tex';
import { BASES } from './data';
import { content as sides } from './factions';
import { goods as wares } from './goods';
import { drama } from './director';
import { content as rules } from './law';
import { lessons } from './lessons';
import { content as nets } from './hacks';
import words from './lang/all';
import { HOME_AT, SHOP_AT, land } from './map';
import { menus } from '../src/front/index';
import { styles } from '../src/styles/all';
import { score } from './music';
import { gifts, residents } from './people';
import { lines, town } from './residents';
import { building as plans } from './building';
import { mix as onTheRoad, roads } from './roads';
import { scenes as reels } from './scenes';
import { content } from './story';
import street, { cages } from './street';
import { content as wildlife } from './wild';
import { animals } from '../modules/animals/index';
import * as rig from '../src/rig';
import { motion } from '../modules/motion/index';
import { ground } from '../modules/ground/index';
import { squads } from '../modules/squads/index';
import { content as teams } from './squads';
import { powers } from '../modules/powers/index';
import { content as arts } from './powers';
import { CARDS } from './skills';

const tale = story(content);
// cutscenes share the conditions and the effects of the story
const scenes = cutscenes(reels, { test: (_g, c) => !!tale.now?.test(c), effect: (_g, src) => tale.now?.fx(src) });
/** what can be cast: skill cards, and what loot sets off with do: 'call' */
const spells = powers(arts); Object.assign(CARDS, spells.cards);
// people who remember. Conversations go first, and trust is the story's own number, so there is only one
// clothes, crafting, loot and shops. A shopkeeper who likes you is cheaper
const goods = items({ ...wares, acts: { ...wares.acts, ...spells.acts } }, { favor: (_g, who) => friends.people.opinion(who).n + friends.people.trust.get(who) });
const friends = companions({ people: residents, gifts, talk: (g, who) => { if (!tale.now?.ready(who)) return false; tale.now.talk(who); return true; }, line: (g, who) => tale.now?.bark(who) || null, rows: (_g, who) => { const s = goods.shopOf(who); return s ? [{ label: 'Trade', icon: 'coin', note: s.hours && `Open from ${s.hours[0]} to ${s.hours[1]}`, go: () => goods.trade(s.id) }] : []; } });
friends.people.trust = { get: (who) => (tale.now?.get('trust.' + who) || 0) * 10, add: (who, n) => tale.now?.fx(`trust ${who} ${(n / 10).toFixed(3)}`) }; // the story counts from -10 to 10

const written = captions(); mix.onPlay = (name, at) => written.hear(name, at); // sounds as text

/** calm, uneasy, hunted, a fight, and an end to it. And what is on the radio */
const band = music({ sound, ...score });

// everybody else in town: home, work, evenings out
const folk = routines({ town, lines });

// cars on the streets. The driver of a car you take jumps out
const wheels = traffic({ roads, cars: vehicles as any, mix: onTheRoad, driver: (car) => ({ look: town.look((n) => hash(car.seed, n, 3), { age: 40, trade: '' }), say: { text: 'Hey! My car!', t: 3 } }) });

/** bodies, faces, clothes for the weather, dirt, and a screen to make your character */
const wear = looks({ everyone: true, carry: true, menu: 'Your looks' });
/** one pose flows into the next, bodies lean, climb, limp and swing, and show how they feel. Only a picture */
const lively = motion();

/** crates, barrels, chairs and bottles that can be shoved, carried, thrown and smashed */
const things = loose();
/** waves, swimming, and the boats at the jetty */
const lake = water();
/** what is spilled, burns, freezes and is live, and what it does to everybody in it */
const react = reactions();
/** walls, roofs, power and gardens of the player's own */
const base = building(plans);

/** feet, paws and wheels leave their print, and others can follow it */ const earth = ground();
/** plants that bend, turn with the year, fall and grow back */
const green = nature();

// what the player learns by trying, and what they are proud of
const school = tutorials(lessons), trophies = achievements(feats);

// what the modules have to do with each other: taking things from a shop is theft, if somebody sees it
const links: Module = { id: 'links', init(g) { g.bus.on('loot', (e) => { if (e.items?.length && g.world.building(e.spot.x, e.spot.y)?.type === 'shop') friends.deed('stole', { about: 'berta', seenBy: friends.witnesses(e.spot.x, e.spot.y) }); }); } };
// gangs that hold squares in town, fight over them and remember the player
const gangs = factions(sides);
/** armed people who talk, go around, help each other and lose heart */
const crew = squads(teams);
/** cameras, lights and doors to break into */
const hacks = hacking(nets);


// the law. A friend does not call it, and somebody who met you knows your face
const watch = law(rules, {
  tells: (_g, who) => !['warm', 'close'].includes(friends.people.S.people[who] ? friends.people.stance(who) : ''), knows: (_g, who) => !!friends.people.S.people[who]?.met, masked: (l) => l.hat === 'helmet',
  owned: (g, s) => (['shop', 'station'].includes(g.world.building(s.x, s.y)?.type || '') ? 'stole' : null), theirs: (_g, v) => Math.hypot(v.x - HOME_AT.x - 32, v.y - HOME_AT.y - 32) > 40,
  drive: wheels.drive, feels: (_g, id) => gangs.world.S.factions[id]?.like ?? 0, alive: (_g, id) => gangs.world.alive().includes(id),
});

/** herds, packs and hordes with a mind of their own */
const beasts = creatures({ ...wildlife, cages });
/** a coat, an age and habits of its own for every animal */
const fur = animals();

/** what happens next, and when. It works through everybody above */
const chance = director(drama);

addLang(...languages, ...words); // the menus of the engine, then the words of this game
boot({
  land, sound, menus: menus(styles), skills: web, vehicles, atmosphere: atmos,
  mods: [skills, things, vehicles, wear,
    lively,
    street, tale, friends, goods, folk, gangs,
    crew,
    wheels, watch, links, hacks, lake, beasts,
    fur,
    react,
    spells,
    base,
    earth,
    green, scenes, school, trophies, written, chance, atmosphere, soundModule, band, ...(DEV ? [devtools()] : [])], // modules of your own go before atmosphere and sound, which look at what the others did
  prepare: (g) => { g.warnShots = true; g.breaking = {}; // a line before each shot at the player, and a step aside makes it miss. Leave it out and enemies just shoot
    g.patina = {}; // walls, roofs and floors age and get wet: src/patina
    g.hearing = {}; // everybody hears round corners and through open doors, src/earshot.ts
    vehicles.life = {}; // vehicles fold where they are hit, lose parts, get flat tires, and a repair shows
  },
  soundOff: () => mix.ctx?.state !== 'running',
  hush: (on) => { const c = mix.ctx; if (c) (on ? c.suspend() : c.resume()).catch(() => {}); }, // no sound while nobody can see the page
  backdrop: { x: land.start.x + 60, y: land.start.y + 26, hour: 19.1, rain: 0.35 },
});
// handy in the console and used by the tests
Object.assign(window as any, { wear, web, mix, tale, friends, goods, folk, gangs, wheels, watch, hacks, lake, beasts, react, base, things, green, scenes, school, trophies, chance, BASES, MATS: TEX, HOME_AT, SHOP_AT, band });
Object.assign(window as any, { fur, rig });
Object.assign(window as any, { lively });
Object.assign(window as any, { earth });
Object.assign(window as any, { crew });
Object.assign(window as any, { spells });
