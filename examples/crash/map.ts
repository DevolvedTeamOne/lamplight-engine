// A test ground for cars: two lanes that end at striped blocks, a row with every model, a garage, a fence, and mud. Metres from the corner of the middle cell.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { def } from '../../src/props';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 16, HOME = 8, WALL = 1, WINDOW = 2, FENCE = 6, HEDGE = 10, GARAGE = 11;
/** the corner of the yard */ export const X0 = HOME * C, Y0 = HOME * C;
/** the two lanes: where the block stands, and the middle of each lane */
export const BLOCK = X0 + 37, LANES = [Y0 + 30, Y0 + 37.5] as const;
/** the row of all models */ export const ROW = { x: X0 + 8, y: Y0 + 19, step: 5.1 };

// low enough that the camera sees the car behind it, and it does not break
const stripes = Array.from({ length: 7 }, (_, i) => `-.41 ${(-1.32 + i * 0.44).toFixed(2)} .2 .02 .22 .5 #e9e2cc, .41 ${(-1.32 + i * 0.44).toFixed(2)} .2 .02 .22 .5 #e9e2cc`).join(', ');
def('testblock', 0.4, 1.55, 0.8, `0 0 0 .8 3.1 .8 #c23a2e, 0 0 .8 .66 2.96 .06 #8f2c26, ${stripes}`);
def('tyrestack', 0.35, 0.35, 0.7, '0 0 0 .7 .7 .2 #24232a, 0 0 .22 .7 .7 .2 #2c2b33, 0 0 .44 .7 .7 .2 #24232a, 0 0 .1 .74 .3 .08 #3a3942');

const districts: District[] = [{ id: 'land', name: 'The test ground', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
const blank = (ci: number, cj: number): Cell => ({ ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 });
const floor = (c: Cell, x: number, y: number, w: number, h: number, m: number) => { for (let j = y; j < y + h; j++) c.mat.fill(m, j * C + x, j * C + x + w); };

function home(c: Cell) {
  floor(c, 0, 13, 64, 34, T.concrete); floor(c, 6, 28, 35, 12, T.asphalt); floor(c, 46, 33, 14, 12, T.mud);
  for (const y of [30, 37.5]) { c.props.push({ k: 'testblock', x: 37, y, rot: 0 }); for (const s of [-1, 1]) for (let x = 9; x < 34; x += 2.4) c.decals.push({ x, y: y + s * 1.9, w: 1.3, h: 0.12, c: '#e0c060' }); for (let i = 0; i < 6; i++) c.decals.push({ x: 33.6 + (i % 2) * 0.35, y: y - 1.5 + i * 0.5, w: 0.35, h: 0.5, c: i % 2 ? '#e9e2cc' : '#2a2c34' }); }
  for (const [x, y] of [[41.6, 28.6], [41.6, 31.4], [41.6, 36], [41.6, 39], [42.4, 33.6]]) c.props.push({ k: 'tyrestack', x, y, rot: 0 });
  for (const x of [6, 22, 38]) c.props.push({ k: 'streetlamp', x, y: 26.4, rot: 0 }); c.props.push({ k: 'pump', x: 54, y: 29, rot: 0 });
  for (let x = 44; x < 62; x++) c.wn[48 * C + x] = x % 9 === 0 ? 0 : FENCE; for (let x = 6; x < 40; x++) c.wn[50 * C + x] = HEDGE;
  // the garage: whoever stands near it can use the workshop
  const b: Building = { id: (HOME * N + HOME) * 16 + 1, type: 'garage', name: 'The garage', x: X0 + 12, y: Y0 + 2, w: 14, h: 9, H: 3.6, roof: 'flat', ext: 'corrugated', extCol: '#5f7f92', roofCol: '#4d5663', inCol: '#c2b8a2', region: 'home', district: 'land' };
  c.buildings.push(b); floor(c, 12, 2, 14, 9, T.concrete); for (let j = 2; j < 11; j++) for (let i = 12; i < 26; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = 1; }
  for (let i = 12; i < 26; i++) { c.wn[2 * C + i] = WALL; c.wn[11 * C + i] = i > 13 && i < 18 || i > 19 && i < 24 ? GARAGE : WALL; } for (let j = 2; j < 11; j++) { c.ww[j * C + 12] = WALL; c.ww[j * C + 26] = j % 4 === 1 ? WINDOW : WALL; }
}
export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5); if (ci === HOME && cj === HOME) home(c); else for (let i = 0; i < 34; i++) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x: chance(i) * C, y: chance(i + 100) * C, s: 0.85 + chance(i + 200) * 0.4 }); return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'The garage', x: X0 + 19, y: Y0 + 13, district: 'land' }],
  start: { x: X0 + 34.6, y: Y0 + 35.2 }, home: { x: X0 + 19, y: Y0 + 14 },
  paintMap(g, x0, y0, x1, y1, w, h) { const box = (x: number, y: number, a: number, b: number, col: string) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = col; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#a9b98a'); box(X0, Y0 + 13, 64, 34, '#8f8d92'); box(X0 + 12, Y0 + 2, 14, 9, '#5f7f92'); },
};
