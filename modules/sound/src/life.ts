// What lives around the player, ready for a game to take: LIFE in game/sounds.ts is made of these lists, and a game leaves out or adds what it likes.
/** What the scene measures around the player, on top of the Place of game/sounds.ts */
export interface Around { /** 0 the ground, 1 upstairs, -1 a cellar */ level: number; /** under a roof: about how many metres it is to the walls. Outside: to the next house */ size: number; /** share of the horizon that is free of walls, 0..1 */ open: number; /** how wet the ground is, 0..1 */ wet: number }
/** Where and when, as Place in game/sounds.ts has it */
export interface Here extends Partial<Around> { indoor: boolean; type: string; wild: number; water: number; night: number; hour: number; power: boolean; rain: number; wind: number; cold: number; storm: number; snow: number }
/** the sound, times a minute here and now, nearest and farthest metres (0, 0: from nowhere in particular), and whether it is alive */
export type Living = [string, (p: any) => number, number, number, boolean?];

const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** 1 around an hour, 0 when it is more than w hours away. Midnight is no border */
export const around = (h: number, at: number, w: number) => { const d = Math.abs(((h - at + 36) % 24) - 12); return cl(1 - d / w); };
const dry = (p: Here) => cl(1 - p.rain * 1.4) * (1 - 0.6 * cl(p.snow)), day = (p: Here) => (1 - p.night) * dry(p), nite = (p: Here) => p.night * dry(p), out = (p: Here) => (p.indoor ? 0.45 : 1) * ((p.level || 0) < 0 ? 0 : 1), town = (p: Here) => (1 - p.wild) * out(p);
/** how loud the birds are at this hour: most before and after sunrise, a second time towards evening */
export const chorus = (h: number) => Math.max(around(h, 5.8, 2.6), 0.35 * around(h, 9, 5), 0.6 * around(h, 19, 2.4), 0.16 * around(h, 14, 5));
const warm = (p: Here) => cl(1.15 - p.cold), wood = (p: Here) => p.wild * out(p), sing = (p: Here) => day(p) * out(p) * (0.35 + 0.9 * chorus(p.hour)) * (0.4 + 0.6 * warm(p));

/** fields, woods and water */
export const COUNTRY: Living[] = [
  ['bird.robin', (p) => 2.6 * sing(p) * (0.25 + p.wild), 10, 50, true], ['bird.blackbird', (p) => 1.8 * sing(p) * (0.35 + p.wild) * (0.5 + around(p.hour, 19.5, 3)), 14, 60, true], ['bird.wren', (p) => 1.3 * sing(p) * p.wild, 8, 40, true], ['bird.tit', (p) => 1.6 * sing(p) * (0.2 + p.wild), 8, 45, true], ['bird.finch', (p) => 1.3 * sing(p) * p.wild, 10, 45, true],
  ['bird.cuckoo', (p) => 0.35 * sing(p) * p.wild * warm(p), 60, 130, true], ['bird.woodpecker', (p) => 0.5 * day(p) * wood(p), 30, 110, true], ['bird.hawk', (p) => 0.2 * day(p) * wood(p) * around(p.hour, 13, 5), 50, 150, true], ['bird.raven', (p) => 0.55 * day(p) * wood(p), 35, 120, true], ['bird.geese', (p) => 0.1 * dry(p) * out(p) * (0.3 + p.wild) * (around(p.hour, 7, 3) + around(p.hour, 18, 3)), 0, 0, true],
  ['bird.gull', (p) => 2 * day(p) * cl(p.water * 3) * out(p), 25, 90, true], ['bird.duck', (p) => 1.4 * dry(p) * cl(p.water * 5) * out(p) * (1 - 0.7 * p.night), 12, 45, true], ['fish', (p) => 1.6 * cl(p.water * 4) * out(p) * (1 - p.cold), 6, 26, true], ['frog', (p) => 3 * cl(p.water * 4) * out(p) * p.night * warm(p), 6, 30, true],
  ['bird.nightingale', (p) => 1.1 * nite(p) * wood(p) * warm(p), 25, 90, true], ['bird.owl', (p) => 0.9 * nite(p) * out(p) * (0.2 + p.wild), 30, 130, true], ['bird.owl.barn', (p) => 0.22 * nite(p) * out(p), 40, 120, true], ['bat', (p) => 0.8 * nite(p) * out(p) * warm(p), 3, 14, true], ['animal.fox', (p) => 0.25 * nite(p) * wood(p), 50, 160, true], ['animal.howl', (p) => 0.2 * nite(p) * wood(p), 0, 0, true],
  ['animal.squirrel', (p) => 0.6 * day(p) * wood(p), 8, 28, true], ['fly', (p) => 1.1 * day(p) * out(p) * p.wild * warm(p) * around(p.hour, 14, 6), 1, 5, true], ['branch', (p) => (0.25 + 1.6 * cl(p.wind / 2.5)) * wood(p), 6, 35], ['gust', (p) => (3.2 * cl(p.wind / 2 - 0.12) + 2 * cl(p.storm)) * out(p), 0, 0],
];
/** farm animals, for a game with farms */
export const FARM: Living[] = [['bird.rooster', (p) => 1.4 * dry(p) * out(p) * around(p.hour, 5.8, 1.8), 50, 180, true], ['animal.cow', (p) => 0.4 * day(p) * wood(p), 40, 110, true], ['animal.sheep', (p) => 0.5 * day(p) * wood(p), 35, 90, true], ['animal.horse', (p) => 0.15 * day(p) * wood(p), 40, 110, true]];
/** streets with people in them */
export const TOWN: Living[] = [
  ['bird.sparrow', (p) => 2.6 * sing(p) * town(p), 8, 30, true], ['bird.dove', (p) => 1.2 * day(p) * town(p), 12, 45, true], ['animal.crow', (p) => 0.6 * day(p) * out(p), 25, 90, true], ['dog.bark', (p) => 0.6 * town(p) * dry(p), 40, 80, true], ['far.dogs', (p) => 0.3 * p.night * town(p), 0, 0, true], ['animal.cat', (p) => 0.2 * p.night * town(p), 12, 45, true],
  ['far.traffic', (p) => 2.4 * town(p) * (1 - 0.6 * p.night), 0, 0], ['far.siren', (p) => 0.28 * town(p), 0, 0], ['far.helicopter', (p) => 0.12 * town(p), 0, 0], ['far.train', (p) => 0.14 * out(p) * (0.5 + p.night), 0, 0], ['far.plane', (p) => 0.16 * out(p), 0, 0],
];
/** rooms and cellars */
export const HOUSE: Living[] = [
  ['house.creak', (p) => (p.indoor && (p.level || 0) >= 0 ? 0.7 + 2.4 * cl(p.wind / 2.5) + 0.6 * p.night : 0), 2, 9], ['house.pipe', (p) => (p.indoor ? ((p.level || 0) < 0 ? 0.9 : 0.25) : 0), 3, 10],
  ['drop', (p) => ((p.level || 0) < 0 ? 9 : p.indoor && p.rain > 0.5 ? 0.8 : 0), 2, 12], ['animal.rat', (p) => ((p.level || 0) < 0 ? 0.9 : p.indoor ? 0.18 * p.night : 0), 3, 10, true], ['deep.groan', (p) => ((p.level || 0) < 0 ? 0.3 : 0), 0, 0],
];
