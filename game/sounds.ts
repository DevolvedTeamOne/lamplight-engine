// What this game sounds like: which sound a weapon, a floor, a place and an hour uses. The player and mixer are in modules/sound.
// Every name here is made in code (modules/sound/src/recipes) until a recording with the same name is packed.
import { COUNTRY, HOUSE, TOWN, type Around, type Living } from '../modules/sound/src/life';

/** a hit and a swing, by weapon base */
export const HIT: Record<string, string> = { bat: 'hit.blunt', axe: 'hit.axe', crowbar: 'hit.pipe', machete: 'hit.blade', sledge: 'hit.hammer', spear: 'hit.spear', fists: 'hit.fists' };
export const SWING: Record<string, string> = { bat: 'swing.bat', axe: 'swing.axe', crowbar: 'swing.pipe', machete: 'swing.blade', sledge: 'swing.heavy', spear: 'swing.spear', fists: 'swing.fists' };
/** ground material to step.<name> */
export const FLOOR: Record<string, string> = { asphalt: 'road', concrete: 'road', sidewalk: 'road', cobble: 'stone', tar: 'road', brick: 'stone', stone: 'stone', plaster: 'road', grass: 'grass', moss: 'grass', needles: 'leaves', leaflitter: 'leaves', leaves: 'leaves', crop: 'brush', plow: 'dirt', dirt: 'dirt', sand: 'sand', ash: 'sand', mud: 'mud', gravel: 'gravel', rubble: 'gravel', char: 'gravel', planks: 'wood', siding: 'wood', bark: 'wood', tile: 'tile', carpet: 'carpet', rug: 'carpet', cloth: 'carpet', metal: 'metal', corrugated: 'metal', chainlink: 'metal', plate: 'metal', steelpanel: 'metal', hazard: 'metal', grating: 'grate', floor: 'wood', logs: 'wood', checker: 'tile', lino: 'tile', labtile: 'tile', hexfloor: 'tile', water: 'water', frost: 'snow', snow: 'snow', ice: 'ice', glass: 'glass' };

/** What the player is standing in, refreshed four times a second. wild is the share of natural ground nearby, all other shares are 0..1 too. */
export interface Place extends Around { region: string; district: string; indoor: boolean; /** Building.type */ type: string; home: boolean; wild: number; water: number; night: number; hour: number; stage: number; power: boolean; rain: number; wind: number; cold: number; fog: number; storm: number; snow: number; ash: number; vehicle: any; /** foes that know about the player, the nearest of them, and all foes within 70 m */ aware: number; near: number; crowd: number }

/** the quiet bed under everything outdoors */
export const outdoorBed = (p: Place) => (p.wild > 0.6 ? 'bed.wild' : 'bed.city');
/** indoors: the building type, the bed, the echo (SPACES in mixer.ts), the level */
export const INDOOR: [RegExp, string, string, number][] = [
  [/garage|warehouse|factory|foundry|hangar/, 'bed.room', 'metal', 1], [/hospital|clinic|shop|store|mall|office|lab|server/, 'bed.room', 'hall', 1], [/church|vault|bunker/, 'bed.room', 'stone', 0.8], [/sewer|tunnel|metro/, 'bed.room', 'cave', 1], [/./, 'bed.room', 'room', 0.7],
];

/** Far-off life: the sound, times a minute here and now, nearest and farthest metres (0, 0 = from nowhere in particular), and whether it is alive. Living things go quiet around fights and crowds. The lists are in modules/sound/src/life.ts: leave one out, or add lines of your own, such as ['bell.church', (p) => (p.hour % 1 < 0.02 ? 3 : 0), 0, 0]. */
export const LIFE: Living[] = [
  ...COUNTRY, ...TOWN, ...HOUSE,
  ['gun.far', (p: Place) => 0.2 * (1 - p.wild) * (0.4 + p.night), 0, 0],
];

/** Which music fits. heat: 0 calm, 1 hunted, 2 fighting, 3 swarmed. '' is silence, and between two calm tracks the engine rests for a while by itself. */
export const music = (heat: number, _p: Place, _g: any) => (heat >= 2 ? 'music.fight' : heat === 1 ? '' : 'music.calm');
export const TITLE_MUSIC = 'music.calm', DOWN_MUSIC = 'music.calm';
/** animals near the player speak now and then: the sound and the average seconds between */
export const ANIMAL_TALK: Record<string, [string, number]> = { deer: ['animal.deer', 40], buck: ['animal.deer', 30], crow: ['animal.crow', 14], owl: ['bird.owl', 24], dog: ['dog.bark', 30] };
