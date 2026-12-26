// Lines, distances and a grid index, so that a cell finds its roads and rivers without looking at the whole map.
export type XY = [number, number];

/** A soft line through all points (Catmull-Rom), sampled about every `step` metres. */
export function curve(p: XY[], step = 8): XY[] {
  if (p.length < 3) return p.slice(); const out: XY[] = [], at = (i: number) => p[Math.max(0, Math.min(p.length - 1, i))];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), k = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < k; j++) { const t = j / k, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); out.push([f(0), f(1)]); }
  }
  out.push(p[p.length - 1]); return out;
}
export const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function length(p: XY[]) { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; }
/** The point t metres along a line, and the direction there. */
export function along(p: XY[], t: number): { x: number; y: number; dx: number; dy: number } {
  for (let i = 1; ; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay); if (t <= l || i === p.length - 1) { const k = l ? Math.min(1, Math.max(0, t / l)) : 0; return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: (bx - ax) / (l || 1), dy: (by - ay) / (l || 1) }; } t -= l; }
}
/** Distance from a point to a piece of a line, and where on it, from 0 to 1. */
export function toSeg(x: number, y: number, a: XY, b: XY): [number, number] {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l)) : 0;
  return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t];
}
/** The point of a line that is nearest to x, y: distance, metres along it, position. */
export function nearest(p: XY[], x: number, y: number): { d: number; t: number; x: number; y: number } {
  let b = { d: 1e9, t: 0, x: p[0][0], y: p[0][1] }, l = 0;
  for (let i = 1; i < p.length; i++) { const [d, k] = toSeg(x, y, p[i - 1], p[i]), q = dist(p[i - 1], p[i]); if (d < b.d) b = { d, t: l + q * k, x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, y: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k }; l += q; }
  return b;
}
/** Where two pieces cross, as a share of each, or null. */
export function cross(a: XY, b: XY, c: XY, d: XY): [number, number] | null {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
/** Cuts a box out of a line and returns what is left outside, each piece ending exactly on the border of the box. */
export function outside(p: XY[], x0: number, y0: number, x1: number, y1: number): XY[][] {
  const out: XY[][] = [], within = (q: XY) => q[0] > x0 && q[0] < x1 && q[1] > y0 && q[1] < y1, sides: [XY, XY][] = [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]; let cur: XY[] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[i], b = p[i + 1], ts = [0, 1]; for (const [c, d] of sides) { const k = cross(a, b, c, d); if (k) ts.push(k[0]); } ts.sort((u, v) => u - v);
    for (let j = 0; j + 1 < ts.length; j++) { if (ts[j + 1] - ts[j] < 1e-6) continue; const at = (t: number): XY => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (within(at((ts[j] + ts[j + 1]) / 2))) { if (cur.length > 1) out.push(cur); cur = []; } else { if (!cur.length) cur.push(at(ts[j])); cur.push(at(ts[j + 1])); } }
  }
  if (cur.length > 1) out.push(cur); return out;
}
/** Things with a box around them, filed by square. */
export class Bins<V> {
  private m = new Map<string, V[]>(); constructor(public size = 64) { }
  add(x0: number, y0: number, x1: number, y1: number, v: V) { const z = this.size; for (let j = Math.floor(y0 / z); j <= Math.floor(y1 / z); j++) for (let i = Math.floor(x0 / z); i <= Math.floor(x1 / z); i++) { const k = i + ',' + j, l = this.m.get(k); if (l) l.push(v); else this.m.set(k, [v]); } }
  near(x0: number, y0: number, x1: number, y1: number): Set<V> { const s = new Set<V>(), z = this.size; for (let j = Math.floor(y0 / z); j <= Math.floor(y1 / z); j++) for (let i = Math.floor(x0 / z); i <= Math.floor(x1 / z); i++) for (const v of this.m.get(i + ',' + j) || []) s.add(v); return s; }
}
/** Quarter turns for a prop whose front should look along dx, dy. */
export const turnTo = (dx: number, dy: number) => (Math.abs(dy) >= Math.abs(dx) ? (dy >= 0 ? 0 : 2) : dx < 0 ? 1 : 3);
