// A walled training yard: open ground, a pond, a metal floor, a hut, and a board for turns. main.ts fills it.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map is N x N cells, with the yard in the middle */ const N = 16, HOME = 8;
const WALL = 1, WINDOW = 2, DOOR_OPEN = 5;
const districts: District[] = [{ id: 'land', name: 'The training yard', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
const blank = (ci: number, cj: number): Cell => ({
  ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C),
  buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0,
});
function floor(c: Cell, x: number, y: number, w: number, h: number, ground: number) { for (let j = y; j < y + h; j++) c.mat.fill(ground, j * C + x, j * C + x + w); }
/** places by name, in metres from the corner of the yard's cell */
export const AT = { start: [26, 27], board: [36, 11], pond: [15.5, 34.5], plate: [40, 29], hut: [14, 13] } as const;
/** a place in the world */ export const spot = (k: keyof typeof AT) => ({ x: HOME * C + AT[k][0], y: HOME * C + AT[k][1] });
/** the board for turns: tiles across and down */ export const BW = 9, BH = 7;

function yard(c: Cell) {
  floor(c, 7, 6, 46, 38, T.pave); floor(c, 17, 15, 18, 18, T.concrete); const P = (k: string, x: number, y: number, rot = 0) => c.props.push({ k, x, y, rot });
  // low corner walls to try a power against
  for (let i = 0; i < 3; i++) { c.wn[20 * C + 33 + i] = WALL; c.ww[(20 + i) * C + 33] = WALL; }
  const b: Partial<Building> = { type: 'house', name: 'The hut', H: 3, roof: 'flat', ext: 'brick', extCol: '#9a5a48', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'land' };
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + 1, x: c.ci * C + 10, y: c.cj * C + 9, w: 7, h: 6, ...b } as Building); floor(c, 10, 9, 7, 6, T.planks); for (let j = 9; j < 15; j++) for (let i = 10; i < 17; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = 1; } for (let i = 0; i < 7; i++) { c.wn[9 * C + 10 + i] = i === 3 ? WINDOW : WALL; c.wn[15 * C + 10 + i] = i === 3 ? DOOR_OPEN : i === 5 ? WINDOW : WALL; } for (let j = 0; j < 6; j++) { c.ww[(9 + j) * C + 10] = WALL; c.ww[(9 + j) * C + 17] = j === 3 ? DOOR_OPEN : WALL; } P('ceil', 13.5, 12); P('shelf', 11, 9.7); P('crate', 16, 10);
  // the metal floor, and the pond
  floor(c, 37, 26, 7, 7, T.plate); P('genset', 43.2, 26.8); for (let j = 28; j < 42; j++) for (let i = 8; i < 24; i++) { const q = Math.hypot((i + 0.5 - 15.5) / 5.2, (j + 0.5 - 35.5) / 4.2); if (q < 1) c.mat[j * C + i] = T.water; else if (q < 1.25) c.mat[j * C + i] = T.dirt; }
  floor(c, 31, 7, 11, 9, T.tile);
  for (const [x, y] of [[18.5, 17], [34, 17], [18.5, 32], [35.4, 32], [30, 8], [43.5, 15.5]]) P('streetlamp', x, y); for (const [x, y] of [[47, 12], [48.2, 12.3], [47.5, 13.4], [23, 8], [24, 8.4]]) P('crate', x, y); P('hay', 49, 21); P('hay', 49.4, 22.6); P('barrel', 48, 38); P('barrel', 49.1, 38.4); P('bench', 25.5, 41.6); P('bench', 30, 41.6); P('campfire', 46, 40);
}
export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5); if (ci === HOME && cj === HOME) yard(c);
    for (let i = 0; i < 40; i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (ci !== HOME || cj !== HOME || x < 5 || x > 55 || y < 4 || y > 46) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); } return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'The training yard', x: HOME * C + 26, y: HOME * C + 27, district: 'land' }], start: spot('start'), home: { x: HOME * C + 50, y: HOME * C + 42 },
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#a9b98a'); box(HOME * C + 7, HOME * C + 6, 46, 38, '#8a8f9c'); for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#5f6678'); },
};
