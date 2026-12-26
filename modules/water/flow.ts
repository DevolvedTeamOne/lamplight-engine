// Where moving water meets the map: walls, floors and stairs become the ground of src/flood.ts, and what comes out becomes g.waters.
// Water that the player walks away from is kept in blocks, seeps away by the clock, and goes on when they come back.
import type { Game } from '../../src/api';
import { BLOCK, BLOCKS, Flood, N, SILL, LEAK, Sheet, lay, lift, pack, terrain, unpack, type Pool, type Terrain, type Waters, type Wet } from '../../src/flood';
import { T, TEX } from '../../src/tex';
import { TAU, clamp, hyp } from '../../src/util';
import { AVOID } from './wade';
import type { FlowOptions, River, Source } from './types';

const soft = TEX.map((n) => /grass|dirt|mud|gravel|leaf|crop|plow|moss|snow|pine|sand|frost/.test(n)), road = TEX.map((n) => /asphalt|cobble/.test(n)), walk = TEX.indexOf('sidewalk'), CELLS = N * N, VOID = 255, HOLE = 64, LH = 3;
/** numbers in WaterField.tint, see src/water/looks.ts */ export const KIND = { lake: 1, river: 2, sea: 3, swamp: 4, flood: 5, cellar: 6, pool: 7 } as Record<string, number>;
/** what a full block may cost in a save */ const KEEP = 900;
/** metres of water by which a closed door gives way, and glass, and boards */ const BURST: Record<number, number> = { 4: 0.45, 11: 0.8, 2: 0.35, 8: 1.1, 14: 0.8 };

/** The strength and the way of a river at a place: fastest in the middle, slow at the banks. */
export function current(rivers: River[], x: number, y: number): [number, number] {
  let vx = 0, vy = 0, sum = 0; for (const r of rivers) { const hw = r.w / 2 + 1; for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy; if (!l2) continue; const t = clamp(((x - ax) * dx + (y - ay) * dy) / l2), d = hyp(ax + dx * t - x, ay + dy * t - y); if (d >= hw * 1.35) continue;
    const l = Math.sqrt(l2), k = Math.max(0.04, 1 - (d / hw) ** 2), w = (1 - d / (hw * 1.35)) ** 2; vx += (dx / l) * k * r.speed * w; vy += (dy / l) * k * r.speed * w; sum += w; } }
  return sum ? [vx / sum, vy / sum] : [0, 0];
}

export interface FlowHost { G: Game; /** metres of water in a lake at its usual height, for so many metres to the bank */ deep(shore: number, x: number, y: number): number; kind(x: number, y: number): string | null; wave(x: number, y: number, depth: number): number; /** a door or window gave way */ burst(x: number, y: number, lv: number, code: number): void }

export class Flow implements Waters {
  x0 = 1e9; y0 = 1e9; n = N; version = 0; field = new Float32Array(CELLS * 4); tint = new Uint8Array(CELLS * 4);
  flood = new Flood((l) => this.survey(l)); sources: Source[] = []; /** metres the open water stands above its usual height, and where that is heading */ high = 0; private goal: { to: number; rate: number } | null = null;
  private store = new Map<string, { d: Uint8Array; t: number }>(); private ver = -1; private level = 0; private slow = 0; private seen = 0; private mud = new Uint8Array(CELLS); private damp = new Float32Array(CELLS); private foam = new Float32Array(CELLS); private flowX = new Float32Array(CELLS); private flowY = new Float32Array(CELLS); private known = new Map<string, Float32Array>(); private kinds = new Uint8Array(CELLS); private dirty = true;
  /** paths of rivers near the window */ private near: River[] = [];
  constructor(private h: FlowHost, readonly opt: FlowOptions) { this.reset(); }
  private get w() { return this.h.G.world as any; }
  reset() { this.flood.sheets.clear(); this.store.clear(); this.high = this.opt.level || 0; this.goal = null; this.x0 = this.y0 = 1e9; this.sources = []; this.ver = -1; this.dirty = true; this.damp.fill(0); this.foam.fill(0); this.flood.pools = [{ level: 0, area: Infinity }, { level: 0, area: Infinity }, ...(this.opt.pools || []).map((p) => ({ level: p.level, area: p.area ?? p.w * p.h * 0.8 }))]; }

  // ---------- the ground ----------
  private survey(l: number): Terrain | null {
    const w = this.w; if (l && !w.layers.has(l)) return null; const t = this.flood.sheets.get(l)?.t || terrain(); this.read(l, t); return t;
  }
  private read(l: number, t: Terrain, s?: Sheet) {
    const w = this.w, o = this.opt, X0 = w.wx, Y0 = w.wy, pools = o.pools || []; w.at(l, () => {
      const { mat, fl, wn, ww } = w; for (let c = 0; c < CELLS; c++) {
        const i = c % N, j = (c / N) | 0, m = mat[c], a = SILL[ww[c]] ?? 0, b = SILL[wn[c]] ?? 0, la = LEAK[ww[c]] ?? 1, lb = LEAK[wn[c]] ?? 1; if (s && (t.sillW[c] !== Math.fround(a) || t.leakW[c] !== Math.fround(la) || t.sillN[c] !== Math.fround(b) || t.leakN[c] !== Math.fround(lb))) s.wake(i, j);
        t.sillW[c] = a; t.sillN[c] = b; t.leakW[c] = la; t.leakN[c] = lb; const ramp = w.ramps.size ? w.ramps.get(c) : null, up = ramp && ramp.lv === l; if (m === VOID && l < 0) { t.open[c] = 2; t.leakW[c] = t.leakN[c] = 0; if (i < N - 1) t.leakW[c + 1] = 0; continue; }
        t.open[c] = m === VOID || (fl[c] & HOLE && !up) ? 1 : 0; const ind = fl[c] & 1, X = X0 + i, Y = Y0 + j;
        if (m === T.water && !t.open[c]) { let p = l ? 2 : 1; if (!l) for (let q = 0; q < pools.length; q++) { const r = pools[q]; if (X >= r.x && Y >= r.y && X < r.x + r.w && Y < r.y + r.h) p = 3 + q; } t.pool[c] = p; t.sky[c] = 0; t.soak[c] = 0; if (!s || !t.bed[c]) t.bed[c] = -this.h.deep(l ? 1 : w.bank(X, Y) / 2, X + 0.5, Y + 0.5); continue; }
        t.pool[c] = 0; t.stair[c] = up ? 1 : 0; const own = o.ground?.(X + 0.5, Y + 0.5, l); t.bed[c] = up ? w.climb(ramp, X + 0.5, Y + 0.5) * LH : (own ?? (l ? 0 : ind ? 0.14 : road[m] ? 0 : m === walk ? 0.1 : 0.06)) - (t.open[c] ? 0.1 : 0);
        t.sky[c] = ind || l > 0 ? 0 : 1; const k = o.drain ?? 1; t.soak[c] = l < 0 ? 0 : k * (ind ? 0.0002 : soft[m] ? 0.0013 : 0.0006);
      }
      for (const q of w.spots) if (q.tag === 'drain') { const i = Math.floor(q.x) - X0, j = Math.floor(q.y) - Y0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (i + a >= 0 && j + b >= 0 && i + a < N && j + b < N) t.soak[(j + b) * N + i + a] = 0.02 * (q.data?.k ?? 1); }
    });
  }
  /** how far a tile's own look is known: mud, kind and the current of a river. Only for the level that is shown */
  private scene() {
    const w = this.w, l = this.level, R = this.near; w.at(l, () => { const { mat, fl } = w; for (let c = 0; c < CELLS; c++) { const m = mat[c], X = w.wx + (c % N), Y = w.wy + ((c / N) | 0), wat = m === T.water; this.mud[c] = wat ? 0 : fl[c] & 1 ? 60 : soft[m] ? 190 : 105; this.kinds[c] = wat ? KIND[this.h.kind(X + 0.5, Y + 0.5) || ''] || (l ? KIND.pool : R.length && this.cur(X, Y) ? KIND.river : KIND.lake) : l < 0 ? KIND.cellar : KIND.flood; } });
    this.flowX.fill(0); this.flowY.fill(0); if (l || !(R.length || this.opt.current)) return; for (let b = 0; b < BLOCKS * BLOCKS; b++) { const i0 = (b % BLOCKS) * BLOCK, j0 = Math.floor(b / BLOCKS) * BLOCK, d = this.block(w.wx + i0, w.wy + j0); if (d) for (let q = 0; q < BLOCK * BLOCK; q++) { const c = (j0 + (q >> 4)) * N + i0 + (q & 15); if (mat(w, c) === T.water) { this.flowX[c] = d[q * 2]; this.flowY[c] = d[q * 2 + 1]; } } }
  }
  private cur(X: number, Y: number) { const d = this.block(Math.floor(X / BLOCK) * BLOCK, Math.floor(Y / BLOCK) * BLOCK); if (!d) return false; const q = ((((Y % BLOCK) + BLOCK) % BLOCK) * BLOCK + (((X % BLOCK) + BLOCK) % BLOCK)) * 2; return !!(d[q] || d[q + 1]); }
  /** the current in one block of the world, worked out once */
  private block(x: number, y: number): Float32Array | null {
    const key = x + ',' + y, old = this.known.get(key); if (old) return old.length ? old : null; if (this.known.size > 400) this.known.clear(); const R = this.near.filter((r) => touches(r, x, y, BLOCK)), f = this.opt.current; if (!R.length && !f) { this.known.set(key, new Float32Array(0)); return null; }
    const d = new Float32Array(BLOCK * BLOCK * 2); for (let q = 0; q < BLOCK * BLOCK; q++) { const X = x + (q & 15) + 0.5, Y = y + (q >> 4) + 0.5, v = f?.(X, Y) || current(R, X, Y); d[q * 2] = v[0]; d[q * 2 + 1] = v[1]; } this.known.set(key, d); return d;
  }

  // ---------- the window moves ----------
  private key(l: number, b: number) { return `${(this.x0 / BLOCK) + (b % BLOCKS)},${(this.y0 / BLOCK) + Math.floor(b / BLOCKS)}` + (l ? '@' + l : ''); }
  private putAway() { const t = this.h.G.t; for (const [l, s] of this.flood.sheets) for (let b = 0; b < BLOCKS * BLOCKS; b++) { const k = this.key(l, b), d = lift(s, b); this.store.delete(k); if (d) this.store.set(k, { d, t }); } while (this.store.size > KEEP) this.store.delete(this.store.keys().next().value!); }
  private shift() {
    const w = this.w, G = this.h.G; if (this.x0 < 1e8) this.putAway(); this.x0 = w.wx; this.y0 = w.wy; this.flood.sheets.clear(); this.damp.fill(0); this.foam.fill(0); this.ver = w.version; this.near = (this.opt.rivers || []).filter((r) => touches(r, this.x0, this.y0, N));
    this.fetch(); this.ready(); this.dirty = true;
  }
  /** what was put away comes back, as far as its level is there by now */
  private fetch() {
    const w = this.w, G = this.h.G; if (this.store.size) for (let b = 0; b < BLOCKS * BLOCKS; b++) for (const l of w.levels as number[]) { const q = this.store.get(this.key(l, b)); if (!q) continue; const s = this.flood.sheet(l); if (!s) continue; lay(s, b, q.d, G.t - q.t); this.store.delete(this.key(l, b)); }
  }
  /** water behind a dam and rivers in spate stand by to run */
  private ready() {
    this.reach = false; if (this.flood.pools[0].level > 0.004 || (this.opt.pools || []).some((p) => p.x < this.x0 + N && p.y < this.y0 + N && p.x + p.w > this.x0 && p.y + p.h > this.y0)) this.shores();
  }

  // ---------- a moment ----------
  update(dt: number) {
    const w = this.w, G = this.h.G, o = this.opt, F = this.flood; if (w.wx !== this.x0 || w.wy !== this.y0) this.shift(); if (w.level !== this.level) { this.level = w.level; this.damp.fill(0); this.foam.fill(0); this.dirty = true; }
    if (w.version !== this.ver && G.t - this.seen > 0.2) { this.seen = G.t; this.ver = w.version; for (const [l, s] of F.sheets) if (!l || w.layers.has(l)) this.read(l, s.t, s); this.fetch(); this.dirty = true; }
    // the open water: tides, and high water that somebody ordered
    if (this.goal) { const d = this.goal.to - this.high, s = this.goal.rate * dt; if (Math.abs(d) <= s) { this.high = this.goal.to; this.goal = null; } else this.high += Math.sign(d) * s; } const tide = o.tide ? Math.sin(((G.day * 24 + G.hour) / (o.tide.hours || 12.4)) * TAU) * o.tide.metres : 0, open = this.high + tide, P = F.pools[0], was = P.level; P.level = open;
    if (open > 0.004 && Math.abs(open - was) > 1e-5 && !this.reach) this.shores(); if (open <= 0.004) this.reach = false; if (Math.abs(open - was) > 1e-5) { this.rise += Math.abs(open - was); if (this.rise > 0.01) { this.rise = 0; this.fade = true; F.sheets.get(0)?.stir(); if (open > 0) this.shores(); } }
    for (const s of [...this.sources]) this.pour(s, dt); const rain = o.rain === 0 ? 0 : (G.weather.rain || 0) > 0.25 ? G.weather.rain * (o.rain ?? 0.0012) : 0; if (rain && !F.sheets.has(0)) F.sheet(0);
    const moved = F.update(dt, rain); this.slow += dt; if (this.slow > 0.4) { this.slow = 0; this.press(); if (this.anyDamp) this.fade = true; } if (moved || this.dirty || this.fade) { if (this.dirty) this.scene(); this.show(this.dirty || this.fade); } this.dirty = this.fade = false;
  }
  private rise = 0; private reach = false; private anyDamp = false; private fade = false;
  /** open water above its banks: every block with a bank in it takes part */
  private shores() { const s = this.flood.sheet(0); if (!s) return; this.reach = true; const { pool } = s.t; for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i++) { const c = j * N + i; if (pool[c] && ((i && !pool[c - 1]) || (i < N - 1 && !pool[c + 1]) || (j && !pool[c - N]) || (j < N - 1 && !pool[c + N]))) s.wake(i, j); } }
  private pour(s: Source, dt: number) {
    let v = s.rate * dt; if (s.left !== undefined) { if (Math.abs(v) >= s.left) v = Math.sign(v) * s.left; s.left -= Math.abs(v); } const i = Math.floor(s.x) - this.x0, j = Math.floor(s.y) - this.y0; if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) { s.owed = clamp((s.owed || 0) + v, -3000, 3000); } else { if (s.owed) { const k = Math.abs(s.owed) < 0.01 ? s.owed : s.owed * Math.min(1, dt * 1.5); s.owed -= k; v += k; } this.flood.sheet(s.lv || 0)?.add(i, j, v, s.r ?? 1); }
    if (s.left !== undefined && s.left <= 0 && !s.owed) this.sources.splice(this.sources.indexOf(s), 1);
  }
  /** doors and windows that hold back too much */
  private press() {
    const w = this.w; for (const [l, s] of this.flood.sheets) { const hits: [number, number, 'n' | 'w', number][] = []; w.at(l, () => { for (let b = 0; b < BLOCKS * BLOCKS; b++) { if (!s.awake[b] && !s.wet[b]) continue; const x = (b % BLOCKS) * BLOCK, y = Math.floor(b / BLOCKS) * BLOCK; for (let j = Math.max(1, y); j < y + BLOCK; j++) for (let i = Math.max(1, x); i < x + BLOCK; i++) { const c = j * N + i, e = w.ww[c], f = w.wn[c]; for (const [code, d, q] of [[e, 'w', c - 1], [f, 'n', c - N]] as [number, 'n' | 'w', number][]) { const lim = BURST[code]; if (!lim) continue; const A = this.top(s, c), B = this.top(s, q); if (Math.abs(A - B) < lim || Math.max(A, B) - Math.max(s.t.bed[c], s.t.bed[q]) < (SILL[code] || 0) + 0.3) continue; hits.push([i, j, d, code]); } } } });
      const g = this.h.G as any; // where buildings break, src/wreck.ts decides what is left of the door
      for (const [i, j, d, code] of hits.slice(0, 3)) { const X = this.x0 + i, Y = this.y0 + j; let gave = true; w.at(l, () => { if (g.breaking && g.wreck) { g.wreck.hit({ x: X, y: Y, d }, 90, 'water'); gave = w.edge(X, Y, d) !== code; } else w.setEdge(X, Y, d, code === 4 || code === 14 ? 5 : code === 2 ? 3 : 0); }); if (!gave) continue; s.wake(i, j); this.h.burst(X + (d === 'n' ? 0.5 : 0), Y + (d === 'w' ? 0.5 : 0), l, code); } }
  }
  private top(s: Sheet, c: number) { const p = s.t.pool[c]; return p ? this.flood.pools[p - 1].level : s.t.bed[c] + s.h[c]; }

  // ---------- what others see ----------
  private show(all: boolean) {
    const l = this.level, s = this.flood.sheets.get(l), { field: F, tint: C, damp, foam, mud, flowX, flowY, kinds } = this, t = this.h.G.t; let any = false; this.version++; if (!s) { this.plain(); this.w.deep?.fill(0); return; } const { pool, bed, leakW, leakN, open, stair } = s.t, { h, qx, qy } = s, P = this.flood.pools;
    for (let b = 0; b < BLOCKS * BLOCKS; b++) { if (!all && !s.run[b] && !s.wet[b]) continue; const x = (b % BLOCKS) * BLOCK, y = Math.floor(b / BLOCKS) * BLOCK; for (let j = y; j < y + BLOCK; j++) for (let i = x; i < x + BLOCK; i++) {
      const c = j * N + i, o = c * 4, p = pool[c], d = p ? P[p - 1].level - bed[c] : h[c]; if (p || d > 0.008) {
        const f = Math.max(d, 0.06), wild = p ? Math.min(1, d) : 1, fx = clamp((((qx[c] + (i < N - 1 ? qx[c + 1] : 0)) / 2) / f) * wild, -5, 5) + flowX[c], fy = clamp((((qy[c] + (j < N - 1 ? qy[c + N] : 0)) / 2) / f) * wild, -5, 5) + flowY[c], sp = hyp(fx, fy), surf = p ? P[p - 1].level : stair[c] ? bed[c] + d : d, froth = clamp((sp - 1.6) / 4.5) * clamp(d * 8); foam[c] = Math.max(froth, foam[c] * 0.93);
        F[o] = surf; F[o + 1] = d; F[o + 2] = fx; F[o + 3] = fy; C[o] = p ? clamp(this.high * 0.5) * 200 : Math.round(mud[c] * clamp(0.55 + sp * 0.4)); C[o + 1] = kinds[c]; C[o + 2] = 255; C[o + 3] = Math.round(foam[c] * 255); if (!p) { damp[c] = t; any = true; }
      } else {
        // dry. Beside water it knows how high that stands, so the edge comes out smooth
        let q = 0, m = 0, kd = 0; const look = (k: number, leak: number) => { if (leak < 0.2) return; const v = pool[k] ? P[pool[k] - 1].level - bed[k] : h[k]; if (v > 0.008) { q += pool[k] ? P[pool[k] - 1].level : v; m++; kd = kinds[k]; } }; if (i) look(c - 1, leakW[c]); if (i < N - 1) look(c + 1, leakW[c + 1]); if (j) look(c - N, leakN[c]); if (j < N - 1) look(c + N, leakN[c + N]);
        if (!m && i && j && i < N - 1 && j < N - 1) { look(c - N - 1, Math.min(leakW[c], leakN[c - 1])); look(c - N + 1, Math.min(leakW[c + 1], leakN[c + 1])); look(c + N - 1, Math.min(leakW[c], leakN[c + N - 1])); look(c + N + 1, Math.min(leakW[c + 1], leakN[c + N + 1])); }
        const su = m ? q / m : 0, k = damp[c] ? 1 - (t - damp[c]) / 100 : 0; F[o] = su; F[o + 1] = m ? -Math.max(0.03, Math.abs(su) * 0.5) : 0; F[o + 2] = F[o + 3] = 0; foam[c] = 0; C[o] = m ? mud[c] : 0; C[o + 1] = kd; C[o + 2] = k > 0 ? Math.round(k * 255) : 0; C[o + 3] = 0; if (k > 0) any = true; else damp[c] = 0; if (open[c] === 1 && m) F[o + 1] = -0.5;
      } } }
    this.anyDamp = any; const D = (this.w.deep ||= new Uint8Array(CELLS)); for (let c = 0; c < CELLS; c++) D[c] = !pool[c] && h[c] > AVOID ? 1 : 0;
  }
  /** nothing has ever flowed on this level: only lakes and rivers as the map has them */
  private plain() {
    const w = this.w, l = this.level, { field: F, tint: C } = this, up = l ? 0 : this.flood.pools[0].level; w.at(l, () => { const m = w.mat; for (let c = 0; c < CELLS; c++) { const o = c * 4, X = w.wx + (c % N), Y = w.wy + ((c / N) | 0); if (m[c] === T.water) { F[o] = up; F[o + 1] = up + this.h.deep(l ? 1 : w.bank(X, Y) / 2, X + 0.5, Y + 0.5); F[o + 2] = this.flowX[c]; F[o + 3] = this.flowY[c]; C[o] = 0; C[o + 1] = this.kinds[c]; C[o + 2] = 255; C[o + 3] = Math.round(clamp((hyp(this.flowX[c], this.flowY[c]) - 1.1) / 2.4) * 255); } else { F[o + 2] = F[o + 3] = 0; const i = c % N, q = i && m[c - 1] === T.water ? c - 1 : i < N - 1 && m[c + 1] === T.water ? c + 1 : c >= N && m[c - N] === T.water ? c - N : c < CELLS - N && m[c + N] === T.water ? c + N : -1, wet = q >= 0; F[o] = wet ? up : 0; F[o + 1] = wet ? -0.15 : 0; C[o + 1] = wet ? this.kinds[q] : 0; C[o] = C[o + 2] = C[o + 3] = 0; } } }); this.anyDamp = false;
  }
  /** Water at a place, on the player's level or another. depth 0 is dry. Smooth from tile to tile, but never through a wall. */
  at(x: number, y: number, lv = this.level): Wet {
    const i = Math.floor(x) - this.x0, j = Math.floor(y) - this.y0; if (i < 0 || j < 0 || i >= N || j >= N) return { depth: 0, vx: 0, vy: 0 }; const c = j * N + i;
    if (lv !== this.level) { const s = this.flood.sheets.get(lv); if (!s || s.t.open[c]) return { depth: 0, vx: 0, vy: 0 }; const p = s.t.pool[c], d = p ? this.flood.pools[p - 1].level - s.t.bed[c] : s.h[c], f = Math.max(0.1, d); return { depth: d, top: p ? this.flood.pools[p - 1].level : (s.t.stair[c] ? s.t.bed[c] : 0) + d, vx: d ? clamp(s.qx[c] / f, -4, 4) : 0, vy: d ? clamp(s.qy[c] / f, -4, 4) : 0 }; }
    const F = this.field, C = this.tint; if (F[c * 4 + 1] <= 0) return { depth: 0, vx: 0, vy: 0 }; const u = x - this.x0 - 0.5, v = y - this.y0 - 0.5, a = Math.floor(u), b = Math.floor(v), fx = u - a, fy = v - b; let W = 0, d = 0, top = 0, vx = 0, vy = 0;
    for (let q = 0; q < 4; q++) { const X = a + (q & 1), Y = b + (q >> 1); if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const o = (Y * N + X) * 4; if (F[o + 1] <= 0 || C[o + 1] !== C[c * 4 + 1] || Math.abs(F[o] - F[c * 4]) > 0.35) continue; const k = (q & 1 ? fx : 1 - fx) * (q >> 1 ? fy : 1 - fy); W += k; d += F[o + 1] * k; top += F[o] * k; vx += F[o + 2] * k; vy += F[o + 3] * k; }
    if (!W) return { depth: F[c * 4 + 1], top: F[c * 4], vx: 0, vy: 0 }; d /= W; return { depth: d, top: top / W, vx: vx / W, vy: vy / W, wave: this.h.wave(x, y, d) };
  }
  /** height of the still surface above the floor; 0 where there is none */
  surface(x: number, y: number) { const i = Math.floor(x) - this.x0, j = Math.floor(y) - this.y0; return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.field[(j * N + i) * 4]; }

  /** a number from KIND */ kindAt(x: number, y: number) { const i = Math.floor(x) - this.x0, j = Math.floor(y) - this.y0; return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.tint[(j * N + i) * 4 + 1]; }
  /** something falls in; the module fills this in */ splash: (x: number, y: number, mass: number, speed: number) => void = () => {};
  // ---------- to use from a game ----------
  /** Litres at once: a bucket, a tank that bursts. Below nothing takes water away. */
  add(x: number, y: number, litres: number, lv = this.level) { const i = Math.floor(x) - this.x0, j = Math.floor(y) - this.y0; if (i < 0 || j < 0 || i >= N || j >= N) return; const m = Math.abs(litres) / 1000; this.flood.sheet(lv)?.add(i, j, litres / 1000, m > 40 ? 4 : m > 8 ? 2 : m > 1 ? 1 : 0); }
  /** Water that keeps coming, by name. rate in cubic metres a second (a burst main 0.4, a broken dyke 10), below 0 is a pump. left: how much there is in all. The same name again changes it. */
  source(s: Source) { const old = this.sources.find((q) => q.id === s.id); if (old) Object.assign(old, s); else this.sources.push({ ...s }); }
  stop(id: string) { this.sources = this.sources.filter((s) => s.id !== id); }
  /** Rivers and lakes rise or fall to this many metres above their usual height, within secs. Above 0 they leave their banks. */
  raise(metres: number, secs = 60) { this.goal = { to: metres, rate: Math.max(0.0005, Math.abs(metres - this.high) / Math.max(0.1, secs)) }; }
  /** the height behind a dam, by its place in the list of pools */ pool(n: number): Pool | undefined { return this.flood.pools[2 + n]; }
  /** all flood water is gone at once, everywhere */
  dry() { this.flood.sheets.clear(); this.store.clear(); this.sources = []; this.damp.fill(0); this.foam.fill(0); this.dirty = true; if (this.x0 < 1e8) this.ready(); }
  save() { if (this.x0 < 1e8) this.putAway(); return { v: 1, high: +this.high.toFixed(3), goal: this.goal, src: this.sources, pools: this.flood.pools.slice(2).map((p) => +p.level.toFixed(3)), b: [...this.store].map(([k, q]) => [k, pack(q.d), Math.round(q.t)]) }; }
  load(d: any) { this.reset(); if (!d) return; this.high = d.high ?? this.high; this.goal = d.goal || null; this.sources = d.src || []; (d.pools || []).forEach((v: number, i: number) => { if (this.flood.pools[2 + i]) this.flood.pools[2 + i].level = v; }); for (const [k, s, t] of d.b || []) this.store.set(k, { d: unpack(s), t }); }
}
const mat = (w: any, c: number) => w.layers.get(0) === undefined || w.cur === 0 ? w.mat[c] : w.layers.get(0).mat[c];
const touches = (r: River, x: number, y: number, s: number) => { const p = r.w; for (let i = 0; i + 1 < r.pts.length; i++) { const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1]; if (Math.max(ax, bx) + p < x || Math.min(ax, bx) - p > x + s || Math.max(ay, by) + p < y || Math.min(ay, by) - p > y + s) continue; return true; } return false; };
