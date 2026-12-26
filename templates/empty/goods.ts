// Clothes, loot tables, recipes, shops and chests. The fields are explained in modules/items/types.ts.
import type { Content } from '../modules/items/types';

export const goods: Content = {
  money: 'scrap', room: 16,
  value: { scrap: 1, cloth: 0.8, food: 3, meat: 2, bandage: 4, rounds: 0.5, shells: 1.2, bolts: 1, fuel: 6, battery: 12, repairkit: 16 }, lot: { cloth: 4, rounds: 8, shells: 4, bolts: 4 },
  /** add hands, feet or a charm here once there is something to wear on them */ slots: { head: { name: 'Head', icon: 'hat' }, body: { name: 'Body', icon: 'coat' } },
  gear: {
    cap: { name: 'Cap', slot: 'head', w: 10, stats: { unseen: 4 }, look: { hat: 'cap', hatCol: '#7a3040' }, line: 'Keeps the sun out.' },
    vest: { name: 'Work vest', slot: 'body', w: 9, stats: { armor: 5 }, look: { topKind: 'vest', top: '#d9862a' }, line: 'Pockets for everything.' },
  },
  traits: { // a piece can roll up to four of them, so every slot needs at least four that fit
    padded: { name: 'Padded', w: 10, stats: { armor: [2, 5] } }, light: { name: 'Light', w: 8, stats: { speed: [2, 5] } },
    runner: { name: 'of the Runner', behind: true, w: 8, stats: { stam: [8, 18] } }, fox: { name: 'of the Fox', behind: true, w: 6, stats: { dodge: [8, 20] } },
  },
  curses: { heavy: { name: 'Heavy', w: 5, stats: { speed: [-7, -4] } } },
  uniques: {},
  tables: { clothes: { rolls: [1, 1], nothing: 60, rows: [{ gear: true, w: 18 }, { item: 'cloth', n: [1, 3], w: 30 }] } },
  containers: { bedroom: 'clothes' }, drops: {},
  recipes: [{ id: 'bandage', name: 'Bandage', needs: { cloth: 4 }, makes: { item: 'bandage' }, mins: 5, note: 'Clean enough.' }],
  shops: [], chests: [],
};
