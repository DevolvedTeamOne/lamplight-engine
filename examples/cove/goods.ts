// Clothes, bait, the shop and the box in the boathouse. The fields are explained in modules/items/types.ts.
import type { Content } from '../../modules/items/types';
import { FISH } from './fish';
import { AT } from './map';

export const goods: Content = {
  money: 'coin', room: 8,
  value: { coin: 1, worm: .6, cutbait: 2.5, rod: 8, rod2: 45, rod3: 130, boot: 3, key: 1, bulb: 1, ...Object.fromEntries(Object.entries(FISH).map(([id, f]) => [id, f.value])) }, lot: { worm: 5, cutbait: 2 },
  slots: { head: { name: 'Head', icon: 'hat' }, body: { name: 'Body', icon: 'coat' } },
  gear: {
    knitcap: { name: 'Knitted cap', slot: 'head', w: 10, stats: { bite: 8 }, look: { hat: 'beanie', hatCol: '#c8503a' }, line: 'Warm ears, quiet mind.' },
    sunhat: { name: 'Straw hat', slot: 'head', w: 8, stats: { bite: 12 }, look: { hat: 'brim', hatCol: '#e0c070' }, line: 'The fish cannot see your face.' },
    slicker: { name: 'Oilskin', slot: 'body', w: 8, stats: { line: 12 }, look: { topKind: 'coat', top: '#e0b030', top2: '#2f4858' }, line: 'Smells of every storm it has seen.' },
    jumper: { name: 'Fisher’s jumper', slot: 'body', w: 10, stats: { line: 8 }, look: { topKind: 'jacket', top: '#3f6a8a', top2: '#f0e8d4', cloth: 'knit' }, line: 'Somebody’s grandmother meant this.' },
  },
  traits: { // every slot needs at least four that fit, because the rarest pieces roll four
    patient: { name: 'Patient', w: 10, stats: { bite: [4, 10] } }, sturdy: { name: 'Sturdy', w: 10, stats: { line: [4, 10] } },
    tide: { name: 'of the Tide', behind: true, w: 8, stats: { bite: [5, 12] } }, walks: { name: 'of Long Walks', behind: true, w: 8, stats: { speed: [3, 7] } },
  },
  curses: { damp: { name: 'Damp', w: 5, stats: { speed: [-6, -3] } } },
  tables: { boathouse: { rolls: [0, 0], rows: [], always: [{ item: 'bulb', w: 1 }, { item: 'cutbait', n: [4, 4], w: 1 }] } },
  recipes: [{ id: 'cutbait', name: 'Cut bait', needs: { herring: 1 }, makes: { item: 'cutbait', n: 3 }, mins: 5, note: 'The rare ones come for it.' }],
  shops: [{ id: 'marit', name: 'The Bait Box', who: 'marit', at: { ...AT.counter }, sells: { worm: 40, cutbait: 8, rod2: 1, rod3: 1 }, gear: { n: 3 }, buys: [...Object.keys(FISH).filter((id) => id !== 'moonfin'), 'boot'], cash: 260 }],
  chests: [{ id: 'boathouse', name: 'the sea chest', ...AT.chest, table: 'boathouse', key: 'key' }],
};
