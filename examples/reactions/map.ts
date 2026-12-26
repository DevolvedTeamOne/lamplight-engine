// A yard to spill things in: two houses, a hut for gas, a metal workshop, a cage, and a pond. main.ts fills it.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map is N x N cells, with the yard in the middle */ const N = 16, HOME = 8;
const WALL = 1, WINDOW = 2, DOOR = 4, DOOR_OPEN = 5, CHAIN = 7;
const districts: District[] = [{ id: 'land', name: 'The proving ground', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
const blank = (ci: number, cj: number): Cell => ({
  ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C),
  buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0,
});
/** covers w x h tiles with a ground from SURFACES in art.ts */
function floor(c: Cell, x: number, y: number, w: number, h: number, ground: number) { for (let j = y; j < y + h; j++) c.mat.fill(ground, j * C + x, j * C + x + w); }
function building(c: Cell, name: string, x: number, y: number, w: number, h: number, ground: number, look: Partial<Building>) {
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type: 'house', name, x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'flat', ext: 'siding', extCol: '#8d9b9a', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'land', ...look });
  floor(c, x, y, w, h, ground); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = c.buildings.length; }
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = i % 4 === 2 ? WINDOW : WALL; c.wn[(y + h) * C + x + i] = i % 4 === 1 ? WINDOW : WALL; }
  for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = WALL; c.ww[(y + j) * C + x + w] = j % 4 === 2 ? WINDOW : WALL; }
}
/** places by name, in metres from the corner of the yard's cell */
export const AT = { start: [28, 24], drums: [35, 19], hut: [13.5, 19.5], shop: [40, 32.5], cage: [44, 32.5], pond: [24, 35], house: [21, 11], trail: [22, 23] } as const;
/** a place in the world */ export const spot = (k: keyof typeof AT) => ({ x: HOME * C + AT[k][0], y: HOME * C + AT[k][1] });

function yard(c: Cell) {
  floor(c, 8, 5, 44, 38, T.concrete); const P = (k: string, x: number, y: number, rot = 0) => c.props.push({ k, x, y, rot });
  // the wooden house: everything in it burns
  building(c, 'The wooden house', 14, 6, 14, 9, T.planks, {}); c.wn[15 * C + 20] = DOOR; for (let j = 6; j < 15; j++) if (j !== 11) c.ww[j * C + 21] = WALL; c.ww[11 * C + 21] = DOOR;
  floor(c, 15, 8, 5, 4, T.carpet); P('sofa', 17, 7.2); P('table', 17.4, 10); P('bookshelf', 19.8, 6.5); P('dbed', 25, 8.4); P('wardrobe', 27, 13.6); P('desk', 23, 13.8, 2); P('ceil', 17.5, 10); P('ceil', 25, 10.5);
  // the hut: small and tight, for gas
  building(c, 'The hut', 11, 17, 6, 6, T.tile, { ext: 'brick', extCol: '#9a5a48' }); c.ww[19 * C + 17] = DOOR; P('sink', 12, 17.6); P('shelf', 15.8, 17.5); P('ceil', 14, 20);
  // the workshop with a metal floor, and a cage of chain link beside it
  building(c, 'The workshop', 34, 28, 8, 9, T.plate, { ext: 'corrugated', extCol: '#7b8794' }); c.wn[28 * C + 37] = DOOR_OPEN; c.wn[28 * C + 38] = DOOR_OPEN; P('barrel', 35, 36); P('genset', 36.6, 35.8); P('toolbox', 41, 30); P('ceil', 38, 32.5);
  for (let i = 42; i < 48; i++) { c.wn[30 * C + i] = CHAIN; c.wn[36 * C + i] = CHAIN; } for (let j = 30; j < 36; j++) { c.ww[j * C + 48] = CHAIN; c.ww[j * C + 42] = c.ww[j * C + 42] || CHAIN; } P('powerbox', 45, 29.4);
  // drums, wood, a pump, a hydrant, a camp fire
  for (const [x, y] of [[34.6, 18.6], [35.6, 18.8], [35, 19.6], [36.2, 19.8]]) P('barrel', x, y); P('hay', 40, 12); P('hay', 41.5, 12); P('hay', 40.7, 13.4); P('pallet', 43.4, 12.6); P('crate', 45, 12); P('crate', 46, 12.2); P('crate', 45.4, 13.2);
  P('pump', 45, 21); P('hydrant', 31.5, 39.8); P('campfire', 30.5, 11.5); P('streetlamp', 22, 26.5); P('streetlamp', 38, 25); P('streetlamp', 30.5, 41.5); P('bench', 24.5, 27.4);
  // the pond
  for (let j = 30; j < 41; j++) for (let i = 17; i < 30; i++) { const q = Math.hypot((i + 0.5 - 23.5) / 6.2, (j + 0.5 - 35.5) / 5.2); if (q < 1) c.mat[j * C + i] = T.water; else if (q < 1.22) c.mat[j * C + i] = T.dirt; }
}
export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5); if (ci === HOME && cj === HOME) yard(c);
    for (let i = 0; i < 36; i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (ci !== HOME || cj !== HOME || x < 6 || x > 54 || y < 3 || y > 45) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); } return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'The proving ground', x: HOME * C + 28, y: HOME * C + 24, district: 'land' }], start: spot('start'), home: { x: HOME * C + 50, y: HOME * C + 42 },
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#a9b98a'); box(HOME * C + 8, HOME * C + 5, 44, 38, '#8a8f9c'); for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#5f6678'); },
};
