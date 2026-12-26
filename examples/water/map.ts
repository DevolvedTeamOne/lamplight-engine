// One small country with every kind of water in it. Each place fills a cell of 64 metres.
import type { Building, Cell, District, Land } from '../../src/api';
import { newFloor } from '../../src/floors';
import { def } from '../../src/props';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, C = 64, WALL = 1, WINDOW = 2, DOOR = 4, ARCH = 12;
// posts and rocks that go down to the bed: water shows what is below the surface
def('pile', 0.16, 0.16, 0.9, '0 0 -4 .3 .3 4.9 #6a4c34 planks, 0 0 .9 .36 .36 .06 #4a3626 planks');
def('wetrock', 0.7, 0.55, 0.6, '0 0 -2 1.7 1.4 2.35 #767c80 stone, .1 -.05 .35 1.2 1 .28 #888e90 stone, -.15 .1 .63 .6 .5 .14 #9a9f9f stone');
def('wetrocksmall', 0.35, 0.3, 0.3, '0 0 -2 .8 .7 2.2 #6e757a stone, .05 0 .2 .5 .4 .1 #868c8e stone');
def('poollamp', 0, 0, 0, '0 0 -1.1 .3 .3 .1 #eaffff plain 1', { light: { z: 0.2, r: 6, c: [0.45, 0.95, 1], i: 0.9, kind: 'bulb' } } as any);
def('lantern', 0.1, 0.1, 1.2, '0 0 0 .1 .1 1 #3a3a40 metal, 0 0 1 .22 .22 .26 #ffd890 plain 1', { light: { z: 1.2, r: 7, c: [1, 0.72, 0.36], i: 1.3, kind: 'bulb' } } as any);

const at = (ci: number, cj: number, x: number, y: number) => ({ x: ci * C + x, y: cj * C + y });
const noise = (x: number, y: number) => Math.sin(x * 0.21) * 0.9 + Math.sin(y * 0.17 + 2) * 0.9 + Math.sin((x + y) * 0.43) * 0.45;
/** where the middle of the river is, and half its width */
const riverX = (y: number) => 3 * C + 32 + Math.sin(y * 0.055) * 9 + Math.sin(y * 0.13) * 2; const riverW = (y: number) => 6.2 + Math.sin(y * 0.09 + 1) * 1.8;
/** metres from the beach out to sea */
export const seaward = (x: number, y: number) => (x + y * 1.1 - 4.95 * C - 30 - noise(x, y) * 2.2) / 1.49;
/** the kind of water at a place, or null on land */
export function waterAt(x: number, y: number): string | null {
  const X = x - 1 * C, Y = y - 1 * C;
  if (Math.hypot((X - 32) / 25, (Y - 34) / 21) + noise(x, y) * 0.035 < 1) return 'lake';
  if (y < 3 * C && Math.abs(x - riverX(y)) < riverW(y)) return 'river';
  { const a = x - 5 * C - 32, b = y - 1 * C - 32; if (Math.hypot(a, b) < 29 && noise(x * 1.7, y * 1.7) + Math.hypot(a, b) * 0.02 < 0.75) return 'swamp'; }
  if (x > 0 && x < 3 * C && y > 3.5 * C && seaward(x, y) > 0 && x < 3 * C - 1) return 'sea';
  if (x > 4 * C && x < 5 * C && y > 4 * C + 26 && y < 4 * C + 38) return 'canal';
  { const a = x - 7 * C - 20, b = y - 1 * C - 24; if (a > 0 && a < 20 && b > 0 && b < 11) return 'pool'; }
  if (Math.hypot(x - 6.5 * C, (y - 6.5 * C) * 1.25) + noise(x, y) < 13) return 'toxic';
  return null;
}
/** metres a second */
export const flowAt = (x: number, y: number): [number, number] | null => { const k = waterAt(x, y); if (k !== 'river') return null; const s = Math.cos(y * 0.055) * 9 * 0.055 + Math.cos(y * 0.13) * 2 * 0.13, v = (13 / (riverW(y) * 1.9)) * (1 - (Math.abs(x - riverX(y)) / riverW(y)) ** 2 * 0.7); return [s * v, v]; };
export const PLACES: Record<string, { name: string; x: number; y: number; level?: number; hour: number }> = {
  lake: { name: 'Lake', ...at(1, 1, 33, 18), hour: 17.6 }, river: { name: 'River', ...at(3, 1, 27, 33), hour: 11 }, sea: { name: 'Sea', ...at(1, 4, 27, 23), hour: 15 }, swamp: { name: 'Swamp', ...at(5, 1, 33, 33), hour: 8 }, canal: { name: 'Neon canal', ...at(4, 4, 30, 24), hour: 22 },
  street: { name: 'Flooded street', ...at(6, 4, 32, 32), hour: 19.6 }, cellar: { name: 'Flooded cellar', ...at(4, 6, 32, 34), level: -1, hour: 14 }, pool: { name: 'Pool', ...at(7, 1, 26, 37), hour: 13 }, toxic: { name: 'Toxic pond', ...at(6, 6, 33, 20), hour: 21.5 },
};
const district: District = { id: 'waters', name: 'The Waters', region: 'wild', ci: 4, cj: 4, r: 9, landmark: 'lake' };

function genCell(ci: number, cj: number): Cell {
  const n = C * C, town = (ci === 4 && cj === 4) || (ci === 6 && cj === 4), c: Cell = { ci, cj, district: 'waters', kind: 'waters', mat: new Uint8Array(n).fill(town ? T.sidewalk : T.grass), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
  const X = ci * C, Y = cj * C, rnd = (k: number) => hash(ci * 131 + k, cj * 71, 5), set = (x: number, y: number, m: number) => { if (x >= 0 && y >= 0 && x < C && y < C) c.mat[y * C + x] = m; }, floor = (x: number, y: number, w: number, h: number, m: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, m); }, prop = (k: string, x: number, y: number, rot = 0) => c.props.push({ k, x, y, rot }), wet = (x: number, y: number) => !!waterAt(X + x, Y + y);
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    const x = X + i + 0.5, y = Y + j + 0.5, k = waterAt(x, y); if (k) { set(i, j, T.water); continue; } if (town) continue;
    let near: string | null = null; for (let r = 1; r < 7 && !near; r++) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const q = waterAt(x + a, y + b); if (q && (r < 3 || q === 'sea')) near = q; }
    if (near) set(i, j, near === 'pool' ? T.tile : near === 'river' ? T.gravel : near === 'sea' ? T.dirt : T.mud);
  }
  const building = (x: number, y: number, w: number, h: number, look: Partial<Building>, tiles = T.planks) => { c.buildings.push({ id: (cj * N + ci) * 16 + c.buildings.length + 1, type: 'office', name: 'House', x: X + x, y: Y + y, w, h, H: 4.4, roof: 'flat', ext: 'brick', extCol: '#8a6a62', roofCol: '#4a3c40', inCol: '#c9bfa6', region: 'wild', district: 'waters', ...look }); const id = c.buildings.length; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = j * C + i; c.mat[k] = tiles; c.fl[k] = 1; c.bid[k] = id; } for (let i = x; i < x + w; i++) { c.wn[y * C + i] = i % 4 === 2 ? WINDOW : WALL; c.wn[(y + h) * C + i] = i === x + (w >> 1) ? DOOR : i % 3 === 1 ? WINDOW : WALL; } for (let j = y; j < y + h; j++) { c.ww[j * C + x] = WALL; c.ww[j * C + x + w] = j % 4 === 1 ? WINDOW : WALL; } return id; };
  const trees = (kinds: Cell['trees'][number]['k'][], count: number, keep = 0) => { for (let i = 0; i < count; i++) { const x = rnd(i + 200) * C, y = rnd(i + 300) * C; if (wet(x, y) || wet(x + 1.5, y) || wet(x, y + 1.5) || wet(x - 1.5, y) || wet(x, y - 1.5) || Math.hypot(x - 32, y - 32) < keep) continue; c.trees.push({ k: kinds[i % kinds.length], x, y, s: 0.8 + rnd(i + 400) * 0.5 }); } };
  const reeds = (count: number, wide: number) => { for (let i = 0; i < count; i++) { const x = rnd(i + 500) * C, y = rnd(i + 600) * C; let edge = false; for (let a = 0; a < 8; a++) if (wet(x + Math.cos(a * 0.785) * wide, y + Math.sin(a * 0.785) * wide) !== wet(x, y)) edge = true; if (edge) c.trees.push({ k: 'reed', x, y, s: 0.8 + rnd(i + 700) * 0.6 }); } };
  const jetty = (x: number, y: number, w: number, h: number) => { floor(x, y, w, h, T.planks); for (let j = y + 1; j <= y + h; j += 4) for (const i of [x - 0.2, x + w + 0.2]) prop('pile', i, j); };
  const where = ci + ',' + cj;
  if (where === '1,1') { trees(['pine', 'pine', 'birch', 'bush'], 70, 27); reeds(420, 1.2); jetty(32, 12, 3, 13); prop('lantern', 34.6, 24.4); prop('bench', 30, 9.5); prop('wetrock', 19, 24); prop('wetrocksmall', 20.6, 25.2); prop('wetrock', 47, 39); prop('wetrocksmall', 16, 40); c.spots.push({ tag: 'boat.rowboat', x: X + 37, y: Y + 22, data: { a: 1.4 } }); }
  else if (ci === 3 && cj < 3) { trees(['oak', 'birch', 'bush', 'pine', 'oak'], 60); for (let i = 0; i < 26; i++) { const y = rnd(i + 40) * C, m = riverX(Y + y) - X, x = m + (rnd(i + 80) - 0.5) * 2 * riverW(Y + y); if (x > 1 && x < C - 1 && !(cj === 1 && Math.abs(y - 40) < 4)) prop(i % 3 ? 'wetrocksmall' : 'wetrock', x, y, i % 4); } if (cj === 1) { const y = 39; for (let i = 10; i < 54; i++) if (wet(i + 0.5, y + 1)) floor(i, y, 1, 2, T.planks); } }
  else if (ci === 5 && cj === 1) { trees(['dead', 'dead', 'oak', 'bush'], 60, 4); reeds(520, 1.6); for (let i = 0; i < 16; i++) { const x = 8 + rnd(i + 900) * 48, y = 8 + rnd(i + 920) * 48; if (wet(x, y)) c.trees.push({ k: 'dead', x, y, s: 1.1 }); } for (let i = 0; i < 9; i++) floor(26 + i, 33 + (i % 3 === 1 ? 1 : 0), 1, 1, T.planks); prop('lantern', 34.5, 32.4); }
  else if (cj >= 3 && cj < 7 && ci < 3) { trees(['bush', 'pine'], cj === 3 ? 30 : 10); for (let i = 0; i < 14; i++) { const x = rnd(i + 40) * C, y = rnd(i + 60) * C; if (wet(x, y) && wet(x - 5, y - 5) && !wet(x - 12, y - 12)) { prop('wetrock', x, y, i % 4); prop('wetrocksmall', x + 1.4, y + 0.7); } } if (where === '1,4') { jetty(28, 14, 3, 28); floor(26, 42, 7, 4, T.planks); prop('lantern', 28.4, 41.5); prop('crate', 27, 44); prop('barrel', 32.2, 45.2); c.spots.push({ tag: 'boat.launch', x: X + 36, y: Y + 38, data: { a: 1.57 } }, { tag: 'boat.motorboat', x: X + 24.5, y: Y + 34, data: { a: 1.57 } }); } }
  else if (where === '4,4') { for (const [x, col, txt, neon] of [[4, '#5a5a78', 'NOODLES', '#ff5a9a'], [22, '#6a5a70', 'AQUA', '#5af0ff'], [40, '#4e5c74', 'HOTEL', '#ffd25a']] as const) building(x, 8, 16, 12, { ext: 'steelpanel', extCol: col, sign: { text: txt, col: neon, back: '#1c1a30', lit: true } }); for (const x of [8, 17, 26, 35, 44, 53]) { prop('streetlamp', x, 24.6); prop('planter', x + 3, 22); } for (const x of [12, 30, 48]) prop('adsign', x, 24.9); for (const x of [10, 28, 46]) prop('neonbar', x, 20.1); jetty(33, 26, 2, 6); for (const x of [8, 20, 32, 44, 56]) prop('streetlamp', x, 39.6); c.spots.push({ tag: 'boat.motorboat', x: X + 40, y: Y + 28.4, data: { a: 0 } }); }
  else if (where === '6,4') { floor(0, 27, C, 10, T.asphalt); for (let i = 2; i < C; i += 6) c.decals.push({ x: i, y: 31.9, w: 2.4, h: 0.16, c: '#c9b36a' }); building(6, 12, 14, 11, { extCol: '#8c6a58', sign: { text: 'LAUNDRY', col: '#8af0ff', back: '#1c2a40', lit: true } }); building(26, 11, 16, 12, { extCol: '#7a7a8a', sign: { text: 'CINEMA', col: '#ff8a5a', back: '#30161c', lit: true } }); building(48, 12, 12, 11, { extCol: '#7f8a6a' }); for (const x of [10, 24, 38, 52]) prop('streetlamp', x, 25.6); prop('parked', 18, 29.4, 1); prop('parked3', 40, 34.4, 1); prop('dumpster', 23.5, 21, 1); prop('trashbags', 30, 25); prop('crate', 33.4, 30.5); prop('mailbox', 45, 24.6); prop('hydrant', 21, 25.8); }
  else if (where === '4,6') {
    const id = building(20, 22, 24, 18, { extCol: '#77808a' }); const f = ((c.floors ||= {})[-1] = newFloor()); const put = (x: number, y: number, w: number, h: number, m: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = j * C + i; f.mat[k] = m; f.fl[k] = 1 | (8 << 1); f.bid[k] = id; } }; put(20, 22, 24, 18, T.concrete); for (let i = 20; i < 44; i++) { f.wn[22 * C + i] = WALL; f.wn[40 * C + i] = WALL; } for (let j = 22; j < 40; j++) { f.ww[j * C + 20] = WALL; f.ww[j * C + 44] = WALL; } for (let j = 22; j < 34; j++) f.ww[j * C + 34] = j === 27 ? ARCH : WALL;
    (c.stairs ||= []).push({ x: 38, y: 36, lv: -1, up: 'e' }); for (const [k, x, y, r] of [['crate', 23, 24, 0], ['crate', 24.3, 24.4, 0], ['barrel', 30, 24, 0], ['shelf', 27, 22.7, 0], ['lantern', 26, 29, 0], ['lantern', 31, 37, 0], ['lantern', 24, 35, 0], ['lantern', 32, 25, 0], ['tubelight', 38, 27, 0], ['machine', 40, 24, 0], ['barrel', 23, 37, 0], ['table', 29, 32, 0], ['chair', 30.6, 33.4, 1]] as [string, number, number, number][]) f.props.push({ k, x, y, rot: r });
  }
  else if (where === '7,1') { floor(14, 18, 34, 23, T.tile); for (let j = 24; j < 35; j++) for (let i = 20; i < 40; i++) set(i, j, T.water); building(16, 5, 26, 10, { ext: 'siding', extCol: '#e2ddd0', roofCol: '#a86a52' }); trees(['oak', 'bush'], 30, 26); for (const x of [23, 30, 37]) for (const y of [25, 34]) prop('poollamp', x, y); for (const x of [17, 43]) { prop('planter', x, 22); prop('planter', x, 38); } prop('bench', 24, 37.5, 2); prop('bench', 33, 37.5, 2); }
  else if (where === '6,6') { trees(['dead', 'dead', 'bush'], 40, 20); for (let i = 0; i < 12; i++) { const a = i * 0.7 + 0.4; prop(i % 4 ? 'barrel' : 'crate', 32 + Math.cos(a) * 16, 32 + Math.sin(a) * 13.4); } prop('barrel', 28, 30); prop('barrel', 36, 34); prop('lantern', 33, 17); }
  else trees(['pine', 'oak', 'bush', 'birch'], 34);
  return c;
}
export const land: Land = {
  N, districts: [district], genCell, districtAt: () => district, landmarks: Object.entries(PLACES).map(([tag, p]) => ({ tag, name: p.name, x: p.x, y: p.y, district: 'waters' })), start: { x: PLACES.lake.x, y: PLACES.lake.y }, home: { x: PLACES.lake.x, y: PLACES.lake.y },
  paintMap(g, x0, y0, x1, y1, w, h) { const k = w / (x1 - x0); for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { g.fillStyle = waterAt(x0 + i / k, y0 + (j / h) * (y1 - y0)) ? '#5f93a8' : '#a9b98a'; g.fillRect(i, j, 4, 4); } },
};
