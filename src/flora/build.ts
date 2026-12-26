// The strokes plants are drawn with: a card that faces the camera, a limb, a flat picture on the ground. They write straight into a mesh builder (MB in mesh.ts).
import { hyp } from '../util';
import type { MB } from '../mesh'; import { SPR, DENS, type Spr } from './art'; import { FL0 } from '../tex';

export type V3 = [number, number, number];
const C = Math.SQRT1_2, K = .8660254;
/** the camera never turns: right and up on the screen, and towards the viewer, as directions of the world */ export const RIGHT: V3 = [C, -C, 0], UP: V3 = [-.5 * C, -.5 * C, K], VIEW: V3 = [K * C, K * C, .5];
/** marks in the fourth byte of the normal */ export const SEEN = 127, BOTH = 0, CAST = -127;
const FLAT = 2 | 128, SWAY = 1 | 2 | 128;

/** writes one corner. u and v are texels of the layer, to an eighth */
function corner(m: MB, i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, c: number[], k: number, u: number, v: number, cast: number) {
  const f = m.f, w = m.u, o = (m.q * 4 + i) * 7, l = 126 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1), q = k * 255; f[o] = x; f[o + 1] = y; f[o + 2] = z;
  w[o + 3] = (nx * l & 255) | (ny * l & 255) << 8 | (nz * l & 255) << 16 | (cast & 255) << 24;
  w[o + 4] = Math.min(255, c[0] * q) | Math.min(255, c[1] * q) << 8 | Math.min(255, c[2] * q) << 16 | (m.em * 255 & 255) << 24;
  w[o + 5] = (m.layer & 255) | (m.flags & 255) << 8 | (m.cut & 255) << 16 | (m.ind ? 1 : 0) << 24; f[o + 6] = Math.round(u * 8) + 1024 * Math.round(v * 8);
}
const room = (m: MB) => { if ((m.q + 1) * 112 > m.ab.byteLength) m.grow(); };
export const spr = (name: string, h: number): Spr => { const L = SPR[name]; return L[Math.floor(h * L.length) % L.length]; };

export interface Card { /** colour, and factors on it at the foot and the head */ c: number[]; k0?: number; k1?: number; /** which way it faces the light. Bent apart by `round` at the corners */ n?: V3; round?: number; flip?: boolean; /** size, 1 is one texel to one pixel */ s?: number; /** where in the picture x y z lies: 0 0 its lower left corner, .5 .5 the middle */ ax?: number; ay?: number; still?: boolean; cast?: number; /** turns it in the plane of the screen */ turn?: number; /** the colour at the foot, when it is another one */ c0?: number[] }
/** a picture that faces the camera */
export function card(m: MB, p: Spr, x: number, y: number, z: number, o: Card) {
  room(m); const S = (o.s || 1) / DENS, w = p.w * S, h = p.h * S, ax = o.ax ?? .5, ay = o.ay ?? .5, n = o.n || VIEW, r = o.round || 0, cs = Math.cos(o.turn || 0), sn = Math.sin(o.turn || 0); m.layer = FL0 + p.l; m.flags = o.still ? FLAT : SWAY;
  for (let i = 0; i < 4; i++) { const a = i === 1 || i === 2 ? 1 : 0, b = i > 1 ? 1 : 0, X = (a - ax) * w, Y = (b - ay) * h, dx = X * cs - Y * sn, dy = X * sn + Y * cs, e = (a - .5) * r, f = (b - .5) * r; corner(m, i, x + RIGHT[0] * dx + UP[0] * dy, y + RIGHT[1] * dx + UP[1] * dy, z + UP[2] * dy, n[0] + RIGHT[0] * e + UP[0] * f, n[1] + RIGHT[1] * e + UP[1] * f, n[2] + UP[2] * f, b ? o.c : o.c0 || o.c, (b ? o.k1 : o.k0) ?? 1, p.x + (o.flip ? 1 - a : a) * p.w, p.y + (1 - b) * p.h, o.cast ?? SEEN); }
  m.q++;
}
/** a picture lying on the ground, turned by a */
export function flat(m: MB, p: Spr, x: number, y: number, z: number, a: number, c: number[], s = 1) {
  room(m); const S = s / DENS, w = p.w * S / 2, h = p.h * S / 2, cs = Math.cos(a), sn = Math.sin(a); m.layer = FL0 + p.l; m.flags = FLAT;
  for (let i = 0; i < 4; i++) { const u = i === 1 || i === 2 ? 1 : 0, v = i > 1 ? 1 : 0, X = (u * 2 - 1) * w, Y = (v * 2 - 1) * h; corner(m, i, x + X * cs - Y * sn, y + X * sn + Y * cs, z, 0, 0, 1, c, 1, p.x + u * p.w, p.y + v * p.h, SEEN); } m.q++;
}
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V3): V3 => { const l = hyp(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** a round limb from A to B with half widths w0 and w1. Seen as a strip that faces the camera, lit as a cylinder; a second strip across it throws the shadow from the other side. Returns how far up the bark it got, so that the next piece goes on there */
export function limb(m: MB, bark: Spr, A: V3, B: V3, w0: number, w1: number, c: number[], v0 = 0, k0 = 1, k1 = 1): number {
  const d: V3 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], side = unit(cross(d, VIEW)), f = unit(cross(side, d)), face: V3 = f[0] * VIEW[0] + f[1] * VIEW[1] + f[2] * VIEW[2] < 0 ? [-f[0], -f[1], -f[2]] : f;
  const px = hyp(d[0] * RIGHT[0] + d[1] * RIGHT[1], d[0] * UP[0] + d[1] * UP[1] + d[2] * UP[2]) * DENS, v1 = Math.min(127, v0 + Math.max(1, px)), n = w0 > .1 ? 4 : w0 > .045 ? 2 : 1; m.layer = FL0 + bark.l; m.flags = FLAT;
  const strip = (s0: number, s1: number, S: V3, N: V3, cast: number, keep = false) => { room(m); const at = (i: number, P: V3, w: number, s: number, v: number, k: number) => { const q = Math.min(1, Math.max(-1, s)) * (keep ? 0 : 1), g = Math.sqrt(Math.max(0, 1 - q * q * .92)); corner(m, i, P[0] + S[0] * w * s, P[1] + S[1] * w * s, P[2] + S[2] * w * s, S[0] * q + N[0] * g, S[1] * q + N[1] * g, S[2] * q + N[2] * g, c, k, bark.x + 16 + Math.min(15.9, Math.max(-16, s * Math.min(15.9, w * DENS))), v, cast); }; at(0, A, w0, s0, v0, k0); at(1, A, w0, s1, v0, k0); at(2, B, w1, s1, v1, k1); at(3, B, w1, s0, v1, k1); m.q++; };
  for (let i = 0; i < n; i++) strip(i / n * 2 - 1, (i + 1) / n * 2 - 1, side, face, BOTH, n === 1); if (w0 > .03) strip(-1, 1, face, side, CAST); return v1 > 96 ? v1 - 96 : v1;
}
/** a lump of leaves that nobody sees but that throws their shadow: the same picture three times across itself, so there is always one that catches the sun */
export function shade(m: MB, p: Spr, x: number, y: number, z: number, r: number, rz: number, a: number) {
  m.layer = FL0 + p.l; m.flags = FLAT; const c = Math.cos(a) * r, s = Math.sin(a) * r, W = [1, 1, 1], q = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => { room(m); for (let i = 0; i < 4; i++) { const u = i === 1 || i === 2 ? 1 : -1, v = i > 1 ? 1 : -1; corner(m, i, x + ax * u + bx * v, y + ay * u + by * v, Math.max(.05, z + az * u + bz * v), 0, 0, 1, W, 1, p.x + (u + 1) / 2 * p.w, p.y + (1 - v) / 2 * p.h, CAST); } m.q++; };
  q(c, s, 0, -s, c, 0); q(c, s, 0, 0, 0, rz); q(-s, c, 0, 0, 0, rz);
}
