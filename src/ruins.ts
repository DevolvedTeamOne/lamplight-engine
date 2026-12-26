// What broken walls, doors, fences, roofs and floors look like: jagged holes stepped like pixels, cracks, what sticks out of them, and the heaps on the ground.
// Drawn into the mesh of the map like any wall, so a ruin costs nothing until something changes. Every piece looks the same each time it is built.
import type { MB } from './mesh';
import type { Building } from './api';
import { MATTER } from './matter';
import { T } from './tex';
import { col, hash, noise, hyp } from './util';

/** a surface: picture layer, colour, and 1 when it is indoors */
export interface Skin { layer: number; c: number[]; ind: number }
export interface Ruin {
  /** north west corner in the chunk, 1 for a west side, and the corner in the world for the dice */ X: number; Y: number; d: 0 | 1; wx: number; wy: number;
  /** height and half the thickness of the whole wall */ H: number; ht: number;
  /** what it wears towards the north or west, and towards the south or east */ a: Skin; b: Skin;
  /** a name from matter.ts */ matter: string; /** cracked, hole, open, razed */ stage: number;
  /** how far gone the pieces before and after it in the same line are, 0 for whole */ before: number; after: number;
  plain: number; rough: number;
}
const TIMBER = ['#b98a58', '#9c7044', '#7d5636'].map(col), RUST = ['#8a4e34', '#6a3a2a'].map(col), DUST = ['#8f8a88', '#767278'].map(col), IRON = col('#4c545e');
/** the picture on the broken faces of a material */ const CORE = (k: string) => (k === 'brick' ? T.brick : k === 'wood' || k === 'plaster' ? T.planks : k === 'metal' ? T.metal : T.concrete);
const N = 8, STEP = 1 / 8, snap = (v: number) => Math.round(v / STEP) * STEP, tone = (c: number[], k: number) => c.map((v) => v * k);

/** For each eighth of a metre along the wall: how high it still stands, and where it begins again above the hole. */
function outline(r: Ruin): [number, number][] {
  const h = (i: number, k: number) => hash(r.wx * 8 + i, r.wy * 8 + (r.d ? 3 : 0), 300 + k), o: [number, number][] = [];
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, near = Math.min(r.before < r.stage ? u : 9, r.after < r.stage ? 1 - u : 9); // metres from the nearest part that stands better
    if (r.stage === 2) { const e = Math.min(u, 1 - u), t = Math.max(0, 1 - e * 2.6); o.push(e < 0.1 ? [r.H, r.H] : [snap(0.68 + t * 0.4 + h(i, 0) * 0.16), snap(1.95 - t * 0.45 + h(i, 1) * 0.16)]); }
    else if (r.stage === 3) o.push(near < 0.1 ? [snap(1.1 + h(i, 0) * 0.6), snap(1.7)] : [near < 0.25 ? snap(0.25 + h(i, 0) * 0.3) : h(i, 0) < 0.35 ? STEP : 0, Math.min(r.H, snap(2.02 + (near < 0.3 ? 0 : 0.18) + h(i, 1) * 0.24))]);
    else { const top = near < 9 ? Math.max(0, 1 - near * 1.25) ** 1.4 * r.H * 0.92 : 0; o.push([Math.min(r.H, snap(Math.max(top + h(i, 0) * 0.3, 0.1 + h(i >> 1, 2) * 0.32))), r.H]); }
  }
  return o;
}

/** The wall itself, cracked or with a piece missing. */
export function ruin(m: MB, r: Ruin) {
  const M = MATTER[r.matter] || MATTER.brick, core = col(M.col[1]), { d, ht } = r, at = d ? r.X : r.Y, from = d ? r.Y : r.X; m.flags = 0;
  const wear = (s: Skin) => { m.layer = s.layer; m.ind = s.ind; }, bare = () => { m.layer = CORE(r.matter); };
  /** a piece of wall from u0 to u1 and z0 to z1; ends and top show what is inside */
  const slab = (u0: number, u1: number, z0: number, z1: number, l: boolean, e: boolean) => {
    if (z1 - z0 < 0.01) return; const p = from + u0 - (l && !u0 ? ht : 0), q = from + u1 + (e && u1 === 1 ? ht : 0);
    wear(r.a); if (d) m.xp(at - ht, p, q, z0, z1, -1, r.a.c); else m.yp(at - ht, p, q, z0, z1, -1, r.a.c); wear(r.b); if (d) m.xp(at + ht, p, q, z0, z1, 1, r.b.c); else m.yp(at + ht, p, q, z0, z1, 1, r.b.c);
    if (z1 >= r.H - 0.01) { const c = tone(r.b.c, 0.8); if (d) m.zp(z1, at - ht, at + ht, p, q, c); else m.zp(z1, p, q, at - ht, at + ht, c); return; }
    bare(); const c = tone(core, 1.12); if (d) m.zp(z1, at - ht, at + ht, p, q, c); else m.zp(z1, p, q, at - ht, at + ht, c);
  };
  const cap = (u: number, z0: number, z1: number, s: number) => { if (z1 - z0 < 0.01) return; bare(); if (d) m.yp(from + u, at - ht, at + ht, z0, z1, s, core); else m.xp(from + u, at - ht, at + ht, z0, z1, s, core); };
  if (r.stage >= 2) {
    const o = outline(r); let i = 0; while (i < N) { let j = i + 1; while (j < N && o[j][0] === o[i][0] && o[j][1] === o[i][1]) j++; const [lo, hi] = o[i], whole = lo >= hi - 0.01; slab(i * STEP, j * STEP, 0, whole ? r.H : lo, i === 0, j === N); if (!whole) slab(i * STEP, j * STEP, hi, r.H, i === 0, j === N); i = j; }
    // the broken faces between two columns of different height, seen from the side that is open
    for (let k = 0; k <= N; k++) { const L = o[k - 1], R = o[k], none: [number, number] = [0, r.H]; for (const [A, B, s] of [[L || none, R || none, 1], [R || none, L || none, -1]] as [[number, number], [number, number], number][]) { if ((s > 0 && !L) || (s < 0 && !R)) continue; if (A[0] > B[0]) cap(k * STEP, B[0], Math.min(A[0], B[1]), s); if (A[1] < B[1]) cap(k * STEP, Math.max(A[1], B[0]), B[1], s); } }
    inner(m, r, o);
  } else slab(0, 1, 0, r.H, true, true);
  if (r.stage < 3) cracks(m, r, core);
}
/** What shows inside a broken wall: studs and split boards, courses of brick, bent rods, curled sheets. It tells the materials apart. */
function inner(m: MB, r: Ruin, o: [number, number][]) {
  const { d, ht } = r, at = d ? r.X : r.Y, from = d ? r.Y : r.X, h = (i: number, k: number) => hash(r.wx * 8 + i, r.wy * 8 + (r.d ? 3 : 0), 400 + k), k = r.matter, open = (i: number, z: number) => i >= 0 && i < N && z > o[i][0] - 0.01 && z < o[i][1] - 0.01; m.ind = r.b.ind & r.a.ind;
  /** a small box in the wall: from u0 to u1 along it, z0 to z1, w half as thick as it */ const bit = (u0: number, u1: number, z0: number, z1: number, w: number, c: number[], off = 0) => { if (d) block(m, at + off - w, from + u0, z0, at + off + w, from + u1, z1, c); else block(m, from + u0, at + off - w, z0, from + u1, at + off + w, z1, c); };
  /** a rod or sheet that points along the wall (a 0) or out of it, tilted by p */ const rod = (u: number, z: number, l: number, w: number, t: number, a: number, p: number, c: number[]) => prism(m, d ? at : from + u, d ? from + u : at, z, l, w, t, (d ? Math.PI / 2 : 0) + a, p, c, true);
  if (k === 'wood' || k === 'plaster') {
    m.layer = T.planks; for (const i of [1, 4, 6]) { const [lo, hi] = o[i], u = (i + 0.5) * STEP, c = TIMBER[i % 3]; if (hi - lo < 0.2 || r.stage === 4 && h(i, 1) < 0.45) continue; const up = r.stage === 2 ? 0.1 + h(i, 0) * 0.35 : 0.2 + h(i, 0) * (r.stage === 3 ? 0.55 : 0.7); if (h(i, 2) < 0.75) { bit(u - 0.04, u + 0.04, Math.max(0, lo - 0.02), Math.min(hi, lo + up), 0.035, c); bit(u - 0.04, u, lo + up, Math.min(hi, lo + up + 0.07 + h(i, 3) * 0.12), 0.03, tone(c, 1.15)); } if (r.stage < 4 && h(i, 4) < 0.6) { const dn = 0.12 + h(i, 5) * 0.3; bit(u - 0.04, u + 0.04, Math.max(lo, hi - dn), hi, 0.035, c); bit(u, u + 0.035, Math.max(lo, hi - dn - 0.1), hi - dn, 0.025, tone(c, 1.15)); } }
  }
  // what sticks out of the sides of a hole, row by row
  for (let i = 0; i <= N; i++) for (const s of [1, -1]) { const a = s > 0 ? i - 1 : i, b = s > 0 ? i : i - 1; if (a < 0 || a >= N || b < 0 || b >= N || Math.max(o[b][0] - o[a][0], o[a][1] - o[b][1]) < 0.3) continue; const row = k === 'brick' || k === 'stone' ? 0.125 : 0.25; if (k === 'concrete' || k === 'metal') continue;
    for (let q = 0; q * row < r.H - 0.1; q++) { const z = q * row + row / 2; if (open(a, z) || !open(b, z)) continue; const e = h(i * 40 + q, s + 6); if (k === 'brick' || k === 'stone' ? (q & 1) === (r.wx + r.wy & 1) || e < 0.25 : e < 0.3) continue; const l = k === 'brick' || k === 'stone' ? 0.07 : 0.04 + e * 0.17, u = i * STEP, u0 = s > 0 ? u : u - l, u1 = s > 0 ? u + l : u; if (row < 0.2) { m.layer = CORE(k); bit(u0, u1, q * row + 0.01, (q + 1) * row - 0.01, ht * 0.96, col((MATTER[k] || MATTER.brick).col[e > 0.6 ? 0 : 1])); } else for (const [sk, off] of [[r.a, -ht * 0.7], [r.b, ht * 0.7]] as const) { m.layer = sk.layer; m.ind = sk.ind; bit(u0, u1, z - 0.1, z + (e > 0.7 ? 0.02 : 0.1), 0.018, sk.c, off); } } }
  m.ind = r.b.ind & r.a.ind;
  if (k === 'concrete') { m.layer = T.metal; for (const i of [1, 3, 6]) { const [lo, hi] = o[i], u = (i + 0.5 + h(i, 9)) * STEP; if (hi - lo < 0.25 || h(i, 10) > (r.stage > 3 ? 0.45 : 0.8)) continue; const l = 0.18 + h(i, 11) * (r.stage === 2 ? 0.12 : 0.4), t = (h(i, 12) - 0.5) * 1.2; rod(u, lo - 0.02, l, 0.035, 0.035, t, 1.45, RUST[i & 1]); rod(u, lo + l * 0.96, l * 0.6, 0.035, 0.035, h(i, 13) * 6.28, 0.5 + h(i, 14) * 0.5, RUST[1]); if (r.stage < 4 && h(i, 15) < 0.7) rod(u, hi, 0.15 + h(i, 16) * 0.25, 0.035, 0.035, h(i, 17) * 6.28, -1.2, RUST[0]); }
    for (let i = 1; i < N; i++) for (const s of [1, -1]) { const a = s > 0 ? i - 1 : i, b = s > 0 ? i : i - 1; for (const z of [0.55, 1.2, 1.8]) if (!open(a, z) && open(b, z)) rod(i * STEP, z, 0.12 + h(i, 18 + z * 5) * 0.2, 0.035, 0.035, s > 0 ? 0 : Math.PI, -0.35 - h(i, 19 + z * 5) * 0.6, RUST[0]); } }
  if (k === 'metal') { m.layer = r.b.layer; for (let i = 0; i < N; i += 2) { const [lo, hi] = o[i], u = (i + 1) * STEP, side = h(i, 21) < 0.5 ? 1 : -1; if (hi - lo < 0.25) continue; const c = tone(r.b.c, 0.75 + h(i, 22) * 0.3); if (lo > 0.05 || r.stage > 2) rod(u, Math.max(0.02, lo - 0.02), 0.16 + h(i, 23) * 0.22, 0.24, 0.02, side * Math.PI / 2, 0.35 + h(i, 24) * 0.8, c); if (r.stage < 4 && h(i, 25) < 0.75) rod(u, hi, 0.18 + h(i, 26) * 0.25, 0.24, 0.02, -side * Math.PI / 2, -0.9 - h(i, 27) * 0.5, c); }
    m.layer = T.metal; if (r.stage === 4 || r.stage === 3 && r.before < 3) bit(0, 0.06, 0, r.stage === 4 ? 0.7 + h(1, 28) * 0.9 : r.H, 0.05, IRON); }
}
/** Dark lines that wander over both faces, and patches where the skin has come off. */
export function cracks(m: MB, r: Ruin, core = col((MATTER[r.matter] || MATTER.brick).col[1])) {
  const { d } = r, at = d ? r.X : r.Y, from = d ? r.Y : r.X, dark = tone(core, 0.28), deep = r.stage === 2;
  for (const s of [1, -1]) {
    const sk = s > 0 ? r.b : r.a, off = at + (r.ht + 0.008) * s, put = (u0: number, u1: number, z0: number, z1: number, c: number[], lay: number) => { m.layer = lay; m.ind = sk.ind; m.flags = 0; u0 = Math.max(0, u0); u1 = Math.min(1, u1); if (u1 <= u0) return; if (d) m.xp(off, from + u0, from + u1, z0, z1, s, c); else m.yp(off, from + u0, from + u1, z0, z1, s, c); };
    for (let q = 0; q < 3; q++) { const h = (k: number) => hash(r.wx * 5 + q, r.wy * 5 + r.d + (s > 0 ? 2 : 0), 330 + k), u = h(0) * 0.8, z = 0.3 + h(1) * 1.7; if (deep && z > 0.6 && z < 2) continue; const w = 0.12 + h(2) * 0.2, t = 0.06 + h(3) * 0.14; put(u, u + w, z, z + t, tone(core, 0.9), r.rough); put(u + 0.05, u + w + 0.07, z + t, z + t + 0.06, tone(core, 0.8), r.rough); }
    for (let q = 0; q < (deep ? 5 : 4); q++) { let a = q * 1.6 + hash(r.wx, r.wy, 320 + q + r.d * 9) * 1.2, u = 0.5 + (deep ? Math.cos(a) * 0.36 : 0), z = 1.3 + (deep ? Math.sin(a) * 0.55 : 0); for (let k = 0; k < 5; k++) { a += (hash(r.wx + k, r.wy + q, 340 + r.d) - 0.5) * 1.3; const l = 0.1 + hash(r.wx + q, r.wy + k, 341) * 0.1, u1 = u + Math.cos(a) * l, z1 = z + Math.sin(a) * l; put(Math.min(u, u1) - 0.012, Math.max(u, u1) + 0.012, z - 0.014, z + 0.014, dark, r.plain); put(u1 - 0.014, u1 + 0.014, Math.max(0.02, Math.min(z, z1)), Math.max(0.05, Math.max(z, z1)), dark, r.plain); u = u1; z = z1; if (u < 0 || u > 1 || z < 0.05 || z > 2.4) break; } }
  }
}

/** does the camera, which never turns, see a face with this normal? Small pieces leave the others out */ const seen = (x: number, y: number, z: number) => (x + y) * 0.6124 + z * 0.5 > 0;
/** A box that points along (a, p): turned around its upright axis, then lifted. x, y, z is its middle, or the middle of its near end. */
function prism(m: MB, x: number, y: number, z: number, l: number, w: number, h: number, a: number, p: number, c: number[], end = false, top = c) {
  const C = Math.cos(a), S = Math.sin(a), K = Math.cos(p), Q = Math.sin(p), ux = (C * K * l) / 2, uy = (S * K * l) / 2, uz = (Q * l) / 2, vx = (-S * w) / 2, vy = (C * w) / 2, wx = (-C * Q * h) / 2, wy = (-S * Q * h) / 2, wz = (K * h) / 2, d = tone(c, 0.82); if (end) { x += ux; y += uy; z += uz; }
  /** the face on one side: its middle is away by (ax, ay, az), and it spans b and e */ const face = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, ex: number, ey: number, ez: number, k: number[], len: number) => { const s = seen(ax, ay, az) ? 1 : -1, X = x + ax * s, Y = y + ay * s, Z = z + az * s, t = s / len; m.quad([X - bx - ex, Y - by - ey, Z - bz - ez, X + bx - ex, Y + by - ey, Z + bz - ez, X + bx + ex, Y + by + ey, Z + bz + ez, X - bx + ex, Y - by + ey, Z - bz + ez], [ax * t, ay * t, az * t], k); };
  face(wx, wy, wz, ux, uy, uz, vx, vy, 0, top, h / 2); if (h > 0.03) face(vx, vy, 0, ux, uy, uz, wx, wy, wz, d, w / 2); if (w > 0.04 && h > 0.03) face(ux, uy, uz, vx, vy, 0, wx, wy, wz, d, l / 2);
}
/** an upright box, from corner to corner */
const block = (m: MB, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number[]) => { m.xp(x1, y0, y1, z0, z1, 1, c); m.yp(y1, x0, x1, z0, z1, 1, c); m.zp(z1, x0, x1, y0, y1, c); };
/** a low mound of dust and crumbs that the larger pieces lie on */
function mound(m: MB, x: number, y: number, r: number, h: number, c: number[], sd: number) {
  m.layer = T.gravel; const U = 6, P = (i: number, k: number, z: number) => { const a = ((i % U) / U) * 6.2832 + sd * 6, q = r * k * (0.82 + hash(i % U, (sd * 997) | 0, 3) * 0.34); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z * h]; };
  for (let i = 0; i < U; i++) { const a = ((i + 0.5) / U) * 6.2832 + sd * 6, X = Math.cos(a), Y = Math.sin(a), A = P(i, 1, 0), B = P(i + 1, 1, 0), C = P(i + 1, 0.68, 0.72), D = P(i, 0.68, 0.72); if (seen(X * 0.6, Y * 0.6, 0.8)) m.quad([...A, ...B, ...C, ...D], [X * 0.6, Y * 0.6, 0.8], tone(c, 0.86)); m.quad([...D, ...C, x, y, h, x, y, h], [X * 0.3, Y * 0.3, 0.95], c); }
}
/** how high a mound is at a distance from its middle */ const on = (q: number, r: number, h: number) => (q < r ? h * Math.sqrt(1 - (q / r) ** 2) * 0.8 : 0);

/** What has come down, on both sides of the piece: a heap at the foot, thinner further out. floor() says whether a place is free floor (-1 if not) and whether it is indoors. */
export function rubble(m: MB, r: Ruin, floor: (x: number, y: number) => number, extra: number[][] = []) {
  const M = MATTER[r.matter] || MATTER.brick, heavy = M.weight > 1.5 && r.matter !== 'metal', C = M.col.map((c) => col(c)), seed = r.wx * 3 + r.d, h = (i: number, k: number) => hash(seed, r.wy * 7 + i, 360 + k), at = (off: number, u: number) => (r.d ? [r.X + off, r.Y + u] : [r.X + u, r.Y + off]); m.cut = 0; m.flags = 0; m.em = 0; m.bid = 0;
  const big = r.stage > 2, H: number[][] = []; if (heavy && big) for (const q of [0, 1, 2]) { const s = q === 1 ? -1 : 1, u = (q + 0.5) / 3 + (h(q, s + 1) - 0.5) * 0.3, off = s * (0.12 + h(q, s + 3) * 0.26), [x, y] = at(off, u), f = floor(x, y); if (f < 0) continue; const R = 0.34 + h(q, s + 5) * 0.22, t = (r.stage > 3 ? 0.34 : 0.22) * (0.6 + h(q, s + 7) * 0.6); m.ind = f; mound(m, x, y, R, t, tone(C[1], 0.72 + h(q, 9) * 0.15), h(q, s + 11)); H.push([x, y, R, t]); }
  const n = r.stage > 3 ? 13 : r.stage === 3 ? 10 : r.stage === 2 ? 5 : 2, long = M.long > 2, sheet = r.matter === 'metal';
  for (let i = 0; i < n; i++) {
    const side = h(i, 20) < 0.5 ? -1 : 1, far = h(i, 21) ** (heavy ? 2 : 1.4), off = side * (0.12 + far * (big ? 1 : 0.7)), [x, y] = at(off, h(i, 22) * 1.1 - 0.05), f = floor(x, y); if (f < 0) continue; let z = 0; for (const q of H) z = Math.max(z, on(hyp(x - q[0], y - q[1]), q[2], q[3])); m.ind = f;
    const s = M.chunk * (1.15 - far * 0.75) * (0.75 + h(i, 23) * 0.6), a = h(i, 24) * 6.28, c = tone(C[(h(i, 25) * (C.length - 0.6)) | 0], 0.8 + h(i, 26) * 0.3), p = (h(i, 27) - 0.4) * (z ? 0.9 : 0.35);
    if (long) { const skin = extra.length && i % 3 === 0, l = s * M.long * (0.7 + h(i, 28) * 1.1); m.layer = skin ? r.b.layer : T.planks; prism(m, x, y, 0.03 + Math.abs(Math.sin(p)) * l * 0.45, l, skin ? 0.16 : 0.07, 0.035, a, p * 0.6, skin ? tone(extra[(h(i, 29) * extra.length) | 0], 0.62 + h(i, 26) * 0.2) : c); }
    else if (sheet) { m.layer = extra.length ? r.b.layer : T.metal; prism(m, x, y, 0.05 + Math.abs(Math.sin(p)) * s * 0.7, s * 1.5, s * 1.1, 0.025, a, p, extra.length ? tone(extra[i & 1], (i & 1 ? 0.65 : 0.42) + h(i, 26) * 0.25) : c); }
    else { m.layer = CORE(r.matter); const t = s * (heavy ? 0.55 : 0.2); prism(m, x, y, z + t * 0.4, s * M.long, s, t, a, p, c); }
  }
  if (r.matter === 'concrete' && big) { m.layer = T.metal; for (let i = 0; i < 2; i++) { const [x, y] = at((h(i, 40) - 0.5) * 1.2, h(i, 41)), f = floor(x, y); if (f < 0) continue; m.ind = f; prism(m, x, y, 0.08, 0.5 + h(i, 42) * 0.4, 0.035, 0.035, h(i, 43) * 6.28, 0.4 + h(i, 44) * 0.5, RUST[i], true); } }
}

// ---------- roofs and upper floors ----------
/** Along one side of a hole in a roof or floor: a ragged edge as wide as a metre, its broken face, and what sticks out. (a, e) points to the neighbour that still stands. */
function ragged(m: MB, X: number, Y: number, a: number, e: number, wx: number, wy: number, up: (x: number, y: number) => number, n: number[], s: Skin, kind: string, thick: number) {
  const h = (i: number, k: number) => hash(wx * 4 + i + a, wy * 4 + e, 430 + k), P = (u: number, t: number) => (a ? [a < 0 ? X + t : X + 1 - t, Y + u] : [X + u, e < 0 ? Y + t : Y + 1 - t]), core = kind === 'wood' ? TIMBER[2] : DUST[1], lay = kind === 'wood' ? T.planks : T.concrete, L: number[] = []; m.flags = 0; m.ind = s.ind;
  for (let i = 0; i < 4; i++) L.push(snap(0.06 + h(i, 0) ** 1.5 * 0.5));
  for (let i = 0; i < 4; i++) {
    const u0 = i / 4, u1 = u0 + 0.25, A = P(u0, 0), B = P(u1, 0), C = P(u1, L[i]), D = P(u0, L[i]), z = (p: number[]) => up(p[0], p[1]); m.layer = s.layer; m.quad([...A, z(A), ...B, z(B), ...C, z(C), ...D, z(D)], n, s.c); m.layer = lay; m.quad([...D, z(D) - thick, ...C, z(C) - thick, ...C, z(C), ...D, z(D)], [-a, -e, 0], core);
    for (const [q, k] of [[i - 1, 0], [i + 1, 1]]) { const l = q < 0 || q > 3 ? 0 : L[q]; if (l >= L[i]) continue; const E = P(k ? u1 : u0, l), F = P(k ? u1 : u0, L[i]), v = k ? 1 : -1; m.quad([...E, z(E) - thick, ...F, z(F) - thick, ...F, z(F), ...E, z(E)], a ? [0, v, 0] : [v, 0, 0], tone(core, 0.9)); }
  }
  const out = Math.atan2(-e, -a), rise = (t: number) => { const p = P(0.5, 0), q = P(0.5, 0.5); return Math.atan2((up(q[0], q[1]) - up(p[0], p[1])) * 2, 1) * t; };
  if (kind === 'wood') { m.layer = T.planks; for (const u of [0.2, 0.7]) { if (h(u * 10, 1) < 0.35) continue; const p = P(u, 0), l = 0.3 + h(u * 10, 2) * 0.5; prism(m, p[0], p[1], up(p[0], p[1]) - thick - 0.03, l, 0.1, 0.13, out, rise(1) - 0.05 - h(u * 10, 3) * 0.2, TIMBER[u > 0.5 ? 0 : 1], true); } }
  else { m.layer = T.metal; for (let i = 0; i < 4; i++) { if (h(i, 4) < 0.3) continue; const p = P(i / 4 + 0.12, L[i] - 0.03), l = 0.15 + h(i, 5) * 0.3, dn = -0.15 - h(i, 6) * 0.5, z = up(p[0], p[1]) - thick * 0.5; prism(m, p[0], p[1], z, l, 0.035, 0.035, out + (h(i, 7) - 0.5) * 0.5, dn, RUST[i & 1], true); const q = [p[0] + Math.cos(out) * Math.cos(dn) * l, p[1] + Math.sin(out) * Math.cos(dn) * l]; prism(m, q[0], q[1], z + Math.sin(dn) * l, l * 0.7, 0.035, 0.035, out, -1.2, RUST[1], true); } }
  if (h(9, 8) < 0.28) { const p = P(0.3 + h(9, 9) * 0.4, 0.12), l = 0.5 + h(9, 10) * 0.45; m.layer = s.layer; prism(m, p[0], p[1], up(p[0], p[1]) - 0.06, l, 0.5, kind === 'wood' ? 0.06 : 0.14, out, -0.9 - h(9, 11) * 0.45, tone(s.c, 0.9), true); } // a piece that hangs on
}
/** The edge of an upper floor next to a place where it is gone. */
export function brink(m: MB, X: number, Y: number, a: number, e: number, wx: number, wy: number, s: Skin, kind: string, bid: number) { m.cut = 1; m.bid = bid; m.em = 0; ragged(m, X, Y, a, e, wx, wy, () => 0, [0, 0, 1], s, kind, 0.22); }

export interface Torn { b: Building; /** north west corner in the chunk */ x: number; y: number; /** picture and colour of the roof, and of the walls */ roof: number; rc: number[]; wall: number; ec: number[]; /** has this tile of the house, counted from its corner, lost its roof */ gone(i: number, j: number): boolean }
/** The roof of a house that has lost a part of it: what still lies there, metre by metre, with ragged edges, bare rafters and what is left of the gable or the parapet. */
export function brokenRoof(m: MB, o: Torn) {
  const { b, x, y, gone } = o, W = b.w, D = b.h, H = b.H, pitched = b.roof === 'gable', al = W >= D, sp = al ? D : W, ov = pitched ? 0.35 : 0, rh = Math.min(3.2, sp * 0.3), half = sp / 2 + ov, mid = sp / 2, slope = (rh + 0.08) / half, nz = pitched ? 1 / hyp(1, slope) : 1, nh = pitched ? nz * slope : 0, kind = pitched ? 'wood' : 'concrete';
  const has = (i: number, j: number) => i >= 0 && j >= 0 && i < W && j < D && !gone(i, j), zv = (v: number) => (pitched ? H - 0.08 + (rh + 0.08) * (1 - Math.abs(v - mid) / half) : H), up = (X: number, Y: number) => zv(al ? Y - y : X - x), n = (v: number) => (pitched ? (al ? [0, v > mid ? nh : -nh, nz] : [v > mid ? nh : -nh, 0, nz]) : [0, 0, 1]); m.flags = 0; m.ind = 0; m.em = 0; m.cut = 1; m.bid = b.id;
  const patch = (u0: number, u1: number, v0: number, v1: number) => { const a = al ? v0 : u0, e = al ? v1 : u1; if (pitched && a < mid && e > mid) { if (al) { patch(u0, u1, v0, mid); patch(u0, u1, mid, v1); } else { patch(u0, mid, v0, v1); patch(mid, u1, v0, v1); } return; } m.quad([x + u0, y + v0, up(x + u0, y + v0), x + u1, y + v0, up(x + u1, y + v0), x + u1, y + v1, up(x + u1, y + v1), x + u0, y + v1, up(x + u0, y + v1)], n((a + e) / 2), o.rc); };
  m.layer = o.roof; for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { if (gone(i, j)) continue; let k = i + 1; while (k < W && !gone(k, j)) k++; patch(i ? i : -ov, k === W ? W + ov : k, j ? j : -ov, j === D - 1 ? D + ov : j + 1); i = k - 1; }
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) if (gone(i, j)) for (const [a, e] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (has(i + a, j + e)) { const v = al ? j + 0.5 : i + 0.5; ragged(m, x + i, y + j, a, e, b.x + i, b.y + j, up, n(v), { layer: o.roof, c: o.rc, ind: 0 }, kind, 0.14); }
  if (pitched) {
    // rafters: some still reach over the hole, others have broken off
    m.layer = T.planks; const A = al ? W : D, B = al ? D : W, G = (u: number, v: number) => (al ? gone(u, v) : gone(v, u)), beam = (u: number, v0: number, v1: number, c: number[]) => { if (v0 < mid && v1 > mid) { beam(u, v0, mid, c); beam(u, mid, v1, c); return; } const l = hyp(v1 - v0, zv(v1) - zv(v0)), X = al ? x + u : x + v0, Y = al ? y + v0 : y + u; prism(m, X, Y, zv(v0) - 0.2, l, 0.1, 0.14, al ? Math.PI / 2 : 0, Math.atan2(zv(v1) - zv(v0), v1 - v0), c, true); };
    for (let u = 0; u < A; u++) for (let v = 0; v < B; v++) { if (!G(u, v)) continue; let q = v; while (q < B && G(u, q)) q++; const h = (k: number) => hash(b.id + u, v, 470 + k), c = TIMBER[u % 3], l = v > 0, r = q < B; if (l && r && q - v < 7 && h(0) < 0.5) beam(u + 0.5, v, q, c); else { if (l) beam(u + 0.5, v, Math.min(q, v + 0.5 + h(1) * 1.3), c); if (r) beam(u + 0.5, Math.max(v, q - 0.5 - h(2) * 1.3), q, c); } v = q; }
    // the triangle of wall under each end, seen from outside and, over a hole, from inside
    for (const end of [0, 1]) for (let v = 0; v < B; v++) { if (G(end ? A - 1 : 0, v)) continue; const parts = v < mid && v + 1 > mid ? [[v, mid], [mid, v + 1]] : [[v, v + 1]]; for (const [p, q] of parts) for (const s of [1, -1]) { const at = (al ? x : y) + (end ? A : 0) + (s > 0 === !!end ? 0 : end ? -0.08 : 0.08), zs = [zv(p) - 0.1, zv(q) - 0.1], w = (t: number, z: number) => (al ? [at, y + t, z] : [x + t, at, z]); m.layer = s > 0 === !!end ? o.wall : T.planks; m.quad([...w(p, H - 0.02), ...w(q, H - 0.02), ...w(q, zs[1]), ...w(p, zs[0])], al ? [s, 0, 0] : [0, s, 0], m.layer === o.wall ? o.ec : TIMBER[2]); } }
    if (has((W * 0.28) | 0, (D * 0.3) | 0)) { const X = x + W * 0.28, Y = y + D * 0.3; m.layer = T.brick; m.box(X, Y, H, X + 0.7, Y + 0.7, H + rh + 0.9, [0.5, 0.3, 0.26]); }
    return;
  }
  // the parapet, side by side, and its stone caps
  const cp = [0.56, 0.55, 0.66], ec = tone(o.ec, 0.9), t = 0.4; for (const [len, at, along] of [[W, 0, 1], [W, D, 1], [D, 0, 0], [D, W, 0]]) for (let i = 0; i < len; i++) { const G = (q: number) => (along ? gone(q, at ? D - 1 : 0) : gone(at ? W - 1 : 0, q)); if (G(i)) continue; let k = i + 1; while (k < len && !G(k)) k++;
    const side = (g0: number, g1: number, z0: number, z1: number, q: number, r: number) => { const p0 = at ? at - r : -q, p1 = at ? at + q : r; if (along) m.box(x + g0, y + p0, z0, x + g1, y + p1, z1, z0 > H + 0.1 ? cp : ec); else m.box(x + p0, y + g0, z0, x + p1, y + g1, z1, z0 > H + 0.1 ? cp : ec); }, a = i ? i : along ? -0.1 : 0.16, e = k === len ? (along ? len + 0.1 : len - 0.16) : k, h = (q: number) => hash(b.id + i * 7 + k, at + along * 50, 480 + q);
    m.layer = o.wall; side(a, e, H - 0.02, H + t, 0.1, 0.16); if (i) for (let q = 0; q < 3; q++) side(i - (q + 1) * 0.14, i - q * 0.14, H - 0.02, H + snap(t * (0.9 - q * 0.3) * (0.6 + h(q) * 0.5)), 0.1, 0.16); if (k < len) for (let q = 0; q < 3; q++) side(k + q * 0.14, k + (q + 1) * 0.14, H - 0.02, H + snap(t * (0.9 - q * 0.3) * (0.6 + h(q + 3) * 0.5)), 0.1, 0.16);
    m.layer = T.coping; side(i ? i + 0.1 + h(7) * 0.3 : along ? -0.16 : 0.22, k < len ? k - 0.1 - h(8) * 0.3 : along ? len + 0.16 : len - 0.22, H + t, H + t + 0.1, 0.16, 0.22); i = k; }
  m.layer = T.plate; for (let q = 0; q < Math.min(4, (W * D) / 60); q++) { const u = 1 + hash(b.id, q, 1) * (W - 3), v = 1 + hash(b.id, q, 2) * (D - 3), s = 0.6 + hash(b.id, q, 3) * 0.7; if (has(u | 0, v | 0) && has((u + s) | 0, (v + s) | 0)) m.box(x + u, y + v, H, x + u + s, y + v + s, H + 0.5 + hash(b.id, q, 4) * 0.5, [0.5, 0.53, 0.55]); }
}

export interface Heap { b: Building; roof: number; rc: number[]; wall: number; ec: number[]; matter: string; /** storeys that came down with the roof */ floors: number; /** how many neighbours still have theirs */ rim: number; /** open sky over it */ open: boolean }
/** One tile of what a roof leaves on the floor below: a heap that joins the ones beside it, with beams, sheets of roofing or slabs across it. */
export function debris(m: MB, X: number, Y: number, wx: number, wy: number, o: Heap) {
  const h = (k: number) => hash(wx, wy, 500 + k), pitched = o.b.roof === 'gable', M = MATTER[o.matter] || MATTER.wood, deep = noise(wx * 0.45, wy * 0.45, 9) * (o.rim ? 0.7 : 1) * (o.open ? 1 : 0.6), lots = 1 + Math.min(3, o.floors) * 0.4, x = X + 0.3 + h(0) * 0.4, y = Y + 0.3 + h(1) * 0.4; m.cut = 0; m.flags = 0; m.em = 0; m.bid = 0; m.ind = 0;
  const R = 0.55 + deep * 0.45, t = deep > 0.3 ? (deep - 0.2) * 0.75 * lots : 0; if (t) mound(m, x, y, R, t, tone(pitched && o.matter !== 'brick' ? [0.46, 0.4, 0.36] : DUST[1], 0.7 + h(2) * 0.2), h(3));
  const n = Math.round((1.6 + deep * 4.6) * lots); for (let i = 0; i < n; i++) {
    const u = (k: number) => hash(wx * 9 + i, wy * 9, 520 + k), px = X + u(0), py = Y + u(1), z = t ? on(hyp(px - x, py - y), R, t) : 0, a = u(2) * 6.28, p = (u(3) - 0.5) * (z ? 0.9 : 0.4), k = u(4), c = 0.8 + u(5) * 0.35;
    const put = (l: number, w: number, d: number, col: number[], lay: number, top = col) => { m.layer = lay; prism(m, px, py, Math.max(z, Math.abs(Math.sin(p)) * l * 0.42) + d * 0.45, l, w, d, a, p, tone(col, c), false, tone(top, c)); };
    if (pitched) { if (k < 0.34) put(0.9 + u(6) * 1.3, 0.11, 0.12, TIMBER[(u(7) * 3) | 0], T.planks); else if (k < 0.64) put(0.45 + u(6) * 0.5, 0.35 + u(7) * 0.35, 0.05, TIMBER[2], o.roof, o.rc); else if (k < 0.82) put(0.3 + u(6) * 0.35, 0.1, 0.04, TIMBER[0], T.planks); else if (o.matter === 'brick' || o.matter === 'stone') put(0.24, 0.15, 0.12, col(M.col[(u(7) * M.col.length) | 0]), T.brick); else put(0.3 + u(6) * 0.3, 0.3, 0.035, [0.78, 0.75, 0.68], T.plain); }
    else if (k < 0.42) put(0.45 + u(6) * 0.6, 0.35 + u(7) * 0.4, 0.15, DUST[u(8) < 0.5 ? 0 : 1], T.concrete, u(8) < 0.6 ? o.rc : DUST[0]); else if (k < 0.6) { m.layer = T.metal; prism(m, px, py, z + 0.03, 0.35 + u(6) * 0.5, 0.035, 0.035, a, 0.3 + u(7) * 0.8, RUST[i & 1], true); } else put(M.chunk * (0.8 + u(6) * 0.6) * Math.min(2, M.long), M.chunk * 0.75, o.matter === 'metal' ? 0.03 : M.chunk * 0.5, M.long > 2 ? TIMBER[1] : o.matter === 'metal' ? o.ec : col(M.col[(u(7) * M.col.length) | 0]), o.matter === 'metal' ? o.wall : CORE(o.matter));
    if (o.floors && i < 2) { m.layer = T.planks; prism(m, X + u(9), Y + u(10), z + 0.1, 0.7 + u(11) * 0.8, 0.2, 0.05, u(12) * 6.28, (u(13) - 0.5) * 0.7, TIMBER[(u(14) * 3) | 0]); }
  }
}
