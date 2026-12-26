// The listening yard: a house of five rooms round a corridor, a tin shed, a glasshouse, a pond, a tunnel, a wood and open land. main.ts brings it to life.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 16, HOME = 8, OX = HOME * C, OY = HOME * C, WALL = 1, WINDOW = 2, ARCH = 12;
const districts: District[] = [{ id: 'land', name: 'The listening yard', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
/** every door: tile, side. main.ts opens and shuts them */ export const DOORS: [number, number, 'n' | 'w'][] = ([[23, 24, 'n'], [29, 24, 'n'], [35, 24, 'n'], [26, 20, 'w'], [23, 27, 'n'], [34, 27, 'n'], [33, 33, 'n'], [29, 28, 'w'], [43, 30, 'w'], [46, 24, 'n']] as [number, number, 'n' | 'w'][]).map(([x, y, d]) => [OX + x, OY + y, d]);
const at = (x: number, y: number) => ({ x: OX + x, y: OY + y });
export const RADIO = at(21.6, 19.2), GUARD = { ...at(25.2, 30.8), a: 3.1 }, START = at(33.4, 29.6);
/** where the key for the next place leads, and what to listen for there */
export const PLACES: { name: string; tip: string; x: number; y: number }[] = [
  { name: 'The living room', tip: 'The radio plays two rooms away. Shut the doors and it has to come through the walls.', ...START }, { name: 'The corridor', tip: 'Long, narrow and hard: it clatters.', ...at(29.5, 25.6) },
  { name: 'The tin shed', tip: 'Let it rain. It drums on the roof here, and from outside you hear it from one side.', ...at(46, 30) }, { name: 'The glasshouse', tip: 'Rain taps on the panes all round.', ...at(47, 20.5) },
  { name: 'The pond', tip: 'Drops on open water leave bubbles that sing.', ...at(11.5, 37.5) }, { name: 'The tunnel', tip: 'Set off a blast, or call. It runs to both ends and comes back.', ...at(33, 45.5) },
  { name: 'The wood', tip: 'Trees swallow sound. Your steps do not carry far.', ...at(8, 18) }, { name: 'Open land', tip: 'Nothing holds sound back here, least of all on a still night.', ...at(120, 34) },
];
const blank = (ci: number, cj: number): Cell => ({ ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 });
const floor = (c: Cell, x: number, y: number, w: number, h: number, m: number) => { for (let j = y; j < y + h; j++) c.mat.fill(m, j * C + x, j * C + x + w); };
function building(c: Cell, name: string, x: number, y: number, w: number, h: number, ground: number, look: Partial<Building>, glass = 0) {
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type: 'house', name, x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'flat', ext: 'brick', extCol: '#a5604c', roofCol: '#4a4a5c', inCol: '#d3c4a4', region: 'home', district: 'land', ...look }); floor(c, x, y, w, h, ground);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = c.buildings.length; } const e = (i: number) => (glass === 1 || (glass && i % glass === 1) ? WINDOW : WALL);
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = e(i); c.wn[(y + h) * C + x + i] = e(i + 1); } for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = e(j); c.ww[(y + j) * C + x + w] = e(j + 1); }
}
function home(c: Cell) {
  floor(c, 18, 14, 34, 30, T.concrete); floor(c, 19, 34, 32, 8, T.gravel); for (let j = 31; j < 44; j++) for (let i = 2; i < 18; i++) if (((i - 9.5) / 6.6) ** 2 + ((j - 37.5) / 4.6) ** 2 < 1) c.mat[j * C + i] = T.water;
  // the house: three rooms, a corridor, two rooms
  building(c, 'The house', 20, 17, 18, 16, T.planks, {}, 4); floor(c, 20, 24, 18, 3, T.tile); floor(c, 26, 17, 6, 7, T.tile); floor(c, 32, 17, 6, 7, T.checker); floor(c, 20, 27, 9, 6, T.carpet);
  for (let i = 20; i < 38; i++) c.wn[24 * C + i] = c.wn[27 * C + i] = WALL; for (let j = 17; j < 24; j++) c.ww[j * C + 26] = c.ww[j * C + 32] = WALL; for (let j = 27; j < 33; j++) c.ww[j * C + 29] = WALL;
  c.props.push({ k: 'radio', x: 21.6, y: 18.2, rot: 0 }, { k: 'armchair', x: 24, y: 21.6, rot: 3 }, { k: 'bookshelf', x: 24.2, y: 17.4, rot: 0 }, { k: 'stove', x: 27, y: 17.5, rot: 0 }, { k: 'counter', x: 28.4, y: 17.5, rot: 0 }, { k: 'fridge', x: 31.2, y: 17.6, rot: 0 }, { k: 'table', x: 29, y: 20.8, rot: 0 }, { k: 'chair', x: 28, y: 20.8, rot: 1 }, { k: 'crate', x: 37, y: 18, rot: 0 }, { k: 'crate', x: 36.9, y: 19.2, rot: 0 }, { k: 'dbed', x: 22, y: 29.2, rot: 0 }, { k: 'dresser', x: 26.4, y: 27.6, rot: 0 }, { k: 'sofa', x: 36, y: 30.6, rot: 3 }, { k: 'table', x: 31, y: 31.4, rot: 0 }, { k: 'planter', x: 37.2, y: 27.8, rot: 0 });
  for (const [x, y] of [[23, 20.5], [29, 20.5], [35, 20.5], [24, 25.5], [34, 25.5], [24.5, 30], [33.5, 30]]) c.props.push({ k: 'ceil', x, y, rot: 0 });
  building(c, 'The tin shed', 43, 27, 7, 7, T.concrete, { type: 'shed', ext: 'corrugated', extCol: '#7f96a4', roofCol: '#5d6c78' }); c.props.push({ k: 'workbench', x: 47, y: 27.6, rot: 0 }, { k: 'barrel', x: 49.2, y: 32.8, rot: 0 }, { k: 'barrel', x: 48.3, y: 33, rot: 0 }, { k: 'tubelight', x: 46.5, y: 30.5, rot: 0 });
  building(c, 'The glasshouse', 43, 17, 8, 7, T.dirt, { type: 'shed', ext: 'planks', extCol: '#dfe8dc', roofCol: '#8fc0b4', tags: ['roof:glass'] }, 1); for (let i = 0; i < 4; i++) c.props.push({ k: 'planter', x: 44 + i * 2, y: 18, rot: 0 }, { k: 'planter', x: 44 + i * 2, y: 22.8, rot: 0 });
  // the tunnel: concrete, open at both ends
  building(c, 'The tunnel', 20, 44, 26, 4, T.concrete, { type: 'underpass', ext: 'concrete', extCol: '#8a91a0', roofCol: '#5b6370', inCol: '#9aa2ac' }); for (let j = 44; j < 48; j++) c.ww[j * C + 20] = c.ww[j * C + 46] = ARCH; for (const x of [24, 33, 42]) c.props.push({ k: 'tubelight', x, y: 45.9, rot: 0 });
  for (const [x, y, d] of DOORS) (d === 'n' ? c.wn : c.ww)[(y - OY) * C + x - OX] = 5;
  c.props.push({ k: 'streetlamp', x: 40.6, y: 25, rot: 0 }, { k: 'streetlamp', x: 19, y: 40, rot: 0 }, { k: 'streetlamp', x: 48, y: 41, rot: 0 }, { k: 'bench', x: 17.4, y: 34, rot: 1 }, { k: 'bench', x: 36, y: 35, rot: 0 });
  for (let i = 0; i < 90; i++) { const x = hash(i, 3, 1) * 17, y = 1 + hash(i, 5, 2) * 28; c.trees.push({ k: (['oak', 'pine', 'birch', 'pine'] as const)[i % 4], x, y, s: 0.9 + hash(i, 7) * 0.4 }); } for (let i = 0; i < 26; i++) c.trees.push({ k: 'bush', x: 2 + hash(i, 1) * 60, y: 50 + hash(i, 2) * 12, s: 0.9 });
}
export const land: Land = {
  N, districts,
  genCell(ci, cj) { const c = blank(ci, cj); if (ci === HOME && cj === HOME) home(c); else if (ci < HOME || cj !== HOME) for (let i = 0; i < 46; i++) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x: hash(ci * 131 + i, cj * 71, 5) * C, y: hash(ci * 131 + i + 100, cj * 71, 5) * C, s: 0.85 + hash(ci, cj, i) * 0.4 }); return c; }, // to the east the land lies open
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]), landmarks: [{ tag: 'home', name: 'The house', ...START, district: 'land' }], start: START, home: START,
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#a9b98a'); for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#6f7788'); },
};
