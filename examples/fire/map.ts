// A yard for playing with fire: a strip of concrete for nine small fires, a meadow to blow things up in, and a house of three rooms. main.ts lights it.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map is N x N cells, with the yard in the middle */ const N = 16, HOME = 8;
const WALL = 1, WINDOW = 2, BROKEN = 3, DOOR = 4, ARCH = 12;
const districts: District[] = [{ id: 'land', name: 'The fire yard', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
const blank = (ci: number, cj: number): Cell => ({ ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 });
/** places by name, in metres from the corner of the yard's cell */
export const AT = { start: [27, 31], row: [24.5, 24.5], meadow: [32.6, 29.4], room: [14, 32], door: [17, 32], window: [17, 28], left: [27.5, 38.5], right: [34.5, 31.5] } as const;
/** a place in the world */ export const spot = (k: keyof typeof AT) => ({ x: HOME * C + AT[k][0], y: HOME * C + AT[k][1] });
/** the edges a button opens and shuts, or breaks */ export const EDGE = { door: { x: HOME * C + 17, y: HOME * C + 32, d: 'w' as const }, inner: { x: HOME * C + 13, y: HOME * C + 30, d: 'n' as const }, window: { x: HOME * C + 17, y: HOME * C + 28, d: 'w' as const } };

function yard(c: Cell) {
  const floor = (x: number, y: number, w: number, h: number, m: number) => { for (let j = y; j < y + h; j++) c.mat.fill(m, j * C + x, j * C + x + w); }, P = (k: string, x: number, y: number, rot = 0) => c.props.push({ k, x, y, rot });
  floor(17, 16, 12, 20, T.concrete); floor(4, 36, 28, 3, T.dirt); floor(29, 17, 5, 9, T.concrete);
  // the house: a room at the back, two at the front, a door and a window to the yard
  const [x, y, w, h] = [5, 26, 12, 8], b: Building = { id: (HOME * N + HOME) * 16 + 1, type: 'house', name: 'The house', x: HOME * C + x, y: HOME * C + y, w, h, H: 3, roof: 'flat', ext: 'brick', extCol: '#9a5a48', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'land' }; c.buildings.push(b); floor(x, y, w, h, T.planks);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = 1; }
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = WALL; c.wn[(y + h) * C + x + i] = i === 9 ? BROKEN : i === 2 ? WINDOW : WALL; } for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = WALL; c.ww[(y + j) * C + x + w] = j === 6 ? DOOR : j === 2 ? WINDOW : WALL; }
  for (let j = 26; j < 34; j++) c.ww[j * C + 11] = j === 32 ? ARCH : WALL; for (let i = 11; i < 17; i++) c.wn[30 * C + i] = i === 13 ? DOOR : WALL;
  P('table', 8, 28); P('chair', 8, 29.2); P('shelf', 13, 26.6); P('bench', 22, 35); P('streetlamp', 18.2, 35.4);
  // the meadow: what blows up by itself when fire comes near
  P('barrel', 42, 22.5); P('barrel', 42.8, 23.1); P('tank', 46, 27); P('hay', 45, 34); P('hay', 46.4, 34.2); P('crate', 43, 31); P('crate', 43.9, 31.3); P('pump', 25, 17.4);
}
export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5); if (ci === HOME && cj === HOME) yard(c);
    for (let i = 0; i < 40; i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (ci !== HOME || cj !== HOME || x > 54 || y < 12 || y > 50) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
    if (ci === HOME && cj === HOME) c.trees.push({ k: 'birch', x: 47, y: 21, s: 1 }, { k: 'bush', x: 40.5, y: 19.5, s: 1 }, { k: 'bush', x: 36, y: 33.6, s: 0.9 }); return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'The fire yard', x: HOME * C + 30, y: HOME * C + 30, district: 'land' }], start: spot('start'), home: { x: HOME * C + 60, y: HOME * C + 60 },
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#a9b98a'); box(HOME * C + 20, HOME * C + 16, 14, 20, '#8a8f9c'); box(HOME * C + 8, HOME * C + 26, 12, 8, '#5f6678'); },
};
