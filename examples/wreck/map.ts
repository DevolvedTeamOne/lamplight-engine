// One street with a building of every material, made to be wrecked. Everything is placed in metres from the west end of the street.
import type { Building, Cell, District, Land } from '../../src/api';
import { CELL as C } from '../../src/api';
import { interiors } from '../../modules/interiors/index';
import { def } from '../../src/props';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map in cells, and the corner that every number below counts from */
const N = 16, X0 = 7 * C, Y0 = 8 * C;
const WALL = 1, WINDOW = 2, FENCE = 6, CHAIN = 7, HEDGE = 10, HIGH = 13, GATE = 14;

// modules/atmosphere/hazards.ts knows by name what explodes. Barrels and fuel pumps come with the engine, these two are ours
def('tank', .45, .45, 1.7, '0 0 .12 .8 .56 1.3 #d8d4c6 metal, 0 0 .12 .56 .8 1.3 #d8d4c6 metal, 0 0 1.42 .5 .5 .14 #d8d4c6 metal, 0 0 1.56 .2 .2 .14 #b03a30 metal, 0 .405 .6 .4 .01 .4 #e0b23a hazard, -.28 -.28 0 .1 .1 .14 #2c3038, .28 -.28 0 .1 .1 .14 #2c3038, -.28 .28 0 .1 .1 .14 #2c3038, .28 .28 0 .1 .1 .14 #2c3038');
def('grill', .4, .3, 1, '0 0 .62 .76 .5 .3 #9c3a31 metal, 0 0 .92 .6 .4 .06 #2c3038 metal, 0 .27 .84 .4 .04 .04 #8d949b metal, -.3 0 0 .06 .4 .62 #2c3038 metal, .3 0 0 .06 .4 .62 #2c3038 metal');

const planner = interiors({
  rooms: {
    works: { floor: 'concrete', tint: 0, things: 'workbench toolbox barrel*2 tank shelf +crate', lamp: 'tubelight' },
    gas: { floor: 'concrete', tint: 8, things: 'tank barrel*2 shelf crate?', lamp: 'tubelight', blind: true },
    galley: { floor: 'tile', tint: 16, things: 'fridge stove tank sink counter +table&chair' },
    desks: { floor: 'checker', tint: 0, things: 'register #desk&chair lockers bookshelf planter', lamp: 'tubelight' },
    cells: { floor: 'concrete', tint: 9, things: 'bed*2 toilet bench', lamp: 'tubelight' },
  },
  programs: {
    home: { ground: { rooms: ['living', 'bath', 'study'], open: 'galley' }, up: [{ rooms: ['bedroom', 'bath', 'kids'] }] },
    corner: { ground: { rooms: ['shop', 'gas', 'staff'] }, glass: true },
    police: { ground: { rooms: ['desks', 'cells', 'gas', 'staff'] } },
    shed: { ground: { rooms: ['works'] } },
  },
});

const look = (id: number, o: Partial<Building> & Pick<Building, 'type' | 'name' | 'x' | 'y' | 'w' | 'h'>): Building => ({ id, H: 3, roof: 'gable', ext: 'siding', extCol: '#a78c7a', roofCol: '#4a4a5c', inCol: '#c9bfa6', region: 'home', district: 'street', ...o, x: X0 + o.x, y: Y0 + o.y });
/** every front looks south, because the camera sees the south and the east side of things */
const HOUSES: { b: Building; use: string; storeys?: number; gate?: boolean; deck?: boolean; seed?: number; /** all glass towards the south and east */ glass?: boolean }[] = [
  { b: look(2, { type: 'garage', name: 'The shed', x: 8, y: 27, w: 10, h: 9, H: 3.4, roof: 'flat', ext: 'corrugated', extCol: '#6f8496', roofCol: '#4d5663' }), use: 'shed', gate: true },
  { b: look(4, { type: 'house', name: 'The house', x: 25, y: 26, w: 12, h: 10, ext: 'planks', extCol: '#b98a58', roofCol: '#5a4648' }), use: 'home', storeys: 2 },
  { b: look(6, { type: 'shop', name: 'The corner shop', x: 43, y: 24, w: 14, h: 12, H: 3.8, roof: 'flat', ext: 'brick', extCol: '#9a5a4e', sign: { text: 'CORNER SHOP', col: '#ffd890', back: '#2a1c34', lit: true } }), use: 'corner' },
  { b: look(8, { type: 'police', name: 'The police station', x: 63, y: 24, w: 14, h: 12, H: 4, roof: 'flat', ext: 'concrete', extCol: '#8a91a0', roofCol: '#39404e', inCol: '#b4bcc8', sign: { text: 'POLICE', col: '#a8c8ff', back: '#1c2a48', lit: true } }), use: 'police' },
  { b: look(14, { type: 'office', name: 'The office', x: 83, y: 22, w: 16, h: 14, ext: 'concrete', extCol: '#7f8aa6', roofCol: '#39404e', inCol: '#c4c8d0', sign: { text: 'NOVA GLASS', col: '#9af0ff', back: '#1c2a40', lit: true } }), use: 'office', storeys: 3, deck: true, glass: true },
];
/** the boards along the street, and what play.ts says beside them */
export const BOARDS: { x: number; y: number; word: string; tip: string }[] = [
  { x: 20.6, y: 38.4, word: 'METAL', tip: 'Thin sheets. The hammer dents them, a charge tears them open, and a car goes straight in.' },
  { x: 38.6, y: 38.4, word: 'WOOD', tip: 'Two heavy blows with the hammer and you are through the wall. So is a car.' },
  { x: 58.6, y: 38.4, word: 'BRICK', tip: 'The hammer does nothing here. Take the windows, or a charge.' },
  { x: 78.6, y: 38.4, word: 'CONCRETE', tip: 'The hardest wall on the street. Two charges, or one big one.' },
  { x: 101, y: 38.4, word: 'GLASS', tip: 'Three floors of it. One shot will do for each window.' },
  { x: 47, y: 49, word: 'FENCES', tip: 'Wood and hedges fall to the hammer, or simply drive through.' },
  { x: 68.6, y: 49, word: 'GAS', tip: 'Tanks and barrels set each other off. Shoot one from far away.' },
  { x: 91, y: 49, word: 'HIGH WALL', tip: 'Too high to climb. Make a hole.' },
].map((q) => ({ ...q, x: X0 + q.x, y: Y0 + q.y }));
export const CARS: [model: string, x: number, y: number, a: number][] = [['wagon', X0 + 53, Y0 + 45.6, Math.PI], ['pickup', X0 + 67.5, Y0 + 41.5, 0], ['bus', X0 + 21, Y0 + 45.7, 0]];
const START = { x: X0 + 60, y: Y0 + 43.5 };
/** the street and its gardens, as play.ts builds them up again */ export const SITE = [X0 - C, Y0, X0 + 3 * C, Y0 + 2 * C] as const;

/** Writes into one cell and leaves out what lies beyond it, so everything else can count in metres of the street. */
class Pen {
  c: Cell; ox: number; oy: number;
  constructor(ci: number, cj: number) {
    const n = C * C; this.ox = X0 - ci * C; this.oy = Y0 - cj * C;
    this.c = { ci, cj, district: 'street', kind: 'town', mat: new Uint8Array(n).fill(T.grass), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
  }
  private at(x: number, y: number) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= C || y >= C ? null : { x, y, i: Math.floor(y) * C + Math.floor(x) }; }
  floor(x: number, y: number, w: number, h: number, mat: number) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const q = this.at(i, j); if (q) this.c.mat[q.i] = mat; } }
  prop(k: string, x: number, y: number, rot = 0) { const q = this.at(x, y); if (q) this.c.props.push({ k, x: q.x, y: q.y, rot }); }
  tree(k: Cell['trees'][number]['k'], x: number, y: number, s = 1) { const q = this.at(x, y); if (q) this.c.trees.push({ k, x: q.x, y: q.y, s }); }
  paint(x: number, y: number, w: number, h: number, c: string) { const q = this.at(x, y); if (q) this.c.decals.push({ x: q.x, y: q.y, w, h, c }); }
  edge(x: number, y: number, side: 'n' | 'w', code: number) { const q = this.at(x, y); if (q) (side === 'n' ? this.c.wn : this.c.ww)[q.i] = code; }
  ring(x: number, y: number, w: number, h: number, code: number) { for (let i = x; i < x + w; i++) { this.edge(i, y, 'n', code); this.edge(i, y + h, 'n', code); } for (let j = y; j < y + h; j++) { this.edge(x, j, 'w', code); this.edge(x + w, j, 'w', code); } }
}

function genCell(ci: number, cj: number): Cell {
  const p = new Pen(ci, cj), { c } = p, west = ci * C - X0, chance = (k: number) => hash(ci * 131 + k, cj * 71, 5), near = ci >= 6 && ci <= 9;
  // woods all around, and the road that runs through them
  for (let i = 0; i < 34; i++) { const x = chance(i) * C, y = chance(i + 100) * C, X = x - p.ox, Y = y - p.oy; if (Y > 16 && Y < 74 && (near && X > -6 && X < 112 || Y > 36 && Y < 51)) continue; c.trees.push({ k: (['oak', 'birch', 'pine', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
  if (cj !== 8 && cj !== 9) return c;
  p.floor(west, 40, C, 7, T.asphalt); for (let x = west + 2; x < west + C; x += 6) p.paint(x, 43.42, 2.4, 0.15, '#d8dce2'); if (!near) return c;

  p.floor(0, 36, 106, 4, T.sidewalk); p.floor(0, 47, 106, 3, T.sidewalk);
  for (const x of [5.5, 22.5, 40.8, 60.8, 91.4]) p.prop('streetlamp', x, 39.4); for (const x of [34, 62, 84]) p.prop('streetlamp', x, 47.6, 2);
  for (const [x, y, w] of [[8, 25, 10], [43, 22, 14], [63, 22, 14]]) p.floor(x - 1, y, w + 2, 14, T.concrete);
  for (const { b, use, storeys, gate, deck, seed, glass } of HOUSES) {
    if (b.x + b.w <= ci * C || b.x >= (ci + 1) * C || b.y >= (cj + 1) * C || b.y + b.h <= cj * C) continue;
    const house = { ...b }; planner.draw(c, house, { use, facing: 's', storeys, gate, deck, seed, back: true });
    if (glass) for (let lv = 0; lv < storeys!; lv++) { const L = lv ? c.floors![lv] : c, x0 = b.x - ci * C, y0 = b.y - cj * C, set = (a: Uint8Array, x: number, y: number) => { if (x >= 0 && y >= 0 && x < C && y < C && a[y * C + x] === WALL) a[y * C + x] = WINDOW; }; for (let i = 1; i < b.w - 1; i++) set(L.wn, x0 + i, y0 + b.h); for (let j = 1; j < b.h - 1; j++) set(L.ww, x0 + b.w, y0 + j); }
  }
  // between the houses
  p.prop('barrel', 19.2, 34.6); p.prop('barrel', 19.4, 33.8); p.prop('tank', 58.3, 27); p.prop('barrel', 58.2, 28.4); p.prop('barrel', 59, 28); p.prop('dumpster', 59, 24.6, 1); p.prop('tank', 78.3, 26.4); p.prop('pallet', 21, 31); p.prop('mailbox', 34.6, 36.8); p.prop('hydrant', 61.4, 39); p.prop('bench', 46, 36.9); p.prop('newsrack', 56.4, 36.6); p.prop('planter', 86, 37); p.prop('planter', 95.4, 37); p.prop('flagpole', 75.6, 37.4);
  p.tree('bush', 26, 36.8, 0.9); p.tree('bush', 37.8, 34); p.tree('oak', 39.6, 27, 1.1); p.tree('birch', 22.4, 24, 1); p.tree('oak', 81, 22, 1); p.tree('birch', 102.6, 27, 1.1);
  // the garden: a wooden fence, a hedge down the middle, and a barbecue
  p.ring(26, 51, 19, 13, FENCE); for (const x of [34, 35]) p.edge(x, 51, 'n', 0); p.floor(34, 50, 2, 6, T.gravel); for (let y = 52; y < 63; y++) if (y !== 57) p.edge(38, y, 'w', HEDGE); p.prop('table', 30, 57); p.prop('chair', 29, 58, 0); p.prop('chair', 31, 58, 0); p.prop('grill', 33, 59); p.prop('bench', 41.6, 53); p.tree('oak', 41.6, 60, 1); p.tree('birch', 28, 61.6, 0.9); p.tree('bush', 27.4, 53);
  // the gas yard behind a chain fence
  p.floor(50, 50, 17, 14, T.gravel); p.ring(50, 51, 17, 13, CHAIN); for (const x of [57, 58]) p.edge(x, 51, 'n', GATE); for (const [x, y] of [[53, 55], [54.6, 55], [53, 57], [63, 60]]) p.prop('tank', x, y); for (const [x, y] of [[56.4, 56], [57.2, 56.6], [58.4, 58.4], [60, 59], [61.4, 59.8], [62, 54]]) p.prop('barrel', x, y); p.prop('crate', 65, 53); p.prop('crate', 65, 54.2); p.prop('pallet', 52, 62);
  // the yard with the high wall
  p.floor(73, 51, 16, 12, T.cobble); p.ring(73, 51, 16, 12, HIGH); for (const x of [80, 81]) p.edge(x, 51, 'n', GATE); p.prop('crate', 76, 54); p.prop('milcrate', 78, 53); p.prop('barrel', 86, 54); p.prop('barrel', 86.8, 54.6); p.prop('machine', 85, 60); p.prop('firebarrel', 77, 60); p.tree('oak', 92, 58, 1.1); p.tree('birch', 70, 60);
  return c;
}

const district: District = { id: 'street', name: 'Breaker Street', region: 'home', ci: 7, cj: 8, r: N, landmark: 'home' };
export const land: Land = {
  N, districts: [district], genCell, districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : district),
  landmarks: HOUSES.map(({ b }) => ({ tag: b.type, name: b.name, x: b.x + b.w / 2, y: b.y + b.h + 2, district: 'street' })), start: START, home: { x: 40, y: 40 }, // far away, so that no house counts as the player's own
  paintMap(g, x0, y0, x1, y1, w, h) {
    const box = (x: number, y: number, a: number, b: number, color: string) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = color; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); };
    box(0, 0, N * C, N * C, '#8fae78'); box(0, Y0 + 40, N * C, 7, '#5a6272'); for (const { b } of HOUSES) box(b.x, b.y, b.w, b.h, '#6f7788');
  },
};
