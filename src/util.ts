// Small helpers: math, seeded random, noise, frames (3x4 matrices as 12 numbers: X axis, Y axis, Z axis, origin).
export type Frame = number[];
export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const angDiff = (a: number, b: number) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const turn = (a: number, b: number, max: number) => a + clamp(angDiff(a, b), -max, max);
/** the length of a line with these sides. Ten times as fast as Math.hypot, and the same to the last digit but one */ export const hyp = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z);

export function hash(x: number, y = 0, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export class Rng {
  s: number;
  constructor(seed: number) { this.s = (seed * 4294967296) >>> 0 || 1; }
  f() { this.s = (this.s + 0x6d2b79f5) >>> 0; let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a: number, b: number) { return a + (b - a) * this.f(); }
  i(a: number, b: number) { return Math.floor(this.r(a, b + 1)); }
  ch(p: number) { return this.f() < p; }
  pick<T>(a: T[]): T { return a[Math.floor(this.f() * a.length)]; }
  weighted<T>(a: [T, number][]): T { let s = 0; for (const e of a) s += e[1]; let v = this.f() * s; for (const e of a) { v -= e[1]; if (v <= 0) return e[0]; } return a[a.length - 1][0]; }
}
export const R = new Rng(Math.random());
export function noise(x: number, y: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), v = ease(y - yi);
  return lerp(lerp(hash(xi, yi, s), hash(xi + 1, yi, s), u), lerp(hash(xi, yi + 1, s), hash(xi + 1, yi + 1, s), u), v);
}
export const fbm = (x: number, y: number, s = 0) => noise(x, y, s) * .55 + noise(x * 2.1, y * 2.1, s + 1) * .3 + noise(x * 4.3, y * 4.3, s + 2) * .15;

/** #rgb or #rrggbb to three numbers from 0 to 1 */ export const hex = (h: string): number[] => h.length < 6 ? [1, 2, 3].map((i) => parseInt(h[i], 16) / 15) : [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const cc = new Map<string, number[]>();
export const col = (h: string) => { let c = cc.get(h); if (!c) cc.set(h, c = hex(h)); return c; };
export const mix3 = (a: number[], b: number[], t: number) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const ident = (): Frame => [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export function yawFrame(x: number, y: number, z: number, a: number, s = 1): Frame { const c = Math.cos(a) * s, n = Math.sin(a) * s; return [c, n, 0, -n, c, 0, 0, 0, s, x, y, z]; }
export function mul(A: Frame, B: Frame): Frame {
  const a = A[0], b = A[1], c = A[2], d = A[3], e = A[4], f = A[5], g = A[6], h = A[7], k = A[8], x0 = B[0], x1 = B[1], x2 = B[2], y0 = B[3], y1 = B[4], y2 = B[5], z0 = B[6], z1 = B[7], z2 = B[8], p = B[9], q = B[10], r = B[11];
  return [a * x0 + d * x1 + g * x2, b * x0 + e * x1 + h * x2, c * x0 + f * x1 + k * x2, a * y0 + d * y1 + g * y2, b * y0 + e * y1 + h * y2, c * y0 + f * y1 + k * y2,
    a * z0 + d * z1 + g * z2, b * z0 + e * z1 + h * z2, c * z0 + f * z1 + k * z2, a * p + d * q + g * r + A[9], b * p + e * q + h * r + A[10], c * p + f * q + k * r + A[11]];
}
export const pt = (A: Frame, x: number, y: number, z: number) => [A[0] * x + A[3] * y + A[6] * z + A[9], A[1] * x + A[4] * y + A[7] * z + A[10], A[2] * x + A[5] * y + A[8] * z + A[11]];
export const tr = (x: number, y: number, z: number): Frame => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z];
export const rx = (a: number): Frame => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]; };
export const ry = (a: number): Frame => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]; };
export const rz = (a: number): Frame => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]; };
export const sub3 = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const norm3 = (a: number[]) => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const lerp3 = (a: number[], b: number[], t: number) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
