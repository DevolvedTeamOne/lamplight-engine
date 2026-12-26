// The clothes and powers of the demo, and five chests that are full again every time.
import type { Content } from '../../modules/items/types';
import { finds } from '../../game/finds';
import { YARD } from './map';

const box = (id: string, name: string, n: number, rarity: string) => ({ id, name, rarity, x: YARD.x + 5 + n * 3.4, y: YARD.y + 1.2, table: id, again: 0 });
export const goods: Content = {
  ...finds, money: 'scrap', value: { scrap: 1, cloth: 0.8, bandage: 4, battery: 12 }, room: 60, shops: [], places: {}, containers: {},
  recipes: [{ id: 'bandage', name: 'Bandage', needs: { cloth: 4 }, makes: { item: 'bandage' }, mins: 5, note: 'Clean enough.' }, { id: 'wraps', name: 'Hand wraps', needs: { cloth: 7 }, makes: { gear: 'wraps' }, mins: 10 }],
  tables: {
    ...finds.tables,
    plain: { rolls: [2, 3], rows: [{ gear: true, w: 10 }, { item: 'scrap', n: [3, 8], w: 3 }] }, good: { rolls: [3, 3], luck: 90, rows: [{ gear: true, w: 1 }] }, golden: { rolls: [2, 2], always: [{ gear: true, rarity: 'cursed', w: 1 }], rows: [{ gear: true, rarity: 'gold', w: 1 }] },
    armory: { rolls: [1, 1], rows: [{ weapon: true, power: true, w: 1 }] }, wonder: { rolls: [1, 1], always: [{ unique: true, w: 1 }], rows: [{ gear: true, rarity: 'gold', w: 1 }, { gear: true, rarity: 'silver', w: 2 }] },
  },
  chests: [box('plain', 'the plain chest', 0, 'bronze'), box('good', 'the lucky chest', 1, 'silver'), box('golden', 'the golden chest', 2, 'gold'), box('armory', 'the weapon chest', 3, 'steel'), box('wonder', 'the chest of wonders', 4, 'holo')],
};
