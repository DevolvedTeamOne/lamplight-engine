// A village between the woods and the sea, written by hand. The engine asks for one cell of 64 x 64 metres at a time, and
// genCell must give the same answer every time for the same cell: for chance use hash(), never Math.random().
import { CELL as C, type Building, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';
import type { Water } from './fish';
import './props';

const N = 9, VILLAGE = 4, V = VILLAGE * C; // the village is the cell in the middle, V its corner on the whole map
const WALL = 1, WINDOW = 2, DOOR = 4, FENCE = 6;
/** a place in the village, from its corner */ const at = (x: number, y: number) => ({ x: V + x, y: V + y });
/** the places the story, the shop and the fishing need */
export const AT = { start: at(31.5, 35), pier: at(33.4, 55.5), counter: at(15.5, 29.3), marit: at(13.1, 28.5), pia: at(24, 38.5), osk: at(29.6, 41.6), bucket: at(28.2, 41.8), chest: at(56, 36.2), tower: at(100, 44), tove: at(97.4, 47.5), pond: at(38, -26), quay: at(38, 40) };
const POND = { ...AT.pond, rx: 9, ry: 6.5 };

const districts: District[] = [
  { id: 'village', name: 'Pebble Cove', region: 'home', ci: VILLAGE, cj: VILLAGE, r: 1, landmark: 'home' }, { id: 'point', name: 'Lantern Point', region: 'home', ci: VILLAGE + 1, cj: VILLAGE, r: 1, landmark: 'tower' }, { id: 'woods', name: 'The pine woods', region: 'wild', ci: VILLAGE, cj: VILLAGE - 1, r: 9, landmark: 'pond' },
];
/** where the land ends, for a place on the whole map: straight along the quay, out to sea at the lighthouse */
function shore(x: number) {
  const u = x - V, wave = 45 + Math.sin(u * .11) * 1.8 + Math.sin(u * .043 + 2) * 2.4, quay = Math.max(0, Math.min(1, (u - 8) / 6, (54 - u) / 6)), point = Math.exp(-(((u - 98) / 13) ** 4)) * 11;
  return V + wave * (1 - quay) + 44 * quay + point;
}
const pond = (x: number, y: number) => Math.hypot((x - POND.x) / POND.rx, (y - POND.y) / POND.ry) + Math.sin(Math.atan2(y - POND.y, x - POND.x) * 3) * .07;
/** the pier: a long part and a cross at its end */
const onPier = (x: number, y: number) => { const a = Math.floor(x - V), b = Math.floor(y - V); return b >= 43 && b < 58 && a >= 32 && a < 35 || b >= 54 && b < 58 && a >= 28 && a < 39; };
const isWater = (x: number, y: number) => !onPier(x, y) && (y > shore(x) || pond(x, y) < 1);
/** what kind of water a line lands in, null on land */
export function waterAt(x: number, y: number): Water | null { return !isWater(x, y) ? null : pond(x, y) < 1.2 ? 'pond' : Math.hypot(x - AT.tower.x, y - AT.tower.y) < 22 ? 'point' : y > V + 50 && Math.abs(x - V - 33) < 14 ? 'pier' : 'shore'; }
/** the ways between the houses: from, to, half the width */
const PATHS: [number, number, number, number, number][] = [[15.5, 32, 15.5, 36, 1.2], [31.5, 31, 31.5, 41, 1.2], [44, 31, 44, 36, 1.2], [21, 15, 23, 35, 1.1], [6, 36, 62, 36, 1.4], [62, 36, 97, 46, 1.2], [31.5, 24, 34, -8, 1], [34, -8, 37, -18, 1], [31.5, 24, 24, 24, 1]];
const onPath = (x: number, y: number) => PATHS.some(([a, b, c, d, r]) => { const dx = c - a, dy = d - b, u = x - V - a, v = y - V - b, t = Math.max(0, Math.min(1, (u * dx + v * dy) / (dx * dx + dy * dy))); return Math.hypot(u - dx * t, v - dy * t) < r + (hash(Math.floor(x), Math.floor(y), 9) - .5) * .5; });

/** a house with a door in the middle of its south side. `rooms` are the things in it, from its corner */
function house(c: Cell, name: string, x: number, y: number, w: number, h: number, look: Partial<Building>, rooms: [string, number, number, number?][], type = 'house') {
  c.buildings.push({ id: (c.cj * N + c.ci) * 16 + c.buildings.length + 1, type, name, x: c.ci * C + x, y: c.cj * C + y, w, h, H: 3, roof: 'gable', ext: 'siding', extCol: '#d8d0c0', roofCol: '#5a6a80', inCol: '#dcd0b8', region: 'home', district: 'village', ...look });
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = j * C + i; c.mat[k] = T.planks; c.fl[k] = 1; c.bid[k] = c.buildings.length; }
  for (let i = 0; i < w; i++) { c.wn[y * C + x + i] = i % 3 === 1 ? WINDOW : WALL; c.wn[(y + h) * C + x + i] = i === w >> 1 ? DOOR : i % 3 === 1 ? WINDOW : WALL; }
  for (let j = 0; j < h; j++) { c.ww[(y + j) * C + x] = WALL; c.ww[(y + j) * C + x + w] = j % 3 === 1 ? WINDOW : WALL; }
  c.props.push({ k: 'ceil', x: x + w / 2, y: y + h / 2, rot: 0 }, ...rooms.map(([k, a, b, rot = 0]) => ({ k, x: x + a, y: y + b, rot })));
}
function village(c: Cell) {
  house(c, 'The Bait Box', 11, 25, 9, 7, { extCol: '#7fb0b0', roofCol: '#a8503c', sign: { text: 'BAIT', col: '#fff4d8', back: '#2f5868', lit: true } }, [['register', 4.5, 3.4], ['shelf', 1.4, .5], ['shelf', 7.4, .5], ['crate', 8.2, 6.2], ['barrel', .7, 5.9]], 'shop');
  house(c, 'Your cabin', 28, 25, 7, 6, { extCol: '#e8c878', roofCol: '#4a6a78' }, [['bed', .8, 1.2], ['nightlamp', 1.7, .5], ['stove', 5.4, .6], ['sink', 6.3, .6], ['table', 5.2, 3], ['chair', 5.2, 3.9, 2], ['bookshelf', 3.2, .4]]);
  house(c, 'Osk’s house', 40, 24, 8, 7, { extCol: '#c86a50', roofCol: '#5a5a68' }, [['bed', .8, 1.2], ['armchair', 4, 1], ['radio', 5.2, .6], ['stove', 7.3, .7], ['table', 5.6, 3.4], ['stash', 1, 6]]);
  house(c, 'Pia’s house', 17, 8, 8, 7, { extCol: '#a8c088', roofCol: '#8a5a48' }, [['dbed', 1.2, 1.2], ['bed', 7.2, 1.3], ['dresser', 3.4, .5], ['sofa', 2, 5.2, 2], ['fridge', 7.4, 5.8, 2]]);
  house(c, 'The boathouse', 52, 34, 8, 6, { type: 'garage', ext: 'planks', extCol: '#8a6a58', roofCol: '#4a5058' }, [['workbench', 1.5, .6], ['rowboat2', 6.6, 2.6], ['pots', 1, 4.8]], 'garage');
  // the quay
  c.props.push({ k: 'fishrack', x: 20, y: 40, rot: 0 }, { k: 'fishrack', x: 23.4, y: 41, rot: 0 }, { k: 'pots', x: 44.6, y: 41.6, rot: 0 }, { k: 'pots', x: 46.2, y: 40.8, rot: 1 }, { k: 'bucket', x: 28.2, y: 41.8, rot: 0 }, { k: 'crate', x: 40.8, y: 42.4, rot: 0 }, { k: 'barrel', x: 42.1, y: 42.6, rot: 0 },
    { k: 'bench', x: 36.6, y: 38.6, rot: 0 }, { k: 'streetlamp', x: 26.4, y: 38, rot: 0 }, { k: 'streetlamp', x: 42, y: 38, rot: 0 }, { k: 'streetlamp', x: 12, y: 38, rot: 0 }, { k: 'mailbox', x: 34.2, y: 33.4, rot: 0 }, { k: 'flagpole', x: 38.8, y: 42.6, rot: 0 }, { k: 'campfire', x: 38.6, y: 33, rot: 0 }, { k: 'logs', x: 38.6, y: 31.2, rot: 0 }, { k: 'mapwall', x: 23.4, y: 36.8, rot: 0 });
  for (const [x, y] of [[32.1, 46], [34.9, 46], [32.1, 50], [34.9, 50], [28.2, 54.2], [38.8, 54.2], [28.2, 57.8], [38.8, 57.8]]) c.props.push({ k: 'post', x, y, rot: 0 });
  c.props.push({ k: 'nightlamp', x: 38.4, y: 56, rot: 0 }, { k: 'rowboat', x: 30.6, y: 48.6, rot: 0 }, { k: 'rowboat3', x: 36.6, y: 50.4, rot: 2 }, { k: 'rowboat2', x: 22, y: 47.4, rot: 1 });
  for (let i = 0; i < 9; i++) if (i !== 4) { c.wn[22 * C + 38 + i] = FENCE; c.trees.push({ k: 'corn', x: 38.6 + i, y: 19 + hash(i, 1, 3) * 2, s: .7 }); }
  for (const [x, y] of [[9.5, 26], [21.4, 27], [27, 30], [36.4, 28], [49.6, 29], [15.4, 14], [26.6, 12]]) c.trees.push({ k: 'bush', x, y, s: .9 });
}

const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const X = ci * C, Y = cj * C, chance = (k: number) => hash(ci * 131 + k, cj * 71, 5);
    const c: Cell = { ci, cj, district: 'woods', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
      const x = X + i + .5, y = Y + j + .5, d = shore(x) - y, u = x - V, k = j * C + i;
      if (onPier(x, y)) c.mat[k] = T.planks; else if (isWater(x, y)) c.mat[k] = T.water; else if (u > 13 && u < 49 && d < 5) c.mat[k] = T.cobble; else if (d < 3.6 + Math.sin(x * .3) || pond(x, y) < 1.18) c.mat[k] = T.sand; else if (onPath(x, y)) c.mat[k] = T.dirt; else if (y < V && hash(i >> 2, j >> 2, ci + cj * 9) > .6) c.mat[k] = T.moss;
    }
    if (ci === VILLAGE && cj === VILLAGE) village(c);
    if (ci === VILLAGE + 1 && cj === VILLAGE) c.props.push(
      // the same tower twice: a prop with st only stands there in those stages, and g.setStage(1) lights it
      { k: 'lighthouse', x: AT.tower.x - X, y: AT.tower.y - Y, rot: 0, st: [0, 0] }, { k: 'lighthouselit', x: AT.tower.x - X, y: AT.tower.y - Y, rot: 0, st: [1, 9] }, { k: 'rock', x: 27, y: 52, rot: 0 }, { k: 'boulder', x: 44, y: 49, rot: 0 }, { k: 'bench', x: 33.4, y: 51.6, rot: 2 }, { k: 'rowboat', x: 20.6, y: 43.4, rot: 1 });
    if (ci === VILLAGE && cj === VILLAGE - 1) { c.props.push({ k: 'campfire', x: 27, y: 45, rot: 0 }, { k: 'logs', x: 25, y: 47, rot: 1 }, { k: 'tent', x: 23, y: 41, rot: 1 }, { k: 'bench', x: 38, y: 47, rot: 2 }); for (let i = 0; i < 16; i++) { const a = i * .39 + chance(i) * .2; if (Math.sin(a) < .5) c.trees.push({ k: 'reed', x: POND.x - X + Math.cos(a) * 9.4, y: POND.y - Y + Math.sin(a) * 6.9, s: 1 }); } }
    const calm = cj === VILLAGE && ci === VILLAGE; // few trees between the houses
    for (let i = 0; i < (calm ? 9 : 46); i++) {
      const x = chance(i) * C, y = calm ? chance(i + 100) * 22 : chance(i + 100) * C, gx = X + x, gy = Y + y, k = Math.floor(y) * C + Math.floor(x);
      const free = [T.grass, T.moss].includes(c.mat[k]) && ![[-2, 0], [2, 0], [0, -2], [0, 2]].some(([a, b]) => onPath(gx + a, gy + b)) && !c.buildings.some((b) => gx > b.x - 2.5 && gx < b.x + b.w + 2.5 && gy > b.y - 2.5 && gy < b.y + b.h + 3) && Math.hypot(gx - AT.tower.x, gy - AT.tower.y) > 9 && Math.hypot(gx - POND.x, gy - POND.y) > 13 && Math.hypot(gx - POND.x + 12, gy - POND.y - 4) > 7;
      if (free) c.trees.push({ k: (['pine', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: .85 + chance(i + 200) * .4 });
    }
    return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : y < V - 2 ? districts[2] : x > V + 74 && x < V + 128 ? districts[1] : x > V - 4 && x <= V + 74 ? districts[0] : districts[2]),
  landmarks: [{ tag: 'home', name: 'Your cabin', ...at(31.5, 28), district: 'village' }, { tag: 'shop', name: 'The Bait Box', ...at(15.5, 28), district: 'village' }, { tag: 'boathouse', name: 'The boathouse', ...at(56, 37), district: 'village' }, { tag: 'tower', name: 'The lighthouse', x: AT.tower.x, y: AT.tower.y, district: 'point' }, { tag: 'pond', name: 'Mirror pond', x: POND.x, y: POND.y, district: 'woods' }],
  start: AT.start, home: at(31.5, 28.4),
  /** the picture on the map screen, two metres to a dot */
  paintMap(g, x0, y0, x1, y1, w, h) {
    const kx = w / (x1 - x0), ky = h / (y1 - y0), box = (x: number, y: number, a: number, b: number, color: string) => { g.fillStyle = color; g.fillRect(Math.floor((x - x0) * kx), Math.floor((y - y0) * ky), Math.ceil(a * kx), Math.ceil(b * ky)); };
    const S = Math.max(2, Math.ceil(1.5 / kx)); for (let y = Math.max(0, Math.floor(y0 / S) * S); y < Math.min(N * C, y1); y += S) for (let x = Math.max(0, Math.floor(x0 / S) * S); x < Math.min(N * C, x1); x += S) box(x, y, S, S, onPier(x, y) ? '#8a6a48' : isWater(x, y) ? '#6fa8b8' : shore(x) - y < 4 ? '#e8d4a0' : onPath(x, y) ? '#c8a878' : hash(x >> 3, y >> 3, 4) > .6 ? '#93b07a' : '#a0ba84');
    for (const b of land.genCell(VILLAGE, VILLAGE).buildings) box(b.x, b.y, b.w, b.h, '#a8503c'); box(AT.tower.x - 1.5, AT.tower.y - 1.5, 3, 3, '#f8f0dc');
  },
};
export { land };
