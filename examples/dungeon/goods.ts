// Clothes, what the chests hold, and what the sexton sells. The fields are explained in modules/items/types.ts.
import type { Content } from '../../modules/items/types';
import { at } from './map';

export const goods: Content = {
  money: 'scrap', room: 12,
  value: { scrap: 1, cloth: 0.8, food: 3, bandage: 4, bolts: 1, ironkey: 5, bonekey: 5 }, lot: { cloth: 4, bolts: 4 },
  slots: { head: { name: 'Head', icon: 'hat' }, body: { name: 'Body', icon: 'coat' }, hands: { name: 'Hands', icon: 'glove' }, charm: { name: 'Neck', icon: 'charm' } },
  gear: {
    hood: { name: 'Pilgrim’s hood', slot: 'head', w: 9, stats: { unseen: 6 }, look: { hat: 'beanie', hatCol: '#4a3e34' }, line: 'It has seen more roads than you.' },
    helm: { name: 'Old helm', slot: 'head', w: 6, stats: { armor: 5 }, look: { hat: 'helmet', hatCol: '#6a6e78' }, line: 'The dent is on the inside.' },
    habit: { name: 'Woollen habit', slot: 'body', w: 9, stats: { armor: 3, hp: 8 }, look: { topKind: 'coat', top: '#5c4636', cloth: undefined }, line: 'Warm, and nobody else is using it.' },
    mail: { name: 'Mail shirt', slot: 'body', w: 5, stats: { armor: 10, speed: -2 }, look: { topKind: 'vest', top: '#7c8290' }, line: 'Every ring closed by hand.' },
    wraps: { name: 'Linen wraps', slot: 'hands', w: 9, stats: { atkSpeed: 5 }, line: 'Three turns around the wrist.' },
    gauntlets: { name: 'Gauntlets', slot: 'hands', w: 6, stats: { armor: 3, heavy: 8 }, line: 'Made for somebody who hit things for a living.' },
    beads: { name: 'Wooden beads', slot: 'charm', w: 8, stats: { cd: 6 }, line: 'Worn smooth on one side.' },
    tooth: { name: 'Saint’s tooth', slot: 'charm', w: 5, stats: { hp: 10 }, line: 'Probably a saint. Certainly a tooth.' },
  },
  traits: { // a piece can roll up to four of them, so every slot needs at least four that fit
    sturdy: { name: 'Sturdy', w: 9, stats: { hp: [6, 16] } }, padded: { name: 'Padded', w: 10, stats: { armor: [2, 5] } }, lucky: { name: 'Lucky', w: 5, stats: { loot: [5, 14] } }, keen: { name: 'Keen', w: 6, stats: { crit: [2, 5] } },
    vigil: { name: 'of the Vigil', behind: true, w: 7, stats: { regen: [0.2, 0.6] } }, choir: { name: 'of the Choir', behind: true, w: 6, stats: { cd: [4, 10] } }, smith: { name: 'of the Smith', behind: true, w: 8, stats: { melee: [5, 12] } }, hunter: { name: 'of the Hunter', behind: true, w: 7, stats: { gun: [5, 12], reload: [4, 10] } }, hearth: { name: 'of the Hearth', behind: true, w: 5, stats: { fireRes: [12, 30], healPow: [6, 14] } },
  },
  curses: { heavy: { name: 'Heavy', w: 5, stats: { speed: [-7, -4] } }, brittle: { name: 'Brittle', w: 5, stats: { hp: [-20, -10] } } },
  uniques: { clapper: { name: 'The First Clapper', base: 'beads', stats: { cd: 10, stagger: 20, melee: 10 }, line: 'The bell was cast without it. Somebody insisted.' } },
  tables: {
    grave: { rolls: [1, 1], nothing: 70, mercy: 0.15, rows: [{ gear: true, w: 18, luck: 1 }, { item: 'cloth', n: [1, 3], w: 14 }] },
    strong: { rolls: [1, 1], nothing: 40, rows: [{ gear: true, w: 12, luck: 1 }, { card: true, w: 6 }] },
    key: { rolls: [1, 1], always: [{ item: 'ironkey', w: 1 }, { gear: true, w: 1 }], rows: [{ item: 'scrap', n: [6, 12], w: 1 }] },
    relics: { rolls: [1, 2], always: [{ card: true, w: 1 }, { weapon: true, w: 1 }], rows: [{ item: 'scrap', n: [8, 14], w: 5 }, { item: 'bandage', n: [1, 2], w: 5 }, { gear: true, w: 4 }] },
    treasure: { rolls: [2, 2], always: [{ unique: 'clapper', w: 1 }, { gear: true, w: 1 }], rows: [{ weapon: true, w: 4 }, { card: true, w: 5 }, { item: 'scrap', n: [12, 20], w: 4 }] },
  },
  containers: { coffin: 'grave' }, drops: { marked: 'grave', grim: 'strong', named: 'strong' },
  recipes: [{ id: 'bandage', name: 'Bandage', needs: { cloth: 4 }, makes: { item: 'bandage' }, mins: 5, note: 'Clean enough.' }, { id: 'bolts', name: 'Bolts from coffin nails', needs: { scrap: 4 }, makes: { item: 'bolts', n: 5 }, mins: 10 }],
  // no `buys: true`: it takes back what it sells, and clothes and weapons, but nobody can sell the only key by mistake
  shops: [{ id: 'sexton', name: 'The sexton’s cart', at: at('cart'), sells: { bandage: 6, bolts: 24, food: 5, cloth: 8 }, gear: { n: 4, luck: 30 }, cash: 80 }],
  chests: [
    { id: 'crypt', name: 'the reliquary', ...at('chest.crypt'), table: 'key' }, { id: 'cells', name: 'the warden’s chest', ...at('chest.cells'), table: 'relics' },
    { id: 'vault', name: 'the founder’s chest', ...at('chest.vault'), table: 'treasure', key: 'bonekey' },
  ],
};
