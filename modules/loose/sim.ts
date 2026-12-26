// Things with weight: boxes, barrels and balls that fall, tip, roll, slide, stack and come to rest. No picture, no game, no browser.
// One unit is a metre. A body is a box with half sizes h around its middle p, turned by m (three axes of three numbers).
// Round bodies keep their box for being hit and use their round points for hitting, which is what makes a barrel roll.
import { hyp } from '../../src/util';

export type Shape = 'box' | 'cyl' | 'ball';
export interface Body {
  id: number; shape: Shape; /** the middle */ p: number[]; /** the axes x, y and z of the body, one after the other */ m: number[]; v: number[]; w: number[]; /** half sizes */ h: number[];
  mass: number; /** how much of a fall comes back up, 0 to 1 */ bounce: number; /** how hard it is to slide */ grip: number;
  /** how far any of it is from the middle */ rad: number; /** seconds it has hardly moved */ still: number; /** seconds since it was set moving; heaps that keep nudging each other are put to rest more and more readily */ up: number; /** when it came to rest, by the clock of the simulation */ slept: number; /** where it was when it last got anywhere, and for how long it has not: what is wedged and trembles is put to rest too */ last: number[]; idle: number; /** lying still: it costs nothing and holds like the floor until something hits it */ rest: boolean;
  im: number; ii: number[]; /** hardest knock of this step, as a change of speed */ jolt: number; /** where that was */ at: number[]; /** what it met there: a wall, another body, or null for the ground */ met: any; /** things of the game's own */ data?: any;
}
/** Something that never moves: walls and furniture. `of` is handed back as `met` */
export interface Block { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; of?: any; /** sides where the same wall goes on, so nothing can come in there: 1 at x0, 2 at x1, 4 at y0, 8 at y1 */ on?: number }
export interface Ground { /** height of the floor, -Infinity where there is none */ floor(x: number, y: number): number; /** adds everything solid inside this area to out */ blocks(x0: number, y0: number, x1: number, y1: number, out: Block[]): void }

const G = 13, STEP = 1 / 120, SLOP = 0.006, /** touches are seen this much too early, which keeps stacks calm */ EARLY = 0.012, MAXV = 17, MAXW = 16;
export function body(id: number, shape: Shape, h: number[], mass: number, o: Partial<Body> = {}): Body {
  const [a, b, c] = h, k = mass / 3, i = shape === 'ball' ? [0, 1, 2].map(() => 0.4 * mass * a * a) : shape === 'cyl' ? [mass * (a * a / 4 + c * c / 3), mass * (a * a / 4 + c * c / 3), mass * a * a / 2] : [k * (b * b + c * c), k * (a * a + c * c), k * (a * a + b * b)];
  return { id, shape, p: [0, 0, c], m: [1, 0, 0, 0, 1, 0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], h, mass, bounce: 0.2, grip: 0.5, rad: shape === 'ball' ? a : hyp(shape === 'cyl' ? a : hyp(a, b), c), still: 0, up: 0, slept: -9, last: [0, 0, -99], idle: 0, rest: false, im: 1 / mass, ii: i.map((v) => 1 / Math.max(v, 1e-5)), jolt: 0, at: [0, 0, 0], met: null, ...o };
}
/** turned by a around z */ export const facing = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
/** half of the space it takes along the axes of the world */
export function reach(b: Body) { const { m, h } = b; return [0, 1, 2].map((i) => Math.abs(m[i]) * h[0] + Math.abs(m[3 + i]) * h[1] + Math.abs(m[6 + i]) * h[2]); }

interface Touch { a: Body; b: Body | null; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number; nx: number; ny: number; nz: number; d: number; jn: number; jx: number; jy: number; jz: number; mn: number; want: number; mu: number; of: any }

const local = (b: Body, x: number, y: number, z: number, o: number[]) => { const m = b.m, X = x - b.p[0], Y = y - b.p[1], Z = z - b.p[2]; o[0] = m[0] * X + m[1] * Y + m[2] * Z; o[1] = m[3] * X + m[4] * Y + m[5] * Z; o[2] = m[6] * X + m[7] * Y + m[8] * Z; return o; };
/** inverse inertia of the world applied to a vector */
function turnBy(b: Body, x: number, y: number, z: number, o: number[]) { const m = b.m, i = b.ii, a = (m[0] * x + m[1] * y + m[2] * z) * i[0], c = (m[3] * x + m[4] * y + m[5] * z) * i[1], d = (m[6] * x + m[7] * y + m[8] * z) * i[2]; o[0] = m[0] * a + m[3] * c + m[6] * d; o[1] = m[1] * a + m[4] * c + m[7] * d; o[2] = m[2] * a + m[5] * c + m[8] * d; return o; }

const d1 = (h: number[], q: number[], n: number) => h[Math.abs(n) - 1] - q[Math.abs(n) - 1] * Math.sign(n);
const RIM = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
/** the points a body touches with, seen from the side it falls to; three numbers each */
function points(b: Body, out: number[]) {
  out.length = 0; const { p, m, h } = b, put = (x: number, y: number, z: number) => out.push(p[0] + m[0] * x + m[3] * y + m[6] * z, p[1] + m[1] * x + m[4] * y + m[7] * z, p[2] + m[2] * x + m[5] * y + m[8] * z);
  if (b.shape === 'ball') { const r = h[0]; out.push(p[0], p[1], p[2] - r, p[0] + r, p[1], p[2], p[0] - r, p[1], p[2], p[0], p[1] + r, p[2], p[0], p[1] - r, p[2]); return; }
  if (b.shape === 'box') { for (let i = 0; i < 8; i++) put(i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]); return; }
  const up = m[8]; for (const [c, s] of RIM) { put(c * h[0], s * h[0], h[2]); put(c * h[0], s * h[0], -h[2]); }
  if (Math.abs(up) < 0.97) { const l = hyp(m[2], m[5]) || 1, c = -m[2] / l * h[0], s = -m[5] / l * h[0]; put(c, s, h[2]); put(c, s, -h[2]); } // the lowest point of each end: this one rolls
}

const Q = [0, 0, 0], T1 = [0, 0, 0], T2 = [0, 0, 0], T3 = [0, 0, 0], PA: number[] = [], BL: Block[] = [];
export class Sim {
  /** everything that takes part. Bodies at rest are only looked at when something moves near them */ all = new Set<Body>(); awake: Body[] = []; private left = 0; private clock = 0; private touches: Touch[] = [];
  constructor(public ground: Ground) {}
  add(b: Body) { this.all.add(b); if (!b.rest) this.awake.push(b); return b; }
  remove(b: Body) { this.all.delete(b); this.awake = this.awake.filter((q) => q !== b); if (!b.data?.bit) { this.unsettle(b); return; }
    for (const q of this.all) if (q.rest && hyp(q.p[0] - b.p[0], q.p[1] - b.p[1]) < q.rad + b.rad && Math.abs(q.p[2] - b.p[2]) < q.rad + b.rad && q.p[2] - reach(q)[2] > b.p[2] - 0.01) this.wake(q); } // a splinter that is cleared away: only what lies on top of it, or a whole heap would stir for nothing
  /** whatever leans on it or stands on it has to look for a new place */
  unsettle(b: Body) { for (const q of this.all) if (q.rest && q !== b && q.p[2] > b.p[2] - 0.05) { const r = q.rad + b.rad; if (Math.abs(q.p[0] - b.p[0]) < r && Math.abs(q.p[1] - b.p[1]) < r && Math.abs(q.p[2] - b.p[2]) < r) this.wake(q); } }
  wake(b: Body) { b.still = b.idle = 0; if (!b.rest) return; b.rest = false; if (this.clock - b.slept > 1) b.up = 0; this.awake.push(b); this.unsettle(b); }
  /** a knock at a point: ix, iy, iz is speed times weight */
  push(b: Body, ix: number, iy: number, iz: number, x = b.p[0], y = b.p[1], z = b.p[2]) {
    this.wake(b); b.up = 0; b.v[0] += ix * b.im; b.v[1] += iy * b.im; b.v[2] += iz * b.im; const X = x - b.p[0], Y = y - b.p[1], Z = z - b.p[2]; turnBy(b, Y * iz - Z * iy, Z * ix - X * iz, X * iy - Y * ix, T1); for (let i = 0; i < 3; i++) b.w[i] += T1[i];
  }
  /** Moves everything on. Returns the bodies that came to rest */
  step(dt: number): Body[] {
    const done: Body[] = []; this.clock += dt; for (const b of this.awake) { b.jolt = 0; b.met = null; } if (!this.awake.length) { this.left = 0; return done; }
    this.left = Math.min(this.left + dt, 0.06); while (this.left >= STEP * 0.999) { this.left -= STEP; this.tick(STEP); }
    for (const b of this.awake) { const s = hyp(b.v[0], b.v[1], b.v[2]) + hyp(b.w[0], b.w[1], b.w[2]) * b.rad; b.up += dt; b.still = s < 0.16 + Math.min(0.9, Math.max(0, b.up - 5) * 0.07) ? b.still + dt : Math.max(0, b.still - dt * 2); if (hyp(b.p[0] - b.last[0], b.p[1] - b.last[1], b.p[2] - b.last[2]) > 0.04) { b.last = [...b.p]; b.idle = 0; } else b.idle += dt; if (b.still > 0.4 || b.idle > 2) { b.rest = true; b.slept = this.clock; b.v.fill(0); b.w.fill(0); done.push(b); } }
    if (done.length) this.awake = this.awake.filter((b) => !b.rest); return done;
  }
  private hit(a: Body, b: Body | null, x: number, y: number, z: number, nx: number, ny: number, nz: number, d: number, of: any) {
    const t: Touch = { a, b, rx: x - a.p[0], ry: y - a.p[1], rz: z - a.p[2], sx: b ? x - b.p[0] : 0, sy: b ? y - b.p[1] : 0, sz: b ? z - b.p[2] : 0, nx, ny, nz, d, jn: 0, jx: 0, jy: 0, jz: 0, mn: 0, want: 0, mu: b ? Math.sqrt(a.grip * b.grip) : a.grip, of };
    const vn = this.slip(t, 0) * nx + this.slip(t, 1) * ny + this.slip(t, 2) * nz, e = Math.max(a.bounce, b ? b.bounce : 0);
    t.want = d < 0 ? Math.max(d / STEP, vn < -0.9 && e > 0.3 ? -vn * e : -1e9) : Math.max(vn < -0.9 ? -vn * e : 0, Math.min(2.5, (d - SLOP) * 0.16 / STEP)); if (d < 0 && vn > t.want) return; // not going to touch in this step
    if (-vn > a.jolt) { a.jolt = -vn; a.at = [x, y, z]; a.met = b || of || null; } if (b && -vn > b.jolt) { b.jolt = -vn; b.at = [x, y, z]; b.met = a; if (b.rest && -vn > 0.35) this.wake(b); }
    this.touches.push(t);
  }
  /** how easily the two move apart along a direction */
  private give(t: Touch, x: number, y: number, z: number) { turnBy(t.a, t.ry * z - t.rz * y, t.rz * x - t.rx * z, t.rx * y - t.ry * x, T1); let k = t.a.im + (T1[1] * t.rz - T1[2] * t.ry) * x + (T1[2] * t.rx - T1[0] * t.rz) * y + (T1[0] * t.ry - T1[1] * t.rx) * z; const b = t.b; if (b && !b.rest) { turnBy(b, t.sy * z - t.sz * y, t.sz * x - t.sx * z, t.sx * y - t.sy * x, T1); k += b.im + (T1[1] * t.sz - T1[2] * t.sy) * x + (T1[2] * t.sx - T1[0] * t.sz) * y + (T1[0] * t.sy - T1[1] * t.sx) * z; } return k; }
  /** speed of a against b where they touch, along one axis */
  private slip(t: Touch, i: number) { const a = t.a, b = t.b, v = i === 0 ? a.v[0] + a.w[1] * t.rz - a.w[2] * t.ry : i === 1 ? a.v[1] + a.w[2] * t.rx - a.w[0] * t.rz : a.v[2] + a.w[0] * t.ry - a.w[1] * t.rx; if (!b || b.rest) return v; return v - (i === 0 ? b.v[0] + b.w[1] * t.sz - b.w[2] * t.sy : i === 1 ? b.v[1] + b.w[2] * t.sx - b.w[0] * t.sz : b.v[2] + b.w[0] * t.sy - b.w[1] * t.sx); }
  private apply(t: Touch, x: number, y: number, z: number) { const a = t.a, b = t.b; a.v[0] += x * a.im; a.v[1] += y * a.im; a.v[2] += z * a.im; turnBy(a, t.ry * z - t.rz * y, t.rz * x - t.rx * z, t.rx * y - t.ry * x, T2); a.w[0] += T2[0]; a.w[1] += T2[1]; a.w[2] += T2[2]; if (b && !b.rest) { b.v[0] -= x * b.im; b.v[1] -= y * b.im; b.v[2] -= z * b.im; turnBy(b, t.sy * z - t.sz * y, t.sz * x - t.sx * z, t.sx * y - t.sy * x, T2); b.w[0] -= T2[0]; b.w[1] -= T2[1]; b.w[2] -= T2[2]; } }
  /** the point is inside a box of half sizes h around the origin: which way out? The side the body came from, or else the one nearest to its middle, the same for all its points */
  private out(q: number[], c: number[], h: number[], on = 0) { let n = 0, d = 1e9; for (let i = 0; i < 3; i++) { if (Math.abs(c[i]) <= h[i] * 0.98) continue; const s = c[i] > 0 ? 1 : -1; if (on && i < 2 && on & (s > 0 ? 2 : 1) << i * 2) continue; const k = h[i] - q[i] * s; if (k < d) { d = k; n = (i + 1) * s; } } if (!n) for (let i = 0; i < 3; i++) for (const s of [1, -1]) { if (on && i < 2 && on & (s > 0 ? 2 : 1) << i * 2) continue; const k = h[i] - c[i] * s; if (k < d) { d = k; n = (i + 1) * s; } } this.dep = n ? d1(h, q, n) : 0; return n; }
  private dep = 0;
  private pair(a: Body, b: Body) { // points of a inside b
    points(a, PA); local(b, a.p[0], a.p[1], a.p[2], T3); const h = b.h, m = b.m, round = b.shape !== 'box';
    for (let i = 0; i < PA.length; i += 3) { local(b, PA[i], PA[i + 1], PA[i + 2], Q); if (Math.abs(Q[0]) > h[0] + EARLY || Math.abs(Q[1]) > h[1] + EARLY || Math.abs(Q[2]) > h[2] + EARLY) continue;
      if (round) { const l = b.shape === 'ball' ? hyp(Q[0], Q[1], Q[2]) : hyp(Q[0], Q[1]); if (l > h[0] + EARLY) continue; if (b.shape === 'ball' || Math.abs(T3[2]) < h[2]) { const z = b.shape === 'ball' ? Q[2] : 0, k = 1 / (l || 1), x = Q[0] * k, y = Q[1] * k, w = z * k; this.hit(a, b, PA[i], PA[i + 1], PA[i + 2], m[0] * x + m[3] * y + m[6] * w, m[1] * x + m[4] * y + m[7] * w, m[2] * x + m[5] * y + m[8] * w, h[0] - l, null); continue; } }
      const n = this.out(Q, T3, h), k = (Math.abs(n) - 1) * 3, s = Math.sign(n); this.hit(a, b, PA[i], PA[i + 1], PA[i + 2], m[k] * s, m[k + 1] * s, m[k + 2] * s, this.dep, null); }
  }
  private still(a: Body, b: Block) { // against something that never moves
    const c = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2], h = [(b.x1 - b.x0) / 2, (b.y1 - b.y0) / 2, (b.z1 - b.z0) / 2], C = [a.p[0] - c[0], a.p[1] - c[1], a.p[2] - c[2]]; points(a, PA);
    const on = b.on || 0, v = a.v, fast = hyp(v[0], v[1], v[2]) * STEP > 0.03;
    for (let i = 0; i < PA.length; i += 3) { const x = PA[i], y = PA[i + 1], z = PA[i + 2]; let n = 0, d = 0;
      if (x < b.x0 - EARLY || x > b.x1 + EARLY || y < b.y0 - EARLY || y > b.y1 + EARLY || z < b.z0 - EARLY || z > b.z1 + EARLY) { // a fast one could be through a wall before it was ever inside it
        if (!fast) continue; let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const o = PA[i + k] - c[k], m = v[k] * STEP; if (Math.abs(m) < 1e-6) { if (Math.abs(o) > h[k]) t1 = -1; continue; } const s = m > 0 ? 1 : -1, e = (-h[k] * s - o) / m; if (e > t0) { t0 = e; n = -(k + 1) * s; } t1 = Math.min(t1, (h[k] * s - o) / m); }
        if (!n || t0 > t1) continue; const k = Math.abs(n) - 1; if (k < 2 && on & (n > 0 ? 2 : 1) << k * 2) continue; d = -t0 * Math.abs(v[k]) * STEP;
      } else { n = this.out([x - c[0], y - c[1], z - c[2]], C, h, on); d = this.dep; if (!n) continue; }
      const s = Math.sign(n), k = Math.abs(n); this.hit(a, null, x, y, z, k === 1 ? s : 0, k === 2 ? s : 0, k === 3 ? s : 0, d, b.of ?? b); }
    // whatever its corners do, the block may poke into the body: a door frame, the corner of a table, a wall thinner than a crate
    const m = a.m, H = a.h; let x = Math.max(b.x0, Math.min(b.x1, a.p[0])), y = Math.max(b.y0, Math.min(b.y1, a.p[1])), z = Math.max(b.z0, Math.min(b.z1, a.p[2])), dx = a.p[0] - x, dy = a.p[1] - y, dz = a.p[2] - z, l = hyp(dx, dy, dz);
    if (dx < 0 && on & 1 || dx > 0 && on & 2 || dy < 0 && on & 4 || dy > 0 && on & 8) return; local(a, x, y, z, Q); if (a.shape === 'ball' ? l > H[0] : a.shape === 'cyl' ? hyp(Q[0], Q[1]) > H[0] || Math.abs(Q[2]) > H[2] : Math.abs(Q[0]) > H[0] || Math.abs(Q[1]) > H[1] || Math.abs(Q[2]) > H[2]) return;
    if (l < 1e-4) { const n = this.out(C, C, h, on); if (!n) return; l = -this.dep; dx = dy = dz = 0; const s = -Math.sign(n) * this.dep; if (Math.abs(n) === 1) dx = s; else if (Math.abs(n) === 2) dy = s; else dz = s; } // its middle is in there
    dx /= l; dy /= l; dz /= l; // how deep: from there on to where the body ends
    let far = 1e9; const N = [m[0] * dx + m[1] * dy + m[2] * dz, m[3] * dx + m[4] * dy + m[5] * dz, m[6] * dx + m[7] * dy + m[8] * dz], flat = (k: number) => { const e = Math.abs(N[k]); if (e > 1e-4) far = Math.min(far, (H[k] + Math.sign(N[k]) * Q[k]) / e); };
    if (a.shape === 'box') { flat(0); flat(1); flat(2); } else if (a.shape === 'ball') far = H[0] - l; else { flat(2); const A = N[0] ** 2 + N[1] ** 2, B = Q[0] * N[0] + Q[1] * N[1]; if (A > 1e-6) far = Math.min(far, (B + Math.sqrt(Math.max(0, B * B - A * (Q[0] ** 2 + Q[1] ** 2 - H[0] ** 2)))) / A); }
    if (l < 0 && a.shape !== 'ball') far -= l; this.hit(a, null, x, y, z, dx, dy, dz, far, b.of ?? b);
  }
  private tick(dt: number) {
    const A = this.awake; for (const b of A) { b.v[2] -= G * dt; const s = hyp(b.v[0], b.v[1], b.v[2]); if (s > MAXV) for (let i = 0; i < 3; i++) b.v[i] *= MAXV / s; const r = hyp(b.w[0], b.w[1], b.w[2]), k = (r > MAXW ? MAXW / r : 1) * (1 - 0.5 * dt); for (let i = 0; i < 3; i++) b.w[i] *= k; }
    this.touches = []; const near: Body[] = [...A]; if (A.length) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const b of A) { x0 = Math.min(x0, b.p[0] - b.rad); x1 = Math.max(x1, b.p[0] + b.rad); y0 = Math.min(y0, b.p[1] - b.rad); y1 = Math.max(y1, b.p[1] + b.rad); } for (const b of this.all) if (b.rest && b.p[0] + b.rad > x0 && b.p[0] - b.rad < x1 && b.p[1] + b.rad > y0 && b.p[1] - b.rad < y1) near.push(b); }
    for (const b of [...A]) { const { p } = b; points(b, PA); let edge = false; // the floor
      for (let i = 0; i < PA.length; i += 3) { const f = this.ground.floor(PA[i], PA[i + 1]), d = f - PA[i + 2]; if (f === -Infinity) edge = true; else if (d > -EARLY && d < 0.8 + b.rad) this.hit(b, null, PA[i], PA[i + 1], PA[i + 2], 0, 0, 1, d, null); }
      if (edge && b.shape !== 'ball') { const f = this.ground.floor(p[0], p[1]), m = b.m, h = b.h, z = p[2] - Math.min(h[2] / Math.max(1e-4, Math.abs(m[8])), h[0] / Math.max(1e-4, b.shape === 'cyl' ? hyp(m[2], m[5]) : Math.abs(m[2])), b.shape === 'cyl' ? 1e9 : h[1] / Math.max(1e-4, Math.abs(m[5]))), d = f - z; if (d > -EARLY && d < 0.8) this.hit(b, null, p[0], p[1], z, 0, 0, 1, d, null); } // over an edge it stands as long as its middle does
      BL.length = 0; this.ground.blocks(p[0] - b.rad, p[1] - b.rad, p[0] + b.rad, p[1] + b.rad, BL); for (const q of BL) if (p[2] - b.rad < q.z1 && p[2] + b.rad > q.z0) this.still(b, q); }
    near.sort((a, b) => a.p[0] - a.rad - b.p[0] + b.rad); for (let i = 0; i < near.length; i++) { const a = near[i], e = a.p[0] + a.rad; for (let j = i + 1; j < near.length; j++) { const b = near[j]; if (b.p[0] - b.rad > e) break; if (a.rest && b.rest) continue; const r = a.rad + b.rad; if (Math.abs(a.p[1] - b.p[1]) > r || Math.abs(a.p[2] - b.p[2]) > r || a.mass * b.mass < 0.0004) continue; if (a.data?.bit && b.data?.bit) continue; if (a.rest) { this.pair(b, a); this.flip(a, b); } else { if (b.rest) { this.pair(a, b); this.flip(b, a); } else { this.pair(a, b); this.pair(b, a); } } } }
    const L = this.touches; for (const t of L) t.mn = 1 / this.give(t, t.nx, t.ny, t.nz); // only now: a touch can wake the body it meets, and from then on that one gives way too
    for (let n = 0; n < 7; n++) for (const t of L) {
      let x = this.slip(t, 0), y = this.slip(t, 1), z = this.slip(t, 2); const vn = x * t.nx + y * t.ny + z * t.nz, old = t.jn; t.jn = Math.max(0, old + (t.want - vn) * t.mn); const j = t.jn - old; this.apply(t, t.nx * j, t.ny * j, t.nz * j);
      x = this.slip(t, 0); y = this.slip(t, 1); z = this.slip(t, 2); const w = x * t.nx + y * t.ny + z * t.nz; x -= w * t.nx; y -= w * t.ny; z -= w * t.nz; const s = hyp(x, y, z); if (s < 1e-5) continue; const k = s / this.give(t, x / s, y / s, z / s) / s, X = t.jx - x * k, Y = t.jy - y * k, Z = t.jz - z * k, l = hyp(X, Y, Z), top = t.mu * t.jn, q = l > top ? top / l : 1; this.apply(t, X * q - t.jx, Y * q - t.jy, Z * q - t.jz); t.jx = X * q; t.jy = Y * q; t.jz = Z * q; }
    for (const t of L) if (t.a.shape !== 'box') { const k = 1 - 0.9 * dt; t.a.w[0] *= k; t.a.w[1] *= k; t.a.w[2] *= k; } // rolling ends some day
    for (const b of this.awake) { const { p, v, w, m } = b; for (let i = 0; i < 3; i++) p[i] += v[i] * dt; for (let c = 0; c < 9; c += 3) { const x = m[c], y = m[c + 1], z = m[c + 2]; m[c] += (w[1] * z - w[2] * y) * dt; m[c + 1] += (w[2] * x - w[0] * z) * dt; m[c + 2] += (w[0] * y - w[1] * x) * dt; } square(m); }
  }
  /** points of a body at rest inside a moving one: the same touch, told from the side of the moving one */
  private flip(rest: Body, b: Body) { points(rest, PA); local(b, rest.p[0], rest.p[1], rest.p[2], T3); const h = b.h, m = b.m; for (let i = 0; i < PA.length; i += 3) { local(b, PA[i], PA[i + 1], PA[i + 2], Q); if (Math.abs(Q[0]) > h[0] + EARLY || Math.abs(Q[1]) > h[1] + EARLY || Math.abs(Q[2]) > h[2] + EARLY || b.shape !== 'box' && hyp(Q[0], Q[1]) > h[0] + EARLY) continue; const n = this.out(Q, T3, h), k = (Math.abs(n) - 1) * 3, s = -Math.sign(n); this.hit(b, rest, PA[i], PA[i + 1], PA[i + 2], m[k] * s, m[k + 1] * s, m[k + 2] * s, this.dep, null); } }
}
/** keeps the three axes at right angles and one long */
export function square(m: number[]) { let l = hyp(m[6], m[7], m[8]) || 1; m[6] /= l; m[7] /= l; m[8] /= l; const d = m[0] * m[6] + m[1] * m[7] + m[2] * m[8]; m[0] -= d * m[6]; m[1] -= d * m[7]; m[2] -= d * m[8]; l = hyp(m[0], m[1], m[2]) || 1; m[0] /= l; m[1] /= l; m[2] /= l; m[3] = m[7] * m[2] - m[8] * m[1]; m[4] = m[8] * m[0] - m[6] * m[2]; m[5] = m[6] * m[1] - m[7] * m[0]; }
