// How a record looks on the sheet: soles, paws, hooves, tires, bowls and bare paths, in pixels of a sixteenth of a metre.
// A piece is always drawn from the records alone and in any order, so walking away and coming back gives the same bytes.
import { FLAT, PM, PN, TILE, type Earth } from '../../src/press';
import { hash, noise } from '../../src/util';
import type { Trails } from './trails';

/** pixels of one print: x, y, and how deep, 100 all the way down, below 0 the rim */
type Stamp = Int8Array;
const TURNS = 32, stamps = new Map<number, Stamp>(), M = PN - 1;
/** is this point, in metres along and across a foot of the usual size, part of the print? 0 no, 1 all the way down */
const SOLE: ((u: number, v: number, side: number) => number)[] = [
  (u, v) => (u > 0.18 || u < -0.2 ? 0 : u > -0.03 ? (Math.abs(v) < 0.1 - Math.max(0, u - 0.08) * 0.45 ? 1 : 0) : u < -0.075 ? (Math.abs(v) < 0.075 ? 0.92 : 0) : Math.abs(v) < 0.04 ? 0.45 : 0), // a boot: sole, arch, heel
  (u, v, s) => (s < 0 && u < -0.1 && u > -0.62 && Math.abs(v) < 0.05 ? 0.5 : u > 0.17 || u < -0.17 ? 0 : u > 0.11 ? (Math.abs(((v + 0.4) * PM) % 2) < 1 && Math.abs(v) < 0.1 ? 0.7 : 0) : Math.abs(v - (u < 0 ? 0.015 * s : 0)) < (u > 0 ? 0.085 : 0.06) ? 0.9 : 0), // bare, and one of them drags
  (u, v) => (u < 0.02 && u > -0.12 ? (Math.abs(v) < 0.07 ? 1 : 0) : u >= 0.05 && u < 0.14 && Math.abs(v) < 0.13 && Math.abs(Math.abs(v) - 0.03) > 0.025 ? 0.85 : 0), // a pad and its toes
  (u, v) => (Math.abs(u) < 0.13 && Math.abs(v) < 0.105 - Math.max(0, u) * 0.35 && Math.abs(v) > 0.022 ? 1 : 0), // two halves of a hoof
];
function stampOf(kind: number, side: number, a: number, size: number): Stamp {
  const t = ((Math.round(a / 6.283185 * TURNS) % TURNS) + TURNS) % TURNS, z = Math.max(1, Math.min(15, Math.round(size * 5))), id = kind << 12 | (side > 0 ? 1 : 0) << 11 | t << 5 | z; let s = stamps.get(id); if (s) return s;
  const c = Math.cos(t / TURNS * 6.283185), q = Math.sin(t / TURNS * 6.283185), k = z / 5, R = 4 + Math.ceil(11 * k), out: number[] = [], in_ = (i: number, j: number) => { const x = i / PM / k, y = j / PM / k; return SOLE[kind](x * c + y * q, -x * q + y * c, side); };
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const v = in_(i, j); if (v > 0) out.push(i, j, Math.round(v * 100)); else { const e = Math.max(in_(i + 1, j), in_(i - 1, j), in_(i, j + 1), in_(i, j - 1)); if (e > 0.3) out.push(i, j, -Math.round(30 * e)); } }
  s = Int8Array.from(out); stamps.set(id, s); return s;
}

/** what may be drawn on, in pixels of the world, and whether it has been changed */
export class Brush {
  x0 = 0; y0 = 0; x1 = 0; y1 = 0; constructor(readonly s: Earth) {}
  /** all of the sheet */ whole() { const H = PN / 2; this.x0 = this.s.cx - H; this.y0 = this.s.cy - H; this.x1 = this.s.cx + H; this.y1 = this.s.cy + H; return this; }
  /** one pixel: v of 127 down, or below 0 for the rim. The deepest wins, and a rim never fills a print */
  dot(X: number, Y: number, v: number) { if (X < this.x0 || Y < this.y0 || X >= this.x1 || Y >= this.y1) return; const i = ((Y & M) * PN + (X & M)) * 2, d = this.s.d, o = d[i], n = FLAT + v; if (v > 0 ? n > o : o <= FLAT && n < o) { d[i] = n; this.s.touch(X, Y); } }
  /** a foot. left: how much of it time has not taken yet; it goes in small squares */
  foot(kind: number, x: number, y: number, a: number, side: number, size: number, k: number, left: number) { const X = Math.floor(x * PM), Y = Math.floor(y * PM); if (X < this.x0 - 24 || Y < this.y0 - 24 || X > this.x1 + 24 || Y > this.y1 + 24) return; const S = stampOf(kind, side, a, size), deep = k * (0.45 + 0.55 * left), hold = left * 1.5; for (let i = 0; i < S.length; i += 3) { const u = X + S[i], v = Y + S[i + 1]; if (hold < 1 && hash(u, v, 5) > hold) continue; this.dot(u, v, Math.round(S[i + 2] * 1.27 * deep)); } }
  /** a tire from one place to the next, with its tread */
  tire(x0: number, y0: number, x1: number, y1: number, wide: number, k: number, left: number) {
    const X = x0 * PM, Y = y0 * PM, dx = x1 * PM - X, dy = y1 * PM - Y, l = Math.hypot(dx, dy); if (l < 0.5) return; const c = dx / l, s = dy / l, W = wide * PM / 2, R = W + 1.3, hold = left * 1.5, deep = k * (0.45 + 0.55 * left) * 127, ph = X * c + Y * s;
    const ax = Math.max(this.x0, Math.floor(Math.min(X, X + dx) - R)), bx = Math.min(this.x1 - 1, Math.ceil(Math.max(X, X + dx) + R)), ay = Math.max(this.y0, Math.floor(Math.min(Y, Y + dy) - R)), by = Math.min(this.y1 - 1, Math.ceil(Math.max(Y, Y + dy) + R));
    for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) { const px = i + 0.5 - X, py = j + 0.5 - Y, u = px * c + py * s, v = Math.abs(py * c - px * s); if (v > R || u < -0.8 || u > l + 0.8 || hold < 1 && hash(i, j, 5) > hold) continue; if (v > W) this.dot(i, j, -Math.round(deep * 0.32)); else this.dot(i, j, Math.round(deep * ((((u + ph + v * 0.9) % 4) + 4) % 4 < 1.5 ? 0.62 : 1))); }
  }
  /** the hole of a blast: a flat bottom, steep sides, a rim, and clods thrown out */
  bowl(x: number, y: number, r: number, left: number) {
    const R = r * 1.75, k = 0.35 + 0.65 * left; for (let j = Math.max(this.y0, Math.floor((y - R) * PM)); j < Math.min(this.y1, (y + R) * PM); j++) for (let i = Math.max(this.x0, Math.floor((x - R) * PM)); i < Math.min(this.x1, (x + R) * PM); i++) {
      const dx = (i + 0.5) / PM - x, dy = (j + 0.5) / PM - y, l = Math.sqrt(dx * dx + dy * dy); if (l > R) continue; const a = Math.atan2(dy, dx), e = l / (r * (0.86 + 0.24 * noise(a * 1.6 + 9, x + y, 4) + 0.08 * noise(a * 6 + 30, x - y, 6)));
      if (e < 1) { const v = Math.floor(Math.min(1, (1 - e) * 1.9) * 7 + hash(i >> 1, j >> 1, 9) * 0.8) / 7; if (v > 0) this.dot(i, j, Math.round(Math.min(1, v) * 122 * k)); if (i >= this.x0 && j >= this.y0 && i < this.x1 && j < this.y1) { const q = ((j & M) * PN + (i & M)) * 2 + 1, w = Math.round(Math.min(1, 0.35 + (1 - e) * 2.4) * 215 * k); if (this.s.d[q] < w) { this.s.d[q] = w; this.s.touch(i, j); } } } else if (e < 1.24) this.dot(i, j, -Math.round((70 + 45 * hash(i >> 1, j >> 1, 3)) * (1 - (e - 1) * 2.4) * k)); else if (hash(i >> 1, j >> 1, 11) > 0.72 + (e - 1.24) * 0.55) this.dot(i, j, -Math.round(48 * k)); }
  }
}
/** what a node looks like: one step, or the ruts from the node before it */
export function way(t: Trails, i: number, b: Brush, left = t.left(i)) {
  if (left <= 0.02) return; const p = t.before(i), kind = t.kind[i], k = t.k[i], old = left / k, x1 = t.x[i], y1 = t.y[i], size = t.size[i], a = t.a[i];
  if (kind > 3) { const c = Math.cos(a), s = Math.sin(a), wide = kind === 4 ? 0.24 : 0.12, half = kind === 4 ? size : 0, x0 = p >= 0 ? t.x[p] : x1 - c * 1.6, y0 = p >= 0 ? t.y[p] : y1 - s * 1.6, a0 = p >= 0 && t.before(p) >= 0 ? t.a[p] : a, c0 = Math.cos(a0), s0 = Math.sin(a0); for (const e of half ? [-half, half] : [0]) b.tire(x0 - s0 * e, y0 + c0 * e, x1 - s * e, y1 + c * e, wide, k, old); return; }
  const e = t.side[i] ? 1 : -1, w = (kind < 2 ? 0.13 : 0.12) * size, c = Math.cos(a), s = Math.sin(a), put = (u: number, e: number) => b.foot(kind, x1 + c * u - s * w * e, y1 + s * u + c * w * e, a, e, size, k, old);
  put(0, e); if (kind > 1) put(-0.42 * size, -e); // on four feet
}
const bare = new Float32Array((TILE / PM + 2) ** 2);
/** draws one piece of the sheet from nothing. tx, ty: its corner in pixels of the world. True when there is something in it */
export function piece(t: Trails, b: Brush, tx: number, ty: number): boolean {
  const s = b.s, i0 = (ty & M) * PN + (tx & M), x = tx / PM, y = ty / PM, w = TILE / PM; let any = false; for (let j = 0; j < TILE; j++) for (let i = i0 + j * PN, e = i + TILE; i < e; i++) { s.d[i * 2] = FLAT; s.d[i * 2 + 1] = 0; } b.x0 = tx; b.y0 = ty; b.x1 = tx + TILE; b.y1 = ty + TILE;
  if (t.pages.size) { let there = 0; const Q = w + 2; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) there |= bare[j * Q + i] = t.bare(x + i - 1, y + j - 1);
    if (there) { any = true; for (let j = 0; j < TILE; j++) { const v = (j + 0.5) / PM + 0.5, J = v | 0, fy = v - J; for (let i = 0, o = (i0 + j * PN) * 2 + 1; i < TILE; i++, o += 2) { const u = (i + 0.5) / PM + 0.5, I = u | 0, fx = u - I, q = J * Q + I; s.d[o] = Math.round((bare[q] * (1 - fx) + bare[q + 1] * fx) * (1 - fy) + (bare[q + Q] * (1 - fx) + bare[q + Q + 1] * fx) * fy); } } } } // the same as Trails.worn for every pixel
  for (const o of t.bowls) if (Math.abs(o.x - x - w / 2) < w / 2 + o.r * 1.8 && Math.abs(o.y - y - w / 2) < w / 2 + o.r * 1.8) { const l = t.bowlLeft(o); if (l > 0) { any = true; b.bowl(o.x, o.y, o.r, l); } }
  t.each(x - 2.6, y - 2.6, x + w + 2.6, y + w + 2.6, 0, (i) => { if (t.soil[i] && t.soil[i] < 7) { const l = t.left(i); if (l > 0.02) { any = true; way(t, i, b, l); } } }); const q = ((ty & M) >> 6) * s.tt + ((tx & M) >> 6); s.some[q] = any ? 1 : 0; s.due[q] = 0; s.all(q); return any;
}
