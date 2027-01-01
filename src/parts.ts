// A "Parts" list is the one format every moving or drawn-on-a-card thing is made of: boxes, balls, cylinders and cones.
// The GPU draws it in the world; raster() draws the same list into a card picture.
import { Frame, norm3, cross, col, hyp } from './util';
export const BOX = 0, BALL = 1, CYL = 2, CONE = 3;
export const STRIDE = 20;
type C = string | number[];

function buildShape(kind: number): Float32Array {
  const v: number[] = [];
  const tri = (a: number[], b: number[], c: number[], na: number[], nb = na, nc = na) => v.push(...a, ...na, ...b, ...nb, ...c, ...nc);
  if (kind === BOX) {
    const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const n of F) { const u = n[2] ? [1, 0, 0] : [0, 0, 1], w = cross(n, u);
      const p = (a: number, b: number) => [0, 1, 2].map(i => .5 * (n[i] + u[i] * a + w[i] * b));
      tri(p(-1, -1), p(1, -1), p(1, 1), n); tri(p(-1, -1), p(1, 1), p(-1, 1), n); }
  } else if (kind === BALL) {
    const U = 8, V = 6, P = (i: number, j: number) => { const a = i / U * 6.28318, b = j / V * 3.14159; return [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)]; };
    const h = (p: number[]) => p.map(x => x * .5);
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      if (j) tri(h(a), h(d), h(b), a, d, b); if (j < V - 1) tri(h(b), h(d), h(c), b, d, c); }
  } else {
    const U = 8, top = kind === CONE ? 0 : .5;
    for (let i = 0; i < U; i++) { const a = i / U * 6.28318, b = (i + 1) / U * 6.28318, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), nz = kind === CONE ? .45 : 0;
      const na = [ca, sa, nz], nb = [cb, sb, nz], A = [ca * .5, sa * .5, -.5], B = [cb * .5, sb * .5, -.5], T = [ca * top, sa * top, .5], S = [cb * top, sb * top, .5];
      tri(A, B, S, na, nb, nb); if (top) { tri(A, S, T, na, nb, na); tri([0, 0, .5], T, S, [0, 0, 1]); }
      tri([0, 0, -.5], B, A, [0, 0, -1]); }
  }
  return new Float32Array(v);
}
export const SHAPES = [BOX, BALL, CYL, CONE].map(buildShape);

export class Parts {
  buf = [0, 1, 2, 3].map(() => new Float32Array(STRIDE * 512));
  n = [0, 0, 0, 0];
  // state applied to every part added next
  indoor = 0; dissolve = 0; flash = 0; shadow = 1; tint: number[] | null = null; tintK = 0; layer = 1; em = 0; /** added to every height, for drawing another level; reset() leaves it alone */ lift = 0;
  /** 1: gets its outline though it throws no shadow. What throws none is light, smoke or a mark, and has none */ solid = 0;
  /** Which thing the parts belong to, 1 to 62. Each thing gets a line of its own around it, also where two overlap. reset() goes on to the next one; whoever draws several things without it calls next() between them */
  private who = 1; private count = 0;
  next() { const n = this.n[0] + this.n[1] + this.n[2] + this.n[3]; if (n !== this.count) { this.count = n; this.who = this.who % 62 + 1; } }
  /** how the card is told: indoors or not, and twice the number of the thing. 0 for what has no line: things half gone would be all line */ get tag() { return +this.indoor + (this.dissolve > .02 || !this.shadow && !this.solid ? 0 : this.who * 2); }
  clear() { this.who = 1; this.count = 0; this.lift = 0; this.n[0] = this.n[1] = this.n[2] = this.n[3] = 0; this.reset(); }
  /** flash = 2 together with shadow = 0: no outline either, for smoke and dust */ reset() { this.next(); this.solid = 0; this.indoor = 0; this.dissolve = 0; this.flash = 0; this.shadow = 1; this.tint = null; this.tintK = 0; this.layer = 1; this.em = 0; }
  private grow(k: number) { const o = this.buf[k], b = new Float32Array(o.length * 2); b.set(o); return this.buf[k] = b; }
  add(k: number, m: Frame, c: C, em = this.em, layer = this.layer) {
    let b = this.buf[k]; const i = this.n[k]++ * STRIDE; if (i + STRIDE > b.length) b = this.grow(k);
    b[i] = m[0]; b[i + 1] = m[1]; b[i + 2] = m[2]; b[i + 3] = m[3]; b[i + 4] = m[4]; b[i + 5] = m[5]; b[i + 6] = m[6]; b[i + 7] = m[7]; b[i + 8] = m[8]; b[i + 9] = m[9]; b[i + 10] = m[10]; b[i + 11] = m[11]; b[i + 11] += this.lift;
    this.rest(b, i, c, em, layer);
  }
  /** everything about part i but where it is */
  private rest(b: Float32Array, i: number, c: C, em: number, layer: number) {
    const q = typeof c === 'string' ? col(c) : c, t = this.tint, K = t ? this.tintK : 0;
    b[i + 12] = t ? q[0] + (t[0] - q[0]) * K : q[0]; b[i + 13] = t ? q[1] + (t[1] - q[1]) * K : q[1]; b[i + 14] = t ? q[2] + (t[2] - q[2]) * K : q[2]; b[i + 15] = em;
    b[i + 16] = layer; b[i + 17] = this.tag; b[i + 18] = this.dissolve; b[i + 19] = this.flash + (this.shadow ? 0 : 2);
  }
  /** Puts parts here that were made in a frame of their own, such as the body of a car that is kept from one frame to the next. `kept` is another Parts, or a copy of its lists.
   * Colour, glow and layer are the kept ones (`tint` changes nothing here); indoor, dissolve, flash, shadow and lift are those of now */
  stamp(F: Frame, kept: { n: number[]; buf: Float32Array[] }) {
    const a0 = F[0], a1 = F[1], a2 = F[2], b0 = F[3], b1 = F[4], b2 = F[5], c0 = F[6], c1 = F[7], c2 = F[8], x0 = F[9], y0 = F[10], z0 = F[11] + this.lift, room = this.tag, gone = this.dissolve, lit = this.flash + (this.shadow ? 0 : 2);
    for (let k = 0; k < 4; k++) {
      const q = kept.buf[k], end = kept.n[k] * STRIDE; if (!end) continue; let b = this.buf[k], i = this.n[k] * STRIDE; while (i + end > b.length) b = this.grow(k); this.n[k] += kept.n[k];
      for (let o = 0; o < end; o += STRIDE, i += STRIDE) {
        for (let j = 0; j < 12; j += 3) { const x = q[o + j], y = q[o + j + 1], z = q[o + j + 2]; b[i + j] = a0 * x + b0 * y + c0 * z; b[i + j + 1] = a1 * x + b1 * y + c1 * z; b[i + j + 2] = a2 * x + b2 * y + c2 * z; }
        b[i + 9] += x0; b[i + 10] += y0; b[i + 11] += z0; for (let j = 12; j < 17; j++) b[i + j] = q[o + j]; b[i + 17] = room; b[i + 18] = gone; b[i + 19] = lit;
      }
    }
  }
  // box/ball/etc centred at x,y,z in frame F with size sx,sy,sz
  at(k: number, F: Frame, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: C, em = this.em, layer = this.layer) {
    let b = this.buf[k]; const i = this.n[k]++ * STRIDE; if (i + STRIDE > b.length) b = this.grow(k); const a0 = F[0], a1 = F[1], a2 = F[2], b0 = F[3], b1 = F[4], b2 = F[5], c0 = F[6], c1 = F[7], c2 = F[8];
    b[i] = a0 * sx; b[i + 1] = a1 * sx; b[i + 2] = a2 * sx; b[i + 3] = b0 * sy; b[i + 4] = b1 * sy; b[i + 5] = b2 * sy; b[i + 6] = c0 * sz; b[i + 7] = c1 * sz; b[i + 8] = c2 * sz;
    b[i + 9] = a0 * x + b0 * y + c0 * z + F[9]; b[i + 10] = a1 * x + b1 * y + c1 * z + F[10]; b[i + 11] = a2 * x + b2 * y + c2 * z + F[11]; b[i + 11] += this.lift; this.rest(b, i, c, em, layer);
  }
  box(F: Frame, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: C, em?: number, layer?: number) { this.at(BOX, F, x, y, z, sx, sy, sz, c, em, layer); }
  ball(F: Frame, x: number, y: number, z: number, sx: number, sy: number, sz: number, c: C, em?: number, layer?: number) { this.at(BALL, F, x, y, z, sx, sy, sz, c, em, layer); }
  cyl(F: Frame, x: number, y: number, z: number, d: number, h: number, c: C, em?: number, layer?: number) { this.at(CYL, F, x, y, z, d, d, h, c, em, layer); }
  cone(F: Frame, x: number, y: number, z: number, d: number, h: number, c: C, em?: number, layer?: number) { this.at(CONE, F, x, y, z, d, d, h, c, em, layer); }
  // a limb between two points given in frame F
  limb(F: Frame, a: number[], b: number[], w: number, d: number, c: C, k = BOX, em = this.em, layer = this.layer) {
    let z0 = b[0] - a[0], z1 = b[1] - a[1], z2 = b[2] - a[2]; const l = hyp(z0, z1, z2) || .001; z0 /= l; z1 /= l; z2 /= l;
    // the two other sides of the box: across the limb, and across both
    let y0 = 0, y1 = 0, y2 = 0; if (Math.abs(z0) > .9) { y0 = z1; y1 = -z0; } else { y1 = z2; y2 = -z1; } const n = hyp(y0, y1, y2) || 1; y0 /= n; y1 /= n; y2 /= n; const x0 = (y1 * z2 - y2 * z1) * w, x1 = (y2 * z0 - y0 * z2) * w, x2 = (y0 * z1 - y1 * z0) * w;
    y0 *= d; y1 *= d; y2 *= d; z0 *= l; z1 *= l; z2 *= l; const px = (a[0] + b[0]) / 2, py = (a[1] + b[1]) / 2, pz = (a[2] + b[2]) / 2;
    let o = this.buf[k]; const i = this.n[k]++ * STRIDE; if (i + STRIDE > o.length) o = this.grow(k); const a0 = F[0], a1 = F[1], a2 = F[2], b0 = F[3], b1 = F[4], b2 = F[5], c0 = F[6], c1 = F[7], c2 = F[8];
    o[i] = a0 * x0 + b0 * x1 + c0 * x2; o[i + 1] = a1 * x0 + b1 * x1 + c1 * x2; o[i + 2] = a2 * x0 + b2 * x1 + c2 * x2;
    o[i + 3] = a0 * y0 + b0 * y1 + c0 * y2; o[i + 4] = a1 * y0 + b1 * y1 + c1 * y2; o[i + 5] = a2 * y0 + b2 * y1 + c2 * y2;
    o[i + 6] = a0 * z0 + b0 * z1 + c0 * z2; o[i + 7] = a1 * z0 + b1 * z1 + c1 * z2; o[i + 8] = a2 * z0 + b2 * z1 + c2 * z2;
    o[i + 9] = a0 * px + b0 * py + c0 * pz + F[9]; o[i + 10] = a1 * px + b1 * py + c1 * pz + F[10]; o[i + 11] = a2 * px + b2 * py + c2 * pz + F[11]; o[i + 11] += this.lift; this.rest(o, i, c, em, layer);
  }
}

export interface View { yaw: number; pitch: number; scale: number; cx: number; cy: number; light?: number[]; amb?: number; /** draws the weave of cloth too: how bright surface n is at a, b in metres */ weave?(n: number, a: number, b: number): number; }
// Software renderer for card pictures. Returns nothing; writes into an ImageData.
export function raster(P: Parts, img: ImageData, v: View, ox = 0, oy = 0, w = img.width, h = img.height) {
  const zb = new Float32Array(w * h).fill(-1e9), D = img.data, W = img.width;
  const cy = Math.cos(v.yaw), sy = Math.sin(v.yaw), cp = Math.cos(v.pitch), sp = Math.sin(v.pitch);
  const L = norm3(v.light || [.5, -.4, .8]), amb = v.amb ?? .42;
  const px = new Float32Array(9), nn = new Float32Array(9), uv = new Float32Array(6);
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let k = 0; k < 4; k++) {
    const S = SHAPES[k], b = P.buf[k];
    for (let q = 0; q < P.n[k]; q++) {
      const o = q * STRIDE;
      const il = [0, 1, 2].map(a => 1 / ((b[o + a * 3] ** 2 + b[o + a * 3 + 1] ** 2 + b[o + a * 3 + 2] ** 2) || 1e-9));
      const ly = b[o + 16], woven = v.weave && ly !== 1, len = woven ? [0, 3, 6].map(a => hyp(b[o + a], b[o + a + 1], b[o + a + 2])) : null;
      for (let t = 0; t < S.length; t += 18) { if (len) { const ax = Math.abs(S[t + 3]), ay = Math.abs(S[t + 4]), az = Math.abs(S[t + 5]), [i, k] = az > ax && az > ay ? [0, 1] : ax > ay ? [1, 2] : [0, 2]; for (let j = 0; j < 3; j++) { uv[j * 2] = S[t + j * 6 + i] * len[i]; uv[j * 2 + 1] = S[t + j * 6 + k] * len[k]; } }
        for (let j = 0; j < 3; j++) {
          const s = t + j * 6, x = S[s], y = S[s + 1], z = S[s + 2];
          const X = b[o] * x + b[o + 3] * y + b[o + 6] * z + b[o + 9], Y = b[o + 1] * x + b[o + 4] * y + b[o + 7] * z + b[o + 10], Z = b[o + 2] * x + b[o + 5] * y + b[o + 8] * z + b[o + 11];
          const u = X * cy + Y * sy, f = -X * sy + Y * cy;
          px[j * 3] = v.cx + u * v.scale; px[j * 3 + 1] = v.cy - (Z * cp + f * sp) * v.scale; px[j * 3 + 2] = Z * sp - f * cp;
          const nx = S[s + 3] * il[0], ny = S[s + 4] * il[1], nz = S[s + 5] * il[2];
          const NX = b[o] * nx + b[o + 3] * ny + b[o + 6] * nz, NY = b[o + 1] * nx + b[o + 4] * ny + b[o + 7] * nz, NZ = b[o + 2] * nx + b[o + 5] * ny + b[o + 8] * nz, nl = hyp(NX, NY, NZ) || 1;
          nn[j * 3] = (NX * cy + NY * sy) / nl; nn[j * 3 + 1] = (-NX * sy + NY * cy) / nl; nn[j * 3 + 2] = NZ / nl;
        }
        const x0 = px[0], y0 = px[1], x1 = px[3], y1 = px[4], x2 = px[6], y2 = px[7];
        const ar = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(ar) < 1e-6) continue;
        const a = Math.max(0, Math.floor(Math.min(x0, x1, x2))), c = Math.min(w - 1, Math.ceil(Math.max(x0, x1, x2))), d = Math.max(0, Math.floor(Math.min(y0, y1, y2))), e = Math.min(h - 1, Math.ceil(Math.max(y0, y1, y2)));
        for (let py = d; py <= e; py++) for (let pxx = a; pxx <= c; pxx++) {
          const X = pxx + .5, Y = py + .5, w1 = ((X - x0) * (y2 - y0) - (x2 - x0) * (Y - y0)) / ar, w2 = ((x1 - x0) * (Y - y0) - (X - x0) * (y1 - y0)) / ar, w0 = 1 - w1 - w2;
          if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
          const z = w0 * px[2] + w1 * px[5] + w2 * px[8], zi = py * w + pxx; if (z <= zb[zi]) continue; zb[zi] = z;
          const nx = w0 * nn[0] + w1 * nn[3] + w2 * nn[6], ny = w0 * nn[1] + w1 * nn[4] + w2 * nn[7], nz = w0 * nn[2] + w1 * nn[5] + w2 * nn[8];
          let l = amb + (1 - amb) * 1.15 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]); const em = b[o + 15]; l = l + (1.15 - l) * em; if (len) l *= v.weave!(ly, w0 * uv[0] + w1 * uv[2] + w2 * uv[4], w0 * uv[1] + w1 * uv[3] + w2 * uv[5]);
          l = Math.floor(l * 7 + B[(py & 3) * 4 + (pxx & 3)] / 16) / 7;
          const i = ((py + oy) * W + pxx + ox) * 4; D[i] = Math.min(255, b[o + 12] * l * 255); D[i + 1] = Math.min(255, b[o + 13] * l * 255); D[i + 2] = Math.min(255, b[o + 14] * l * 255 + (1 - l) * 10); D[i + 3] = 255;
        }
      }
    }
  }
}
