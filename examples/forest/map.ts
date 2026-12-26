// A country park to look at plants in: a row of every kind, woods, a meadow, a lake, a village street and a warm shore.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash, noise } from '../../src/util';

const N = 12, MID = 6 * C;
export const KIND_ROW = ['oak', 'maple', 'birch', 'poplar', 'willow', 'cherry', 'apple', 'pine', 'fir', 'scots', 'palm', 'dead', 'sapling', 'bush', 'berry', 'fern', 'reed', 'corn'] as const;
/** the row of kinds runs from left to right across the screen; behind it stands the same row the way it used to look */
export const ROW = { x: MID - 26, y: MID + 28, step: 3.5 };
export const SPOTS: Record<string, [string, number, number]> = { row: ['Every kind, old behind new', ROW.x + 26, ROW.y - 28], wood: ['Mixed forest', MID - 96, MID + 4], firs: ['Fir wood', MID - 30, MID - 110], meadow: ['Meadow', MID + 20, MID - 40], lake: ['Lake with willows', MID + 92, MID - 30], village: ['Village', MID + 26, MID + 95], shore: ['Warm shore', MID + 110, MID + 80] };
const LAKE = { x: MID + 104, y: MID - 40, r: 20 }, SEA = { x: MID + 150, y: MID + 96, r: 38 };
const districts: District[] = [{ id: 'park', name: 'The park', region: 'home', ci: 6, cj: 6, r: N, landmark: 'home' }];
const wet = (x: number, y: number, l: typeof LAKE) => Math.hypot(x - l.x, y - l.y) - l.r - (noise(x / 9, y / 9, 5) - .5) * 9;
const path = (x: number, y: number) => Math.abs(y - MID - 14 - Math.sin(x / 23) * 6 - (noise(x / 13, 3, 8) - .5) * 5);

function house(c: Cell, x: number, y: number, w: number, h: number, look: Partial<Building>) {
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type: 'house', name: 'House', x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'gable', ext: 'brick', extCol: '#a86a52', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'park', ...look });
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = j * C + i; c.mat[k] = T.planks; c.fl[k] = 1; c.bid[k] = c.buildings.length; }
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = 1; c.wn[(y + h) * C + x + i] = i === 3 ? 4 : i % 4 === 1 ? 2 : 1; } for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = 1; c.ww[(y + j) * C + x + w] = j % 4 === 2 ? 2 : 1; }
}
function genCell(ci: number, cj: number): Cell {
  const c: Cell = { ci, cj, district: 'park', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
  const X = ci * C, Y = cj * C, r = (i: number, k: number) => hash(ci * 97 + i, cj * 89, k), clear = (x: number, y: number) => { const a = x - ROW.x, b = y - ROW.y, u = a - b, v = a + b; return u > -12 && u < 134 && v > -26 && v < 24; };
  const town = ci === 6 && cj === 7;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = X + i, y = Y + j, k = j * C + i, a = wet(x, y, LAKE), b = wet(x, y, SEA); if (a < 0 || b < 0) c.mat[k] = T.water; else if (b < 9) c.mat[k] = T.sand; else if (a < 1.6) c.mat[k] = T.mud; else if (path(x, y) < 1.5) c.mat[k] = T.dirt; }
  const put = (k: Cell['trees'][number]['k'], x: number, y: number, s = 1) => { const m = c.mat[(y | 0) * C + (x | 0)]; if (m !== T.water && (m !== T.dirt || k === 'grass') && !clear(X + x, Y + y)) c.trees.push({ k, x, y, s }); };
  if (town) {
    for (let j = 28; j < 34; j++) c.mat.fill(T.asphalt, j * C, j * C + C); for (const j of [26, 27, 34, 35]) c.mat.fill(T.sidewalk, j * C, j * C + C); for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 30.9, w: 2.4, h: .15, c: '#c9b36a' });
    [[6, 12, '#a86a52', 'brick'], [28, 10, '#93a4a0', 'siding'], [48, 13, '#8d8a86', 'stone']].forEach(([x, y, e, m], i) => { house(c, x as number, y as number, 11, 9, { extCol: e as string, ext: m as any, roofCol: ['#5a4a54', '#40506a', '#6a4a40'][i] }); for (let q = y as number + 9; q < 26; q++) c.mat[q * C + (x as number) + 3] = T.sidewalk; });
    for (let i = 0; i < C; i++) if ((i % 21) !== 9 && (i % 21) !== 10 && !(i >= 30 && i <= 32) && !(i >= 50 && i <= 52)) c.wn[25 * C + i] = i < 21 || i > 43 ? 10 : 6;
    for (const [k, x, y, s] of [['cherry', 21, 20, 1], ['apple', 43, 19, 1], ['bush', 8, 22.4, .9], ['berry', 13, 22.4, .9], ['bush', 30, 20.4, 1], ['maple', 24, 9, 1.05], ['birch', 62, 21, 1], ['oak', 10, 44, 1.15], ['willow', 27, 47, 1], ['birch', 40, 42, 1], ['maple', 52, 45, 1.1], ['poplar', 4, 38, 1], ['poplar', 18, 38, 1], ['poplar', 32, 38, 1], ['poplar', 46, 38, 1], ['poplar', 60, 38, 1]] as const) put(k, x, y, s);
    c.props.push({ k: 'streetlamp', x: 15, y: 26.6, rot: 0 }, { k: 'streetlamp', x: 38, y: 26.6, rot: 0 }, { k: 'bench', x: 21, y: 36.6, rot: 0 }, { k: 'streetlamp', x: 24, y: 35.4, rot: 2 }, { k: 'mailbox', x: 11, y: 25.6, rot: 0 });
    for (let j = 50; j < 64; j++) for (let i = 4; i < 44; i++) c.mat[j * C + i] = T.crop; for (let j = 0; j < 13; j++) for (let i = 0; i < 38; i++) if (r(j * 40 + i, 61) < .8) put('corn', 5 + i, 50.6 + j, .9 + r(j * 40 + i, 62) * .2);
    return c;
  }
  for (let i = 0; i < 330; i++) {
    const x = r(i, 1) * C, y = r(i, 2) * C, gx = X + x, gy = Y + y, w = noise(gx / 38, gy / 38, 11), kind = noise(gx / 52 + 9, gy / 52, 12), q = r(i, 3), a = wet(gx, gy, LAKE), b = wet(gx, gy, SEA), s = .82 + r(i, 4) * .42, near = Math.hypot(gx - SPOTS.meadow[1], gy - SPOTS.meadow[2]);
    if (b < 26) { if (b > 1 && b < 13 && q < .30) put('palm', x, y, s); continue; } if (path(gx, gy) < 2.4) continue;
    if (a < 11) { if (a > 1.2 && a < 6 && q < .10) put('willow', x, y, s); else if (a > .1 && a < 1.7) put('reed', x, y, s); continue; }
    if (near < 24) { if (q < .015) put('oak', x, y, 1.15); continue; }
    const deep = Math.hypot(gx - SPOTS.wood[1], gy - SPOTS.wood[2]) < 46 || Math.hypot(gx - SPOTS.firs[1], gy - SPOTS.firs[2]) < 44, th = deep ? .34 : w > .52 ? .24 : .035; if (q > th) { if (q > .97 && w > .4) put('bush', x, y, s); else if (q > .955 && w > .4) put('berry', x, y, s); continue; }
    if (c.trees.some((t) => t.k !== 'bush' && t.k !== 'berry' && Math.hypot(t.x - x, t.y - y) < 2.1)) continue; const p = r(i, 5), cold = Math.hypot(gx - SPOTS.firs[1], gy - SPOTS.firs[2]) < 44 || kind > .62;
    put(cold ? (p < .5 ? 'fir' : p < .8 ? 'pine' : p < .92 ? 'scots' : 'birch') : (p < .36 ? 'oak' : p < .56 ? 'maple' : p < .74 ? 'birch' : p < .80 ? 'pine' : p < .86 ? 'scots' : p < .9 ? 'dead' : p < .97 ? 'sapling' : 'cherry'), x, y, s);
  }
  // the row
  KIND_ROW.forEach((k, i) => { for (const back of [0, 1]) { const x = ROW.x + i * ROW.step - back * 5 - X, y = ROW.y - i * ROW.step - back * 5 - Y; if (x >= 0 && y >= 0 && x < C && y < C) c.trees.push({ k, x, y, s: 1 }); } });
  return c;
}
export const land: Land = { N, districts, genCell, districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]), landmarks: [{ tag: 'home', name: 'The park', x: MID, y: MID, district: 'park' }], start: { x: MID + 6, y: MID + 14 }, home: { x: MID, y: MID }, paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#7d9a62'; g.fillRect(0, 0, w, h); } };
/** true for the row at the back */
export const behind = (x: number, y: number) => { const a = x - ROW.x, b = y - ROW.y; return a - b > -8 && a - b < 128 && a + b < -4.4 && a + b > -22; };
