// Folds the finished body of a vehicle where it was hit. The body lies in its own frame as a list of parts: long boxes are cut, then the ends of every box are pushed in.
// Because it works on the finished list, it bends bull bars, racks and armour as well, and models.ts knows nothing of it.
import { BOX, STRIDE, type Parts } from '../../src/parts';
import { clamp, lerp, noise } from '../../src/util';
import type { Scars } from './scars';

/** the hull that is bent: half length, half width, where the glass begins and the roof, and how much of nose and tail gives way */
export interface Hull { hx: number; hy: number; belt: number; roof: number; nose: number; tail: number; seed: number }
/** how far a place moves, in metres, into `out` */
export function push(s: Scars, h: Hull, x: number, y: number, z: number, out: number[]) {
  const D = s.dent, v = clamp(y / h.hy, -1, 1), w = Math.abs(v), u = clamp(x / h.hx, -1, 1); let dx = 0, dy = 0, dz = 0, rough = 0;
  const end = (mid: number, edge: number, way: number, reach: number, deep: number) => { // nose or tail
    const t = clamp((x * way - (h.hx - reach)) / reach); if (t <= 0) return; const f = lerp(mid, edge, w * w); if (f < .02) return;
    dx -= way * deep * f * Math.pow(t, 1.25); dy -= v * edge * .14 * t; dz += f * (z > h.belt * .7 ? .13 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - .05 * t : .03 * t); rough = Math.max(rough, f * t);
  };
  end(D[0], v < 0 ? D[7] : D[1], 1, h.nose, .5); end(D[4], v < 0 ? D[5] : D[3], -1, h.tail, .42);
  const side = v < 0 ? D[6] : D[2]; if (side > .02 && w > .3) { const f = side * (1 - u * u * .75) * (w - .3) / .7 * (z > h.belt ? .45 : 1); dy -= Math.sign(v) * .25 * f; rough = Math.max(rough, f * .8); }
  if (s.top > .02 && z > h.belt) { const t = clamp((z - h.belt) / (h.roof - h.belt)); dz -= s.top * .36 * t * (.6 + .7 * noise(x * 1.1 + 40, y * 1.4, h.seed)); }
  if (rough > .02) { const n = (k: number) => noise(x / .35 + 50, y / .35 + 50 + z * 2, h.seed + k) - .5; dx += n(1) * .17 * rough; dy += n(2) * .12 * rough; dz += n(3) * .15 * rough; }
  out[0] = dx; out[1] = dy; out[2] = dz;
}
const NOWHERE: number[] = [];
export const bent = (s: Scars) => s.top > .06 || s.dent.some((d) => d > .08);
/** Bends every part in the list. It has to have been drawn with the frame of the vehicle at the origin, x forward. */
export function bend(P: Parts, s: Scars, h: Hull) {
  const D = s.dent, front = Math.max(D[7], D[0], D[1]) > .08, back = Math.max(D[3], D[4], D[5]) > .08, sides = Math.max(D[2], D[6]) > .08;
  // the long panels are cut first, only where something gives way, so that they crumple and do not just get shorter
  const X = [...(back ? [-h.hx + h.tail * .4, -h.hx + h.tail * .75, -h.hx + h.tail] : []), ...(sides ? [-h.hx * .5, -h.hx * .17, h.hx * .17, h.hx * .5] : []), ...(front ? [h.hx - h.nose, h.hx - h.nose * .7, h.hx - h.nose * .35] : [])].sort((a, b) => a - b), Y = [-h.hy * .4, h.hy * .4];
  /** leaves out every cut where the panel stays straight enough without it: a car has many panels, and each part costs in every frame */
  const p = [0, 0, 0], q = [0, 0, 0], r = [0, 0, 0], off = (n: number, k: number) => Math.abs(p[n] + (r[n] - p[n]) * k - q[n]); let cx = 0, cy = 0, cz = 0;
  const straighten = (L: number[], across: number[], turned: boolean) => { for (let i = 1; i < L.length - 1; ) { const a = L[i - 1], m = L[i], e = L[i + 1], k = (m - a) / (e - a); let worst = 0; for (const w of across) { if (turned) { push(s, h, w, a, cz, p); push(s, h, w, m, cz, q); push(s, h, w, e, cz, r); } else { push(s, h, a, w, cz, p); push(s, h, m, w, cz, q); push(s, h, e, w, cz, r); } worst = Math.max(worst, off(0, k) + off(1, k) + off(2, k)); } if (worst < .04) L.splice(i, 1); else i++; } };
  for (let i = 0, n = P.n[BOX]; i < n; i++) {
    const b = P.buf[BOX], o = i * STRIDE, lx = b[o], ly = b[o + 4], lz = b[o + 8]; if (lx < .5 && ly < .8 || Math.abs(b[o + 1]) + Math.abs(b[o + 2]) + Math.abs(b[o + 3]) + Math.abs(b[o + 5]) + Math.abs(b[o + 6]) + Math.abs(b[o + 7]) > .02) continue;
    cx = b[o + 9]; cy = b[o + 10]; cz = b[o + 11]; const x0 = cx - lx / 2, x1 = cx + lx / 2, y0 = cy - ly / 2, y1 = cy + ly / 2, xs = [x0, ...(lx < .5 ? NOWHERE : X).filter((q, k, L) => q > x0 + .12 && q < x1 - .12 && (!k || q - L[k - 1] > .1)), x1], ends = front && x1 > h.hx - h.nose || back && x0 < -h.hx + h.tail, ys = [y0, ...(ly < .8 || !ends && !s.top ? NOWHERE : Y).filter((q) => q > y0 + .1 && q < y1 - .1), y1];
    straighten(xs, [y0, cy, y1], false); straighten(ys, [x0, x1], true); if (xs.length + ys.length < 5) continue; const c = [b[o + 12], b[o + 13], b[o + 14]], em = b[o + 15], layer = b[o + 16]; let first = true;
    for (let j = 1; j < xs.length; j++) for (let k = 1; k < ys.length; k++) { const sx = xs[j] - xs[j - 1], sy = ys[k] - ys[k - 1], mx = (xs[j] + xs[j - 1]) / 2, my = (ys[k] + ys[k - 1]) / 2; if (first) { first = false; b[o] = sx; b[o + 4] = sy; b[o + 9] = mx; b[o + 10] = my; } else P.add(BOX, [sx, 0, 0, 0, sy, 0, 0, 0, lz, mx, my, cz], c, em, layer); }
  }
  const at = [0, 0, 0], a = [0, 0, 0], e = [0, 0, 0];
  for (let kind = 0; kind < 4; kind++) { const b = P.buf[kind]; for (let i = 0, n = P.n[kind]; i < n; i++) {
    const o = i * STRIDE, x = b[o + 9], y = b[o + 10], z = b[o + 11]; push(s, h, x, y, z, at); let mx = at[0], my = at[1], mz = at[2];
    for (let k = 0; k < 9; k += 3) { const p = b[o + k] / 2, q = b[o + k + 1] / 2, r = b[o + k + 2] / 2; if (p * p + q * q + r * r < .012) continue; // small things ride along as they are
      push(s, h, x + p, y + q, z + r, a); push(s, h, x - p, y - q, z - r, e); b[o + k] += a[0] - e[0]; b[o + k + 1] += a[1] - e[1]; b[o + k + 2] += a[2] - e[2]; mx += (a[0] + e[0]) / 2 - at[0]; my += (a[1] + e[1]) / 2 - at[1]; mz += (a[2] + e[2]) / 2 - at[2]; }
    b[o + 9] += mx; b[o + 10] += my; b[o + 11] += mz; } }
}
