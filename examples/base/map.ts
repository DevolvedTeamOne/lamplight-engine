// A clearing beside a road: room to build, one empty house to board up, and woods for the dead to come out of.
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

/** the map is N x N cells. Saves remember it, so settle it before anybody starts a long game */
const N = 16;
/** the cell with the clearing, in the middle */
const HOME = 8;
const WALL = 1, WINDOW = 2, DOOR = 4;
const districts: District[] = [{ id: 'land', name: 'Open country', region: 'home', ci: HOME, cj: HOME, r: N, landmark: 'home' }];
/** the middle of the clearing */ export const YARD = { x: HOME * C + 32, y: HOME * C + 24 };
/** the empty house by the road */ const HOUSE = { x: 51, y: 33, w: 9, h: 8 };

const blank = (ci: number, cj: number): Cell => ({
  ci, cj, district: 'land', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C),
  buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0,
});
function floor(c: Cell, x: number, y: number, w: number, h: number, ground: number) { for (let j = y; j < y + h; j++) c.mat.fill(ground, j * C + x, j * C + x + w); }

function home(c: Cell) {
  const { x, y, w, h } = HOUSE; c.buildings.push({ id: 5, type: 'house', name: 'The empty house', x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'gable', ext: 'siding', extCol: '#8d9b9a', roofCol: '#4a4a5c', inCol: '#c2b8a2', region: 'home', district: 'land' } as Building);
  floor(c, x, y, w, h, T.planks); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { c.fl[j * C + i] = 1; c.bid[j * C + i] = 1; }
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = i % 4 === 2 ? WINDOW : WALL; c.wn[(y + h) * C + x + i] = i === 4 ? DOOR : i % 3 === 1 ? WINDOW : WALL; }
  for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = j === 3 ? DOOR : WALL; c.ww[(y + j) * C + x + w] = j % 4 === 2 ? WINDOW : WALL; }
  c.props.push({ k: 'table', x: x + 3, y: y + 3, rot: 0 }, { k: 'chair', x: x + 3, y: y + 4, rot: 2 }, { k: 'sofa', x: x + 6.5, y: y + 0.8, rot: 0 }, { k: 'bookshelf', x: x + 1.2, y: y + 0.4, rot: 0 }, { k: 'fridge', x: x + 8.4, y: y + 6.5, rot: 3 }, { k: 'stove', x: x + 8.4, y: y + 5.4, rot: 3 });
  floor(c, x - 4, y + 2, 4, 3, T.dirt); c.props.push({ k: 'pallet', x: 12, y: 33, rot: 0 }, { k: 'hay', x: 10, y: 12, rot: 0 }, { k: 'hay', x: 11.6, y: 12.4, rot: 1 }, { k: 'logs', x: 52, y: 15, rot: 0 });
}

const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const c = blank(ci, cj), chance = (k: number) => hash(ci * 131 + k, cj * 71, 5), mid = ci === HOME && cj === HOME;
    if (cj === HOME) { floor(c, 0, 44, C, 7, T.asphalt); for (let x = 2; x < C; x += 6) c.decals.push({ x, y: 47.4, w: 2.4, h: 0.15, c: '#c9b36a' }); } if (mid) home(c);
    for (let i = 0; i < (mid ? 26 : 60); i++) { const x = chance(i) * C, y = chance(i + 100) * C; if (cj === HOME && y > 42 && y < 53) continue; if (mid && (Math.hypot(x - 32, y - 24) < 23 || (x > HOUSE.x - 3 && x < HOUSE.x + HOUSE.w + 3 && y > HOUSE.y - 3 && y < HOUSE.y + HOUSE.h + 3))) continue; c.trees.push({ k: (['oak', 'pine', 'birch', 'bush', 'pine'] as const)[i % 5], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
    return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'home', name: 'Your place', x: YARD.x, y: YARD.y, district: 'land' }], start: { x: YARD.x, y: YARD.y + 9 }, home: { x: YARD.x, y: YARD.y + 9 },
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, color: string) => { g.fillStyle = color; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); }; box(0, 0, N * C, N * C, '#8ea274'); box(HOME * C + 10, HOME * C + 3, 44, 40, '#a9b98a'); box(0, HOME * C + 44, N * C, 7, '#5a6272'); box(HOME * C + HOUSE.x, HOME * C + HOUSE.y, HOUSE.w, HOUSE.h, '#6f7788'); },
};
export { land };
