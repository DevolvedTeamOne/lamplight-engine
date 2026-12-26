// Small tools for grids: a heap, and distances. Only +, -, *, / and the square root are used in anything that decides, because browsers round sin and pow differently.
export const STEP = 16;
/** The smallest first. Equal ones come out in the order of their number, so the answer never depends on luck. */
export class Heap {
  private k: number[] = []; private v: number[] = []; get size() { return this.k.length; }
  private less(a: number, b: number) { return this.k[a] < this.k[b] || (this.k[a] === this.k[b] && this.v[a] < this.v[b]); }
  private swap(a: number, b: number) { const k = this.k[a], v = this.v[a]; this.k[a] = this.k[b]; this.v[a] = this.v[b]; this.k[b] = k; this.v[b] = v; }
  push(k: number, v: number) { let i = this.k.push(k) - 1; this.v.push(v); while (i) { const p = (i - 1) >> 1; if (!this.less(i, p)) break; this.swap(i, p); i = p; } }
  /** the key of the one that pop() gives next */ get top() { return this.k[0]; }
  pop(): number { const v = this.v[0], k = this.k.pop()!, w = this.v.pop()!; if (this.k.length) { this.k[0] = k; this.v[0] = w; let i = 0; for (; ;) { let m = i; const a = i * 2 + 1, b = a + 1; if (a < this.k.length && this.less(a, m)) m = a; if (b < this.k.length && this.less(b, m)) m = b; if (m === i) break; this.swap(m, i); i = m; } } return v; }
}
export const D8: [number, number, number][] = [[1, 0, 1], [0, 1, 1], [-1, 0, 1], [0, -1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2], [1, -1, Math.SQRT2]];
/** Metres to the nearest square with a start value in d; the others hold a large number. Two sweeps, good to a few in a hundred. */
export function spread(d: Float32Array, n: number, step = STEP) {
  const a = step, b = step * Math.SQRT2; for (let pass = 0; pass < 2; pass++) {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let v = d[k]; if (i) v = Math.min(v, d[k - 1] + a); if (j) { v = Math.min(v, d[k - n] + a); if (i) v = Math.min(v, d[k - n - 1] + b); if (i < n - 1) v = Math.min(v, d[k - n + 1] + b); } d[k] = v; }
    for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let v = d[k]; if (i < n - 1) v = Math.min(v, d[k + 1] + a); if (j < n - 1) { v = Math.min(v, d[k + n] + a); if (i < n - 1) v = Math.min(v, d[k + n + 1] + b); if (i) v = Math.min(v, d[k + n - 1] + b); } d[k] = v; }
  } return d;
}
/** The value a share of all others lies below. */
export function share(a: Float32Array, p: number) { const s = Float32Array.from(a).sort(); return s[Math.max(0, Math.min(s.length - 1, Math.floor(p * s.length)))]; }
/** Groups of squares that touch. Returns the group of each square (0 where the test says no) and the sizes. */
export function groups(n: number, test: (k: number) => boolean): { of: Int32Array; size: number[] } {
  const of = new Int32Array(n * n), size = [0], todo: number[] = []; for (let s = 0; s < n * n; s++) { if (of[s] || !test(s)) continue; const id = size.length; size.push(0); of[s] = id; todo.push(s); while (todo.length) { const k = todo.pop()!, i = k % n, j = (k / n) | 0; size[id]++; for (const q of [i ? k - 1 : -1, i < n - 1 ? k + 1 : -1, j ? k - n : -1, j < n - 1 ? k + n : -1]) if (q >= 0 && !of[q] && test(q)) { of[q] = id; todo.push(q); } } } return { of, size };
}
