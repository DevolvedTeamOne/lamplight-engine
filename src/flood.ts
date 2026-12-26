// Water that moves: it runs downhill, through doors, down stairs, finds its level and drains away again. No map, no drawing, no sound in here.
// Every tile holds metres of water, every border between two tiles a flow (the "local inertial" form of the shallow water equations, which flood maps use).
// What leaves one tile arrives in the next, so not a drop is lost. Only blocks where something moves are worked on, so still water costs nothing.
import { clamp } from './util';
import type { WaterField } from './water/field';

/** tiles on each side: the window of the World */ export const N = 160;
const B = 16, BN = N / B, G = 9.8, /** storey */ LH = 3, /** less than this does not flow */ FILM = 0.004, /** seconds of one step, and of one when much of the window flows */ TICK = 0.05, LONG = 0.1, MANY = 45;
/** By edge code (Edge in api.ts): how high water has to stand to get past, and how much of it gets through. Closed doors leak underneath, closed windows hold. */
export const SILL = [0, 99, 0.9, 0.9, 0, 0, 0, 0, 0.9, 0, 0, 0, 0, 99, 0, 99], LEAK = [1, 0, 0.02, 1, 0.1, 1, 0.9, 1, 0.3, 1, 0.8, 0.06, 1, 0, 0.9, 0];

/** A body of open water with one surface: a river, a lake, what a dam holds back. */
export interface Pool { /** metres from street height to the surface; below 0 it stays in its bed */ level: number; /** square metres. A lake without end keeps its level whatever flows out */ area: number }
/** What the water runs over, on one level. Tiles are counted row by row, x first. */
export interface Terrain {
  /** height of the floor in metres, 0 is the street */ bed: Float32Array;
  /** by tile, for its west and its north side: height of the sill above the floors, and the share that gets through */ sillW: Float32Array; sillN: Float32Array; leakW: Float32Array; leakN: Float32Array;
  /** 1 + index of the pool a tile belongs to, 0 is land */ pool: Uint8Array;
  /** 1 where the floor is open and water falls to the level below, 2 where nothing can be, as in solid rock */ open: Uint8Array;
  /** 1 where the floor is really drawn as high as bed says: stairs. Everywhere else the picture is flat */ stair: Uint8Array;
  /** metres per second that seep away */ soak: Float32Array; /** 1 where rain falls in */ sky: Uint8Array;
}
export const terrain = (): Terrain => ({ bed: new Float32Array(N * N), sillW: new Float32Array(N * N), sillN: new Float32Array(N * N), leakW: new Float32Array(N * N).fill(1), leakN: new Float32Array(N * N).fill(1), pool: new Uint8Array(N * N), open: new Uint8Array(N * N), stair: new Uint8Array(N * N), soak: new Float32Array(N * N), sky: new Uint8Array(N * N) });

/** The water on one level. */
export class Sheet {
  h = new Float32Array(N * N); /** square metres per second across the west and the north side of a tile */ qx = new Float32Array(N * N); qy = new Float32Array(N * N); private k = new Float32Array(N * N);
  /** seconds a block stays awake */ awake = new Float32Array(BN * BN); /** blocks that hold any water */ wet = new Uint8Array(BN * BN); run = new Uint8Array(BN * BN);
  constructor(public t: Terrain) { }
  /** something changed here: look again */
  wake(i: number, j: number) { const a = i >> 4, b = j >> 4; if (a >= 0 && b >= 0 && a < BN && b < BN) this.awake[b * BN + a] = 1.2; }
  stir() { for (let b = 0; b < BN * BN; b++) if (this.wet[b]) this.awake[b] = 1.2; }
  /** which blocks take part: those awake and everything around them */
  private plan() { const { run, awake } = this; let any = false; run.fill(0); for (let b = 0; b < BN; b++) for (let a = 0; a < BN; a++) if (awake[b * BN + a] > 0) { any = true; for (let j = Math.max(0, b - 1); j <= Math.min(BN - 1, b + 1); j++) for (let i = Math.max(0, a - 1); i <= Math.min(BN - 1, a + 1); i++) run[j * BN + i] = 1; } return any; }
  step(dt: number, pools: Pool[]): boolean {
    if (!this.plan()) return false; const { h, qx, qy, k: K, run, awake, wet } = this, { bed, sillW, sillN, leakW, leakN, pool, open } = this.t;
    // 1. how much wants to cross each border. A little of the neighbours' flow goes into it, or fast water would turn into a chequered pattern
    const flow = (q: number, a: number, b: number, sill: number, leak: number) => {
      const za = bed[a], zb = bed[b], pa = pool[a], pb = pool[b], A = pa ? pools[pa - 1].level : za + h[a], C = pb ? pools[pb - 1].level : zb + h[b], hf = Math.max(A, C) - Math.max(za, zb, pa ? -99 : za + sill, pb ? -99 : zb + sill);
      if (hf <= FILM || (pa && pb)) return 0; const u = (4 * q) / hf, /* a slow slosh dies down, a torrent does not */ n = (q + G * hf * dt * (A - C)) / (1 + (dt * 0.15) / (1 + u * u) + (G * dt * 0.0011 * Math.abs(q)) / (hf * hf * Math.cbrt(hf))), top = hf * Math.sqrt(G * hf) * leak; return n > top ? top : n < -top ? -top : n;
    };
    for (let b = 0; b < BN * BN; b++) { if (!run[b]) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) {
      const c = j * N + i; if (!i || (i === x0 && !run[b - 1]) || leakW[c] === 0 || (h[c] <= FILM && h[c - 1] <= FILM && !pool[c] && !pool[c - 1])) qx[c] = 0; else qx[c] = flow(i < N - 1 ? qx[c] * 0.8 + (qx[c - 1] + qx[c + 1]) * 0.1 : qx[c], c - 1, c, sillW[c], leakW[c]);
      if (!j || (j === y0 && !run[b - BN]) || leakN[c] === 0 || (h[c] <= FILM && h[c - N] <= FILM && !pool[c] && !pool[c - N])) qy[c] = 0; else qy[c] = flow(j < N - 1 ? qy[c] * 0.8 + (qy[c - N] + qy[c + N]) * 0.1 : qy[c], c - N, c, sillN[c], leakN[c]); } }
    // 2. nobody gives more than they have
    for (let b = 0; b < BN * BN; b++) { if (!run[b]) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) {
      const c = j * N + i, e = i < N - 1 ? qx[c + 1] : 0, s = j < N - 1 ? qy[c + N] : 0, out = (Math.max(0, -qx[c]) + Math.max(0, e) + Math.max(0, -qy[c]) + Math.max(0, s)) * dt; K[c] = pool[c] ? 1 : out > h[c] ? h[c] / out : 1; } }
    // 3. it moves
    for (let b = 0; b < BN * BN; b++) { if (!run[b]) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) { const c = j * N + i; if (qx[c]) qx[c] *= K[qx[c] > 0 ? c - 1 : c]; if (qy[c]) qy[c] *= K[qy[c] > 0 ? c - N : c]; } }
    for (let b = 0; b < BN * BN; b++) { if (!run[b]) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; let busy = 0, any = 0; for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) {
      const c = j * N + i, net = (qx[c] - (i < N - 1 ? qx[c + 1] : 0) + qy[c] - (j < N - 1 ? qy[c + N] : 0)) * dt, m = Math.max(Math.abs(qx[c]), Math.abs(qy[c])); if (m > busy) busy = m;
      if (pool[c]) { if (net) { const p = pools[pool[c] - 1]; p.level += net / p.area; } continue; } if (net) h[c] = Math.max(0, h[c] + net); if (h[c] > any) any = h[c]; if (open[c] === 1 && h[c] > 0) busy = 1; }
      // the edge of the window is not the edge of the world: there it runs on, out of sight
      if (x0 === 0 || y0 === 0 || x0 === N - B || y0 === N - B) { for (let q = 0; q < B; q++) { if (!x0) h[(y0 + q) * N] *= 0.97; if (x0 === N - B) h[(y0 + q) * N + N - 1] *= 0.97; if (!y0) h[x0 + q] *= 0.97; if (y0 === N - B) h[(N - 1) * N + x0 + q] *= 0.97; } }
      wet[b] = any > 0 ? 1 : 0; awake[b] = busy > 0.002 + any * 0.006 ? 1.2 : Math.max(0, awake[b] - dt); }
    for (let b = 0; b < BN * BN; b++) if (run[b] && awake[b] <= 0 && !this.near(b)) this.still(b);
    return true;
  }
  private near(b: number) { const x = b % BN, y = Math.floor(b / BN); for (let j = Math.max(0, y - 1); j <= Math.min(BN - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(BN - 1, x + 1); i++) if (this.awake[j * BN + i] > 0) return true; return false; }
  private still(b: number) { const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; for (let j = y0; j < y0 + B; j++) { this.qx.fill(0, j * N + x0, j * N + x0 + B); this.qy.fill(0, j * N + x0, j * N + x0 + B); } }
  /** water from above or below the page: a pipe, rain, a bucket. Cubic metres; less than nothing takes some away. Returns what was really added */
  add(i: number, j: number, m3: number, r = 0): number {
    let n = 0; const L: number[] = []; for (let y = Math.max(0, j - r); y <= Math.min(N - 1, j + r); y++) for (let x = Math.max(0, i - r); x <= Math.min(N - 1, i + r); x++) { const c = y * N + x; if ((x - i) ** 2 + (y - j) ** 2 <= r * r + 0.5 && !this.t.pool[c] && this.t.open[c] !== 2) L.push(c); }
    for (const c of L) { const v = Math.max(-this.h[c], m3 / L.length); this.h[c] += v; n += v; if (this.h[c] > 0) this.wet[(Math.floor(c / N) >> 4) * BN + ((c % N) >> 4)] = 1; } if (n) this.wake(i, j); return n;
  }
  /** seeping away and rain, once in a while; secs since the last time. Returns true when the picture changed */
  weather(secs: number, rain: number): boolean {
    const { h, wet } = this, { soak, sky, pool, open, bed } = this.t; let any = false; for (let b = 0; b < BN * BN; b++) { if (!wet[b] && !rain) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; let left = false, low = 9, high = -9;
      for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) { const c = j * N + i; if (pool[c] || open[c]) continue; let v = h[c]; if (rain && sky[c]) v += rain * secs; if (v > 0) { v -= soak[c] * secs; if (v < (rain ? 0 : 0.0005)) v = 0; h[c] = v; any = true; if (v) { left = true; if (v > FILM) { const s = bed[c] + v; if (s < low) low = s; if (s > high) high = s; } } } }
      if (left && high - low > 0.03 && rain) this.awake[b] = Math.max(this.awake[b], 0.6); if (left && !wet[b]) wet[b] = 1; else if (!left) wet[b] = 0; }
    return any;
  }
  get volume() { let s = 0; for (const v of this.h) s += v; return s; }
}

/** g.waters: null in a game without flowing water. modules/water makes it with the option `flow`. */
export interface Waters extends WaterField {
  /** water at a place, on the player's level unless another is given. depth 0 is dry, top is the height of the surface above the floor */ at(x: number, y: number, lv?: number): Wet;
  /** litres at once, below 0 takes some away */ add(x: number, y: number, litres: number, lv?: number): void;
  /** something falls in or ploughs through: kilograms and metres a second. Makes rings and the sound, and sends 'splash' { x, y, z, k, kind }, k from 0 for a step to 1 for a car, kind by name, as 'flood' */ splash(x: number, y: number, mass: number, speed: number): void;
}
/** All levels together, with stairs and holes between them. */
export class Flood {
  sheets = new Map<number, Sheet>(); pools: Pool[] = []; private left = 0; private slow = 0; /** blocks at work, of 100 on each level */ busy = 0;
  /** gives the ground of a level that water has reached for the first time, or null when there is none */ constructor(private survey: (level: number) => Terrain | null) { }
  sheet(l: number) { let s = this.sheets.get(l); if (!s) { const t = this.survey(l); if (!t) return null; this.sheets.set(l, (s = new Sheet(t))); } return s; }
  /** rain in metres a second on open ground. True when anything moved */
  update(dt: number, rain = 0): boolean {
    let moved = false; const tick = this.busy > MANY ? LONG : TICK; this.left = Math.min(this.left + dt, 0.2); for (; this.left >= tick; this.left -= tick) moved = this.step(tick) || moved;
    if ((this.slow += dt) > 0.5) { for (const [l, s] of this.sheets) moved = s.weather(this.slow, l ? 0 : rain) || moved; this.slow = 0; } return moved;
  }
  step(dt: number) { let any = false; this.busy = 0; for (const [l, s] of [...this.sheets].sort((a, b) => b[0] - a[0])) { const on = s.step(dt, this.pools); any = on || any; if (on) { for (const r of s.run) this.busy += r; } if (on || this.sheets.get(l - 1)?.awake.some((v) => v > 0)) this.fall(l, s); } return any; }
  /** through the open floor to the level below; a cellar that is full to the ceiling gives it back */
  private fall(l: number, s: Sheet) {
    const { open } = s.t; let d = this.sheets.get(l - 1) || null; for (let b = 0; b < BN * BN; b++) { if (!s.run[b] && !(d && d.run[b])) continue; const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; for (let j = y0; j < y0 + B; j++) for (let i = x0; i < x0 + B; i++) {
      const c = j * N + i; if (open[c] !== 1 || (s.h[c] <= 0 && !(d && d.t.bed[c] + d.h[c] > LH))) continue; d ||= this.sheet(l - 1); if (!d) return; if (d.t.open[c] === 2) continue; const room = LH - d.t.bed[c] - d.h[c], v = clamp((s.h[c] + room) / 2, -d.h[c], s.h[c]); const m = room > s.h[c] ? s.h[c] : v; if (!m) continue; s.h[c] -= m; d.h[c] += m; if (Math.abs(m) > 0.0005) { d.wake(i, j); s.wake(i, j); } d.wet[b] = 1; } }
  }
  /** let it run for a while without anybody looking, as after a load */
  settle(secs: number) { for (let t = 0; t < secs; t += TICK) if (!this.step(TICK)) return; }
  get volume() { let v = 0; for (const s of this.sheets.values()) v += s.volume; return v; }
}

// ---------- things in the water ----------
/** Water at a place: metres of it above the floor, and where it goes. */
export interface Wet { depth: number; /** height of the still surface above the floor of the level: the depth on flooded land, about 0 in a lake, whose bed lies lower. Missing means the depth */ top?: number; vx: number; vy: number; /** the swell here, metres above the still surface */ wave?: number }
/** Anything loose. z is its underside above the floor of the level, density 1 weighs as much as water: cork .2, wood .6, a body .98, a brick 2, iron 7. */
export interface Floater { x: number; y: number; z: number; vx: number; vy: number; vz: number; /** radius */ r: number; h: number; density: number }
/** How deep something lies in the water when it is at rest, as a share of its height; 1 and more sinks. */
export const draught = (o: { density: number }) => o.density;
/** One moment in the water: lifted, slowed and carried along. Moves z only; x and y are for the owner to move by vx and vy, because walls are theirs. Returns how much of it is under water, 0 to 1. */
export function buoy(o: Floater, w: Wet, dt: number): number {
  const still = w.top ?? w.depth, bed = Math.min(0, still - w.depth), top = w.depth > 0 ? still + (w.wave || 0) : bed, sub = clamp((top - o.z) / o.h), heavy = Math.max(0.15, o.density); if (sub <= 0) { o.vz -= G * dt; o.z += o.vz * dt; if (o.z <= bed) { o.z = bed; if (o.vz < 0) o.vz = 0; } return 0; }
  o.vz += (clamp(G * (sub / heavy - 1), -G, G * 2) - o.vz * (2 + 5 * sub)) * dt; o.z += o.vz * dt; const down = o.z <= bed; if (down) { o.z = bed; if (o.vz < 0) o.vz = 0; }
  // resting on the ground it takes a strong flow to move it: light things go first
  const hold = down ? Math.max(0, 1 - sub / heavy) : 0, sp = Math.hypot(w.vx, w.vy), grip = hold ? clamp((sp * sp * sub) / (hold * heavy * 4)) : 1, k = 1 - Math.exp((-1.6 * sub * dt) / Math.sqrt(heavy)); o.vx += (w.vx * grip - o.vx) * k; o.vy += (w.vy * grip - o.vy) * k; if (hold) { const f = Math.exp(-7 * hold * (1 - grip) * dt); o.vx *= f; o.vy *= f; } return sub;
}

// ---------- saving ----------
/** depths of a block in steps of 2 cm, short: runs of the same number */
export function pack(h: Float32Array | Uint8Array): string { let s = ''; for (let i = 0; i < h.length;) { const v = h[i]; let n = 1; while (n < 94 && i + n < h.length && h[i + n] === v) n++; s += String.fromCharCode(33 + n) + v.toString(36).padStart(2, '0'); i += n; } return s; }
export function unpack(s: string, n = B * B): Uint8Array { const o = new Uint8Array(n); let i = 0; for (let k = 0; k + 2 < s.length + 0 && i < n; k += 3) { const c = s.charCodeAt(k) - 33, v = parseInt(s.slice(k + 1, k + 3), 36) || 0; o.fill(v, i, Math.min(n, i + c)); i += c; } return o; }
/** one block of a sheet as steps of 2 cm, or null when it is dry */
export function lift(s: Sheet, b: number): Uint8Array | null { if (!s.wet[b]) return null; const o = new Uint8Array(B * B), x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; let any = false; for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const v = s.h[(y0 + j) * N + x0 + i]; if (v > 0.01) { o[j * B + i] = Math.min(255, Math.max(1, Math.round(v * 50))); any = true; } } return any ? o : null; }
export function lay(s: Sheet, b: number, d: Uint8Array, secs = 0) { const x0 = (b % BN) * B, y0 = Math.floor(b / BN) * B; let any = false; for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) { const c = (y0 + j) * N + x0 + i, v = s.t.pool[c] || s.t.open[c] ? 0 : Math.max(0, d[j * B + i] / 50 - s.t.soak[c] * secs); s.h[c] = v; if (v) any = true; } s.wet[b] = any ? 1 : 0; s.awake[b] = any ? 1.2 : 0; }
export const BLOCK = B, BLOCKS = BN;
