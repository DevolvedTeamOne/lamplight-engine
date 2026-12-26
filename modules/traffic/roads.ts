// Lanes, turns and crossings, worked out from a road network. No engine calls, so it runs under node.
import { angDiff, clamp, hyp } from '../../src/util';
import type { RoadNet, StreetClass, XY } from './types';

/** Metres a second. Maps are smaller than life, so these are too. */
export const SPEED: Record<StreetClass, number> = { highway: 17, road: 13, main: 10.5, side: 8, track: 5.5 };
const RANK: Record<StreetClass, number> = { highway: 5, main: 4, road: 3, side: 2, track: 1 };
/** Either a lane on a stretch between two crossings, or the curve through a crossing that joins two of those (turn is set, and next has one entry). */
export interface Lane {
  id: number; pts: XY[]; cum: number[]; len: number; speed: number; next: number[]; /** nodes; the same one for a curve */ from: number; to: number;
  link: number; /** angle through the crossing, to the right above 0; NaN on a stretch */ turn: number; /** 0 is the lane nearest to the middle */ k: number; of: number; rank: number; /** lights: which of the two directions it belongs to */ phase: number; half: number;
}
export const isTurn = (l: Lane) => l.turn === l.turn;
const GRID = 32, cell = (x: number, y: number) => Math.floor(x / GRID) * 65537 + Math.floor(y / GRID);
/** seconds: one direction, all wait, the other, all wait */
export const CYCLE = 22, GREEN = 8.5;

export class Roads {
  lanes: Lane[] = []; /** lanes into and out of each crossing, and the curves in it */ nodes: { x: number; y: number; r: number; inn: Lane[]; out: Lane[]; turns: Lane[]; lit: boolean }[] = [];
  private grid = new Map<number, { l: Lane; s: number }[]>(); private clash = new Map<number, boolean>();
  constructor(public net: RoadNet, public left = false, lights?: (n: RoadNet['nodes'][number], net: RoadNet) => boolean) {
    const street = new Map(net.streets.map((s) => [s.id, s])), S = (link: number) => street.get(net.links[link].street)!, side = left ? -1 : 1;
    const lit = lights || ((n) => n.links.length >= 4 && n.links.some((l) => RANK[S(l).cls] >= 4));
    for (const n of net.nodes) this.nodes[n.id] = { x: n.x, y: n.y, r: n.links.length < 2 ? S(n.links[0])?.look.half || 3 : Math.max(...n.links.map((l) => S(l).look.half)) + 1, inn: [], out: [], turns: [], lit: n.links.length > 2 && lit(n, net) };
    for (const l of net.links) {
      const { look, cls } = S(l.id), n = Math.max(1, look.lanes || 1), park = look.cars && look.half >= 3.4 ? 1.6 : 0, w = (look.half - park) / n;
      for (const [from, to, line] of [[l.a, l.b, l.pts], [l.b, l.a, l.pts.slice().reverse()]] as [number, number, XY[]][]) for (let k = 0; k < n; k++) {
        const len = length(line), g0 = Math.min(this.nodes[from].r, len * 0.4), g1 = Math.min(this.nodes[to].r, len * 0.4), lane = this.add(shift(cut(line, g0, len - g1), w * (k + 0.5) * side), look.speed || SPEED[cls]);
        Object.assign(lane, { from, to, link: l.id, k, of: n, rank: RANK[cls], half: look.half }); this.nodes[from].out.push(lane); this.nodes[to].inn.push(lane);
      }
    }
    this.nodes.forEach((n, id) => {
      const first = n.inn[0] && this.at(n.inn[0], n.inn[0].len).a;
      for (const a of n.inn) {
        const A = this.at(a, a.len); a.phase = Math.abs(Math.cos(angDiff(first, A.a))) > 0.707 ? 0 : 1; const ways = n.out.filter((o) => o.link !== a.link || n.out.every((q) => q.link === a.link));
        for (const strict of [true, false]) { if (!strict && a.next.length) break; for (const b of ways) {
          const B = this.at(b, 0), t = angDiff(A.a, B.a), inner = left ? t > 0.4 : t < -0.4, outer = left ? t < -0.4 : t > 0.4; // cross the other lanes from the inside, turn the near corner from the outside
          if (strict && (inner ? a.k > 0 || b.k > 0 : outer ? a.k < a.of - 1 || b.k < b.of - 1 : Math.min(a.k, b.of - 1) !== b.k)) continue;
          const d = Math.max(hyp(B.x - A.x, B.y - A.y) * (Math.abs(t) > 2.6 ? 1.2 : 0.4), 0.5), p: XY[] = []; for (let i = 0; i <= 8; i++) { const s = i / 8, z = 1 - s, q = 3 * z * z * s, r = 3 * z * s * s; p.push([z * z * z * A.x + q * (A.x + Math.cos(A.a) * d) + r * (B.x - Math.cos(B.a) * d) + s * s * s * B.x, z * z * z * A.y + q * (A.y + Math.sin(A.a) * d) + r * (B.y - Math.sin(B.a) * d) + s * s * s * B.y]); }
          const c = this.add(p, Math.min(a.speed, Math.abs(t) > 2.6 ? 3 : Math.abs(t) > 0.4 ? 5.5 : 99)); Object.assign(c, { from: id, to: id, link: a.link, turn: t, k: a.k, of: a.of, rank: a.rank - (inner ? 0.5 : 0), phase: a.phase, half: a.half }); c.next = [b.id]; a.next.push(c.id); n.turns.push(c);
        } }
      }
    });
    for (const l of this.lanes) if (!isTurn(l)) for (let s = 0; s <= l.len; s += 8) { const p = this.at(l, s), k = cell(p.x, p.y), g = this.grid.get(k); g ? g.push({ l, s }) : this.grid.set(k, [{ l, s }]); }
  }
  private add(pts: XY[], speed: number): Lane { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const l: Lane = { id: this.lanes.length, pts, cum, len: cum[cum.length - 1], speed, next: [], from: 0, to: 0, link: -1, turn: NaN, k: 0, of: 1, rank: 0, phase: 0, half: 3 }; this.lanes.push(l); return l; }
  /** the point s metres along a lane, and its direction there */
  at(l: Lane, s: number) { s = clamp(s, 0, l.len); let i = 0; while (i < l.cum.length - 2 && l.cum[i + 1] < s) i++; const a = l.pts[i], b = l.pts[i + 1], t = (s - l.cum[i]) / (l.cum[i + 1] - l.cum[i] || 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
  /** the nearest point on one lane */
  on(l: Lane, x: number, y: number) { let best = { l, s: 0, d: 1e9 }; for (let i = 0; i + 1 < l.pts.length; i++) { const p = l.pts[i], q = l.pts[i + 1], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1)), d = hyp(x - p[0] - ex * t, y - p[1] - ey * t); if (d < best.d) best = { l, s: l.cum[i] + t * (l.cum[i + 1] - l.cum[i]), d }; } return best; }
  /** The nearest stretch of road within r metres. With a direction, one that goes that way is worth a detour of some metres. */
  nearest(x: number, y: number, a?: number, r = 40): { l: Lane; s: number; d: number } | null {
    let best: { l: Lane; s: number; d: number } | null = null, bd = r + 8; const seen = new Set<Lane>();
    for (const { l } of this.around(x, y, r + 8)) { if (seen.has(l)) continue; seen.add(l);
      for (let i = 0; i + 1 < l.pts.length; i++) { const p = l.pts[i], q = l.pts[i + 1], ex = q[0] - p[0], ey = q[1] - p[1], t = clamp(((x - p[0]) * ex + (y - p[1]) * ey) / (ex * ex + ey * ey || 1)), d = hyp(x - p[0] - ex * t, y - p[1] - ey * t), cost = d + (a === undefined ? 0 : Math.abs(angDiff(a, Math.atan2(ey, ex))) * 4); if (cost < bd && d <= r) { bd = cost; best = { l, s: l.cum[i] + t * (l.cum[i + 1] - l.cum[i]), d }; } } }
    return best;
  }
  /** samples of the lanes, one every 8 m, in the cells around a place */
  *around(x: number, y: number, r: number) { for (let i = Math.floor((x - r) / GRID); i <= Math.floor((x + r) / GRID); i++) for (let j = Math.floor((y - r) / GRID); j <= Math.floor((y + r) / GRID); j++) { const g = this.grid.get(i * 65537 + j); if (g) yield* g; } }
  /** spots on the road between two distances from a place */
  ring(x: number, y: number, r0: number, r1: number) { const out: { l: Lane; s: number; x: number; y: number; a: number }[] = []; for (const q of this.around(x, y, r1)) { if (q.s < 4 || q.s > q.l.len - 5) continue; const p = this.at(q.l, q.s), d = hyp(p.x - x, p.y - y); if (d >= r0 && d <= r1) out.push({ ...q, ...p }); } return out; }
  /** The shortest way from a lane to a place, as lanes and curves, the first one included. When the place cannot be reached, the way to the nearest point that can. */
  route(from: Lane, s: number, tx: number, ty: number): { path: Lane[]; /** where to stop on the last one */ end: number; len: number } | null {
    const goal = this.nearest(tx, ty, undefined, 90); if (!goal) return null; const ends = new Map([[goal.l.link, goal.l.k]]), D = new Map<number, number>(), via = new Map<number, Lane>(), heap: [number, number][] = [], h = (l: Lane) => { const e = l.pts[l.pts.length - 1]; return hyp(e[0] - tx, e[1] - ty); };
    const push = (f: number, id: number) => { let i = heap.push([f, id]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    const good = (l: Lane) => ends.has(l.link) && !isTurn(l), stop = (l: Lane) => (l.from === goal.l.from ? goal.s : l.len - goal.s), out = (l: Lane) => { const path = [l]; let len = stop(l); while (via.has(path[0].id)) { path.unshift(via.get(path[0].id)!); len += path[0].len; } return { path, end: stop(l), len: len - s }; };
    if (good(from) && stop(from) >= s) return out(from);
    D.set(from.id, from.len - s); push(h(from), from.id); const done = new Set<number>(); let near = from, nd = h(from), first = true;
    while (heap.length) { const l = this.lanes[pop()]; if (done.has(l.id)) continue; if (!first && good(l)) return out(l); done.add(l.id); if (!isTurn(l) && h(l) < nd) { nd = h(l); near = l; } first = false; for (const id of l.next) { const n = this.lanes[id], d = D.get(l.id)! + n.len + (isTurn(n) && Math.abs(n.turn) > 2.6 ? 25 : 0); if (done.has(id) || d >= (D.get(id) ?? 1e9)) continue; D.set(id, d); via.set(id, l); push(d + h(n), id); } }
    const path = [near]; let len = near.len; while (via.has(path[0].id)) { path.unshift(via.get(path[0].id)!); len += path[0].len; } return { path, end: near.len, len: len - s };
  }
  /** do two curves through the same crossing get in each other's way? */
  clashes(a: Lane, b: Lane) { if (a === b) return false; const k = Math.min(a.id, b.id) * 1e6 + Math.max(a.id, b.id); let v = this.clash.get(k); if (v === undefined) { v = a.next[0] === b.next[0]; if (a.pts[0] !== b.pts[0] && hyp(a.pts[0][0] - b.pts[0][0], a.pts[0][1] - b.pts[0][1]) < 0.5) v = false; else if (!v) for (let i = 0; i <= a.len && !v; i += 0.7) { const p = this.at(a, i); for (let j = 0; j <= b.len; j += 0.7) { const q = this.at(b, j); if (hyp(p.x - q.x, p.y - q.y) < 2.3) { v = true; break; } } } this.clash.set(k, v); } return v; }
  /** null without lights, 0 or 1 for the direction that has green, -1 while all wait */
  light(node: number, t: number): number | null { const n = this.nodes[node]; if (!n?.lit) return null; const q = (t + node * 5.3) % CYCLE, half = CYCLE / 2; return q < GREEN ? 0 : q >= half && q < half + GREEN ? 1 : -1; }
}

const length = (p: XY[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
/** the part of a line between two distances from its start */
function cut(p: XY[], a: number, b: number): XY[] { const out: XY[] = []; let t = 0; for (let i = 1; i < p.length; i++) { const l = hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1e-6, at = (s: number): XY => [p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * (s - t)) / l, p[i - 1][1] + ((p[i][1] - p[i - 1][1]) * (s - t)) / l]; if (a >= t && a <= t + l && !out.length) out.push(at(a)); if (b <= t + l) { out.push(at(b)); break; } if (t + l > a + 0.3 && t + l < b - 0.3) out.push(p[i]); t += l; } return out; }
/** a line beside another, to the right for a positive distance */
function shift(p: XY[], off: number): XY[] { return p.map(([x, y], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], d = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / d) * off, y + ((b[0] - a[0]) / d) * off]; }); }
