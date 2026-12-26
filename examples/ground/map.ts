// One place with every kind of ground: a meadow, sand, mud, a ploughed field, a road with a house, and a stream with a bridge.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash, noise } from '../../src/util';

/** the map is N x N cells, and the place is the one in the middle */ const N = 12, HOME = 6, WALL = 1, WINDOW = 2, DOOR = 5, X0 = HOME * C, Y0 = HOME * C;
const districts: District[] = [{ id: 'land', name: 'The wet meadow', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
const at = (x: number, y: number) => ({ x: X0 + x, y: Y0 + y });
/** where things happen, in metres of the world */
export const SPOT = { start: at(33.5, 34), mud: at(27, 40), sand: at(47, 31), field: at(11, 30), meadow: at(26, 24), house: at(41, 56), door: at(40.5, 52.6), road: at(30, 48.4), stream: at(32, 10), bridge: at(44.5, 11), guard: at(14, 41) };
/** the middle of the stream, for each x of the world */ const stream = (x: number) => Y0 + 10.5 + Math.sin(x / 9) * 1.6 + Math.sin(x / 23) * 1.4;

/** what lies on one square metre */
function lies(x: number, y: number): number {
  const u = x - X0, v = y - Y0, edge = (a: number, b: number, w: number, h: number) => Math.hypot((u - a) / w, (v - b) / h) + (noise(x / 3, y / 3, 7) - .5) * .34 < 1;
  if (Math.abs(y + .5 - stream(x)) < 2.1) return T.water; if (v >= 46 && v < 51) return T.asphalt; if (Math.abs(y + .5 - stream(x)) < 3.1) return hash(x, y, 3) < .55 ? T.mud : T.sand;
  if (edge(27, 40.6, 7.5, 4.6)) return T.mud; if (edge(48, 31, 8, 6.4)) return T.sand; if (u >= 4 && u < 17 && v >= 22 && v < 38) return T.plow; if (edge(41, 40.5, 3.2, 5)) return T.dirt; if (v === 45 || v === 51) return hash(x, 9) < .6 ? T.gravel : T.dirt; return T.grass;
}
function house(c: Cell) {
  const [x, y, w, h] = [35, 53, 12, 8]; c.buildings.push({ id: (HOME * N + HOME) * 16 + 1, type: 'house', name: 'The house by the road', x: X0 + x, y: Y0 + y, w, h, H: 3, roof: 'gable', ext: 'siding', extCol: '#9aa89b', roofCol: '#7a3f3a', inCol: '#d3c4a4', region: 'home', district: 'land' });
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.mat[j * C + i] = T.planks; c.fl[j * C + i] = 1; c.bid[j * C + i] = 1; } for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = i % 4 === 2 ? WINDOW : WALL; c.wn[(y + h) * C + x + i] = i % 3 === 1 ? WINDOW : WALL; } for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = WALL; c.ww[(y + j) * C + x + w] = j % 4 === 2 ? WINDOW : WALL; }
  c.wn[y * C + 40] = DOOR; for (let i = 39; i < 42; i++) for (let j = 51; j < 53; j++) c.mat[j * C + i] = T.concrete;
  c.props.push({ k: 'table', x: 44, y: 57, rot: 0 }, { k: 'chair', x: 43, y: 58, rot: 2 }, { k: 'bookshelf', x: 37, y: 53.5, rot: 0 }, { k: 'sofa', x: 37.5, y: 59.6, rot: 2 }, { k: 'ceil', x: 41, y: 57, rot: 0 });
}
const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    const mid = ci === HOME && cj === HOME; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) c.mat[j * C + i] = lies(ci * C + i, cj * C + j); if (cj === HOME) for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 48.4, w: 2.4, h: .15, c: '#c9b36a' });
    if (mid) { house(c); for (let j = 5; j < 16; j++) for (let i = 43; i < 46; i++) c.mat[j * C + i] = T.planks; c.props.push({ k: 'streetlamp', x: 24, y: 45.3, rot: 0 }, { k: 'streetlamp', x: 48, y: 45.3, rot: 0 }, { k: 'hay', x: 6, y: 20.6, rot: 0 }, { k: 'hay', x: 7.6, y: 20.8, rot: 0 }, { k: 'mailbox', x: 37, y: 52, rot: 0 }); }
    for (let i = 0; i < (mid ? 26 : 34); i++) { const x = hash(ci, cj, i) * C, y = hash(ci, cj, i + 100) * C, g = c.mat[Math.floor(y) * C + Math.floor(x)]; if (g !== T.grass || mid && x > 17 && x < 59 && y > 15 && y < 63 || y > 43 && y < 54) continue; c.trees.push({ k: (['oak', 'birch', 'pine', 'bush', 'maple'] as const)[i % 5], x, y, s: .85 + hash(ci, i, cj) * .4 }); } return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]), landmarks: [{ tag: 'home', name: 'The house', ...SPOT.house, district: 'land' }], start: SPOT.start, home: SPOT.house,
  paintMap(g, x0, y0, x1, y1, w, h) { const n = 90; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const m = lies(Math.floor(x0 + (x1 - x0) * i / n), Math.floor(y0 + (y1 - y0) * j / n)); g.fillStyle = m === T.water ? '#4a86a8' : m === T.asphalt ? '#5a6272' : m === T.sand ? '#d8bd86' : m === T.mud ? '#6a5238' : m === T.plow ? '#7a5238' : '#93ad70'; g.fillRect(i * w / n, j * h / n, w / n + 1, h / n + 1); } },
};
export { land };
