// The air around the player as a grid: fog, smoke and rot gas per half metre. Walls and shut doors hold it back.
// Plain arrays, no engine imports, so test.ts can run it under node. The renderer uploads `px8` as a texture.
export const FN = 128, FS = .5, FW = FN * FS, SNAP = 8, SMAX = 1.6;
/** how much air gets through each Edge code: none, wall, window, broken window, door, open door, fence, chain, boards, rail, hedge, garage, arch, high wall, gate */
export const LEAK = [1, 0, 0, .7, .015, 1, .9, 1, .12, 1, .6, .01, 1, 0, .8];
export interface Air { wx: number; wy: number; version: number; wn: Uint8Array; ww: Uint8Array; fl: Uint8Array; mat: Uint8Array; idx(x: number, y: number): number }
export interface Sky { fog: number; rain: number; windX: number; windY: number; t: number; /** how far a fog bank has come, metres past the player's side of it; 999 = everywhere */ bank: number; bx: number; by: number; water: number; /** ground fog that never leaves a place, from land(x, y).misty */ misty?: number; /** standing banks: x, y, radius, thickness */ mist?: number[][]; /** smoke that hangs over burning country */ smog?: number }
const cl = (v: number, a = 0, b = 1) => v < a ? a : v > b ? b : v, NN = 64;
const nz = (() => { const a = new Float32Array(NN * NN); let s = 1234567; const r = () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5 | 0; return ((s ^ (s >>> 13)) >>> 0) / 4294967296; }; const oct = (n: number, w: number) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r(); for (let y = 0; y < NN; y++) for (let x = 0; x < NN; x++) { const X = x / NN * n, Y = y / NN * n, i = X | 0, j = Y | 0; let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p: number, k: number) => g[(k % n) * n + p % n]; a[y * NN + x] += w * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v); } }; oct(4, .5); oct(9, .32); oct(19, .18); return a; })();
/** smooth tiling noise, 0..1, one tile every 64 units */
export const air = (x: number, y: number) => { x -= Math.floor(x / NN) * NN; y -= Math.floor(y / NN) * NN; if (x >= NN) x = 0; if (y >= NN) y = 0; const i = x | 0, j = y | 0, u = x - i, v = y - j, k = (i + 1) & 63, l = (j + 1) & 63; return (nz[j * NN + i] * (1 - u) + nz[j * NN + k] * u) * (1 - v) + (nz[l * NN + i] * (1 - u) + nz[l * NN + k] * u) * v; };
export class Field {
  ox = 1e9; oy = 1e9; fog = new Float32Array(FN * FN); smoke = new Float32Array(FN * FN); rot = new Float32Array(FN * FN); ind = new Uint8Array(FN * FN); paved = new Uint8Array(FN * FN); wet = new Uint8Array(FN * FN); px = new Float32Array(FN * FN); py = new Float32Array(FN * FN); tmp = new Float32Array(FN * FN); px8 = new Uint8Array(FN * FN * 4); private p32 = new Uint32Array(this.px8.buffer); /** something in the air went to the graphics card last time */ private shown = false; private col = { p: new Int32Array(FN), u: new Float64Array(FN) }; private row = { p: new Int32Array(FN), u: new Float64Array(FN) }; ver = -1; dirty = true; acc = 0; total = 0;
  /** keep the grid under the player, carrying what is in it along */
  focus(w: Air, x: number, y: number, fresh = false) {
    const nx = Math.round((x - FW / 2) / SNAP) * SNAP, ny = Math.round((y - FW / 2) / SNAP) * SNAP, dx = (nx - this.ox) / FS, dy = (ny - this.oy) / FS, far = fresh || Math.abs(dx) >= FN || Math.abs(dy) >= FN;
    const over = Math.abs(x - this.ox - FW / 2) > SNAP * .75 || Math.abs(y - this.oy - FW / 2) > SNAP * .75; if (!far && !over) { if (w.version !== this.ver) this.walls(w); return; }
    for (const a of [this.fog, this.smoke, this.rot]) { if (far) { a.fill(0); continue; } this.tmp.fill(-1); const i0 = Math.max(0, -dx), i1 = Math.min(FN, FN - dx); for (let j = Math.max(0, -dy); j < Math.min(FN, FN - dy); j++) { const J = (j + dy) * FN + dx; this.tmp.set(a.subarray(J + i0, J + i1), j * FN + i0); } a.set(this.tmp); }
    this.ox = nx; this.oy = ny; this.walls(w); this.fresh = far; this.shifted = true;
  }
  fresh = true; shifted = false;
  private floors = new Map<number, { ox: number; oy: number; t: number; a: Float32Array[] }>();
  /** The player changes level: each has air of its own. What hung in the rooms of the old one waits there and thins out, and some of the smoke has gone up the stairs ahead of whoever climbs */
  level(w: Air, from: number, to: number, t: number, x: number, y: number) {
    const left: { ox: number; oy: number; t: number; a: Float32Array[] } = { ox: this.ox, oy: this.oy, t, a: [this.fog, this.smoke, this.rot].map((a) => a.slice()) }, was = this.floors.get(to); this.floors.set(from, left); this.floors.delete(to); this.focus(w, x, y, true); if (left.ox > 1e8) return;
    const fill = (q: typeof left, z: number, k: number) => { const src = q.a[z], a = [this.fog, this.smoke, this.rot][z], dx = (this.ox - q.ox) / FS, dy = (this.oy - q.oy) / FS; for (let j = Math.max(0, -dy); j < Math.min(FN, FN - dy); j++) for (let i = Math.max(0, -dx); i < Math.min(FN, FN - dx); i++) { const n = j * FN + i, v = src[(j + dy) * FN + i + dx] * k; if (this.ind[n] && v > a[n]) a[n] = v; } };
    if (was) for (let z = 0; z < 3; z++) fill(was, z, Math.exp(-Math.max(0, t - was.t) * (z ? .022 : .05))); if (to > from) fill(left, 1, .5 ** (to - from)); this.still = true;
  }
  /** so many seconds go by at once: smoke and stench thin out in the rooms of this level and of the others */
  age(secs: number) { const k = Math.exp(-secs * .022); for (const a of [this.smoke, this.rot]) for (let n = 0; n < a.length; n++) a[n] *= k; for (const q of this.floors.values()) q.t -= secs; }
  /** the air in the rooms was put there on purpose, so the first tick on a new level leaves it alone */ private still = false;
  walls(w: Air) {
    // the grid is twice as fine as the map: four of its squares share a tile, and only those on the tile's edge meet its wall
    const { ind, paved, wet, px, py } = this; this.ver = w.version; for (let j = 0; j < FN; j += 2) for (let i = 0; i < FN; i += 2) { const n = j * FN + i, m = n + FN, k = w.idx(this.ox + (i >> 1), this.oy + (j >> 1)); if (k < 0) { ind[n] = ind[n + 1] = ind[m] = ind[m + 1] = 0; px[n] = px[n + 1] = px[m] = px[m + 1] = py[n] = py[n + 1] = py[m] = py[m + 1] = 1; wet[n] = wet[n + 1] = wet[m] = wet[m + 1] = 0; continue; }
      const mat = w.mat[k]; ind[n] = ind[n + 1] = ind[m] = ind[m + 1] = w.fl[k] & 1; wet[n] = wet[n + 1] = wet[m] = wet[m + 1] = this.isWater(mat) ? 1 : 0; paved[n] = paved[n + 1] = paved[m] = paved[m + 1] = this.isPaved(mat) ? 1 : 0; px[n] = px[m] = LEAK[w.ww[k]] ?? 1; py[n] = py[n + 1] = LEAK[w.wn[k]] ?? 1; px[n + 1] = px[m + 1] = py[m] = py[m + 1] = 1; } this.dirty = true;
  }
  isPaved: (m: number) => boolean = () => false;
  isWater: (m: number) => boolean = () => false;
  at(x: number, y: number) { const i = Math.floor((x - this.ox) / FS), j = Math.floor((y - this.oy) / FS); return i < 0 || j < 0 || i >= FN || j >= FN ? -1 : j * FN + i; }
  get(a: Float32Array, x: number, y: number) { const k = this.at(x, y); return k < 0 ? 0 : Math.max(0, a[k]); }
  /** add (k > 0) or push out (k < 0) within r metres, only where nothing stands between */
  add(a: Float32Array, x: number, y: number, r: number, k: number) { const c = this.at(x, y); if (c < 0) return; const R = Math.max(1, Math.ceil(r / FS)), z = FS / r, ci = c % FN, cj = (c / FN) | 0, I = this.ind[c]; for (let j = Math.max(1, cj - R); j <= Math.min(FN - 2, cj + R); j++) for (let i = Math.max(1, ci - R); i <= Math.min(FN - 2, ci + R); i++) { const u = (i - ci) * z, v = (j - cj) * z, d = u * u + v * v; if (d >= 1) continue; const n = j * FN + i; if (this.ind[n] !== I) continue; const f = 1 - d; a[n] = k > 0 ? Math.min(SMAX, Math.max(0, a[n]) + k * f) : a[n] * (1 + k * f); } }
  /** one tick of about 1/12 s */
  step(dt: number, s: Sky) {
    const { fog, smoke, rot, ind, tmp, wet, ox, oy } = this, N = FN, fr = this.fresh, still = this.still; this.fresh = this.still = false; const wl = Math.hypot(s.windX, s.windY) || 1, ux = s.windX / wl, uy = s.windY / wl, old = s.misty || 0, mist = s.mist || [], smog = s.smog || 0, all = s.bank > 900, sky = s.fog !== 0 || mist.length > 0; let tot = 0;
    // fog settles towards what the sky asks for outdoors, and seeps in through whatever is open. Noise is only asked for where it can matter: most nights are clear
    const seep = dt * .22, come = dt * (s.bank < 900 ? 1.1 : .55), rise = fr ? 1 : Math.min(1, dt * 1.2), ax = s.t * s.windX * .16, ay = s.t * s.windY * .16, hx = s.t * s.windX * .12, hy = s.t * s.windY * .12;
    for (let j = 0, n = 0; j < N; j++) { const Y = oy + j * FS; for (let i = 0; i < N; i++, n++) { let want = 0; if (!ind[n]) { const X = ox + i * FS, over = wet[n] ? s.water : 0; if (sky || over) { const q = air(X * .31 - ax, Y * .31 - ay), b = all ? 1 : cl((s.bank - ((X - s.bx) * ux + (Y - s.by) * uy) + (air(X * .9 + s.t * .3, Y * .9) - .5) * 14) / 12); want = cl(s.fog * b * (.55 + q * .9) + (wet[n] ? s.water * (.5 + q) : 0)); if (old > .01) want += old * (.3 + 1.0 * cl((air(X * .8 - s.t * .22, Y * .8 + s.t * .13) - .43) * 5)); for (const m of mist) { const d = ((X - m[0]) ** 2 + (Y - m[1]) ** 2) / (m[2] * m[2]); if (d < 1) want += m[3] * (1 - d) * (.35 + q * 1.1); } } else if (old > .01) want = old * (.3 + 1.0 * cl((air(X * .8 - s.t * .22, Y * .8 + s.t * .13) - .43) * 5));
      if (want > 1) want = 1; if (smog > .003) { const h = smog * cl((air(X * .22 - hx, Y * .22 - hy) - .3) * 2.6); if (smoke[n] < h) smoke[n] += (h - smoke[n]) * rise; } } const f = fog[n]; if (f < 0 || fr) fog[n] = ind[n] ? still ? f : 0 : want; else if (f !== want) fog[n] = f + (want - f) * (ind[n] ? seep : come); } }
    let any = this.spread(fog, .16, 1) !== null;
    for (let z = 0; z < 2; z++) { const a = z ? rot : smoke, keepIn = z ? .05 : .022, keepOut = z ? .12 : .3 + s.rain * .25, drift = z ? .3 : 1;
      let some = false; for (let n = 0; n < N * N; n++) if (a[n] > .002) { some = true; break; } else a[n] = 0; if (!some) continue; any = true;
      const box = this.spread(a, z ? .1 : .2, z ? 1 : 2)!, vx = s.windX * drift * dt / FS, vy = s.windY * drift * dt / FS; tmp.set(a); const [x0, x1] = this.from(this.col, vx, box[0], box[2]), [y0, y1] = this.from(this.row, vy, box[1], box[3]), P = this.col.p, U = this.col.u, inside = 1 - keepIn * dt, outside = 1 - keepOut * dt;
      for (let j = y0; j <= y1; j++) { const q = this.row.p[j] * N, v = this.row.u[j]; for (let i = x0, n = j * N + x0; i <= x1; i++, n++) { if (ind[n]) { a[n] = tmp[n] * inside; continue; } const u = U[i], m = q + P[i]; a[n] = ind[m] || ind[m + 1] || ind[m + N] || ind[m + N + 1] ? tmp[n] * outside : ((tmp[m] * (1 - u) + tmp[m + 1] * u) * (1 - v) + (tmp[m + N] * (1 - u) + tmp[m + N + 1] * u) * v) * outside; } }
      for (let i = 0; i < N; i++) a[i] = a[(N - 1) * N + i] = a[i * N] = a[i * N + N - 1] = 0; }
    if (any) for (let n = 0; n < N * N; n++) tot += smoke[n]; this.total = tot; if (any || this.shown) this.dirty = true;
  }
  /** where the air of each column (or row) comes from, and which of them get any when all of it lies between lo and hi */
  private from(c: { p: Int32Array; u: Float64Array }, v: number, lo: number, hi: number) { let a = Math.max(1, lo), b = Math.min(FN - 2, hi); for (let i = 1; i < FN - 1; i++) { const X = cl(i - v, 0, FN - 1.01), p = X | 0; c.p[i] = p; c.u[i] = X - p; if (p + 1 >= lo && p <= hi) { if (i < a) a = i; if (i > b) b = i; } } return [a, b]; }
  /** lets air even out between neighbours, as far as walls let it. Only looks at the part of the grid with anything in it, and returns that: left, top, right, bottom */
  private spread(a: Float32Array, k: number, times: number): number[] | null {
    const N = FN, { px, py, tmp } = this; let x0 = N, y0 = N, x1 = -1, y1 = -1; for (let j = 0; j < N; j++) { const o = j * N; let i = 0, e = N - 1; while (i < N && a[o + i] === 0) i++; if (i === N) continue; while (a[o + e] === 0) e--; if (i < x0) x0 = i; if (e > x1) x1 = e; if (j < y0) y0 = j; y1 = j; } if (x1 < 0) return null;
    while (times-- > 0) { tmp.set(a); x1 = Math.min(N - 1, x1 + 1); y1 = Math.min(N - 1, y1 + 1); const i0 = Math.max(1, x0); for (let j = Math.max(1, y0); j <= y1; j++) { let n = j * N + i0, l = tmp[n - 1]; for (let i = i0; i <= x1; i++, n++) { const c = tmp[n], t = tmp[n - N]; if (l !== c) { const x = (l - c) * k * px[n]; a[n] += x; a[n - 1] -= x; } if (t !== c) { const y = (t - c) * k * py[n]; a[n] += y; a[n - N] -= y; } l = c; } } x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); }
    return [x0, y0, x1, y1];
  }
  pack() { const p = this.p32, { fog, smoke, rot, ind, paved } = this; let any = 0; for (let n = 0; n < FN * FN; n++) { const f = fog[n], s = smoke[n], r = rot[n], c = f === 0 && s === 0 && r === 0 ? 0 : (cl(f) * 255 | 0) | (cl(s / SMAX) * 255 | 0) << 8 | (cl(r) * 255 | 0) << 16; any |= c; p[n] = c | (ind[n] ? 255 : paved[n] * 90) << 24; } this.shown = any !== 0; this.dirty = false; return this.px8; }
  /** how much of the view between two points gets through, 1 = clear air */
  clear(x0: number, y0: number, x1: number, y1: number) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / .6)); let s = 0; for (let i = 0; i <= n; i++) { const k = this.at(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); if (k >= 0) s += Math.max(0, this.fog[k]) * .13 + this.smoke[k] * .85; } return Math.exp(-s * d / (n + 1)); }
}
