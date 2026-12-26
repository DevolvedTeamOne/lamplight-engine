// How far one sees in every direction at once, for lights and for the player's eyes. Not ray by ray: every wall marks how far it lets the directions
// see that point at it. Walls in one line count as one wall, and are looked up again only when the world has changed.
const B = 16;
/** 1 over cosine and sine of each direction, by how many directions there are */
const TABLES = new Map<number, { c: Float64Array; s: Float64Array }>();
const table = (n: number) => { let t = TABLES.get(n); if (!t) { t = { c: new Float64Array(n), s: new Float64Array(n) }; for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2831853; t.c[i] = 1 / Math.cos(a); t.s[i] = 1 / Math.sin(a); } TABLES.set(n, t); } return t; };

/** The walls of one level around the player. n: tiles along one side, wn and ww: the north and west edges of the tiles, stops: which kinds of edge end the view */
export class Sight {
  private seen = -1; /** per block of 16 by 16 tiles: 0 lying, 1 upright, then its line and where it starts and ends */ private parts: (Float64Array | null)[];
  constructor(private n: number, private wn: Uint8Array, private ww: Uint8Array, private stops: number[]) { this.parts = new Array((n / B) ** 2).fill(null); }
  private look(bx: number, by: number): Float64Array {
    const { n, wn, ww, stops } = this, o: number[] = [], x0 = bx * B, y0 = by * B;
    for (let y = y0; y < y0 + B; y++) for (let x = x0, on = -1; x <= x0 + B; x++) { const w = x < x0 + B && stops[wn[y * n + x]]; if (w) { if (on < 0) on = x; } else if (on >= 0) { o.push(0, y, on, x); on = -1; } }
    for (let x = x0; x < x0 + B; x++) for (let y = y0, on = -1; y <= y0 + B; y++) { const w = y < y0 + B && stops[ww[y * n + x]]; if (w) { if (on < 0) on = y; } else if (on >= 0) { o.push(1, x, on, y); on = -1; } }
    return (this.parts[by * (n / B) + bx] = new Float64Array(o));
  }
  /** Writes how far one sees from x, y (in tiles of this window) in n directions, r at most. version: changes with every wall */
  around(x: number, y: number, r: number, out: Float32Array, o: number, n: number, version: number) {
    if (version !== this.seen) { this.seen = version; this.parts.fill(null); } out.fill(r, o, o + n); const M = this.n / B, { c, s } = table(n), k = n / 6.2831853, u0 = Math.max(0, Math.floor((x - r) / B)), v0 = Math.max(0, Math.floor((y - r) / B)), u1 = Math.min(M - 1, Math.floor((x + r) / B)), v1 = Math.min(M - 1, Math.floor((y + r) / B));
    for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const P = this.parts[v * M + u] || this.look(u, v);
      for (let q = 0; q < P.length; q += 4) { const up = P[q] === 1, d = P[q + 1] - (up ? x : y); if (d >= r || d <= -r) continue; const e = up ? y : x, a = P[q + 2] - e, b = P[q + 3] - e; if (a >= r || b <= -r) continue; const T = up ? c : s;
        if (d === 0) { if (a <= 0 && b > 0) for (let i = 0; i < n; i++) if (T[i] < 0) out[o + i] = 0; continue; } // right on its line, which counts as being behind it
        // from where to where it lies, as a part of the circle: in front, or turned by a quarter
        const p = Math.atan(a / d), w = Math.atan(b / d), at = up ? (d > 0 ? 0 : Math.PI) : d > 0 ? Math.PI / 2 : -Math.PI / 2, lo = up ? at + Math.min(p, w) : at - Math.max(p, w), hi = up ? at + Math.max(p, w) : at - Math.min(p, w), end = Math.floor(hi * k - .5);
        for (let i = Math.ceil(lo * k - .5); i <= end; i++) { const g = i < 0 ? i + n : i >= n ? i - n : i, t = d * T[g]; if (t < out[o + g]) out[o + g] = t; } } }
  }
}
