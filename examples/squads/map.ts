// A walled depot at the edge of a wood: a gate in the south, a gap in the west and one in the east, so there is always a way around.
import { CELL as C, Edge, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, MID = 4; /** the north west corner of the cell */ export const X0 = MID * C, Y0 = MID * C;
/** the yard inside the walls */ export const YARD = { x0: 12, y0: 12, x1: 48, y1: 46 }; /** the middle of the camp */ export const CAMP = { x: X0 + 27, y: Y0 + 26, r: 19 };
const districts: District[] = [{ id: 'depot', name: 'The depot', region: 'home', ci: MID, cj: MID, r: N, landmark: 'depot' }];
const shed = (id: number, name: string, x: number, y: number, w: number, h: number, extCol: string, roofCol: string): Building => ({ id, type: 'house', name, x: X0 + x, y: Y0 + y, w, h, H: 3, roof: 'gable', ext: 'corrugated', extCol, roofCol, inCol: '#a89c86', region: 'home', district: 'depot' });
const SHEDS = [shed(11, 'The workshop', 15, 14, 9, 6, '#5f7f86', '#a4563c'), shed(12, 'The store', 37, 14, 8, 6, '#a8804a', '#4d6470')], DOORS = [[4, 1], [3, 5]];
/** cover, in rows with lanes between them, so that there is something to shoot from and something to go around */
const THINGS: [string, number, number, number?][] = [
  ['crate', 24.5, 25.5], ['crate', 25.6, 25.5], ['milcrate', 25, 26.6], ['sandbags', 31, 24.5, 0], ['sandbags', 19, 29.5, 1], ['sandbags', 19, 27.5, 1], ['barrel', 34.5, 27.5], ['barrel', 35.4, 27.2], ['spool', 29.2, 20.6], ['pallet', 36, 23.5], ['crate', 22, 21.8], ['milcrate', 33.4, 21.6],
  ['sandbags', 37.5, 35.5, 0], ['sandbags', 35.5, 35.5, 0], ['crate', 30.5, 38.5], ['crate', 30.5, 39.6], ['barrel', 41.5, 33], ['milcrate', 42.6, 38.2], ['sandbags', 26.5, 33.5, 1], ['crate', 44, 27.4], ['crate', 44.6, 28.4], ['pallet', 41, 42.4], ['barrel', 23.4, 38], ['spool', 34, 42.6], ['truck', 17, 40, 0], ['barrel', 46, 43.5], ['crate', 15.4, 23.4], ['trashbags', 13.6, 35.8],
  ['streetlamp', 28.5, 13.6], ['streetlamp', 13.6, 32.5], ['streetlamp', 46.5, 31.6], ['streetlamp', 30.2, 47.4], ['streetlamp', 26.6, 30.4], ['firebarrel', 27.6, 22.6], ['firebarrel', 40.6, 24.6], ['firebarrel', 39.5, 39.8], ['alarmbell', 25.4, 20.5], ['powerbox', 34.6, 14.2], ['flagpole', 30.8, 17.4], ['workbench', 17, 15.6], ['toolbox', 19, 15.4], ['shelf', 43, 14.8], ['crate', 39, 15.4], ['ceil', 19.5, 17], ['ceil', 41, 17],
];
export const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The depot', x: X0 + 36, y: Y0 + 50, district: 'depot' }], start: { x: X0 + 36.6, y: Y0 + 36.8 }, home: { x: X0 + 33, y: Y0 + 53 },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'depot', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 }, mid = ci === MID && cj === MID, set = (i: number, j: number, m: number) => { if (i >= 0 && j >= 0 && i < C && j < C) c.mat[j * C + i] = m; };
    if (cj === MID) for (let j = 54; j < 61; j++) for (let i = 0; i < C; i++) set(i, j, T.asphalt); if (cj === MID) for (let i = 2; i < C; i += 6) c.decals.push({ x: i, y: 57.4, w: 2.6, h: 0.16, c: '#d8b45a' });
    for (let i = 0; i < 46; i++) { const x = hash(ci * 7 + 1, cj, i) * C, y = hash(ci, cj * 5 + 2, i + 99) * C; if (cj === MID && y > 51 && y < 63 || mid && x > YARD.x0 - 5 && x < YARD.x1 + 5 && y > YARD.y0 - 5) continue; c.trees.push({ k: (['pine', 'fir', 'oak', 'bush', 'birch', 'bush'] as const)[i % 6], x, y, s: 0.85 + hash(ci, cj, i + 7) * 0.5 }); }
    if (!mid) return c; const { x0, y0, x1, y1 } = YARD;
    for (let j = y0 - 2; j < y1 + 2; j++) for (let i = x0 - 2; i < x1 + 2; i++) { const inside = i >= x0 && i < x1 && j >= y0 && j < y1, h = hash(i >> 1, j >> 1, 3); set(i, j, inside ? (h > 0.86 ? T.gravel : h < 0.1 ? T.dirt : T.concrete) : h > 0.45 ? T.dirt : T.grass); }
    for (let j = y1; j < 54; j++) for (let i = 31; i < 36; i++) set(i, j, hash(i, j, 5) > 0.7 ? T.gravel : T.dirt); // the drive
    for (let i = x0; i < x1; i++) { c.wn[y0 * C + i] = Edge.HighWall; c.wn[y1 * C + i] = i > 30 && i < 36 ? 0 : i % 9 < 7 ? Edge.HighWall : Edge.Chain; } for (let j = y0; j < y1; j++) { if (j !== 30 && j !== 31 && j !== 32) c.ww[j * C + x0] = Edge.HighWall; if (j !== 24 && j !== 25 && j !== 26) c.ww[j * C + x1] = j % 8 === 5 ? Edge.Chain : Edge.HighWall; }
    for (let i = 0; i < 4; i++) c.decals.push({ x: 30.6, y: 28 + i * 3.4, w: 0.16, h: 1.8, c: '#d8b45a' }, { x: 36.2, y: 28 + i * 3.4, w: 0.16, h: 1.8, c: '#d8b45a' });
    SHEDS.forEach((b, n) => { c.buildings.push(b); const x = b.x - X0, y = b.y - Y0; for (let j = y; j < y + b.h; j++) for (let i = x; i < x + b.w; i++) { set(i, j, T.concrete); c.fl[j * C + i] = 1; c.bid[j * C + i] = n + 1; } for (let i = 0; i < b.w; i++) { c.wn[y * C + x + i] = Edge.Wall; c.wn[(y + b.h) * C + x + i] = DOORS[n].includes(i) ? Edge.Door : i % 3 === 2 ? Edge.Window : Edge.Wall; } for (let j = 0; j < b.h; j++) { c.ww[(y + j) * C + x] = Edge.Wall; c.ww[(y + j) * C + x + b.w] = j === 3 ? Edge.Window : Edge.Wall; } });
    for (const [k, x, y, rot = 0] of THINGS) c.props.push({ k, x, y, rot }); return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#7f8f64'; g.fillRect(0, 0, w, h); },
};
