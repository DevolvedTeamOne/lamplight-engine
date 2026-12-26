// The map as somebody on foot sees it: where one can walk, how pleasant it is, which door a building has. Works for the whole map, loaded or not, and answers the same every time.
import { hyp } from '../../src/util';
import type { Building, Cell, Land } from '../../src/api';
import { PROPS } from '../../src/props';
import { T } from '../../src/tex';
const C = 64, /** cells remembered; one of them is about 60 KB */ KEEP = 200;
/** how much a metre of each ground costs. People keep to the pavement and cross the road where it is short */
export const COST: Record<number, number> = { [T.sidewalk]: 1, [T.cobble]: 1, [T.brick]: 1, [T.planks]: 1, [T.concrete]: 1.2, [T.gravel]: 1.3, [T.dirt]: 1.6, [T.grass]: 2, [T.asphalt]: 3, [T.crop]: 6 };
const OPEN = new Uint8Array(256); for (const e of [0, 4, 5, 12]) OPEN[e] = 1; // edges one can walk through: nothing, a door, an arch
/** Every search looks twice: first over blocks of 4 by 4 tiles from the goal back to the start, then over single tiles, which now know how far it really is from each block. */
const BL = 4, BN = C / BL, /** blocks whose way is this much longer than the best one are not looked at */ ROOM = 1.12, /** above 1 a search hurries towards the goal and settles for a way that is nearly the best */ LEAN = 1.6;
export interface P2 { x: number; y: number }
export interface Room { /** in front of the door, outside */ door: P2; /** free floor that can be reached from the door */ floor: P2[]; /** pieces of furniture and the free tile next to each */ by: { k: string; x: number; y: number; a: number; /** the piece itself: where it is, which way it faces, its size */ px: number; py: number; pa: number }[] }
interface Grid { /** when somebody last asked for it */ used: number; cell: Cell; cost: Float32Array; /** what a metre costs in each block, 0 where nobody can stand, and whether one gets out of it to the north (1) and west (2) */ low: Float32Array; gate: Uint8Array; paved: P2[]; seats: { x: number; y: number; a: number; px: number; py: number; pa: number }[] }
/** Numbers with a weight, the lightest first, to within WIDE: they wait in a row of drawers. Taking one costs the same however many there are, and of two in one drawer the newer comes first, which is what gets a search to its goal. */
const WIDE = .5;
class Drawers { private head = new Int32Array(2048); private next = new Int32Array(4096); private k = new Float64Array(4096); private made = 0; private top = 0; private at = 0; n = 0;
  clear() { this.head.fill(0, 0, this.top + 1); this.made = this.at = this.top = this.n = 0; }
  push(k: number, w: number) { const c = ++this.made; if (c === this.k.length) { const a = new Float64Array(c * 2), b = new Int32Array(c * 2); a.set(this.k); b.set(this.next); this.k = a; this.next = b; } const d = Math.floor(w / WIDE); if (d < this.at) this.at = d; if (d > this.top) { this.top = d; if (d >= this.head.length) { const a = new Int32Array(d * 2); a.set(this.head); this.head = a; } } this.k[c] = k; this.next[c] = this.head[d]; this.head[d] = c; this.n++; }
  pop() { const h = this.head; while (!h[this.at]) this.at++; const c = h[this.at]; h[this.at] = this.next[c]; this.n--; return this.k[c]; }
  /** the weight of what came out last */ get weight() { return this.at * WIDE; } }
/** What one search knows about one cell: how far each tile is from the start, and from which side it was reached (1 to 9, 0 for not yet, 16 more once it is settled). Used again by the next search, so looking for a way leaves no litter. */
class Page { len = new Float64Array(C * C); how = new Uint8Array(C * C); /** the first look: one more than what it costs from this block to the goal, 0 where it did not get to */ near = new Float32Array(BN * BN); done = new Uint8Array(BN * BN); grid: Grid | null = null; id = 0 }
const spare: { pages: Page[]; rows: Drawers[] } = { pages: [], rows: [] }, DONE = 16;
/** the step a number in `how` stands for */ const DX = [0, -1, 0, 1, -1, 0, 1, -1, 0, 1], DY = [0, -1, -1, -1, 0, 0, 0, 1, 1, 1];

export class Ways {
  private grids = new Map<number, Grid>(); private rooms = new Map<number, Room | null>(); private clock = 0; private W: number;
  constructor(public land: Land, private price: Record<number, number> = COST) { this.W = land.N * C; }
  grid(ci: number, cj: number): Grid | null {
    if (ci < 0 || cj < 0 || ci >= this.land.N || cj >= this.land.N) return null; const id = cj * this.land.N + ci; let g = this.grids.get(id); if (g) { g.used = ++this.clock; return g; }
    const c = this.land.genCell(ci, cj), cost = new Float32Array(C * C); for (let i = 0; i < C * C; i++) cost[i] = c.mat[i] === T.water || c.mat[i] === 255 ? 0 : (this.price[c.mat[i]] || 2) * (c.fl[i] & 1 ? 3 : 1); // through somebody's house only when there is a reason
    const block = (x0: number, y0: number, x1: number, y1: number) => { for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(C - 1, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(C - 1, x1); x++) if (x + .5 > x0 - .3 && x + .5 < x1 + .3 && y + .5 > y0 - .3 && y + .5 < y1 + .3) cost[y * C + x] = 0; };
    const seats: Grid['seats'] = []; for (const p of c.props) { const d = PROPS[p.k]; if (!d) continue; const turn = p.rot & 1, s = p.s || 1, hw = (turn ? d.hd : d.hw) * s, hd = (turn ? d.hw : d.hd) * s; if (p.k === 'bench') { const a = Math.PI / 2 + p.rot * Math.PI / 2; seats.push({ x: ci * C + p.x + Math.cos(a) * .75, y: cj * C + p.y + Math.sin(a) * .75, a, px: ci * C + p.x, py: cj * C + p.y, pa: a }); } if (!d.soft && d.wall === undefined && Math.min(...d.b.map((b) => b[2])) < 1.6 && hw > 0) block(p.x - hw, p.y - hd, p.x + hw, p.y + hd); }
    for (const t of c.trees) if (t.k !== 'corn' && t.k !== 'reed') block(t.x - .3, t.y - .3, t.x + .3, t.y + .3);
    for (const s of c.stairs || []) if (s.lv === 0 || s.lv === -1) { const n = s.up === 'n' || s.up === 's', l = s.len || 4, w = s.w || 1; block(s.x, s.y, s.x + (n ? w : l) - .4, s.y + (n ? l : w) - .4); }
    const paved: P2[] = []; for (let y = 1; y < C - 1; y++) for (let x = 1; x < C - 1; x++) { const i = y * C + x; if (cost[i] && cost[i] <= 1.1 && !(c.fl[i] & 1) && cost[i - 1] && cost[i + 1] && cost[i - C] && cost[i + C]) paved.push({ x: ci * C + x + .5, y: cj * C + y + .5 }); }
    const low = new Float32Array(BN * BN), gate = new Uint8Array(BN * BN), all: number[] = []; for (let v = 0; v < BN; v++) for (let u = 0; u < BN; u++) { all.length = 0; let open = 0; for (let y = v * BL; y < v * BL + BL; y++) for (let x = u * BL; x < u * BL + BL; x++) { const i = y * C + x; if (!cost[i]) continue; all.push(cost[i]); if (y === v * BL && OPEN[c.wn[i]]) open |= 1; if (x === u * BL && OPEN[c.ww[i]]) open |= 2; }
      gate[v * BN + u] = open; low[v * BN + u] = all.length ? all.sort((a, b) => a - b)[Math.min(3, all.length - 1)] : 0; }
    g = { cell: c, cost, low, gate, paved, seats, used: ++this.clock }; this.grids.set(id, g); if (this.grids.size > KEEP) { let old = -1, t = Infinity; for (const [k, q] of this.grids) if (q.used < t) { t = q.used; old = k; } this.grids.delete(old); } return g;
  }
  private g0: Grid | null = null; private gx = -1; private gy = -1;
  private of(x: number, y: number) { const ci = Math.floor(x / C), cj = Math.floor(y / C); if (ci !== this.gx || cj !== this.gy) { this.g0 = this.grid(ci, cj); this.gx = ci; this.gy = cj; } return this.g0; }
  /** what a metre costs here, 0 where nobody can stand */ cost(x: number, y: number) { x = Math.floor(x); y = Math.floor(y); const g = this.of(x, y); return g ? g.cost[(y - this.gy * C) * C + x - this.gx * C] : 0; }
  edge(x: number, y: number, side: 'n' | 'w') { const g = this.of(x, y); return g ? (side === 'n' ? g.cell.wn : g.cell.ww)[(y - this.gy * C) * C + x - this.gx * C] : 1; }
  step(x: number, y: number, dx: number, dy: number) { if (dx && !OPEN[this.edge(dx > 0 ? x + 1 : x, y, 'w')]) return false; if (dy && !OPEN[this.edge(x, dy > 0 ? y + 1 : y, 'n')]) return false; return true; }
  /** The way from one place to another on the ground, as points to walk to. Null when there is none, or it is further than anybody walks. */
  route(ax: number, ay: number, bx: number, by: number, most = 60000): P2[] | null { const s = this.search(ax, ay, bx, by, most, 1e9), r = s.next(); return r.value || null; }
  /** The same in slices: each next() looks at so many tiles, so a long way never holds up a frame. */
  *search(ax: number, ay: number, bx: number, by: number, most = 60000, slice = 500): Generator<null, P2[] | null> {
    const W = this.W, sx = Math.floor(ax), sy = Math.floor(ay), tx = Math.floor(bx), ty = Math.floor(by), goal = ty * W + tx; if (sy * W + sx === goal) return [{ x: bx, y: by }];
    const s = new Search(this, sx, sy, tx, ty); let n = 0, r = 0; for (;;) { const m = Math.min(slice, most + 1 - n); r = s.run(m); if (r || (n += m) > most) break; yield null; }
    const p = r > 0 ? s.points(bx, by) : null; s.end(); return p && thin(p, ax, ay);
  }
  /** The door, the floor and the furniture of a building's ground floor. Null when nobody can get in. */
  room(b: Building): Room | null {
    let r = this.rooms.get(b.id); if (r !== undefined) return r; r = null; let inn: P2 | null = null, out: P2 | null = null;
    const look = (x: number, y: number, side: 'n' | 'w', ix: number, iy: number, ox: number, oy: number) => { const e = this.edge(x, y, side); if (!out && (e === 4 || e === 5 || e === 12) && this.cost(ix, iy) && this.cost(ox, oy)) { inn = { x: ix + .5, y: iy + .5 }; out = { x: ox + .5, y: oy + .5 }; } };
    const X = Math.floor(b.x), Y = Math.floor(b.y), w = Math.round(b.w), h = Math.round(b.h); for (let i = 0; i < w; i++) { look(X + i, Y + h, 'n', X + i, Y + h - 1, X + i, Y + h); look(X + i, Y, 'n', X + i, Y, X + i, Y - 1); } for (let j = 0; j < h; j++) { look(X + w, Y + j, 'w', X + w - 1, Y + j, X + w, Y + j); look(X, Y + j, 'w', X, Y + j, X - 1, Y + j); }
    if (inn && out) { const i0: P2 = inn, seen = new Set<string>([i0.x + ',' + i0.y]), floor: P2[] = [i0]; for (let i = 0; i < floor.length; i++) { const p = floor[i]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = p.x + dx, y = p.y + dy, k = x + ',' + y; if (x < X || y < Y || x >= X + w || y >= Y + h || seen.has(k) || !this.cost(x, y) || !this.step(Math.floor(p.x), Math.floor(p.y), dx, dy)) continue; seen.add(k); floor.push({ x, y }); } }
      const by: Room['by'] = []; for (let cj = Math.floor(Y / C); cj <= Math.floor((Y + h - 1) / C); cj++) for (let ci = Math.floor(X / C); ci <= Math.floor((X + w - 1) / C); ci++) for (const p of this.grid(ci, cj)?.cell.props || []) { const x = ci * C + p.x, y = cj * C + p.y; if (x < X || y < Y || x > X + w || y > Y + h) continue; let best: P2 | null = null, bd = 2.6; for (const f of floor) { const d = hyp(f.x - x, f.y - y); if (d < bd) { bd = d; best = f; } } if (best) by.push({ k: p.k, x: best.x, y: best.y, a: Math.atan2(y - best.y, x - best.x), px: x, py: y, pa: Math.PI / 2 * (1 + p.rot) }); }
      r = { door: out, floor: floor.length > 3 ? floor.slice(1) : floor, by }; }
    this.rooms.set(b.id, r); if (this.rooms.size > 900) this.rooms.delete(this.rooms.keys().next().value!); return r;
  }
}
/** A* over tiles, stopped and taken up again as often as wanted. */
class Search {
  private W: number; private N: number; private goal: number; private h = spare.rows.pop() || new Drawers(); private pages = new Map<number, Page>(); private last: Page | null = null;
  private plan = true; private end0 = 1e9; private far0 = 0; private first: number;
  constructor(private ways: Ways, private sx: number, private sy: number, private tx: number, private ty: number) {
    this.N = ways.land.N; this.W = this.N * C; this.goal = ty * this.W + tx; this.first = (sy >> 2) * this.N * BN + (sx >> 2); const u = tx >> 2, v = ty >> 2, p = this.page(tx, ty); p.near[(v & 15) * BN + (u & 15)] = 1; this.h.clear(); this.h.push(v * this.N * BN + u, this.fly(u, v));
  }
  private fly(u: number, v: number) { const a = Math.abs(u - (this.sx >> 2)), b = Math.abs(v - (this.sy >> 2)); return (Math.max(a, b) + .41 * Math.min(a, b)) * BL; }
  /** how far it still is from a tile, between the middles of the four blocks around it */
  private far(x: number, y: number) {
    const u = (x - 1.5) / BL, v = (y - 1.5) / BL, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; let s = 0, w = 0; const l = this.last, m = i & 15, o = j & 15;
    if (l && m < BN - 1 && o < BN - 1 && i >= 0 && j >= 0 && l.id === (j >> 4) * this.N + (i >> 4)) { // all four in the cell that was looked at last: the usual case
      const N = l.near, q = o * BN + m, A = N[q], B = N[q + 1], D = N[q + BN], E = N[q + BN + 1]; let k = 0; if (A) { w = k = (1 - a) * (1 - b); s = (A - 1) * k; } if (B) { w += k = a * (1 - b); s += (B - 1) * k; } if (D) { w += k = (1 - a) * b; s += (D - 1) * k; } if (E) { w += k = a * b; s += (E - 1) * k; }
    } else for (let q = 0; q < 4; q++) { const k = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b), d = this.at(i + (q & 1), j + (q >> 1)); if (d < 0) continue; s += d * k; w += k; }
    const X = Math.abs(x - this.tx), Y = Math.abs(y - this.ty), f = X > Y ? X + .41 * Y : Y + .41 * X; if (w <= .1) return this.far0 + f; s /= w; return (f > 6 || s < f * 2 ? s : f * 2) * LEAN;
  }
  private at(u: number, v: number) { if (u < 0 || v < 0) return -1; const P = this.page(u * BL, v * BL); return P.near[(v & 15) * BN + (u & 15)] - 1; }
  /** the cells used last, so that a search along the border of two or four of them does not look them up each time */ private hot: (Page | null)[] = [null, null, null, null];
  private page(x: number, y: number): Page { const ci = Math.floor(x / C), cj = Math.floor(y / C), id = cj * this.N + ci, l = this.last; return l !== null && l.id === id ? l : this.turn(ci, cj, id); }
  private turn(ci: number, cj: number, id: number): Page { const s = (cj & 1) * 2 + (ci & 1), w = this.hot[s]; if (w && w.id === id) return this.last = w; let p = this.pages.get(id); if (!p) { p = spare.pages.pop() || new Page(); p.how.fill(0); p.near.fill(0); p.done.fill(0); p.id = id; p.grid = this.ways.grid(ci, cj); this.pages.set(id, p); } this.hot[s] = p; return this.last = p; }
  /** the first look, over blocks. Gives back how many tiles are left to look at */
  private rough(tiles: number) {
    const { h, first } = this, M = this.N * BN; while (h.n && tiles > 0) {
      const k = h.pop(), v = Math.floor(k / M), u = k - v * M; if (h.weight > this.end0) break; const P = this.page(u * BL, v * BL), i = (v & 15) * BN + (u & 15); if (P.done[i]) continue; P.done[i] = 1; tiles--; const cu = u >> 4, cv = v >> 4, l = P.near[i] - 1; if (k === first) this.end0 = l * ROOM + 8; const g = P.grid, c = g?.low[i] || 2;
      for (let d = 1; d < 10; d++) { if (d === 5) continue; const dx = DX[d], dy = DY[d], a = u + dx, b = v + dy; if (a < 0 || b < 0 || a >= M || b >= M) continue; const Q = a >> 4 === cu && b >> 4 === cv ? P : this.page(a * BL, b * BL), j = (b & 15) * BN + (a & 15); if (Q.done[j]) continue; const q = b * M + a, e = Q.grid?.low[j] || 0; if (!e && q !== first) continue;
        if (!dx || !dy) { if (dx < 0 ? !(g && g.gate[i] & 2) : dy < 0 ? !(g && g.gate[i] & 1) : !(Q.grid && Q.grid.gate[j] & (dx > 0 ? 2 : 1))) continue; } else if (!(this.low(u + dx, v) && this.low(u, v + dy))) continue;
        const nl = l + (c + (e || 2)) * (dx && dy ? 2.82 : 2); if (!Q.near[j] || nl + 1 < Q.near[j]) { Q.near[j] = nl + 1; h.push(q, nl + this.fly(a, b)); } }
      this.far0 = Math.max(this.far0, l);
    }
    if (tiles > 0) { this.plan = false; const { sx, sy } = this, p = this.page(sx, sy), i = (sy & 63) * C + (sx & 63); p.len[i] = 0; p.how[i] = 5; h.clear(); h.push(sy * this.W + sx, this.far(sx, sy)); } return tiles;
  }
  private low(u: number, v: number) { const g = this.page(u * BL, v * BL).grid; return g ? g.low[(v & 15) * BN + (u & 15)] : 0; }
  /** settles so many tiles. 1: the goal is reached, -1: there is no way, 0: not done yet */
  run(tiles: number) {
    if (this.plan) { tiles = this.rough(tiles); if (tiles <= 0) return 0; } const { W, h, goal, ways } = this;
    while (h.n) {
      const k = h.pop(), y = Math.floor(k / W), x = k - y * W; if (k === goal) return 1; const u = x & 63, v = y & 63, i = v * C + u, P = this.page(x, y), how = P.how, len = P.len; if (how[i] & DONE) continue; how[i] |= DONE; const l = len[i], g = P.grid;
      if (g && u && v && u < C - 1 && v < C - 1) { // all nine tiles are in one cell: the usual case, without asking around
        const cost = g.cost, wn = g.cell.wn, ww = g.cell.ww, w = OPEN[ww[i]], e = OPEN[ww[i + 1]], no = OPEN[wn[i]], so = OPEN[wn[i + C]];
        for (let d = 1; d < 10; d++) {
          const dx = DX[d], dy = DY[d], j = i + dy * C + dx; if (how[j] & DONE) continue; const c = cost[j]; if (c === 0 && k + dy * W + dx !== goal) continue; if (dx > 0 ? !e : dx < 0 && !w) continue; if (dy > 0 ? !so : dy < 0 && !no) continue;
          let nl = c || 1; if (dx !== 0 && dy !== 0) { if (cost[i + dx] === 0 || cost[i + dy * C] === 0 || !OPEN[wn[dy > 0 ? j : j + C]] || !OPEN[ww[dx > 0 ? j : j + 1]]) continue; nl *= 1.41; } nl += l;
          if (how[j] === 0 || nl < len[j]) { len[j] = nl; how[j] = d; h.push(k + dy * W + dx, nl + this.far(x + dx, y + dy)); }
        }
      } else for (let d = 1; d < 10; d++) {
        if (d === 5) continue; const dx = DX[d], dy = DY[d], nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const q = k + dy * W + dx, G = this.page(nx, ny), j = (ny & 63) * C + (nx & 63); if (G.how[j] & DONE) continue; const c = ways.cost(nx, ny); if (!c && q !== goal) continue;
        if (dx && dy) { if (!ways.cost(nx, y) || !ways.cost(x, ny) || !ways.step(x, y, dx, 0) || !ways.step(nx, y, 0, dy) || !ways.step(x, y, 0, dy) || !ways.step(x, ny, dx, 0)) continue; } else if (!ways.step(x, y, dx, dy)) continue;
        const nl = l + (c || 1) * (dx && dy ? 1.41 : 1); if (!G.how[j] || nl < G.len[j]) { G.len[j] = nl; G.how[j] = d; h.push(q, nl + this.far(nx, ny)); }
      }
      if (--tiles <= 0) return 0;
    }
    return -1;
  }
  /** the way that was found, from the first step to the exact goal */
  points(bx: number, by: number) { const p: P2[] = [{ x: bx, y: by }]; for (let x = this.tx, y = this.ty; ;) { const d = this.page(x, y).how[(y & 63) * C + (x & 63)] & 15; x -= DX[d]; y -= DY[d]; if (x === this.sx && y === this.sy) return p.reverse(); p.push({ x: x + .5, y: y + .5 }); } }
  /** hands the pages on to the next search */
  end() { for (const p of this.pages.values()) { p.grid = null; if (spare.pages.length < 96) spare.pages.push(p); } this.pages.clear(); this.last = null; if (spare.rows.length < 4) spare.rows.push(this.h); }
}
/** drops the points in the middle of straight stretches */
function thin(p: P2[], ax: number, ay: number) { const o: P2[] = []; let lx = ax, ly = ay; for (let i = 0; i < p.length; i++) { const n = p[i + 1]; if (n && o.length && Math.abs((p[i].x - lx) * (n.y - p[i].y) - (p[i].y - ly) * (n.x - p[i].x)) < 1e-6 && hyp(p[i].x - lx, p[i].y - ly) < 6) continue; o.push(p[i]); lx = p[i].x; ly = p[i].y; } return o; }
export const length = (p: P2[], x: number, y: number) => { let l = 0; for (const q of p) { l += hyp(q.x - x, q.y - y); x = q.x; y = q.y; } return l; };
/** the point d metres along a way that starts at x, y */
export function along(p: P2[], x: number, y: number, d: number): P2 { for (const q of p) { const l = hyp(q.x - x, q.y - y); if (d <= l && l > 0) return { x: x + (q.x - x) * d / l, y: y + (q.y - y) * d / l }; d -= l; x = q.x; y = q.y; } return { x, y }; }
