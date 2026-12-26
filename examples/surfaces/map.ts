// Weathered Row: every wall and roof three times over, new, lived in and forgotten, with a different pavement in front of each. All numbers are metres from the west end.
import type { Building, Cell, District, Land } from '../../src/api';
import { CELL as C } from '../../src/api';
import { interiors } from '../../modules/interiors/index';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 16, X0 = 6 * C, Y0 = 8 * C, STEP = 36, W = 9, D = 8;
const WINDOW = 2, BROKEN = 3, FENCE = 6, BOARDED = 8;
export const AGES = [0, 0.42, 1], WORDS = ['NEW', 'LIVED IN', 'FORGOTTEN'];
const planner = interiors({ programs: { home: { ground: { rooms: ['living', 'bath'], open: 'kitchen' } }, corner: { ground: { rooms: ['shop', 'staff'] }, glass: true } } });

/** what the houses of each group are made of, and what lies in front of them */
export const GROUPS: { word: string; tip: string; ext: string; cols: string[]; roof: 'gable' | 'flat'; roofCol: string; type: string; sign?: string; pave: string; yard: string }[] = [
  { word: 'Painted boards', tip: 'Paint comes off in flakes and shows the wood below, most of it low down and along the edges of the boards.', ext: 'siding', cols: ['#8fb0b4', '#c9a873', '#8d9b9a'], roof: 'gable', roofCol: '#4a4a5c', type: 'house', pave: 'sidewalk', yard: 'grass' },
  { word: 'Brick', tip: 'No two bricks in a row have the same tone. With the years faces split off, and cracks run along the joints.', ext: 'brick', cols: ['#a85a4a', '#9a5a4e', '#8a5048'], roof: 'flat', roofCol: '#3e4454', type: 'shop', sign: 'BAKERY', pave: 'cobble', yard: 'cobble' },
  { word: 'Bare wood', tip: 'Every board greys at its own pace, splits along the grain and loses its nails.', ext: 'planks', cols: ['#b98a58', '#a97c50', '#9a7450'], roof: 'gable', roofCol: '#6a4438', type: 'house', pave: 'planks', yard: 'dirt' },
  { word: 'Plaster', tip: 'Where plaster falls you see the bricks it was put on.', ext: 'plaster', cols: ['#d8c49a', '#cdb48c', '#c2b096'], roof: 'gable', roofCol: '#8a4a3c', type: 'house', pave: 'brick', yard: 'grass' },
  { word: 'Blocks and concrete', tip: 'Soot, salt, and cracks one pixel wide that catch a lamp on their lower edge.', ext: 'concrete', cols: ['#9aa0ac', '#8a91a0', '#858b98'], roof: 'flat', roofCol: '#39404e', type: 'office', pave: 'concrete', yard: 'gravel' },
  { word: 'Sheet metal', tip: 'Rust starts at the ends of the sheets and runs down the waves.', ext: 'corrugated', cols: ['#7f9ab0', '#6f8496', '#6a7f8c'], roof: 'gable', roofCol: '#5a6878', type: 'garage', pave: 'plate', yard: 'dirt' },
];
/** where to stand to see a group */ export const STANDS = GROUPS.map((_, i) => ({ x: X0 + i * STEP + 23, y: Y0 + 36.4 }));
export const BOARDS = GROUPS.flatMap((q, i) => WORDS.map((word, k) => ({ x: X0 + i * STEP + 3 + k * 11 + W / 2 - 2.8, y: Y0 + 38.9, word, tip: q.tip })));
/** the engine gives some houses a worn picture of their own, by their number. Here every one starts from the plain picture */ const plain = (from: number) => { while (hash(from, 3, 71) < 0.56) from++; return from; };
const HOUSES = GROUPS.flatMap((q, i) => AGES.map((age, k) => ({ q, k, b: { id: plain(2 + (i * 3 + k) * 12), type: q.type, name: q.word + ', ' + WORDS[k].toLowerCase(), x: X0 + i * STEP + 3 + k * 11, y: Y0 + 26, w: W, h: D, H: q.roof === 'flat' ? 3.6 : 3, roof: q.roof, ext: q.ext, extCol: q.cols[k], roofCol: q.roofCol, inCol: '#c9bfa6', region: 'home', district: 'row', age, ...(q.sign ? { sign: { text: q.sign, col: '#ffd890', back: '#2a1c34', lit: k < 2 } } : {}) } as Building })));

class Pen {
  c: Cell; ox: number; oy: number;
  constructor(ci: number, cj: number) { const n = C * C; this.ox = X0 - ci * C; this.oy = Y0 - cj * C; this.c = { ci, cj, district: 'row', kind: 'town', mat: new Uint8Array(n).fill(T.grass), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 }; }
  private at(x: number, y: number) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= C || y >= C ? null : { x, y, i: Math.floor(y) * C + Math.floor(x) }; }
  floor(x: number, y: number, w: number, h: number, mat: number) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const q = this.at(i, j); if (q) this.c.mat[q.i] = mat; } }
  prop(k: string, x: number, y: number, rot = 0) { const q = this.at(x, y); if (q) this.c.props.push({ k, x: q.x, y: q.y, rot }); }
  tree(k: Cell['trees'][number]['k'], x: number, y: number, s = 1) { const q = this.at(x, y); if (q) this.c.trees.push({ k, x: q.x, y: q.y, s }); }
  paint(x: number, y: number, w: number, h: number, c: string) { const q = this.at(x, y); if (q) this.c.decals.push({ x: q.x, y: q.y, w, h, c }); }
  edge(x: number, y: number, side: 'n' | 'w', code: number) { const q = this.at(x, y); if (q) (side === 'n' ? this.c.wn : this.c.ww)[q.i] = code; }
}
function genCell(ci: number, cj: number): Cell {
  const p = new Pen(ci, cj), { c } = p, west = ci * C - X0, chance = (k: number) => hash(ci * 131 + k, cj * 71, 5), LONG = GROUPS.length * STEP, near = west > -C && west < LONG;
  for (let i = 0; i < 30; i++) { const x = chance(i) * C, y = chance(i + 100) * C, X = x - p.ox, Y = y - p.oy; if (Y > 21 && Y < 54 && near && X > -4 && X < LONG + 4 || Y > 38 && Y < 48) continue; c.trees.push({ k: (['oak', 'birch', 'pine', 'bush'] as const)[i % 4], x, y, s: 0.85 + chance(i + 200) * 0.4 }); }
  if (cj !== 8) return c;
  p.floor(west, 40, C, 6, T.asphalt); for (let x = west + 2; x < west + C; x += 6) p.paint(x, 42.92, 2.4, 0.15, '#d8dce2'); if (!near) return c;
  GROUPS.forEach((q, i) => {
    const x = i * STEP; p.floor(x, 34, STEP, 6, T[q.pave]); p.floor(x, 25, STEP, 9, T[q.yard]); p.floor(x, 46, STEP, 3, T.sidewalk); p.prop('streetlamp', x + 13, 39.3); p.prop('streetlamp', x + 35, 39.3); p.prop('bench', x + 24.5, 37.6, 2);
    p.prop('crate', x + 33.6, 33.2); p.prop('pallet', x + 33.4, 31.6); p.prop('barrel', x + 12.7, 31.4); p.prop('mailbox', x + 2.2, 36.2); p.tree('bush', x + 23.6, 32.6, 0.9); p.tree(i & 1 ? 'birch' : 'oak', x + 35, 27, 1); for (let k = 0; k < 6; k++) p.edge(x + 27 + k, 52, 'n', FENCE);
  });
  for (const { q, k, b } of HOUSES) {
    if (b.x + b.w <= ci * C || b.x >= (ci + 1) * C) continue; planner.draw(c, { ...b }, { use: q.type === 'shop' ? 'corner' : 'home', facing: 's', seed: 3, back: true });
    // nobody has mended the windows of the last one
    if (k === 2) for (const [A, w, h] of [[c.wn, W, D + 1], [c.ww, W + 1, D]] as [Uint8Array, number, number][]) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = b.x - ci * C + i, y = b.y - cj * C + j, o = y * C + x; if (x >= 0 && x < C && A[o] === WINDOW) A[o] = hash(b.x + i, b.y + j, 9) < 0.45 ? BOARDED : hash(b.x + i, b.y + j, 9) < 0.8 ? BROKEN : WINDOW; }
  }
  return c;
}
const district: District = { id: 'row', name: 'Weathered Row', region: 'home', ci: 6, cj: 8, r: N, landmark: 'row' };
export const land: Land = {
  N, districts: [district], genCell, districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : district),
  landmarks: GROUPS.map((q, i) => ({ tag: i ? q.ext : 'row', name: q.word, x: STANDS[i].x, y: STANDS[i].y, district: 'row' })), start: STANDS[0], home: { x: 40, y: 40 },
  paintMap(g, x0, y0, x1, y1, w, h) {
    const box = (x: number, y: number, a: number, b: number, color: string) => { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = color; g.fillRect(Math.round((x - x0) * kx), Math.round((y - y0) * ky), Math.max(1, Math.round(a * kx)), Math.max(1, Math.round(b * ky))); };
    box(0, 0, N * C, N * C, '#8fae78'); box(0, Y0 + 40, N * C, 6, '#5a6272'); for (const { b } of HOUSES) box(b.x, b.y, b.w, b.h, b.roofCol);
  },
};
