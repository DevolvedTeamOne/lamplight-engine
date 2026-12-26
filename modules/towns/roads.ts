// Which tile is road, pavement or water, and the network of crossings that routes run on.
import { hash } from '../../src/util';
import { Bins, along, cross, dist, length, nearest, toSeg, type XY } from './geo';
import type { Lie } from './lie';
import type { Link, Node, Street, WaterDoc } from './types';

const RANK: Record<Street['cls'], number> = { highway: 5, main: 4, road: 3, side: 2, track: 1 };
interface Seg<V> { a: XY; b: XY; of: V; t: number }
const file = <V>(bins: Bins<Seg<V>>, pts: XY[], pad: number, of: V) => { let t = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; bins.add(Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad, { a, b, of, t }); t += dist(a, b); } };

/** Answers for tiles: water and roads by their distance to the middle of the tile, so planning and drawing always agree. */
export class Ways {
  private roads = new Bins<Seg<Street>>(32); private wet = new Bins<Seg<WaterDoc>>(32);
  constructor(public streets: Street[], public water: WaterDoc[], public lie: Lie | null = null) { streets.forEach((s) => this.add(s)); for (const w of water) { if (w.rx) this.wet.add(w.pts[0][0] - w.rx * 1.3, w.pts[0][1] - w.ry! * 1.3, w.pts[0][0] + w.rx * 1.3, w.pts[0][1] + w.ry! * 1.3, { a: w.pts[0], b: w.pts[0], of: w, t: 0 }); else file(this.wet, w.pts, w.w / 2 + 3, w); } }
  add(s: Street) { file(this.roads, s.pts, s.look.half + s.look.walk + 1, s); }
  /** fills a box of w x h tiles: lv is 2 on the roadway and 1 on the pavement, of the street it belongs to */
  tiles(x0: number, y0: number, w: number, h: number): { lv: Uint8Array; of: (Street | null)[] } {
    const lv = new Uint8Array(w * h), of: (Street | null)[] = new Array(w * h).fill(null);
    for (const s of this.roads.near(x0, y0, x0 + w, y0 + h)) {
      const { half, walk } = s.of.look, q = half + walk, i0 = Math.max(x0, Math.floor(Math.min(s.a[0], s.b[0]) - q)), i1 = Math.min(x0 + w - 1, Math.ceil(Math.max(s.a[0], s.b[0]) + q)), j0 = Math.max(y0, Math.floor(Math.min(s.a[1], s.b[1]) - q)), j1 = Math.min(y0 + h - 1, Math.ceil(Math.max(s.a[1], s.b[1]) + q));
      for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) { const d = toSeg(x + 0.5, y + 0.5, s.a, s.b)[0]; if (d >= q) continue; const l = d < half ? 2 : 1, k = (y - y0) * w + x - x0; if (l > lv[k] || (l === lv[k] && RANK[s.of.cls] > RANK[of[k]!.cls])) { lv[k] = l; of[k] = s.of; } }
    }
    return { lv, of };
  }
  /** how deep inside water a point is, in metres; 0 or less is dry */
  depth(x: number, y: number): number {
    let b = this.lie ? Math.max(-99, this.lie.depth(x, y)) : -99; for (const s of this.wet.near(x, y, x, y)) { const w = s.of; if (w.rx) { const dx = (x - s.a[0]) / w.rx, dy = (y - s.a[1]) / w.ry!, a = Math.atan2(dy, dx); b = Math.max(b, (1 + 0.09 * Math.sin(a * 3 + s.a[0]) + 0.05 * Math.sin(a * 7 + s.a[1]) - Math.hypot(dx, dy)) * Math.min(w.rx, w.ry!)); } else { const [d, k] = toSeg(x, y, s.a, s.b); b = Math.max(b, w.w / 2 - d + (w.straight ? 0 : (hash(Math.floor((s.t + k * dist(s.a, s.b)) / 5), 3, 9) - 0.5) * 1.6)); } }
    return b;
  }
  /** is any water, or a bank, in this box */
  damp(x: number, y: number, w: number) { return !!this.lie?.near(x, y, w) || this.wet.near(x, y, x + w, y + w).size > 0; }
  isWet(x: number, y: number) { return this.depth(x, y) > 0; }
  streetAt(x: number, y: number, max = 60): Street | null { let b: Street | null = null, bd = max; for (const s of this.roads.near(x - max, y - max, x + max, y + max)) { const d = toSeg(x, y, s.a, s.b)[0]; if (d < bd) { bd = d; b = s.of; } } return b; }
}

/** Crossings and ends, and the stretches between them. Two streets meet where they cross or where one ends on the other. */
export function network(streets: Street[]): { nodes: Node[]; links: Link[] } {
  const S = streets.filter((s) => !s.disc), cuts = S.map((s) => [0, length(s.pts)]), bins = new Bins<Seg<number>>(48), TOUCH = 1.6; S.forEach((s, i) => file(bins, s.pts, TOUCH, i));
  S.forEach((s, i) => {
    let t = 0; for (let k = 0; k + 1 < s.pts.length; k++) { const a = s.pts[k], b = s.pts[k + 1], l = dist(a, b); for (const o of bins.near(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]))) if (o.of > i) { const c = cross(a, b, o.a, o.b); if (c) { cuts[i].push(t + c[0] * l); cuts[o.of].push(o.t + c[1] * dist(o.a, o.b)); } } t += l; }
    for (const [e, at] of [[s.pts[0], 0], [s.pts[s.pts.length - 1], length(s.pts)]] as [XY, number][]) for (const o of bins.near(e[0], e[1], e[0], e[1])) if (o.of !== i) { const [d, k] = toSeg(e[0], e[1], o.a, o.b); if (d < TOUCH) { cuts[o.of].push(o.t + k * dist(o.a, o.b)); cuts[i].push(at); } }
  });
  const nodes: Node[] = [], links: Link[] = [], grid = new Bins<Node>(16), node = (x: number, y: number) => { for (const n of grid.near(x - 3, y - 3, x + 3, y + 3)) if (Math.hypot(n.x - x, n.y - y) < 3) return n; const n: Node = { id: nodes.length, x, y, links: [] }; nodes.push(n); grid.add(x, y, x, y, n); return n; };
  S.forEach((s, i) => { const c = cuts[i].sort((a, b) => a - b), at = (t: number) => along(s.pts, t); let last = c[0], p = at(last), prev = node(p.x, p.y); for (const t of c) { if (t - last < 1) continue; const q = at(t), n = node(q.x, q.y); if (n === prev && t - last < 8) continue; const pts: XY[] = [[prev.x, prev.y]]; let l = 0; for (let k = 1; k < s.pts.length; k++) { l += dist(s.pts[k - 1], s.pts[k]); if (l > last + 0.5 && l < t - 0.5) pts.push(s.pts[k]); } pts.push([n.x, n.y]); const e: Link = { id: links.length, a: prev.id, b: n.id, street: s.id, len: t - last, pts }; links.push(e); prev.links.push(e.id); n.links.push(e.id); prev = n; last = t; } });
  return { nodes, links };
}
/** Which piece of the network each crossing belongs to: a whole network has only zeros. */
export function pieces(n: { nodes: Node[]; links: Link[] }): number[] { const p = n.nodes.map(() => -1); let k = 0; for (const s of n.nodes) { if (p[s.id] >= 0) continue; const todo = [s.id]; p[s.id] = k; while (todo.length) { const a = todo.pop()!; for (const l of n.nodes[a].links) { const e = n.links[l], b = e.a === a ? e.b : e.a; if (p[b] < 0) { p[b] = k; todo.push(b); } } } k++; } return p; }

export function route(net: { nodes: Node[]; links: Link[] }, x: number, y: number, tx: number, ty: number) {
  const spot = (X: number, Y: number) => { let b: { l: Link; e: ReturnType<typeof nearest> } | null = null; for (const l of net.links) { const p = l.pts, m = p[p.length >> 1]; if (b && Math.hypot(m[0] - X, m[1] - Y) - l.len > b.e.d) continue; const e = nearest(p, X, Y); if (!b || e.d < b.e.d) b = { l, e }; } return b; };
  const A = spot(x, y), B = spot(tx, ty); if (!A || !B) return null; const out: { x: number; y: number }[] = [{ x: A.e.x, y: A.e.y }], put = (p: XY[]) => { for (const q of p) out.push({ x: q[0], y: q[1] }); }, part = (l: Link, a: number, b: number) => { const p: XY[] = []; let t = 0; l.pts.forEach((q, i) => { if (i) t += dist(l.pts[i - 1], q); if (t > Math.min(a, b) && t < Math.max(a, b)) p.push(q); }); return a <= b ? p : p.reverse(); };
  const end = { x: B.e.x, y: B.e.y }; if (A.l === B.l) { put(part(A.l, A.e.t, B.e.t)); out.push(end); return out; }
  const D = new Map<number, number>(), from = new Map<number, Link>(), heap: [number, number][] = [], push = (d: number, n: number) => { let i = heap.push([d, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { heap[0] = e; let i = 0; for (; ;) { let m = i; for (const c of [i * 2 + 1, i * 2 + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  D.set(A.l.a, A.e.t); push(A.e.t, A.l.a); const la = length(A.l.pts), lb = length(B.l.pts); if (la - A.e.t < (D.get(A.l.b) ?? 1e9)) { D.set(A.l.b, la - A.e.t); push(la - A.e.t, A.l.b); }
  let best = 1e9, last = -1; while (heap.length) { const [d, n] = pop(); if (d > (D.get(n) ?? 1e9)) continue; if (d >= best) break; for (const [m, more] of [[B.l.a, B.e.t], [B.l.b, lb - B.e.t]]) if (n === m && d + more < best) { best = d + more; last = n; } for (const i of net.nodes[n].links) { const l = net.links[i], o = l.a === n ? l.b : l.a, q = d + l.len; if (q < (D.get(o) ?? 1e9)) { D.set(o, q); from.set(o, l); push(q, o); } } }
  if (last < 0) return null; const way: XY[][] = []; let n = last; while (from.has(n)) { const l = from.get(n)!, o = l.a === n ? l.b : l.a; way.unshift(l.b === n ? l.pts : l.pts.slice().reverse()); n = o; }
  put(part(A.l, A.e.t, n === A.l.a ? -1 : la + 1)); way.forEach(put); put(part(B.l, last === B.l.a ? -1 : lb + 1, B.e.t)); out.push(end); return out.filter((q, i) => !i || Math.hypot(q.x - out[i - 1].x, q.y - out[i - 1].y) > 0.5);
}

/** The line a vehicle follows on a stretch, away from crossing `from`: one lane each way, clear of parked cars, on the right (or left) of the middle.
 *  It starts and stops `gap` metres short of the crossings, room for the turn into the next stretch. */
export function lane(net: { nodes: Node[]; links: Link[] }, street: (id: number) => Street, link: number, from: number, left = false): XY[] {
  const l = net.links[link], look = street(l.street).look, p = l.a === from ? l.pts : l.pts.slice().reverse(), off = (look.cars && look.half >= 3.4 ? (look.half - 1.6) / 2 : look.half / 2) * (left ? -1 : 1);
  const gap = (n: number) => { const all = net.nodes[n].links; return all.length < 2 ? look.half : Math.max(...all.map((i) => street(net.links[i].street).look.half)) + 1; }, len = length(p), g0 = Math.min(gap(from), len * 0.4), g1 = Math.min(gap(l.a === from ? l.b : l.a), len * 0.4);
  const mid: XY[] = []; let t = 0; const put = (at: number) => { const q = along(p, at); mid.push([q.x, q.y]); }; put(g0); p.forEach((q, i) => { if (i) t += dist(p[i - 1], q); if (t > g0 + 0.5 && t < len - g1 - 0.5) mid.push(q); }); put(len - g1);
  return mid.map(([x, y], i) => { const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], d = dist(a, b) || 1; return [x - ((b[1] - a[1]) / d) * off, y + ((b[0] - a[0]) / d) * off]; });
}
