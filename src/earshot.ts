// One rule for ears: how far away a noise seems, for the player (modules/sound) and for everybody who listens (Game.noise).
// A noise takes the easier of two ways: straight through the walls, which holds it back by what they are made of, or round them through open air: doors that stand
// open, broken windows, holes, arches. Knows no sound and no drawing, runs under node.
import { matterOf } from './damage';
import { hyp } from './util';

export const EARSHOT = {
  /** metres a way round is looked for */ r: 32,
  /** what one brick wall leaves of the reach: of steps and voices, and of loud things like shots */ quiet: 0.6, loud: 0.8,
  /** how much of a wall each matter counts. Glass, doors and boards have their own share in EDGE */ matter: { plaster: 0.75, wood: 0.85, metal: 0.9, brick: 1, stone: 1.15, concrete: 1.25 } as Record<string, number>,
};
/** how much of a sound each kind of edge holds back, by Edge in api.ts */
export const EDGE: Record<number, number> = { 1: 1, 2: 0.45, 3: 0.08, 4: 0.6, 8: 0.6, 10: 0.12, 11: 0.7, 13: 1, 14: 0.08 };
/** what lets no air through: walls, panes, shut and boarded doors, garages, high walls */ const SHUT = [0, 1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0];
/** seconds until a sound arrives. Without a jump: within 12 metres at once. A speed of 0 switches it off */
export const late = (d: number, speed = 343): number => (speed > 0 ? Math.max(0, d - 12) / speed : 0);
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** How much wall lies between two points: 0 is open air, 1 a brick wall, 0.6 a closed door. plain: every wall counts the same */
export function walls(w: any, x: number, y: number, tx: number, ty: number, more: Record<string, number> | null = null, plain = false): number {
  if (!w?.edge) return 0; const dx = tx - x, dy = ty - y, d = hyp(dx, dy); if (d < 0.05 || d > (plain ? 90 : 160)) return 0; let i = Math.floor(x), j = Math.floor(y), k = 0; const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(d / (dx || 1e-9)), ay = Math.abs(d / (dy || 1e-9)); let u = (dx > 0 ? i + 1 - x : x - i) * ax, v = (dy > 0 ? j + 1 - y : y - j) * ay;
  const one = (e: number, a: number, b: number, c: number, f: number) => { if (!e) return 0; const s = EDGE[e] || 0; if (plain || (e !== 1 && e !== 13) || !w.building) return s; const m = matterOf(e, w.building(a, b), w.building(c, f)); return s * (more?.[m] ?? EARSHOT.matter[m] ?? 1); };
  while (k < 4) { if (u < v) { if (u > d) break; const q = dx > 0 ? i + 1 : i; k += one(w.edge(q, j, 'w'), q - 1, j, q, j); i += sx; u += ax; } else { if (v > d) break; const q = dy > 0 ? j + 1 : j; k += one(w.edge(i, q, 'n'), i, q - 1, i, q); j += sy; v += ay; } } return k;
}

/** the way a sound takes: its length, the last place on it that the ear sees, and how many corners it turns, a right angle for one */ export interface Way { d: number; x: number; y: number; bends: number; /** the points where it turns a little, from the ear on */ via: [number, number][] }
const DX = [1, 0, -1, 0, 1, -1, -1, 1], DY = [0, 1, 0, -1, 1, 1, -1, -1];
/** The way through open air from one place to all others. Spreads over the tiles only as far as somebody asks, and goes on from there for the next one */
export class Air {
  x = 0; y = 0; r = 0; /** taken by an Ear */ busy = false; used = 0;
  private X = 0; private Y = 0; private N = 0; private M = 0; private cost = new Uint16Array(0); private from = new Uint8Array(0); /** the north and the west side of every tile, as the world had them */ private no = new Uint8Array(0); private we = new Uint8Array(0);
  /** 5 for a step, 7 for one across. No step is longer than 7, so eight lists taken in turns keep the order */ private lists: number[][] = [[], [], [], [], [], [], [], []]; /** how far it has spread, and how many tiles wait */ private c = 0; private left = 0; private far = 0;
  private ways = new Map<number, { d: number; turn: number; via: [number, number][] }>(); private w: any = null; private v: any; private lv: any;
  /** does what was found here still count? */
  fits(w: any, x: number, y: number, r: number) { return this.same(w) && r <= this.r && Math.floor(x) === Math.floor(this.x) && Math.floor(y) === Math.floor(this.y); }
  /** no wall and no door has changed since */ same(w: any) { return this.w === w && w.version !== undefined && this.v === w.version && this.lv === w.cur; }
  /** begins anew at a place. r: metres it may look around */
  flood(w: any, x: number, y: number, r: number): void {
    const R = Math.ceil(r), N = 2 * R + 1, M = N + 1, X = Math.floor(x) - R, Y = Math.floor(y) - R; this.x = x; this.y = y; this.r = r; this.X = X; this.Y = Y; this.w = w; this.v = w.version; this.lv = w.cur; this.ways.clear();
    if (N !== this.N) { this.N = N; this.M = M; this.cost = new Uint16Array(N * N); this.from = new Uint8Array(N * N); this.no = new Uint8Array(M * M); this.we = new Uint8Array(M * M); } const { cost, no, we } = this; cost.fill(65535);
    if (w.wn && w.idx && w.wx !== undefined) { // whole rows at once. What lies outside of the world in use is open
      const S = w.idx(w.wx, w.wy + 1) - w.idx(w.wx, w.wy), a = Math.max(0, X - w.wx), b = Math.min(S, X - w.wx + M), q = a - (X - w.wx); no.fill(0); we.fill(0); if (b > a) for (let j = Math.max(0, w.wy - Y), e = Math.min(M, S - Y + w.wy); j < e; j++) { const k = (Y + j - w.wy) * S; no.set(w.wn.subarray(k + a, k + b), j * M + q); we.set(w.ww.subarray(k + a, k + b), j * M + q); } }
    else for (let j = 0, q = 0; j < M; j++) for (let i = 0; i < M; i++, q++) { no[q] = w.edge(X + i, Y + j, 'n'); we[q] = w.edge(X + i, Y + j, 'w'); }
    for (const L of this.lists) L.length = 0; this.c = 0; this.left = 1; this.far = Math.min(65000, r * 5.5); cost[R * N + R] = 0; this.lists[0].push(R * N + R);
  }
  /** spreads on until the way to tile k is known for good, or everything within most is */
  private spread(k: number, most: number): boolean {
    const { cost, from, no, we, lists: B, N, M } = this, far = Math.min(this.far, most); let c = this.c, left = this.left;
    while (cost[k] >= c && left && c <= far) {
      const L = B[c & 7]; for (let n = 0; n < L.length; n++) { left--; const t = L[n]; if (cost[t] !== c) continue; const j = (t / N) | 0, i = t - j * N, m = j * M + i;
        // open to the west, east, north and south of this tile
        const W = i > 0 && !SHUT[we[m]], E = i < N - 1 && !SHUT[we[m + 1]], U = j > 0 && !SHUT[no[m]], D = j < N - 1 && !SHUT[no[m + M]], s = c + 5, x = c + 7;
        const go = (q: number, e: number, a: number) => { cost[q] = e; from[q] = a; B[e & 7].push(q); left++; };
        if (E && cost[t + 1] > s) go(t + 1, s, 0); if (D && cost[t + N] > s) go(t + N, s, 1); if (W && cost[t - 1] > s) go(t - 1, s, 2); if (U && cost[t - N] > s) go(t - N, s, 3);
        // across is open when one of the two ways round the corner is
        if (i < N - 1 && j < N - 1 && cost[t + N + 1] > x && ((E && !SHUT[no[m + M + 1]]) || (D && !SHUT[we[m + M + 1]]))) go(t + N + 1, x, 4); if (i > 0 && j < N - 1 && cost[t + N - 1] > x && ((W && !SHUT[no[m + M - 1]]) || (D && !SHUT[we[m + M]]))) go(t + N - 1, x, 5);
        if (i > 0 && j > 0 && cost[t - N - 1] > x && ((W && !SHUT[no[m - 1]]) || (U && !SHUT[we[m - M]]))) go(t - N - 1, x, 6); if (i < N - 1 && j > 0 && cost[t - N + 1] > x && ((E && !SHUT[no[m + 1]]) || (U && !SHUT[we[m - M + 1]]))) go(t - N + 1, x, 7); }
      L.length = 0; c++; }
    this.c = c; this.left = left; return cost[k] < c;
  }
  /** nothing shut between two places */
  free(x: number, y: number, tx: number, ty: number): boolean {
    x -= this.X; y -= this.Y; tx -= this.X; ty -= this.Y; const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) - 1e-6; if (d < 0) return true; const { N, M, no, we } = this; let i = Math.floor(x), j = Math.floor(y); const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ax = Math.abs(d / (dx || 1e-9)), ay = Math.abs(d / (dy || 1e-9)); let u = (dx > 0 ? i + 1 - x : x - i) * ax, v = (dy > 0 ? j + 1 - y : y - j) * ay;
    const ox = dx > 0 ? 1 : 0, oy = dy > 0 ? M : 0;
    while (u < d || v < d) { if (i < 0 || j < 0 || i >= N || j >= N) return true; const m = j * M + i; if (Math.abs(u - v) < 1e-6) { if (!((!SHUT[we[m + ox]] && !SHUT[no[m + sx + oy]]) || (!SHUT[no[m + oy]] && !SHUT[we[m + sy * M + ox]]))) return false; i += sx; j += sy; u += ax; v += ay; } else if (u < v) { if (SHUT[we[m + ox]]) return false; i += sx; u += ax; } else { if (SHUT[no[m + oy]]) return false; j += sy; v += ay; } } return true;
  }
  /** the way to a place, or null when none is short enough. ex, ey: where the ear is now, if it moved a little. most: a longer way is of no use */
  to(tx: number, ty: number, ex = this.x, ey = this.y, most = Infinity): Way | null {
    const N = this.N, i = Math.floor(tx) - this.X, j = Math.floor(ty) - this.Y; if (i < 0 || j < 0 || i >= N || j >= N) return null; const k = j * N + i;
    // steps along and across are up to 8 percent longer than the way itself, and both ends lie somewhere in their tiles
    const far = most * 5.5 + 12; if (!this.spread(k, far) || this.cost[k] > far) return null;
    let q = this.ways.get(k); if (!q) {
      // back along the tiles, then from the ear on: each corner is the last tile that can be seen from the one before. d is counted from the first corner
      const P: number[] = []; for (let t = k, n = 0; n < 400; n++) { P.push(t); const c = this.cost[t]; if (!c) break; const a = this.from[t]; t -= DY[a] * N + DX[a]; } P.reverse(); const via: [number, number][] = []; let x = ex, y = ey, d = 0, n = 0;
      while (n < P.length - 1) { let m = n + 1; const at = (s: number): [number, number] => [this.X + (P[s] % N) + 0.5, this.Y + ((P[s] / N) | 0) + 0.5]; for (let s = n + 2; s < P.length; s++) { const [a, b] = at(s); if (!this.free(x, y, a, b)) break; m = s; } if (m >= P.length - 1) break; const [a, b] = at(m); if (via.length) d += Math.hypot(a - x, b - y); via.push([a, b]); x = a; y = b; n = m; }
      if (this.ways.size > 400) this.ways.clear(); let turn = 0; const Q = [[ex, ey], ...via, [this.X + i + 0.5, this.Y + j + 0.5]]; for (let c = 1; c < Q.length - 1; c++) { const a = Math.abs(Math.atan2(Q[c + 1][1] - Q[c][1], Q[c + 1][0] - Q[c][0]) - Math.atan2(Q[c][1] - Q[c - 1][1], Q[c][0] - Q[c - 1][0])); turn += a > Math.PI ? 2 * Math.PI - a : a; } this.ways.set(k, (q = { d, turn, via })); }
    const L = q.via, l = L.length, D = Math.hypot(tx - ex, ty - ey); if (!l) return { d: D, x: tx, y: ty, bends: 0, via: L }; return { d: Math.max(D, Math.hypot(L[0][0] - ex, L[0][1] - ey) + q.d + Math.hypot(tx - L[l - 1][0], ty - L[l - 1][1])), x: L[0][0], y: L[0][1], bends: Math.max(1, Math.round(q.turn / 1.4)), via: L };
  }
}

const lands = new WeakMap<object, Map<number, [number, number]>>();
/** How well sound carries here: 1 between houses and indoors, 0.8 in the woods, up to 1.3 over open land on a still night. Lying snow and wind swallow some of it */
export function carry(g: any, x: number, y: number): number {
  const w = g?.world; if (!w?.indoor || (w.cur ?? w.level ?? 0) || w.indoor(x, y)) return 1; let M = lands.get(w); if (!M) lands.set(w, (M = new Map())); const a = Math.floor(x / 8), b = Math.floor(y / 8), k = a * 65536 + b, t = g.t || 0; let L = M.get(k);
  if (!L || t - L[1] > 4 || t < L[1]) { // what stands around here changes slowly
    let n = 0, built = 0; const X = a * 8 + 4, Y = b * 8 + 4; for (const q of w.trees || []) if (q.x > X - 18 && q.x < X + 18 && q.y > Y - 18 && q.y < Y + 18) n++; for (let i = 0; i < 16; i++) { const r = i & 1 ? 26 : 13, c = i * 0.3927; if (w.indoor(X + Math.cos(c) * r, Y + Math.sin(c) * r)) built++; }
    const wood = clamp((n - 5) / 20), open = (1 - clamp(built / 4)) * (1 - wood); if (M.size > 200) M.clear(); M.set(k, (L = [1 - 0.2 * wood + 0.15 * open, t])); }
  const W = g.weather || {}, land = L[0], open = clamp((land - 1) / 0.15); return clamp(land * (1 + 0.13 * clamp(g.night ?? 0) * open) * (1 - 0.15 * clamp(W.cover ?? g.atmos?.lying?.snow ?? 0)) * (1 - 0.15 * clamp(((W.wind ?? 0) - 0.6) / 1.8)), 0.65, 1.3);
}

export interface Ear { /** how far the noise really carries here, metres */ r: number; /** how far away it seems from x, y: never less than the straight way */ far(x: number, y: number): number; /** give it back. far() after this knows no ways round any more, only the walls between */ done(): void }
const pool: Air[] = []; let turn = 0;
/** One noise at x, y that carries r metres, on the level in use. src decides what a wall takes: 'step' and 'player' are quiet. Hand it back with done(): a guard who hears it may shout, and that is a noise of its own */
export function earshot(g: any, x: number, y: number, r: number, src: string): Ear {
  const w = g.world, more = g.hearing?.matter || null, pass = src === 'step' || src === 'player' ? EARSHOT.quiet : EARSHOT.loud, reach = r * carry(g, x, y); let air: Air | null = null, over = false;
  const open = () => { const R = Math.min(EARSHOT.r, Math.ceil(reach / 8) * 8); air = pool.find((a) => !a.busy && a.fits(w, x, y, R)) || null; if (!air) { air = pool.filter((a) => !a.busy).sort((a, b) => a.used - b.used)[0] || null; if (!air || (pool.length < 4 && air.used)) pool.push((air = new Air())); air.flood(w, x, y, R); } air.busy = true; air.used = ++turn; return air; };
  return {
    r: reach,
    far(tx, ty) { const d = hyp(tx - x, ty - y); if (d >= reach) return d; const k = walls(w, x, y, tx, ty, more); if (k < 0.05) return d; const thru = d / Math.pow(pass, k); if (thru < d * 1.12 || over) return thru; /* a pane of glass: no way round is much nearer */ const way = (air || open()).to(tx, ty, x, y, /* nobody listens beyond this, animals listen the farthest */ Math.min(thru, reach * 1.4 + 4)); return way ? Math.max(d, Math.min(thru, way.d)) : thru; },
    done() { over = true; if (air) air.busy = false; air = null; },
  };
}
