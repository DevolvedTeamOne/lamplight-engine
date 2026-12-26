// Things and animals. Everything this file does not name comes from the engine's demo: a file of an example takes the place of
// the one in game/ with the same name, and `export *` passes on the rest. What is written here wins.
import { ANIMALS as BEASTS, LOOT as BOXES, type Animal } from '../../game/data';
import { FISH } from './fish';
export * from '../../game/data';

export const ITEM: Record<string, { name: string; icon: string; info: string }> = {
  coin: { name: 'Coins', icon: 'coin', info: 'The village still likes them round' },
  worm: { name: 'Worms', icon: 'worm', info: 'Bait. Every fish knows them' },
  cutbait: { name: 'Cut bait', icon: 'worm', info: 'Better bait. The rare ones come for it' },
  rod: { name: 'Old rod', icon: 'rod', info: 'It creaks, but it holds' },
  rod2: { name: 'Ash rod', icon: 'rod', info: 'The line takes a third more' },
  rod3: { name: 'Keeper’s rod', icon: 'rod', info: 'The line takes almost twice as much' },
  boot: { name: 'Old boot', icon: 'boot', info: 'Left foot. Always the left foot' },
  key: { name: 'Boathouse key', icon: 'lock', info: 'Rusty, with a blue ribbon' },
  bulb: { name: 'Great bulb', icon: 'light', info: 'As big as a pumpkin. Made for a lighthouse' },
  ...Object.fromEntries(Object.entries(FISH).map(([id, f]) => [id, { name: f.name, icon: 'fish', info: f.info }])),
};
/** the best rod somebody has, and how much its line takes */
export const RODS: [string, number][] = [['rod3', 1.8], ['rod2', 1.35], ['rod', 1]];

/** Boxes, cupboards and drawers hold bait and small change here */
export const LOOT: typeof BOXES = Object.fromEntries(Object.keys(BOXES).map((k) => [k, { empty: .35, n: [1, 1], rows: [['worm', 6, 2, 4], ['coin', 4, 1, 3]], card: 0, weapon: 0 }]));

export const ANIMALS: Record<string, Animal> = { ...BEASTS, gull: { hp: 6, walk: .6, run: 7, shy: 4, herd: 4, r: .15, xp: 0, fly: true } };
export const FAUNA: Record<string, [string, number][]> = { default: [['gull', 8], ['deer', 3], ['fox', 2], ['crow', 2]], town: [['gull', 8], ['cat', 5], ['rooster', 2]] };
