// The demo's things: loot tables, recipes, shops and boxes. The fields are explained in modules/items/types.ts. What can be worn is in finds.ts. Replace everything here for a new game.
import type { Content } from '../modules/items/types';
import { finds } from './finds';
import { HOME_AT, SHOP_AT, YARD_AT } from './map';

export const goods: Content = {
  money: 'scrap', room: 16,
  value: { scrap: 1, cloth: 0.8, food: 3, meat: 2, bandage: 4, rounds: 0.5, shells: 1.2, bolts: 1, fuel: 6, battery: 12, repairkit: 16 }, lot: { cloth: 4, rounds: 8, shells: 4, bolts: 4 },
  ...finds,
  tables: {
    ...finds.tables,
    clothes: { rolls: [1, 1], nothing: 60, mercy: 0.12, rows: [{ gear: true, w: 18, luck: 1 }, { item: 'cloth', n: [1, 3], w: 30 }] },
    workshop: { rolls: [1, 1], nothing: 70, mercy: 0.1, rows: [{ gear: 'gloves', w: 6 }, { gear: 'hardhat', w: 5 }, { gear: 'vest', w: 5 }, { recipe: true, w: 8, luck: 1 }] },
    toolchest: { rolls: [2, 3], always: [{ recipe: 'splint', w: 1 }], rows: [{ item: 'scrap', n: [3, 7], w: 10 }, { item: 'battery', w: 3 }, { item: 'cloth', n: [2, 4], w: 6 }, { table: 'clothes', w: 5 }] },
    stockroom: { rolls: [1, 1], nothing: 75, mercy: 0.2, luck: 15, rows: [{ gear: 'boots', w: 5 }, { gear: 'leather', w: 4 }, { gear: true, w: 6, luck: 1 }, { weapon: true, power: true, w: 1, luck: 2 }] },
    prize: { rolls: [1, 2], always: [{ unique: 'foreman', w: 1 }, { gear: true, w: 1 }], rows: [{ weapon: true, w: 4 }, { item: 'scrap', n: [8, 14], w: 6 }, { card: true, w: 4 }, { set: true, w: 4 }] },
  },
  containers: { bedroom: 'clothes', locker: 'clothes', tools: 'workshop' },
  // places worth a trip: better luck in every container there, and finds of their own
  places: { warehouse: { table: 'stockroom', luck: 25 }, fields: { luck: 10 } },
  recipes: [
    { id: 'bandage', name: 'Bandage', needs: { cloth: 4 }, makes: { item: 'bandage' }, mins: 5, note: 'Clean enough.' }, 
    { id: 'splint', name: 'Field dressing kit', needs: { cloth: 6, scrap: 5 }, makes: { item: 'bandage', n: 3 }, secret: true, mins: 15, note: 'Three from half the cloth.' }, { id: 'bolts', name: 'Crossbow bolts', at: 'bench', needs: { scrap: 3 }, makes: { item: 'bolts', n: 4 }, mins: 10 },
    { id: 'kit', name: 'Repair kit', at: 'bench', needs: { battery: 1, scrap: 6 }, makes: { item: 'repairkit' }, mins: 30, note: 'Gets a wreck going again.' }, { id: 'shells', name: 'Reloaded shells', at: 'bench', needs: { scrap: 3, rounds: 4 }, makes: { item: 'shells', n: 3 }, secret: true, mins: 20 },
    { id: 'padding', name: 'Padded vest', at: 'bench', needs: { cloth: 6, scrap: 8 }, makes: { gear: 'vest', luck: 60 }, secret: true, mins: 60, note: 'Better than what you find lying about.' }, { id: 'wraps', name: 'Hand wraps', needs: { cloth: 7 }, makes: { gear: 'wraps' }, mins: 10 },
  ],
  shops: [{ id: 'corner', name: 'Corner shop', who: 'berta', sells: { food: 6, bandage: 4, cloth: 8, rounds: 24, battery: 1 }, buys: ['fuel', 'shells', 'bolts', 'repairkit', 'meat'], gear: { n: 3, luck: 20 }, local: { fuel: 1.4, cloth: 0.8 }, cash: 60, hours: [7, 23] },
    { id: 'repairs', name: 'Repair counter', at: { x: SHOP_AT.x + 38, y: SHOP_AT.y + 39.6 }, sells: { fuel: 4, bolts: 12, shells: 8, battery: 1 }, buys: ['cloth', 'food', 'bandage', 'repairkit'], local: { fuel: 0.9, cloth: 1.7, food: 1.4 }, cash: 45, every: 2 }],
  chests: [{ id: 'garage', name: 'the tool chest', x: HOME_AT.x + 43, y: HOME_AT.y + 24.9, table: 'toolchest' }, { id: 'office', name: 'the foreman’s safe', x: YARD_AT.x + 25, y: YARD_AT.y + 19, table: 'prize' }],
};
