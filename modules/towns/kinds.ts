// Kinds of buildings. A game adds its own with `kinds` in the map's spec, or changes one: { ...KINDS.shop, words: ['Noodles'] }.
import type { Kind } from './types';

const WARM = ['#c9bfa6', '#c2b8a2', '#b9a98a', '#cfc6b2'], COOL = ['#b4bcc8', '#c4c8d0', '#a9b4b8'];
const HOUSE: Kind = { type: 'house', use: 'home', w: [9, 13], d: [8, 11], storeys: [1, 2], floor: 'planks', tint: 1, inCol: WARM, setback: 3, garden: true, things: 'dbed dresser bookshelf fridge stove', out: 'mailbox' };
export const KINDS: Record<string, Kind> = {
  house: HOUSE,
  cottage: { ...HOUSE, w: [7, 10], d: [7, 9], storeys: [1, 1], setback: 2, things: 'bed wardrobe stove', out: '' },
  villa: { ...HOUSE, w: [13, 17], d: [10, 13], storeys: [2, 2], setback: 5, things: 'dbed dresser bookshelf sofa fridge stove', out: 'planter' },
  rowhouse: { ...HOUSE, w: [7, 9], d: [9, 12], storeys: [2, 3], setback: 0, garden: true, things: 'dbed dresser fridge stove', out: '' },
  flats: { type: 'apartment', use: 'home', w: [13, 19], d: [11, 15], storeys: [3, 5], roof: 'flat', floor: 'lino', tint: 10, inCol: WARM, things: 'bed wardrobe bed wardrobe fridge stove', out: 'trashbags' },
  shop: { type: 'shop', use: 'shop', w: [9, 14], d: [9, 13], roof: 'flat', storey: 3.6, floor: 'checker', inCol: WARM, words: ['Goods', 'Supplies', 'Corner Shop', 'Tailoring', 'Books', 'Hardware'], things: 'register shelf shelf', rows: 'shelf' },
  market: { type: 'shop', use: 'shop', w: [18, 24], d: [14, 18], roof: 'flat', storey: 4.4, floor: 'labtile', inCol: COOL, words: ['Foods', 'Market'], lit: true, things: 'register fridge fridge fridge vending', rows: 'shelf' },
  bakery: { type: 'shop', use: 'food', w: [8, 11], d: [8, 11], storeys: [1, 2], floor: 'tile', inCol: WARM, words: ['Bakery', 'Bread'], things: 'stove stove counter counter register' },
  diner: { type: 'diner', use: 'food', w: [11, 16], d: [9, 11], roof: 'flat', storey: 3.4, floor: 'checker', inCol: WARM, words: ['Diner', 'Grill', 'Kitchen'], lit: true, things: 'stove counter counter fridge register', rows: 'booth' },
  bar: { type: 'bar', use: 'drink', w: [9, 13], d: [9, 13], storeys: [1, 2], floor: 'planks', tint: 2, inCol: ['#8a7058'], words: ['Bar', 'Taproom'], lit: true, things: 'bar bar bar stool stool', rows: 'table' },
  inn: { type: 'hotel', use: 'drink', w: [13, 18], d: [10, 14], storeys: [2, 3], floor: 'planks', tint: 2, inCol: WARM, names: ['The Copper Kettle', 'The Last Lantern', 'The Grey Heron', 'The Two Bridges', 'The Sleeping Fox'], things: 'bar bar bookshelf', rows: 'table', out: 'bench' },
  office: { type: 'office', use: 'work', w: [14, 20], d: [12, 16], storeys: [2, 4], roof: 'flat', floor: 'carpet', tint: 5, inCol: COOL, words: ['& Co', 'Partners', 'Insurance'], things: 'lockers terminal bookshelf vending', rows: 'desk', out: 'planter' },
  tower: { type: 'office', use: 'work', w: [16, 22], d: [15, 20], storeys: [5, 8], roof: 'flat', ext: ['steelpanel', 'concrete'], cols: ['#8a94ac', '#7c8496', '#9aa0aa'], own: true, floor: 'labtile', tint: 7, inCol: COOL, words: ['Tower', 'Group', 'Systems'], lit: true, signCols: ['#9af0ff', '#1c2a40'], things: 'serverrack serverrack terminal vending lockers', rows: 'desk', out: 'planter' },
  garage: { type: 'garage', use: 'work', w: [12, 16], d: [11, 14], roof: 'flat', storey: 4, floor: 'concrete', gate: true, setback: 4, inCol: COOL, words: ['Repairs', 'Garage'], things: 'workbench toolbox toolbox barrel', out: 'barrel' },
  warehouse: { type: 'warehouse', use: 'store', w: [18, 28], d: [13, 18], roof: 'flat', storey: 5, ext: ['corrugated', 'block'], cols: ['#7a8494', '#6f8496', '#8a7a68'], own: true, floor: 'concrete', gate: true, setback: 3, inCol: COOL, things: 'crate crate pallet barrel pallet crate', rows: 'crate', out: 'pallet' },
  factory: { type: 'factory', use: 'work', w: [22, 32], d: [16, 22], roof: 'flat', storey: 6.5, ext: ['brick', 'corrugated'], cols: ['#8a5a50', '#7a8494'], own: true, floor: 'concrete', gate: true, setback: 4, inCol: COOL, words: ['Works', 'Foundry', 'Mill'], things: 'machine lockers machine genset', rows: 'machine', out: 'barrel' },
  workshop: { type: 'garage', use: 'work', w: [9, 13], d: [8, 12], floor: 'concrete', inCol: WARM, words: ['Joinery', 'Smithy', 'Workshop'], things: 'workbench toolbox crate barrel', out: 'crate' },
  clinic: { type: 'clinic', use: 'care', w: [14, 19], d: [11, 15], storeys: [1, 2], roof: 'flat', floor: 'tile', tint: 4, inCol: ['#c9d2cc'], words: ['Clinic', 'Surgery'], things: 'medcab basin medcab desk', rows: 'gurney' },
  police: { type: 'police', use: 'order', w: [15, 20], d: [12, 15], storeys: [2, 2], roof: 'flat', floor: 'lino', tint: 8, inCol: COOL, names: ['Police', 'Watch House'], signCols: ['#dfe8f4', '#24406a'], things: 'lockers lockers desk', rows: 'desk' },
  school: { type: 'school', use: 'work', w: [22, 28], d: [13, 17], storeys: [2, 2], roof: 'gable', floor: 'planks', tint: 1, inCol: WARM, words: ['School'], things: 'bookshelf bookshelf lockers', rows: 'desk', out: 'bench' },
  church: { type: 'church', use: 'faith', w: [11, 14], d: [18, 24], storey: 6.5, roof: 'gable', ext: ['stone', 'brick'], cols: ['#a8a69e', '#8c8a90'], roofs: ['#3c4058'], own: true, floor: 'planks', tint: 2, inCol: ['#cfc8b8'], setback: 3, things: 'bookshelf table bookshelf', rows: 'bench' },
  hall: { type: 'townhall', use: 'order', w: [18, 24], d: [13, 17], storeys: [2, 3], floor: 'tile', tint: 16, inCol: WARM, names: ['Town Hall'], things: 'bookshelf desk bookshelf', rows: 'bench', out: 'planter' },
  station: { type: 'station', use: 'work', w: [22, 30], d: [10, 13], storey: 5, floor: 'tile', tint: 7, inCol: WARM, names: ['Station'], things: 'register vending lockers phone', rows: 'bench', out: 'bench' },
  arcade: { type: 'arcade', use: 'fun', w: [11, 16], d: [11, 15], roof: 'flat', storey: 4, floor: 'checker', inCol: ['#5c5474'], names: ['Pixel Palace', 'Arcade', 'Night Games', 'High Score'], lit: true, signCols: ['#ff9ae0', '#2a1c44'], things: 'vending vending terminal terminal', rows: 'terminal' },
  barn: { type: 'barn', use: 'store', w: [12, 16], d: [14, 18], storey: 4.6, roof: 'gable', ext: ['planks'], cols: ['#8a4438', '#7a5a44'], own: true, floor: 'dirt', gate: true, setback: 3, things: 'hay hay hay barrel crate', rows: 'hay' },
  shack: { type: 'cabin', use: 'home', w: [6, 8], d: [6, 8], ext: ['corrugated', 'planks'], own: true, cols: ['#8a6a50', '#6f7a80', '#7a5a48'], floor: 'planks', tint: 2, inCol: ['#a08a6a'], things: 'bed stove crate', out: 'barrel' },
};
/** Family names for signs. A game can replace them: NAMES.splice(0, 99, ...). */
export const NAMES = 'Holt Varga Brandt Osei Marlow Quist Nakano Pell Adair Corso Demir Falk Grieve Ibarra Jansen Keller Lund Moreau Novak Orsini Prior Rask Sato Thorne Ueda Vossen Wilde Zeller Ambrose Birch'.split(' ');
/** Street names, used after the ones a town brings along. */
export const STREETS = 'Linden Mason Copper Harbour Chestnut Tanner Orchard Garden Cooper Abbey Weaver Lantern Willow Granite Meadow Fisher Juniper Potter Saddle Beacon Hazel Miller Anchor Cedar Drover Quarry Rowan Spinner Thistle Walnut Archer Bramble Candle Dyer Elm Ferry Glover Heron Ivy Kestrel'.split(' ');
