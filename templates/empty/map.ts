// The map: one house on a crossing, a shed with a car, and open country all around. Change it and the running game shows it.
// The engine asks for one cell of 64 x 64 metres at a time and forgets cells that are far away, so genCell must give the
// same answer every time for the same cell. For chance use hash(), never Math.random(). "The map" in the engine's README has the details.
import { CELL as C, type Building, type Cell, type District, type Land } from '../src/api';
import { T } from '../src/tex';
import { hash } from '../src/util';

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
  building(c, 'Your place', 14, 16, 12, 10, T.planks, {});
  c.wn[26 * C + 20] = DOOR; // the front door, in the south wall
  floor(c, 19, 26, 3, 14, T.sidewalk);
  // name from def() in src/props.ts, place in the cell, quarter turns
  c.props.push(
    { k: 'dbed', x: 16.4, y: 17.4, rot: 0 }, { k: 'nightlamp', x: 18, y: 16.7, rot: 0 }, { k: 'wardrobe', x: 19.6, y: 16.6, rot: 0 }, { k: 'sofa', x: 23.4, y: 16.9, rot: 0 }, { k: 'table', x: 23.4, y: 19.4, rot: 0 },
    { k: 'fridge', x: 15, y: 24.6, rot: 2 }, { k: 'stove', x: 16.1, y: 24.6, rot: 2 }, { k: 'ceil', x: 17, y: 21, rot: 0 }, { k: 'ceil', x: 23, y: 21, rot: 0 }, { k: 'mailbox', x: 23, y: 38.6, rot: 0 }, { k: 'streetlamp', x: 27, y: 38.8, rot: 0 },
  );
  building(c, 'Shed', 34, 20, 8, 8, T.concrete, { type: 'garage', roof: 'flat', ext: 'planks', extCol: '#8a5a48' });
  for (const i of [37, 38, 39]) c.wn[28 * C + i] = GARAGE;
  floor(c, 36, 28, 5, 12, T.dirt);
  c.props.push({ k: 'workbench', x: 36, y: 20.7, rot: 0 }, { k: 'toolbox', x: 38, y: 20.7, rot: 0 }, { k: 'tubelight', x: 38, y: 24, rot: 0 }, { k: 'campfire', x: 30, y: 31, rot: 0 }, { k: 'logs', x: 28, y: 33, rot: 0 });
  c.spots.push({ tag: 'car.pickup', x: 38.5, y: 33, data: { a: Math.PI / 2 } }); // the vehicles module puts one here
}

const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5);
    if (cj === HOME) { floor(c, 0, 40, C, 7, T.asphalt); for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 43.4, w: 2.4, h: 0.15, c: '#c9b36a' }); }
    if (ci === HOME && cj === HOME) home(c);
    else {
      for (let i = 0; i < 36; i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (cj !== HOME || y < 37 || y > 50) c.trees.push({ k: (['oak', 'fir', 'birch', 'bush', 'maple', 'pine'] as const)[i % 6], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
      c.foes = 4; // how many live in this cell. 0 for a peaceful place
    }
    return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'Your place', x: HOME * C + 20, y: HOME * C + 22, district: 'land' }],
  start: { x: HOME * C + 20.5, y: HOME * C + 30 }, home: { x: HOME * C + 20.5, y: HOME * C + 22 },
  /** the picture on the map screen */
  paintMap(g, x0, y0, x1, y1, w, h) {
    const box = (x: number, y: number, a: number, b: number, color: string) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = color; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); };
    box(0, 0, N * C, N * C, '#a9b98a'); box(0, HOME * C + 40, N * C, 7, '#5a6272');
    for (const b of land.genCell(HOME, HOME).buildings) box(b.x, b.y, b.w, b.h, '#6f7788');
  },
};
export { land };
