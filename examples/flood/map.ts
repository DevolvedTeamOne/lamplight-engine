// A low street between a dam and a river, with cellars under two houses. Everything here can end up under water.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { newFloor } from '../../src/floors';
import { T } from '../../src/tex';
import { clamp, hash } from '../../src/util';

const N = 16, HOME = 8, O = HOME * C;
const WALL = 1, WINDOW = 2, DOOR = 4, RAIL = 9, GARAGE = 11, DAM = 13;
const districts: District[] = [{ id: 'low', name: 'Low Street', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];

/** the river, from the north-west edge of the map to the south-east one */
export const RIVER = { w: 20, speed: 1.7, pts: [[0, O + 96], [O - 170, O + 84], [O - 60, O + 62], [O + 40, O + 62], [O + 120, O + 76], [O + 230, O + 58], [N * C, O + 66]] as [number, number][] };
const toRiver = (x: number, y: number) => { let d = 1e9; for (let i = 0; i + 1 < RIVER.pts.length; i++) { const [ax, ay] = RIVER.pts[i], [bx, by] = RIVER.pts[i + 1], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); d = Math.min(d, Math.hypot(ax + dx * t - x, ay + dy * t - y)); } return d; };
/** what the dam holds back, and the part of the wall that gives way */
export const LAKE = { x: O + 8, y: O - 48, w: 40, h: 36, level: 2.8, area: 2600 }, GAP = { x: O + 30, y: O - 12, n: 12 };
/** The street lies in a hollow with banks of earth around it. Only water knows: it gathers here, and the river has to rise over the bank first */
export const ground = (x: number, y: number, lv: number) => {
  if (lv) return undefined; const a = Math.abs(x - O - 32), b = Math.abs(y - O - 17); if (a > 52 || b > 36) return undefined; const out = Math.max(a - 36, b - 23); if (out > 0) return 0.9 * clamp(out / 4) * clamp((13 - out) / 5) - 0.4 * clamp(1 - out / 4);
  const road = clamp(1 - (Math.abs(y - O - 23.5) - 5) / 4); return -0.45 - 0.4 * road;
};
export const JETTY = { x: O + 52, y: O + 44 }, MAIN = { x: O + 31.5, y: O + 19.5 }, CELLAR = { x: O + 10, y: O + 11 }, START = { x: O + 33, y: O + 24 };

const blank = (ci: number, cj: number): Cell => ({ ci, cj, district: 'low', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 });
const lay = (a: { mat: Uint8Array }, x: number, y: number, w: number, h: number, m: number) => { for (let j = Math.max(0, y); j < Math.min(C, y + h); j++) for (let i = Math.max(0, x); i < Math.min(C, x + w); i++) a.mat[j * C + i] = m; };
function rooms(a: { mat: Uint8Array; fl: Uint8Array; bid: Uint16Array; wn: Uint8Array; ww: Uint8Array }, id: number, x: number, y: number, w: number, h: number, m: number, windows: boolean) {
  lay(a, x, y, w, h, m); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { a.fl[j * C + i] = 1; a.bid[j * C + i] = id; }
  for (let i = 0; i < w; i++) { a.wn[y * C + x + i] = windows && i % 4 === 2 ? WINDOW : WALL; a.wn[(y + h) * C + x + i] = windows && i % 3 === 1 ? WINDOW : WALL; } for (let j = 0; j < h; j++) { a.ww[(y + j) * C + x] = WALL; a.ww[(y + j) * C + x + w] = windows && j % 4 === 2 ? WINDOW : WALL; }
}
function house(c: Cell, name: string, x: number, y: number, w: number, h: number, look: Partial<Building>) { c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type: 'house', name, x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'flat', ext: 'brick', extCol: '#9a5a48', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'low', ...look }); rooms(c, c.buildings.length, x, y, w, h, T.planks, true); }

function street(c: Cell) {
  const p = (k: string, x: number, y: number, rot = 0) => c.props.push({ k, x, y, rot });
  house(c, 'Number 3', 4, 6, 13, 12, {}); c.wn[18 * C + 10] = DOOR; house(c, 'Number 5', 21, 7, 12, 11, { extCol: '#7f8a72', ext: 'siding' }); c.wn[18 * C + 27] = DOOR; house(c, 'The garage', 38, 8, 14, 10, { extCol: '#8d8f9a', type: 'garage' }); for (const i of [43, 44, 45]) c.wn[18 * C + i] = GARAGE; c.wn[18 * C + 49] = DOOR;
  house(c, 'Number 4', 6, 29, 14, 10, { extCol: '#a98a5c', ext: 'siding' }); c.wn[29 * C + 12] = DOOR; house(c, 'Number 6', 26, 29, 12, 9, { extCol: '#8a4a48' }); c.wn[29 * C + 32] = DOOR;
  // the cellars of 3 and 6, each four steps of a stair away
  const low = ((c.floors ||= {})[-1] ||= newFloor()); rooms(low, 1, 4, 6, 13, 12, T.concrete, false); rooms(low, 5, 26, 29, 12, 9, T.concrete, false); (c.stairs ||= []).push({ x: 11, y: 14, lv: -1, up: 'e' }, { x: 31, y: 32, lv: -1, up: 'w' });
  for (const [k, x, y] of [['crate', 5.5, 7], ['crate', 6.6, 7], ['barrel', 5.4, 16.5], ['shelf', 9, 6.6], ['ceil', 10, 11], ['crate', 27, 36.6], ['barrel', 36.8, 30], ['ceil', 30, 34]] as [string, number, number][]) low.props.push({ k, x, y, rot: 0 });
  p('table', 7, 9); p('chair', 6, 9, 1); p('dbed', 14, 8); p('ceil', 10, 11); p('sofa', 24, 9); p('tv', 24, 12, 2); p('ceil', 27, 12); p('desk', 9, 36); p('bookshelf', 14, 29.5); p('ceil', 12, 34); p('ceil', 32, 33); p('table', 34, 35); p('ceil', 45, 13);
  for (const x of [3, 22, 41, 60]) p('streetlamp', x, 18.7); p('hydrant', 31.5, 18.8); p('mailbox', 19, 18.7); p('bench', 35.5, 18.7); p('dumpster', 23, 30.5); p('newsrack', 29, 28.4);
  for (let x = 40; x < 60; x += 4) c.trees.push({ k: 'birch', x, y: 33 + hash(x, 3) * 4, s: 1 }); c.spots.push({ tag: 'car.wagon', x: 14, y: 21.4, data: { a: 0 } }, { tag: 'car.pickup', x: 40, y: 26, data: { a: Math.PI } }, { tag: 'car.muscle', x: 52, y: 21.4, data: { a: 0 } }, { tag: 'car.bicycle', x: 37.4, y: 19.2, data: { a: 0.3 } });
}

export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), X = ci * C, Y = cj * C, rnd = (k: number) => hash(ci * 131 + k, cj * 71, 5);
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const d = toRiver(X + i + 0.5, Y + j + 0.5) - RIVER.w / 2 + Math.sin((X + i) * 0.13) * 0.7 + Math.sin((Y + j + X + i) * 0.31) * 0.4; if (d < 2.4) c.mat[j * C + i] = d < 0 ? T.water : T.mud; }
    if (cj === HOME) { lay(c, 0, 18, C, 1, T.sidewalk); lay(c, 0, 19, C, 9, T.asphalt); lay(c, 0, 28, C, 1, T.sidewalk); for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 23.4, w: 2.4, h: 0.15, c: '#c9b36a' }); }
    if (ci === HOME && cj === HOME) { street(c); lay(c, 50, 29, 4, 15, T.gravel); lay(c, 51, 44, 3, 13, T.planks); }
    if (ci === HOME && cj === HOME - 1) { // the lake behind the dam, walled in on all sides
      const x = LAKE.x - X, y = LAKE.y - Y; lay(c, x - 1, y - 1, LAKE.w + 2, LAKE.h + 2, T.concrete); lay(c, x, y, LAKE.w, LAKE.h, T.water); for (let i = 0; i < LAKE.w; i++) c.wn[y * C + x + i] = c.wn[(y + LAKE.h) * C + x + i] = DAM; for (let j = 0; j < LAKE.h; j++) c.ww[(y + j) * C + x] = c.ww[(y + j) * C + x + LAKE.w] = DAM;
      lay(c, 24, y + LAKE.h, 9, 12, T.gravel); void RAIL;
    }
    if (ci === HOME && cj === HOME) lay(c, 34, 0, 3, 18, T.gravel);
    for (let i = 0; i < 26; i++) { const x = rnd(i) * C, y = rnd(i + 100) * C, wx = X + x, wy = Y + y; if (toRiver(wx, wy) < RIVER.w / 2 + 4 || (cj === HOME && y > 14 && y < 32) || (ci === HOME && Math.abs(cj - HOME + 0.5) < 1 && y > (cj === HOME ? 0 : 8) && y < (cj === HOME ? 46 : 64))) continue; c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + rnd(i + 200) * 0.4 }); }
    if (cj === HOME && ci !== HOME) for (let i = 0; i < 3; i++) c.trees.push({ k: 'oak', x: 8 + i * 20, y: 34, s: 1 }); return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'Number 5', x: O + 27, y: O + 13, district: 'low' }], start: START, home: { x: O + 27, y: O + 13 },
  paintMap(g, x0, y0, x1, y1, w, h) {
    const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect((x - x0) * kx, (y - y0) * ky, a * kx, b * ky); }; box(0, 0, N * C, N * C, '#a9b98a'); g.strokeStyle = '#5f86a8'; g.lineWidth = RIVER.w * kx; g.beginPath(); for (const [x, y] of RIVER.pts) g.lineTo((x - x0) * kx, (y - y0) * ky); g.stroke();
    box(0, O + 18, N * C, 11, '#5a6272'); box(LAKE.x, LAKE.y, LAKE.w, LAKE.h, '#5f86a8'); for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#6f7788');
  },
};
