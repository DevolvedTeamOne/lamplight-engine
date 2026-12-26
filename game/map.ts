// The demo map: a small town grid with a home, a shop, a garage and a guarded yard, and open country around it.
// The engine only needs the Land object at the bottom. It asks for one 64 x 64 metre cell at a time and forgets cells that are far away,
// so genCell must give the same answer every time for the same cell: use hash(), never Math.random().
import type { Building, Cell, District, Land } from '../src/api';
import { CELL } from '../src/api';
import { newFloor } from '../src/floors';
import { interiors } from '../modules/interiors/index';
import { T } from '../src/tex';
import { hash } from '../src/util';

const N = 32, C = CELL;
/** edge codes, the ones used here (all of them are in api.ts) */
const WALL = 1, WINDOW = 2, DOOR = 4, CHAIN = 7, RAIL = 9, GARAGE = 11, ARCH = 12, GATE = 14;
const HOME = [15, 15], SHOP = [16, 15], YARD = [16, 14], STATION = [14, 14]; // cells
const districts: District[] = [
  { id: 'old', name: 'Old Quarter', region: 'home', ci: 14, cj: 15, r: 2, landmark: 'home' },
  { id: 'market', name: 'Market Side', region: 'gun', ci: 17, cj: 15, r: 2, landmark: 'yard' },
  { id: 'fields', name: 'The Fields', region: 'wild', ci: 16, cj: 16, r: 16, landmark: 'fields' },
];
const inTown = (ci: number, cj: number) => ci >= 13 && ci <= 18 && cj >= 13 && cj <= 17;
const districtOf = (ci: number, cj: number) => (inTown(ci, cj) ? districts[ci < 16 ? 0 : 1] : districts[2]);

/** Everything a cell is built from. x and y are metres inside the cell. */
class Plan {
  c: Cell;
  constructor(public ci: number, public cj: number, kind: string, ground: number) {
    const n = C * C;
    this.c = { ci, cj, district: districtOf(ci, cj).id, kind, mat: new Uint8Array(n).fill(ground), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
  }
  /** the level that floor, prop, edge and the rest work on: 0 is the ground */ level = 0;
  get at() { const l = this.level; return l ? ((this.c.floors ||= {})[l] ||= newFloor()) : this.c; }
  on(level: number, f: () => void) { this.level = level; f(); this.level = 0; }
  /** from level lv up to the next; up is the way you walk */
  stairs(x: number, y: number, lv: number, up: 'n' | 'e' | 's' | 'w') { (this.c.stairs ||= []).push({ x, y, lv, up }); }
  rnd(k: number) { return hash(this.ci * 131 + k, this.cj * 71, 5); }
  floor(x: number, y: number, w: number, h: number, mat: number) { for (let j = y; j < y + h; j++) this.at.mat.fill(mat, j * C + x, j * C + x + w); }
  prop(k: string, x: number, y: number, rot = 0) { this.at.props.push({ k, x, y, rot }); }
  spot(tag: string, x: number, y: number, data?: any) { this.c.spots.push({ tag, x, y, data }); }
  tree(k: Cell['trees'][number]['k'], x: number, y: number, s = 1) { this.c.trees.push({ k, x, y, s }); }
  paint(x: number, y: number, w: number, h: number, c: string) { this.c.decals.push({ x, y, w, h, c }); }
  /** n is the north side of a tile, w its west side */
  edge(x: number, y: number, side: 'n' | 'w', code: number) { (side === 'n' ? this.at.wn : this.at.ww)[y * C + x] = code; }
  ring(x: number, y: number, w: number, h: number, code: number) { for (let i = x; i < x + w; i++) { this.edge(i, y, 'n', code); this.edge(i, y + h, 'n', code); } for (let j = y; j < y + h; j++) { this.edge(x, j, 'w', code); this.edge(x + w, j, 'w', code); } }
  /** A building with windows, a front door on the south side and one inner wall. floor is the material, tint an index into GTINT in world.ts. */
  building(type: string, name: string, x: number, y: number, w: number, h: number, floor: number, tint: number, look: Partial<Building>, split = 0) {
    const { c, ci, cj } = this, d = districtOf(ci, cj);
    c.buildings.push({ id: (cj * N + ci) * 16 + c.buildings.length + 1, type, name, x: ci * C + x, y: cj * C + y, w, h, H: 2.9, roof: 'gable', ext: 'siding', extCol: '#9aa6a0', roofCol: '#4a4a58', inCol: '#c2b8a2', region: d.region, district: d.id, ...look });
    this.storey(x, y, w, h, floor, tint); this.edge(x + (w >> 1), y + h, 'n', DOOR); if (split) this.wall(x + split, y, h, y + (h >> 1));
  }
  /** an inner wall from north to south with an opening at y = gap */
  wall(x: number, y: number, h: number, gap: number) { for (let j = y; j < y + h; j++) this.edge(x, j, 'w', j === gap ? ARCH : WALL); }
  /** One floor on the level in use, of the building that was added last or of number id, with outer walls and windows. Cellars get no windows. */
  storey(x: number, y: number, w: number, h: number, floor: number, tint: number, id = this.c.buildings.length) {
    const a = this.at; this.floor(x, y, w, h, floor); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { a.fl[j * C + i] = 1 | (tint << 1); a.bid[j * C + i] = id; }
    this.ring(x, y, w, h, WALL); if (this.level < 0) return; for (let i = 1; i < w - 1; i++) { if (i % 4 === 2) this.edge(x + i, y, 'n', WINDOW); if (i % 3 === 1) this.edge(x + i, y + h, 'n', WINDOW); } for (let j = 2; j < h - 1; j += 4) { this.edge(x, y + j, 'w', WINDOW); this.edge(x + w, y + j, 'w', WINDOW); }
  }
}

// ---------- town ----------
/** plans the rooms of ordinary buildings. Offices get their desks on the ground floor here, because that is where the residents of the demo work */
const planner = interiors({ programs: { office: { ground: { rooms: ['office', 'staff', 'wc', 'servers'], open: 'reception' }, up: [{ rooms: ['office', 'boss', 'wc', 'meeting'] }, { rooms: ['office', 'store', 'wc', 'staff'], open: 'meeting' }], cellar: { rooms: ['cellar', 'store'] }, glass: true } } });
function house(p: Plan, x: number, y: number, n: number) {
  const cols = ['#8d9b9a', '#a78c7a', '#7c8ca6', '#b0a48e'], roofs = ['#4a4a5c', '#5a4648', '#3c4c5a'], k = p.rnd(n + 2);
  p.building('house', 'House', x, y, 12, 10, T.planks, 0, { extCol: cols[Math.floor(p.rnd(n) * 4)], roofCol: roofs[Math.floor(p.rnd(n + 1) * 3)] });
  planner.draw(p.c, p.c.buildings[p.c.buildings.length - 1], { use: 'house', facing: 's', storeys: k < 0.6 ? 2 : 1, cellars: k > 0.4 && k < 0.8 ? 1 : 0 });
  p.prop('mailbox', x + 9, y + 11.4); p.tree('bush', x + 1.2, y + 10.8); p.tree('oak', x + 14, y + 11, 1); p.tree('bush', x + 11, y + 10.9, 0.8);
}
/** offices or flats, planned by the module: every one is different, and every room can be entered */
function block(p: Plan, x: number, y: number, n: number, flats = false) {
  if (flats) p.building('apartment', 'Flats', x, y, 20, 14, T.tile, 16, { ext: 'brick', extCol: '#8a6a62', roofCol: '#4a3c40', inCol: '#c9bfa6' }); else p.building('office', 'Office block', x, y, 18, 16, T.labtile, 7, { ext: 'steelpanel', extCol: '#8a94ac', roofCol: '#39404e', inCol: '#b4bcc8', sign: { text: ['NOVA', 'ORBIT', 'DELTA'][Math.floor(p.rnd(n) * 3)], col: '#9af0ff', back: '#1c2a40', lit: true } });
  planner.draw(p.c, p.c.buildings[p.c.buildings.length - 1], { use: flats ? 'flats' : 'office', facing: 's', storeys: 3, cellars: flats ? 1 : 0, deck: true }); p.prop('planter', x + 5, y + (flats ? 15 : 17)); p.prop('planter', x + 13, y + (flats ? 15 : 17));
}
function tower(p: Plan, x: number, y: number, n: number) {
  p.building('office', 'Office block', x, y, 18, 16, T.labtile, 7, { H: 9, roof: 'none', ext: 'steelpanel', extCol: '#8a94ac', roofCol: '#39404e', inCol: '#b4bcc8', sign: { text: ['NOVA', 'ORBIT', 'DELTA'][Math.floor(p.rnd(n) * 3)], col: '#9af0ff', back: '#1c2a40', lit: true } }, 10);
  for (let i = 0; i < 3; i++) { p.prop('desk', x + 2.4 + i * 2.6, y + 3); p.prop('chair', x + 2.4 + i * 2.6, y + 3.9, 2); } p.prop('serverrack', x + 12, y + 0.8); p.prop('serverrack', x + 13, y + 0.8); p.prop('serverrack', x + 14, y + 0.8); p.prop('monitors', x + 16.2, y + 0.9); p.prop('terminal', x + 12, y + 13);
  p.prop('tubelight', x + 5, y + 5); p.prop('tubelight', x + 5, y + 11); p.prop('tubelight', x + 14, y + 7); p.prop('vending', x + 1, y + 14.9, 2); p.prop('lockers', x + 6, y + 0.7); p.prop('planter', x + 6, y + 17); p.prop('planter', x + 12, y + 17); p.prop('neonbar', x + 9.4, y + 16.1);
  // two floors of offices and a roof to stand on
  p.stairs(x + 11, y + 10, 0, 'e'); p.stairs(x + 11, y + 12, 1, 'w'); p.stairs(x + 11, y + 10, 2, 'e');
  for (const l of [1, 2]) p.on(l, () => { p.storey(x, y, 18, 16, l === 1 ? T.carpet : T.labtile, l === 1 ? 5 : 7); p.wall(x + 10, y, 16, y + 11); for (let i = 0; i < 3; i++) for (const j of [3, 7]) { p.prop('desk', x + 2.4 + i * 2.6, y + j); p.prop('chair', x + 2.4 + i * 2.6, y + j + 0.9, 2); } p.prop('sofa', x + 13, y + 1); p.prop('lockers', x + 6, y + 0.7); p.prop('tubelight', x + 5, y + 5); p.prop('tubelight', x + 14, y + 7); });
  p.on(3, () => { p.floor(x, y, 18, 16, T.tar); const a = p.at, id = p.c.buildings.length; for (let j = y; j < y + 16; j++) a.bid.fill(id, j * C + x, j * C + x + 18); p.ring(x, y, 18, 16, RAIL); p.prop('machine', x + 3, y + 3); p.prop('antenna', x + 5, y + 12); p.prop('tubelight', x + 14, y + 8); });
}
function park(p: Plan) {
  p.floor(8, 8, 48, 48, T.grass); p.floor(30, 8, 4, 48, T.gravel); p.floor(8, 30, 48, 4, T.gravel); p.floor(26, 26, 12, 12, T.cobble); p.floor(12, 40, 12, 9, T.water);
  for (let i = 0; i < 22; i++) { const x = 10 + p.rnd(i) * 44, y = 10 + p.rnd(i + 40) * 44; if (Math.abs(x - 32) > 5 && Math.abs(y - 32) > 5 && !(x < 26 && y > 38 && y < 51)) p.tree((['oak', 'birch', 'bush', 'maple', 'cherry', 'willow', 'berry', 'scots'] as const)[i % 8], x, y, 0.9 + p.rnd(i + 80) * 0.3); }
  p.prop('campfire', 32, 32); p.prop('bench', 32, 29); p.prop('bench', 32, 35, 2); p.prop('streetlamp', 28, 24); p.prop('streetlamp', 36, 40, 2);
}
/** the roads and pavements every town cell shares: a street along each side, so neighbours join up */
function streets(p: Plan) {
  p.floor(0, 0, C, C, T.concrete);
  for (const at of [0, 61]) { p.floor(0, at, C, 3, T.asphalt); p.floor(at, 0, 3, C, T.asphalt); } p.floor(3, 3, 58, 2, T.sidewalk); p.floor(3, 59, 58, 2, T.sidewalk); p.floor(3, 3, 2, 58, T.sidewalk); p.floor(59, 3, 2, 58, T.sidewalk);
  for (let i = 6; i < 58; i += 6) { p.paint(i, 0, 2, 0.12, '#c9b36a'); p.paint(0, i, 0.12, 2, '#c9b36a'); }
  for (let i = 0; i < 5; i++) { p.paint(3.3 + i * 0.9, 1, 0.5, 1.9, '#c8ccd4'); }
  for (const x of [12, 34, 52]) { p.prop('streetlamp', x, 58.6); p.prop('streetlamp', x + 6, 4.4, 2); } p.prop('hydrant', 27, 59.4); p.prop('powerbox', 44, 4.2, 2); p.prop('trashbags', 24.5, 58.4);
}
function town(ci: number, cj: number): Cell {
  const p = new Plan(ci, cj, 'town', T.concrete), at = (q: number[]) => ci === q[0] && cj === q[1]; streets(p); p.c.foes = 12;
  if (at(HOME)) {
    p.floor(5, 5, 54, 54, T.grass); p.c.foes = 4;
    p.building('house', 'Your place', 22, 24, 15, 11, T.planks, 1, { H: 6, extCol: '#7f93ae', roofCol: '#3c4658', inCol: '#cfc6b2' }, 9);
    p.prop('bed', 35.6, 25.4); p.prop('wardrobe', 33.6, 24.7); p.prop('stash', 32, 24.6); p.prop('workbench', 24, 24.7); p.prop('sofa', 24.4, 29); p.prop('tv', 24.4, 33.4, 2); p.prop('fridge', 27.6, 24.7); p.prop('counter', 28.9, 24.7); p.prop('stove', 30.2, 24.7); p.prop('ceil', 26.5, 29.5); p.prop('ceil', 34, 29.5); p.prop('mapwall', 34, 24.15); p.prop('radio', 22.8, 31);
    // upstairs with a balcony over the front door, and a cellar
    p.stairs(32, 32, 0, 'e'); p.stairs(32, 34, -1, 'w');
    p.on(1, () => { p.storey(22, 24, 15, 11, T.planks, 2); p.wall(31, 24, 11, 29); p.floor(24, 35, 9, 2, T.planks); for (const j of [35, 36]) p.at.bid.fill(1, j * C + 24, j * C + 33); for (let i = 24; i < 33; i++) p.edge(i, 37, 'n', RAIL); for (const j of [35, 36]) { p.edge(24, j, 'w', RAIL); p.edge(33, j, 'w', RAIL); } p.edge(28, 35, 'n', DOOR); p.prop('dbed', 24, 25.4); p.prop('dresser', 26.4, 25); p.prop('bookshelf', 29, 24.6); p.prop('sofa', 34, 25); p.prop('table', 34, 27.4); p.prop('ceil', 26.5, 29.5); p.prop('ceil', 34, 28.5); p.prop('planter', 25, 36.5); });
    p.on(-1, () => { p.storey(26, 27, 11, 8, T.concrete, 8); p.prop('crate', 27, 28); p.prop('crate', 28.2, 28); p.prop('barrel', 30, 27.8); p.prop('shelf', 33, 28); p.prop('toolbox', 35.6, 27.8); p.prop('bulb', 31, 31); });
    p.building('garage', 'Garage', 40, 24, 9, 9, T.concrete, 0, { H: 3, roof: 'flat', ext: 'brick', extCol: '#8a7a78' }); for (let i = 3; i < 6; i++) p.edge(40 + i, 33, 'n', GARAGE); p.prop('toolbox', 41, 24.8); p.prop('barrel', 48, 24.9); p.prop('tubelight', 44.5, 28);
    p.floor(41, 33, 7, 28, T.asphalt); p.floor(28, 35, 3, 24, T.sidewalk); p.spot('car.wagon', 44.5, 40, { a: Math.PI / 2 }); p.spot('car.bicycle', 38.4, 37); p.prop('campfire', 20, 42); p.prop('bench', 20, 40); p.prop('logs', 17, 42);
    for (const [k, x, y] of [['oak', 12, 14], ['birch', 50, 16], ['pine', 10, 30], ['maple', 14, 50], ['bush', 21, 36], ['bush', 25, 36], ['bush', 34, 36], ['birch', 54, 48]] as const) p.tree(k, x, y); for (let i = 22; i < 38; i++) p.edge(i, 14, 'n', 6);
  } else if (at(SHOP)) {
    p.building('shop', 'Corner shop', 8, 40, 18, 14, T.checker, 0, { H: 3.8, roof: 'flat', ext: 'brick', extCol: '#8a5a58', sign: { text: 'OPEN LATE', col: '#ff9ac0', back: '#2a1c34', lit: true } });
    for (let i = 0; i < 4; i++) { p.prop('shelf', 11 + i * 2.4, 44); p.prop('shelf', 11 + i * 2.4, 47.5); } p.prop('register', 22.5, 50.8, 3); p.prop('vending', 9, 40.8); p.prop('tubelight', 13, 46); p.prop('tubelight', 21, 46); p.prop('neonbar', 13, 54.1); p.prop('jukebox', 24.6, 40.6); p.prop('adsign', 29, 57);
    p.building('garage', 'Repair garage', 34, 38, 16, 15, T.concrete, 0, { H: 4, roof: 'flat', ext: 'corrugated', extCol: '#6f8496', sign: { text: 'REPAIRS', col: '#ffd890', back: '#2a2c34', lit: true } }); for (let i = 3; i < 7; i++) p.edge(34 + i, 53, 'n', GARAGE); p.prop('workbench', 36, 38.7); p.prop('machine', 47, 39.4); p.prop('toolbox', 38, 38.7); p.prop('tubelight', 42, 45); p.spot('mechanic', 42, 45);
    // the two cellars are joined by a passage under the yard
    p.stairs(20, 41, -1, 'e'); p.stairs(40, 47, -1, 'w'); p.on(-1, () => { p.storey(8, 40, 18, 14, T.concrete, 8, 1); p.storey(34, 38, 16, 15, T.concrete, 9); p.floor(26, 46, 8, 2, T.cobble); for (let i = 26; i < 34; i++) { p.at.fl[46 * C + i] = p.at.fl[47 * C + i] = 1 | (8 << 1); p.edge(i, 46, 'n', WALL); p.edge(i, 48, 'n', WALL); } for (const j of [46, 47]) { p.edge(26, j, 'w', ARCH); p.edge(34, j, 'w', ARCH); } p.floor(9, 49, 5, 4, T.water);
      for (const q of [10, 12, 14]) p.prop('shelf', q, 42); p.prop('crate', 16, 52); p.prop('barrel', 24, 44); p.prop('bulb', 17, 46); p.prop('bulb', 30, 46.7); p.prop('machine', 47, 40); p.prop('genset', 44, 50); p.prop('tubelight', 42, 43); p.prop('milcrate', 36, 40); p.at.foes = 6; });
    p.floor(33, 53, 18, 6, T.asphalt); p.spot('car.dirtbike', 52, 56); p.spot('car.pickup', 30, 48, { a: Math.PI / 2 }); tower(p, 10, 12, 1); p.prop('dumpster', 31, 20, 1); p.prop('pallet', 33, 30); p.prop('spool', 36, 31); p.prop('kiosk', 40, 14); p.prop('barrier', 46, 26); p.prop('barrier', 48, 26);
  } else if (at(YARD)) {
    p.c.foes = 0; p.floor(14, 14, 36, 34, T.gravel); p.ring(14, 14, 36, 34, CHAIN); p.edge(31, 48, 'n', GATE); p.edge(32, 48, 'n', GATE); p.edge(18, 14, 'n', GATE);
    p.building('warehouse', 'Depot', 18, 18, 16, 10, T.concrete, 0, { H: 4.6, roof: 'flat', ext: 'corrugated', extCol: '#7a8494', roofCol: '#3a414e' }); p.edge(34, 22, 'w', GARAGE); p.edge(34, 23, 'w', GARAGE); p.prop('crate', 20, 19.4); p.prop('milcrate', 22, 19.2); p.prop('pallet', 31, 20); p.prop('locker', 24, 18.7); p.prop('table', 27, 23); p.prop('tubelight', 26, 23);
    p.prop('floodlight', 16, 46, 1); p.prop('floodlight', 48, 46, 1); p.prop('firebarrel', 40, 38); p.prop('alarmbell', 36, 29); p.prop('genset', 46, 18); p.prop('sandbags', 29, 46); p.prop('sandbags', 35, 46); p.prop('tent', 44, 28); p.prop('barrel', 47, 20); p.prop('barrel', 47.8, 20.6); p.prop('antenna', 38, 18);
    p.spot('yard', 32, 32); p.spot('car.muscle', 41, 21);
  } else if (at(STATION)) {
    p.c.foes = 3; p.floor(5, 5, 54, 54, T.grass); p.floor(18, 38, 24, 21, T.sidewalk); p.floor(43, 38, 12, 21, T.asphalt);
    p.building('station', 'Police station', 20, 22, 20, 14, T.checker, 0, { H: 4, roof: 'flat', ext: 'brick', extCol: '#6f7f9a', roofCol: '#39404e', inCol: '#b4bcc8', sign: { text: 'CONSTABLES', col: '#a8c8ff', back: '#1c2a48', lit: true } }, 13);
    for (const x of [28.4, 29.4, 30.4]) p.prop('bar', x, 30.6); p.prop('monitors', 27, 22.8); for (const x of [23, 25.6]) { p.prop('desk', x, 25.2); p.prop('chair', x, 26.1, 2); } p.prop('bookshelf', 21, 22.6); p.prop('bench', 22, 35.2, 2); p.prop('bench', 26, 35.2, 2); p.prop('vending', 21, 31, 1); p.prop('planter', 32, 35);
    p.prop('lockers', 36.4, 22.8); p.prop('table', 38, 26.4); p.prop('ceil', 24, 27); p.prop('ceil', 29.5, 32); p.prop('tubelight', 36.5, 26); p.prop('tubelight', 36.5, 32); p.ring(35, 31, 5, 5, CHAIN); for (let j = 31; j < 36; j++) p.edge(40, j, 'w', WALL); for (let i = 35; i < 40; i++) p.edge(i, 36, 'n', WALL); p.edge(35, 33, 'w', GATE); p.prop('bench', 38, 32); // the cell
    p.prop('flagpole', 26, 39); p.prop('streetlamp', 34, 40); p.prop('planter', 24, 37); p.prop('planter', 36, 37); p.prop('barrier', 45, 39); p.prop('barrier', 47, 39); p.prop('phone', 40, 57); p.spot('car.cruiser', 48, 47, { a: Math.PI / 2 }); p.tree('oak', 11, 13); p.tree('birch', 50, 14); p.tree('oak', 12, 50); p.tree('bush', 21, 37); p.tree('bush', 39, 37);
  } else { const k = Math.floor(p.rnd(99) * 3); if (k === 0) { p.floor(5, 5, 54, 54, T.grass); house(p, 9, 10, 1); house(p, 36, 12, 5); house(p, 12, 40, 9); house(p, 38, 41, 13); } else if (k === 1) { block(p, 8, 10, 2); block(p, 36, 12, 4); block(p, 20, 38, 6, true); p.prop('dumpster', 30, 14, 1); p.prop('adsign', 45, 56); p.spot('car.cruiser', 52, 40); } else park(p); }
  return p.c;
}

// ---------- country ----------
/** a lake south of the town: the middle, and half its size. Below 1 is water, a little more is the bank */
export const LAKE = { x: 928, y: 1236, rx: 92, ry: 62 };
const lakeAt = (x: number, y: number) => { const a = (x - LAKE.x) / LAKE.rx, b = (y - LAKE.y) / LAKE.ry, t = Math.atan2(b, a); return Math.hypot(a, b) + Math.sin(t * 3 + 1) * 0.07 + Math.sin(t * 7) * 0.035; };
/** the jetty, in world metres */ const JETTY = { x: 942, y: 1164, l: 30 };
function lake(p: Plan) {
  const X = p.ci * C, Y = p.cj * C; let any = false; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const k = lakeAt(X + i + 0.5, Y + j + 0.5); if (k < 1.07) { p.floor(i, j, 1, 1, k < 1 ? T.water : T.mud); any = true; } } if (!any) return;
  p.c.foes = 2; p.c.trees = p.c.trees.filter((q) => lakeAt(X + q.x, Y + q.y) > 1.1 && !(Math.abs(X + q.x - JETTY.x) < 7 && Y + q.y < JETTY.y + JETTY.l));
  for (let i = 0; i < 90; i++) { const a = p.rnd(i + 500) * Math.PI * 2, x = LAKE.x + Math.cos(a) * LAKE.rx * 1.02 - X, y = LAKE.y + Math.sin(a) * LAKE.ry * 1.02 - Y; if (x > 1 && y > 1 && x < 63 && y < 63 && Math.abs(lakeAt(X + x, Y + y) - 1.03) < 0.05 && Math.abs(X + x - JETTY.x) > 6) p.tree('reed', x, y, 0.9 + p.rnd(i + 600) * 0.4); }
  const x = JETTY.x - X, y = JETTY.y - Y; if (x < 0 || x >= C || y < 0 || y >= C) return; p.floor(x - 1, 0, 3, y, T.gravel); p.floor(x - 1, y, 3, JETTY.l, T.planks); p.floor(x - 4, y + JETTY.l, 9, 3, T.planks);
  p.prop('streetlamp', x - 2, y - 3); p.prop('bench', x + 4, y - 2.4); p.prop('crate', x - 3.3, y + JETTY.l + 0.8); p.prop('barrel', x + 4.3, y + JETTY.l + 0.7);
  p.spot('boat.motorboat', x + 7, y + JETTY.l + 1.6, { a: Math.PI / 2 }); p.spot('boat.launch', x + 0.5, y + JETTY.l + 5.2, { a: 0 }); p.spot('boat.rowboat', x - 2.6, y + 22, { a: Math.PI / 2 });
}
function country(ci: number, cj: number): Cell {
  const p = new Plan(ci, cj, 'fields', T.grass), road = cj === 15, side = ci === 16; p.c.foes = 5;
  if (road) { p.floor(0, 28, C, 7, T.asphalt); for (let i = 2; i < C; i += 6) p.paint(i, 31.4, 2.4, 0.14, '#c9b36a'); p.prop('utility', 20, 25); p.prop('utility', 52, 25); } if (side) p.floor(29, 0, 5, C, T.dirt);
  for (const [i, j, x, y, w, h] of [[1, 0, 61, 0, 3, C], [-1, 0, 0, 0, 3, C], [0, 1, 0, 61, C, 3], [0, -1, 0, 0, C, 3], [1, 1, 61, 61, 3, 3], [-1, 1, 0, 61, 3, 3], [1, -1, 61, 0, 3, 3], [-1, -1, 0, 0, 3, 3]]) if (inTown(ci + i, cj + j)) p.floor(x, y, w, h, T.asphalt); // the outer half of the streets around the town
  const field = !road && !side && p.rnd(1) < 0.35 && !(ci >= 13 && ci <= 15 && cj >= 18 && cj <= 20); if (field) { p.floor(6, 6, 52, 52, T.crop); for (let i = 0; i < 150; i++) p.tree('corn', 7 + (i % 15) * 3.4, 8 + Math.floor(i / 15) * 5 + p.rnd(i + 9)); }
  else for (let i = 0; i < 46; i++) { const x = p.rnd(i + 200) * C, y = p.rnd(i + 300) * C; if ((inTown(ci + 1, cj) && x > 58) || (inTown(ci - 1, cj) && x < 5) || (inTown(ci, cj + 1) && y > 58) || (inTown(ci, cj - 1) && y < 5) || (road && y > 25 && y < 38) || (side && x > 26 && x < 37)) continue; p.tree((['fir', 'oak', 'pine', 'bush', 'birch', 'dead', 'fir', 'maple', 'scots', 'berry', 'birch', 'sapling'] as const)[i % 12], x, y, 0.85 + p.rnd(i + 400) * 0.4); }
  lake(p); return p.c;
}

// ---------- what the engine asks for ----------
const world = (cell: number[], x: number, y: number) => ({ x: cell[0] * C + x, y: cell[1] * C + y });
const COLORS: Record<string, string> = { road: '#5a6272', town: '#c6cbd0', fields: '#a9b98a', edge: '#8fa070', building: '#6f7788', yard: '#c23240', water: '#5f93a8' };
/** cells already asked for by the map screen */
const seen = new Map<string, Cell>();
export const land: Land = {
  N, districts,
  genCell: (ci, cj) => (inTown(ci, cj) ? town(ci, cj) : country(ci, cj)),
  districtAt: (x, y) => { const ci = Math.floor(x / C), cj = Math.floor(y / C); return ci < 0 || cj < 0 || ci >= N || cj >= N ? null : districtOf(ci, cj); },
  landmarks: [{ tag: 'home', name: 'Your place', ...world(HOME, 29, 30), district: 'old' }, { tag: 'shop', name: 'Corner shop', ...world(SHOP, 17, 56), district: 'market' }, { tag: 'lake', name: 'The lake', x: JETTY.x, y: JETTY.y - 4, district: 'fields' }, { tag: 'yard', name: 'The yard', ...world(YARD, 32, 32), district: 'market' }, { tag: 'station', name: 'Police station', ...world(STATION, 30, 38), district: 'old' }],
  start: world(HOME, 29.5, 38), home: world(HOME, 29.5, 30),
  paintMap(g, x0, y0, x1, y1, w, h) {
    const k = w / (x1 - x0), X = (x: number) => Math.round((x - x0) * k), Y = (y: number) => Math.round((y - y0) * (h / (y1 - y0))), box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(X(x), Y(y), Math.max(1, X(x + a) - X(x)), Math.max(1, Y(y + b) - Y(y))); };
    for (let cj = Math.max(0, Math.floor(y0 / C)); cj < Math.min(N, y1 / C); cj++) for (let ci = Math.max(0, Math.floor(x0 / C)); ci < Math.min(N, x1 / C); ci++) {
      const x = ci * C, y = cj * C, t = inTown(ci, cj); box(x, y, C, C, t ? COLORS.town : (ci + cj) & 1 ? COLORS.fields : COLORS.edge); if (!t) { if (cj === 15) box(x, y + 28, C, 7, COLORS.road); if (ci === 16) box(x + 29, y, 5, C, '#9a8462'); continue; }
      const q = ci + ',' + cj; let cell = seen.get(q); if (!cell) seen.set(q, (cell = land.genCell(ci, cj))); for (const at of [0, 61]) { box(x + at, y, 3, C, COLORS.road); box(x, y + at, C, 3, COLORS.road); } for (const b of cell.buildings) box(b.x, b.y, b.w, b.h, COLORS.building); if (ci === YARD[0] && cj === YARD[1]) { box(x + 14, y + 14, 36, 1, COLORS.yard); box(x + 14, y + 47, 36, 1, COLORS.yard); box(x + 14, y + 14, 1, 34, COLORS.yard); box(x + 49, y + 14, 1, 34, COLORS.yard); }
    }
g.fillStyle = COLORS.water; g.beginPath(); for (let i = 0; i <= 48; i++) { const t = (i / 48) * Math.PI * 2, q = 1 - Math.sin(t * 3 + 1) * 0.07 - Math.sin(t * 7) * 0.035; g.lineTo(X(LAKE.x + Math.cos(t) * q * LAKE.rx), Y(LAKE.y + Math.sin(t) * q * LAKE.ry)); } g.fill(); box(JETTY.x - 1, JETTY.y, 3, JETTY.l, '#8a6642');
  },
};
/** squares in town that somebody can hold, see factions.ts */
const SQUARES: [number, number, string][] = [[13, 13, 'North Gate'], [15, 13, 'Elm Court'], [18, 13, 'Signal Square'], [13, 15, 'West Green'], [18, 15, 'Market Corner'], [14, 17, 'Mill Row'], [16, 17, 'South Common'], [18, 17, 'Tanner Yard'], [13, 17, 'Low Bridge'], [17, 13, 'Orbit Plaza']];
export const squares = SQUARES.map(([ci, cj, name]) => ({ id: `${ci}.${cj}`, name, ...world([ci, cj], 32, 32), kind: ['houses', 'offices', 'park'][Math.floor(hash(ci * 131 + 99, cj * 71, 5) * 3)] }));
export const YARD_AT = world(YARD, 0, 0), HOME_AT = world(HOME, 0, 0), /** behind the front desk */ STATION_AT = world(STATION, 29.4, 29.4), SHOP_AT = world(SHOP, 0, 0);
