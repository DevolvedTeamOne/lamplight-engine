// A yard between two houses, on a road, with a car. main.ts fills it with things.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map is N x N cells. Saves remember it, so settle it before anybody starts a long game */
const N = 16;
/** the cell with the house, in the middle */
const HOME = 8;
/** what stands on the border between two tiles. All of them are in Edge in src/api.ts */
const WALL = 1, WINDOW = 2, DOOR = 4, GARAGE = 11;
const districts: District[] = [{ id: 'land', name: 'Open country', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];

/** an empty cell, covered in grass */
const blank = (ci: number, cj: number): Cell => ({
  ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C),
  buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0,
});
/** covers w x h tiles with a ground from SURFACES in art.ts */
function floor(c: Cell, x: number, y: number, w: number, h: number, ground: number) { for (let j = y; j < y + h; j++) c.mat.fill(ground, j * C + x, j * C + x + w); }
/** a building with walls and windows. Doors come after, with c.wn (north side of a tile) and c.ww (west side) */
function building(c: Cell, name: string, x: number, y: number, w: number, h: number, ground: number, look: Partial<Building>) {
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type: 'house', name, x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'gable', ext: 'siding', extCol: '#8d9b9a', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'land', ...look });
  floor(c, x, y, w, h, ground);
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = c.buildings.length; } // indoors, and in which building
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = i % 4 === 2 ? WINDOW : WALL; c.wn[(y + h) * C + x + i] = i % 3 === 1 ? WINDOW : WALL; }
  for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = WALL; c.ww[(y + j) * C + x + w] = j % 4 === 2 ? WINDOW : WALL; }
}

function home(c: Cell) {
  floor(c, 14, 8, 36, 32, T.concrete);
  building(c, 'The brick house', 3, 14, 10, 12, T.planks, { ext: 'brick', extCol: '#9a5a48', roof: 'flat' }); c.ww[20 * C + 13] = DOOR;
  for (let i = 3; i < 13; i++) if (i !== 9) c.wn[20 * C + i] = WALL; c.wn[20 * C + 9] = DOOR;
  c.props.push({ k: 'table', x: 6, y: 17, rot: 0 }, { k: 'chair', x: 5, y: 17.9, rot: 2 }, { k: 'chair', x: 7, y: 17.9, rot: 2 }, { k: 'chair', x: 6, y: 16, rot: 0 }, { k: 'bookshelf', x: 10.5, y: 14.4, rot: 0 }, { k: 'tv', x: 4, y: 14.6, rot: 0 }, { k: 'dbed', x: 5, y: 22, rot: 0 }, { k: 'nightlamp', x: 6.6, y: 21, rot: 0 }, { k: 'crate', x: 10.4, y: 24.6, rot: 0 }, { k: 'crate', x: 11.4, y: 24.6, rot: 0 }, { k: 'ceil', x: 8, y: 17, rot: 0 }, { k: 'ceil', x: 8, y: 23, rot: 0 });
  building(c, 'The wooden house', 24, 1, 14, 9, T.planks, { ext: 'siding', extCol: '#8d9b9a', roof: 'flat' }); c.wn[10 * C + 30] = DOOR;
  c.props.push({ k: 'desk', x: 27, y: 2.6, rot: 0 }, { k: 'chair', x: 27, y: 3.5, rot: 2 }, { k: 'armchair', x: 33, y: 3, rot: 0 }, { k: 'dresser', x: 35, y: 1.6, rot: 0 }, { k: 'stool', x: 31, y: 6, rot: 0 }, { k: 'stool', x: 32, y: 6.6, rot: 0 }, { k: 'barrel', x: 36.8, y: 8, rot: 0 }, { k: 'ceil', x: 31, y: 5, rot: 0 });
  for (let i = 40; i < 50; i++) c.wn[14 * C + i] = 6; // a fence
  c.props.push({ k: 'bench', x: 25.3, y: 17, rot: 0 }, { k: 'bench', x: 29.8, y: 17, rot: 0 }, { k: 'hay', x: 44, y: 11, rot: 0 }, { k: 'hay', x: 45.4, y: 11, rot: 0 }, { k: 'pallet', x: 42, y: 26, rot: 0 }, { k: 'dumpster', x: 46, y: 30, rot: 0 }, { k: 'newsrack', x: 22, y: 38.6, rot: 0 }, { k: 'mailbox', x: 24, y: 38.6, rot: 0 }, { k: 'streetlamp', x: 27, y: 38.8, rot: 0 });
  for (let i = 0; i < 5; i++) c.props.push({ k: i % 2 ? 'barrel' : 'crate', x: 34 + i * 1.6, y: 43.5, rot: 0 }); // in the road, for the car
  c.spots.push({ tag: 'car.muscle', x: 20, y: 43.5, data: { a: 0 } });
}
/** the middle of the things in main.ts */ export const YARD = { x: HOME * C + 29, y: HOME * C + 22 };

const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5);
    if (cj === HOME) { floor(c, 0, 40, C, 7, T.asphalt); for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 43.4, w: 2.4, h: 0.15, c: '#c9b36a' }); }
    if (ci === HOME && cj === HOME) home(c);
    else {
      for (let i = 0; i < 36; i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (cj !== HOME || y < 37 || y > 50) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
      c.foes = 0;
    }
    return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'Your place', x: HOME * C + 20, y: HOME * C + 22, district: 'land' }],
  start: { x: HOME * C + 29, y: HOME * C + 21 }, home: { x: HOME * C + 20.5, y: HOME * C + 22 },
  /** the picture on the map screen */
  paintMap(g, x0, y0, x1, y1, w, h) {
    const box = (x: number, y: number, a: number, b: number, color: string) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = color; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); };
    box(0, 0, N * C, N * C, '#a9b98a'); box(0, HOME * C + 40, N * C, 7, '#5a6272');
    for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#6f7788');
  },
};
export { land };
