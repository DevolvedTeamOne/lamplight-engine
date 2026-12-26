// The demo's neighbours: people who remember what you do and may come along. Replace everything here for a new game.
// What the fields mean is in modules/companions/README.md. Tamsin also has a conversation in story.ts, Tomas only has the lines below.
import type { Resident } from '../modules/companions/index';
import { HOME_AT, SHOP_AT } from './map';

export const residents: Resident[] = [
  {
    id: 'tamsin', name: 'Tamsin', about: 'Repairs bikes. Finds things other people walk past.', circle: 'street', x: HOME_AT.x + 33, y: HOME_AT.y + 47, a: 1.2, weapon: 'crowbar', joinAt: 15,
    perk: { loot: 12, noise: 8 }, work: { scrap: 3 }, ties: { tomas: 1, robin: 1 }, values: { stole: -4, spared: 16 },
    look: { skin: '#d49a72', hair: '#7a5230', hairStyle: 'pony', top: '#3f6a5a', top2: '#d8c9a4', topKind: 'jacket', legs: '#34435a', shoes: '#5a4030', bag: '#6a4a34', rolled: true },
    lines: { neutral: ['Chain is off again. Story of my life.', 'If you find a wrench, it is mine.'], warm: ['Hey, you. Got anything rusty for me?'], close: ['Say the word and I will get my jacket.'], cold: ['I am busy.'], hates: ['Walk on. I know what you did.'] },
  },
  {
    id: 'tomas', name: 'Tomas', about: 'Used to work nights at the depot. Does not scare easily.', circle: 'street', x: HOME_AT.x + 20, y: HOME_AT.y + 48, a: 0.2, weapon: 'bat', power: 1, hp: 130, joinAt: 30,
    perk: { armor: 6, melee: 8 }, work: { food: 1 }, ties: { tamsin: 1 }, values: { cleared: 14, spared: 2 },
    look: { skin: '#8a5638', hair: '#1a1718', hairStyle: 'short', beard: '#1a1718', top: '#6b5a7a', top2: '#2c3038', topKind: 'vest', legs: '#3a3a40', shoes: '#241f24', build: 1.12 },
    lines: { neutral: ['Evening.', 'That yard used to be a decent place to work.'], warm: ['Good to see you in one piece.'], close: ['Where are we going?'], cold: ['Keep your hands where I can see them.'], hates: ['You have some nerve.'] },
  },
  {
    id: 'berta', name: 'Berta', about: 'Runs the corner shop. Counts everything twice.', circle: 'street', x: SHOP_AT.x + 21.2, y: SHOP_AT.y + 50.8, a: Math.PI, // keeps the shop "corner" in goods.ts
    ties: { tamsin: 1 }, values: { stole: -30 },
    look: { skin: '#a8704c', hair: '#3a2430', hairStyle: 'bun', top: '#a8503c', top2: '#efe4cc', topKind: 'apron', legs: '#2c3444', shoes: '#4a3830' },
    lines: { neutral: ['Look around. With your eyes.', 'Everything has a price. Usually on a sticker.'], warm: ['For you, a better price.'], close: ['I kept the good ones back for you.'], cold: ['Pay first.'], hates: ['I count my shelves, you know.'] },
  },
];
/** what they like to be given, and how much trust one brings */
export const gifts = { food: 6, bandage: 8 };
