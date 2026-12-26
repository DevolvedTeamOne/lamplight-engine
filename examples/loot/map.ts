// One walled yard with open country around it, so that a new find has room to shine.
import { CELL as C, type Cell, type District, type Land } from '../../src/api';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, MID = 4, X = 18, Y = 20, W = 26, H = 20, WALL = 1, ARCH = 12;
/** the north west corner of the yard, and the place of the bell */
export const YARD = { x: MID * C + X, y: MID * C + Y, w: W, h: H }, BELL = { x: YARD.x + 23, y: YARD.y + 2.2 };
/** places that the goods of the demo ask for. Its chests and shops are left out here */
export const HOME_AT = YARD, SHOP_AT = YARD, YARD_AT = YARD;
const districts: District[] = [{ id: 'yard', name: 'The Loot Room', region: 'home', ci: MID, cj: MID, r: N, landmark: 'yard' }];

export const land: Land = {
  N, districts,
  genCell(ci, cj) {
    const n = C * C, c: Cell = { ci, cj, district: 'yard', kind: 'fields', mat: new Uint8Array(n).fill(T.grass), fl: new Uint8Array(n), bid: new Uint16Array(n), wn: new Uint8Array(n), ww: new Uint8Array(n), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    const yard = ci === MID && cj === MID, inside = (x: number, y: number) => yard && x > X - 4 && x < X + W + 4 && y > Y - 4 && y < Y + H + 8;
    for (let i = 0; i < 46; i++) { const x = hash(ci * 131 + i, cj * 71, 5) * C, y = hash(ci * 131 + i + 100, cj * 71, 5) * C; if (!inside(x, y)) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x, y, s: 0.85 + hash(i, ci, cj) * 0.4 }); }
    if (!yard) return c;
    for (let j = Y; j < Y + H; j++) c.mat.fill(T.cobble, j * C + X, j * C + X + W); for (let j = Y + 1; j < Y + 3; j++) c.mat.fill(T.planks, j * C + X + 3, j * C + X + 21);
    for (let i = X; i < X + W; i++) { c.wn[Y * C + i] = WALL; c.wn[(Y + H) * C + i] = i > X + 10 && i < X + 15 ? ARCH : 0; } for (let j = Y; j < Y + 7; j++) { c.ww[j * C + X] = WALL; c.ww[j * C + X + W] = WALL; }
    c.props.push({ k: 'workbench', x: X + 1.2, y: Y + 6, rot: 1 }, { k: 'streetlamp', x: X + 2.4, y: Y + 9, rot: 0 }, { k: 'streetlamp', x: X + W - 2, y: Y + 9, rot: 0 }, { k: 'campfire', x: X + 5, y: Y + 14, rot: 0 }, { k: 'logs', x: X + 3, y: Y + 14, rot: 0 }, { k: 'bench', x: X + 5, y: Y + 11.6, rot: 0 });
    return c;
  },
  districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : districts[0]),
  landmarks: [{ tag: 'yard', name: 'The Loot Room', x: YARD.x + W / 2, y: YARD.y + H / 2, district: 'yard' }],
  start: { x: YARD.x + 11.8, y: YARD.y + 5 }, home: { x: YARD.x + 11.8, y: YARD.y + 5 },
  paintMap(g, x0, y0, x1, y1, w, h) { const kx = w / (x1 - x0), ky = h / (y1 - y0); g.fillStyle = '#a9b98a'; g.fillRect(0, 0, w, h); g.fillStyle = '#6f7788'; g.fillRect((YARD.x - x0) * kx, (YARD.y - y0) * ky, Math.max(2, W * kx), Math.max(2, H * ky)); },
};
