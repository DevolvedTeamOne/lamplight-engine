// What rooms look like and which rooms a building has. A game adds its own, or changes one: { ...ROOMS.office, things: '...' }.
/** `things` lists the furniture, most important first. A name puts one against a wall, and:
 *  `shelf*3` up to three · `tv?` half of the time · `+table` free in the room · `#desk` rows that fill the room · `desk&chair` with a seat in front of it */
export interface RoomKind { /** surface, by its name in game/art.ts, and tint (GTINT in src/world.ts) */ floor: string; tint?: number; things: string; /** the lamp on the ceiling */ lamp?: string; /** no windows */ blind?: boolean; /** halls and stairways: doors lead here first */ hub?: boolean }
/** One storey: a list of rooms with the main one first, or homes side by side along a corridor. */
export type Storey = { rooms: string[]; /** a second room open to the main one */ open?: string } | { homes: true };
export interface Program { ground: Storey; /** upper storeys take one of these each */ up?: Storey[]; cellar?: Storey; /** a glass front */ glass?: boolean }

export const ROOMS: Record<string, RoomKind> = {
  hall: { floor: 'planks', tint: 2, things: 'lockers? planter?', lamp: 'ceil', blind: true, hub: true },
  corridor: { floor: 'carpet', tint: 5, things: 'planter?', lamp: 'tubelight', blind: true, hub: true },
  // homes
  living: { floor: 'planks', tint: 1, things: 'sofa tv bookshelf floorlamp armchair? +table bookshelf?' },
  flat: { floor: 'planks', tint: 1, things: 'fridge stove counter sofa tv? +table&chair bookshelf?' },
  studio: { floor: 'planks', tint: 11, things: 'bed fridge stove tv? wardrobe? +table?' },
  kitchen: { floor: 'tile', tint: 16, things: 'fridge stove sink counter*2 +table&chair' },
  bedroom: { floor: 'carpet', tint: 14, things: 'dbed wardrobe nightlamp dresser? bookshelf?' },
  kids: { floor: 'planks', tint: 1, things: 'bed*2 dresser bookshelf? nightlamp?' },
  bath: { floor: 'tile', tint: 17, things: 'toilet basin bath?', lamp: 'tubelight' },
  study: { floor: 'planks', tint: 2, things: 'desk&chair bookshelf*2 armchair? floorlamp?' },
  // work
  office: { floor: 'carpet', tint: 5, things: '#desk&chair lockers vending? planter?', lamp: 'tubelight' },
  meeting: { floor: 'carpet', tint: 14, things: '+table&chair monitors bookshelf? planter?', lamp: 'tubelight' },
  boss: { floor: 'planks', tint: 2, things: 'desk&chair bookshelf*2 sofa? planter?' },
  servers: { floor: 'labtile', tint: 7, things: '#serverrack terminal monitors?', lamp: 'tubelight', blind: true },
  reception: { floor: 'tile', tint: 16, things: 'register sofa*2 planter*2 vending? armchair? +table' },
  wc: { floor: 'tile', tint: 17, things: 'toilet*2 basin', lamp: 'tubelight', blind: true },
  store: { floor: 'concrete', tint: 8, things: 'shelf*2 crate*2 barrel? pallet?', lamp: 'tubelight', blind: true },
  staff: { floor: 'lino', tint: 10, things: 'lockers fridge sofa? +table&chair', lamp: 'tubelight' },
  // trade
  shop: { floor: 'checker', tint: 0, things: 'register #shelf vending? shelf*3', lamp: 'tubelight' },
  diner: { floor: 'checker', tint: 0, things: 'register #booth vending? counter', lamp: 'ceil' },
  bar: { floor: 'planks', tint: 2, things: 'bar*3 +table&chair #booth radio?', lamp: 'ceil' },
  galley: { floor: 'tile', tint: 16, things: 'stove*2 counter*2 sink fridge*2', lamp: 'tubelight', blind: true },
  clinic: { floor: 'tile', tint: 4, things: '#gurney medcab*2 basin desk&chair', lamp: 'tubelight' },
  workshop: { floor: 'concrete', tint: 0, things: 'workbench toolbox*2 #machine barrel*2 shelf?', lamp: 'tubelight' },
  depot: { floor: 'concrete', tint: 0, things: '#crate shelf*3 pallet*2 toolbox?', lamp: 'tubelight' },
  arcade: { floor: 'carpet', tint: 13, things: '#terminal vending*2 register', lamp: 'ceil' },
  cellar: { floor: 'concrete', tint: 8, things: 'crate*3 barrel*2 shelf*2 toolbox? genset?', lamp: 'bulb', blind: true },
};
const OFFICES: Storey[] = [{ rooms: ['office', 'wc', 'servers', 'boss'], open: 'meeting' }, { rooms: ['office', 'store', 'wc', 'staff'] }, { rooms: ['office', 'boss', 'wc', 'meeting'] }], HOMES: Storey = { homes: true }, UNDER: Storey = { rooms: ['cellar', 'store', 'servers'] };
export const PROGRAMS: Record<string, Program> = {
  house: { ground: { rooms: ['living', 'bath', 'bedroom', 'study'], open: 'kitchen' }, up: [{ rooms: ['bedroom', 'bath', 'kids'] }, { rooms: ['kids', 'bath', 'study'] }], cellar: { rooms: ['cellar', 'store'] } },
  flats: { ground: { rooms: ['reception', 'store', 'staff', 'wc'] }, up: [HOMES], cellar: UNDER },
  office: { ground: { rooms: ['reception', 'staff', 'wc', 'servers'], open: 'meeting' }, up: OFFICES, cellar: UNDER, glass: true },
  shop: { ground: { rooms: ['shop', 'store', 'staff', 'wc'] }, up: [HOMES], cellar: UNDER, glass: true },
  food: { ground: { rooms: ['diner', 'galley', 'wc', 'store'] }, up: [HOMES], cellar: UNDER, glass: true },
  drink: { ground: { rooms: ['bar', 'store', 'wc', 'galley'] }, up: [HOMES], cellar: UNDER },
  care: { ground: { rooms: ['reception', 'clinic', 'wc', 'store'], open: 'clinic' }, up: [{ rooms: ['clinic', 'boss', 'store', 'wc'] }], cellar: UNDER },
  work: { ground: { rooms: ['workshop', 'store', 'staff', 'wc'] }, up: OFFICES, cellar: UNDER },
  store: { ground: { rooms: ['depot', 'staff', 'wc', 'store'] }, up: [{ rooms: ['depot', 'store', 'boss'] }], cellar: UNDER },
  fun: { ground: { rooms: ['arcade', 'store', 'wc', 'staff'], open: 'diner' }, up: OFFICES, cellar: UNDER, glass: true },
};
