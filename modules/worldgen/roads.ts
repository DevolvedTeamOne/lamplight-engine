// Roads that look for their way: round lakes and hills, over rivers straight and where they are narrow, and into whatever road is already there.
import { noise } from '../../src/util';
import { curve, nearest, type XY } from '../towns/geo';
import type { TownSpec } from '../towns/types';
import { D8, Heap, STEP } from './grid';
import type { Ground, Recipe, Way } from './types';

/** the longest bridge in squares, straight and slanted */ const HOP = [4, 3];
export class Roads {
  readonly n: number; ways: Way[] = []; private road: Int16Array; private wet: Uint8Array; private shut: Uint8Array; private ring: Int16Array; private rough: Float32Array;
  constructor(private r: Recipe, private g: Ground, near: Float32Array, blocked: Uint8Array | null) {
    const n = (this.n = g.n), q = n * n; this.road = new Int16Array(q).fill(-1); this.ring = new Int16Array(q).fill(-1); this.wet = new Uint8Array(q); this.shut = new Uint8Array(q); this.rough = new Float32Array(q);
    for (let k = 0; k < q; k++) { const i = k % n, j = (k / n) | 0; if (g.sea[k] > -13 || near[k] < 8.5) this.wet[k] = 1; if (i < 2 || j < 2 || i > n - 3 || j > n - 3 || blocked?.[k]) this.shut[k] = 1; this.rough[k] = 0.55 + noise(i / 6, j / 6, r.seed + 81) * 1.5 + noise(i / 2.3, j / 2.3, r.seed + 82) * 0.5; }
  }
  /** nothing is built through this place any more. Squares in a ring around it are its doorstep */
  close(x: number, y: number, half: number, id: number, box = false) { const n = this.n, R = half + 40; for (let j = Math.max(0, Math.floor((y - R) / STEP)); j <= Math.min(n - 1, (y + R) / STEP); j++) for (let i = Math.max(0, Math.floor((x - R) / STEP)); i <= Math.min(n - 1, (x + R) / STEP); i++) { const a = Math.abs((i + 0.5) * STEP - x), b = Math.abs((j + 0.5) * STEP - y), d = box ? Math.max(a, b) : Math.sqrt(a * a + b * b), k = j * n + i; if (d <= half + 6) this.shut[k] = 1; else if (d <= half + 28 && id >= 0 && !this.shut[k]) this.ring[k] = id; } }
  /** squares around a town or place where a road can begin */
  private doorstep(x: number, y: number, half: number, box: boolean) { const n = this.n, out: number[] = [], R = half + 30; for (let j = Math.max(0, Math.floor((y - R) / STEP)); j <= Math.min(n - 1, (y + R) / STEP); j++) for (let i = Math.max(0, Math.floor((x - R) / STEP)); i <= Math.min(n - 1, (x + R) / STEP); i++) { const a = Math.abs((i + 0.5) * STEP - x), b = Math.abs((j + 0.5) * STEP - y), d = box ? Math.max(a, b) : Math.sqrt(a * a + b * b), k = j * n + i; if (d > half + 6 && d <= half + 28 && !this.wet[k] && !this.shut[k] && (!box || Math.min(a, b) < 10)) out.push(k); } return out; }
  /** The cheapest way from a new place to the network, or the squares that were reached when there is none. */
  find(x: number, y: number, half: number, box = false): { path: number[]; hops: Set<number> } | { path: null; reached: Uint8Array } {
    const { n, g } = this, q = n * n, cost = new Float32Array(q).fill(1e9), from = new Int32Array(q).fill(-1), done = new Uint8Array(q), heap = new Heap(); for (const k of this.doorstep(x, y, half, box)) { cost[k] = 0; heap.push(0, k); }
    while (heap.size) {
      const k = heap.pop(); if (done[k]) continue; done[k] = 1; if (from[k] >= 0 && (this.road[k] >= 0 || this.ring[k] >= 0)) { const path = [k], hops = new Set<number>(); for (let m = k; from[m] >= 0; m = from[m]) { const p = from[m], a = Math.abs((p % n) - (m % n)), b = Math.abs(((p / n) | 0) - ((m / n) | 0)); if (Math.max(a, b) > 1) hops.add(path.length); path.push(p); } path.reverse(); return { path, hops: new Set([...hops].map((h) => path.length - 1 - h)) }; }
      const i = k % n, j = (k / n) | 0, open = (u: number, v: number) => u >= 0 && v >= 0 && u < n && v < n && !this.shut[v * n + u] && !this.wet[v * n + u];
      D8.forEach(([a, b, l], d) => {
        const m = (j + b) * n + i + a; if (open(i + a, j + b)) { if (d > 3 && !(open(i + a, j) && open(i, j + b))) return; const up = Math.abs(g.high[k] - g.high[m]), c = cost[k] + l * STEP * this.rough[m] * (1 + up * up * 0.09 + Math.max(0, g.high[m] - 45) * 0.02); if (c < cost[m]) { cost[m] = c; from[m] = k; heap.push(c, m); } return; }
        // over the water in one straight piece
        const far = HOP[d > 3 ? 1 : 0]; for (let s = 1; s <= far; s++) { const u = i + a * s, v = j + b * s; if (u < 0 || v < 0 || u >= n || v >= n || this.shut[v * n + u]) return; const t = v * n + u; if (this.wet[t]) continue; if (s < 2) return; const c = cost[k] + l * STEP * s * 2.2 + 130; if (c < cost[t]) { cost[t] = c; from[t] = k; heap.push(c, t); } return; }
      });
    }
    return { path: null, reached: done };
  }
  /** Lays the way that find() returned. */
  lay(from: string, found: { path: number[]; hops: Set<number> }, look: Way['look'], name: string, towns: { id: string }[]): Way {
    const { n } = this, P = (k: number): XY => [((k % n) + 0.5) * STEP, (((k / n) | 0) + 0.5) * STEP], { path, hops } = found, end = path[path.length - 1], to = this.road[end], pts: XY[] = [], bridges: [XY, XY][] = []; let run: number[] = [path[0]];
    const flush = () => { const s = run.map(P); for (let t = 0; t < 3; t++) for (let i = 1, a = s[0]; i < s.length - 1; i++) { const b = s[i]; s[i] = [(a[0] + b[0] * 2 + s[i + 1][0]) / 4, (a[1] + b[1] * 2 + s[i + 1][1]) / 4]; a = b; } const few = s.filter((_, i) => i === 0 || i === s.length - 1 || (i % 3 === 0 && s.length - 1 - i > 1)); pts.push(...curve(few, 9)); };
    for (let i = 1; i < path.length; i++) { if (hops.has(i - 1)) { bridges.push([P(path[i - 1]), P(path[i])]); flush(); run = [path[i]]; } else run.push(path[i]); }
    let goal: Way['to'] = towns[this.ring[end]]?.id ?? ''; if (to >= 0) { if (run.length > 1) run.pop(); flush(); const l = pts[pts.length - 1], e = nearest(this.ways[to].pts, l[0], l[1]); goal = [Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10]; } else flush();
    const round = pts.map((p): XY => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]), w: Way = { from, to: goal, pts: typeof goal === 'string' ? round : [...round, goal], look, name, bridges }, id = this.ways.push(w) - 1;
    const over = (x: number, y: number) => bridges.some(([a, b]) => nearest([a, b], x, y).d < 14); for (let i = 1; i < w.pts.length; i++) { const [ax, ay] = w.pts[i - 1], [bx, by] = w.pts[i], c = Math.max(1, Math.ceil((Math.abs(ax - bx) + Math.abs(ay - by)) / 5)); for (let t = 0; t <= c; t++) { const x = ax + ((bx - ax) * t) / c, y = ay + ((by - ay) * t) / c, k = Math.floor(y / STEP) * n + Math.floor(x / STEP); if (this.road[k] < 0 && !this.wet[k] && !this.shut[k] && !over(x, y)) this.road[k] = id; } }
    return w;
  }
}
export const lookOf = (t: TownSpec, nr: number): Way['look'] => (nr === 1 && t.r > 110 ? 'highway' : 'road');
