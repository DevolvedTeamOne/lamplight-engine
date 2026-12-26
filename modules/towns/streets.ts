// The six ways a town can lay out its streets. Each returns lines around 0,0; plan.ts moves them into place, cuts out squares and parks and names them.
import { Rng, noise } from '../../src/util';
import { along, curve, dist, length, nearest, type XY } from './geo';
import type { Pattern } from './types';

export interface Line { main: boolean; pts: XY[]; /** the round end of a dead end */ disc?: boolean }
export interface Net { lines: Line[]; canals: { pts: XY[]; w: number }[]; /** streets run along the axes, so squares can line up with them */ square: boolean }
export interface Ask { r: number; block: XY; /** half a street with its pavement: main, side */ wide: XY; rng: Rng }

/** positions from -r to r about `step` apart, one of them near 0 */
function ticks(r: number, step: number, g: Rng): number[] { const mid = Math.round(g.r(-step, step) * 0.1), o = [mid]; for (const s of [-1, 1]) { let x = mid; for (let i = 0; i < 99; i++) { x += s * step * g.r(0.86, 1.16); if (Math.abs(x) > r) break; if (s < 0) o.unshift(Math.round(x)); else o.push(Math.round(x)); } } return o; }
const round = (x: number, y: number, r: number) => (x / r) ** 4 + (y / r) ** 4 <= 1;

function grid(a: Ask, water: boolean): Net {
  const { r, block, wide, rng } = a, lines: Line[] = [], canals: Net['canals'] = [], ys = ticks(r, block[1], rng), raw = ticks(r, block[0], rng), mid = ys.reduce((b, y) => (Math.abs(y) < Math.abs(b) ? y : b), 1e9), W = 4, off = W + wide[1];
  const xs: { x: number; main: boolean }[] = []; raw.forEach((x, i) => { if (water && i % 2 === 1) { canals.push({ pts: [[x, 0], [x, 0]], w: W }); xs.push({ x: x - off, main: false }, { x: x + off, main: false }); } else xs.push({ x, main: r > 190 && x === raw.reduce((b, v) => (Math.abs(v) < Math.abs(b) ? v : b), 1e9) }); });
  for (const y of ys) { const L = xs.filter((q) => round(q.x, y, r)); if (L.length > 1) lines.push({ main: y === mid, pts: y === mid ? [[-r, y], [r, y]] : [[L[0].x, y], [L[L.length - 1].x, y]] }); }
  for (const { x, main } of xs) { const L = ys.filter((y) => round(x, y, r)); if (L.length > 1) lines.push({ main, pts: [[x, main ? Math.min(L[0], -r * 0.98) : L[0]], [x, main ? Math.max(L[L.length - 1], r * 0.98) : L[L.length - 1]]] }); }
  for (const c of canals) { const x = c.pts[0][0], h = r * Math.max(0, 1 - (Math.abs(x) / r) ** 4) ** 0.25 + 12; c.pts = [[x, -h], [x, h]]; }
  return { lines, canals, square: true };
}
/** a grid that has been pulled out of shape and lost a third of its streets, with round dead ends */
function loops(a: Ask): Net {
  const { r, block, rng } = a, xs = ticks(r, block[0], rng), ys = ticks(r, block[1], rng), seed = rng.i(1, 9999), at = (i: number, j: number): XY => [xs[i] + (noise(i * 0.7, j * 0.9, seed) - 0.5) * block[0] * 0.55, ys[j] + (noise(i * 0.8, j * 0.7, seed + 1) - 0.5) * block[1] * 0.7], ok = (i: number, j: number) => i >= 0 && j >= 0 && i < xs.length && j < ys.length && Math.hypot(xs[i], ys[j]) < r;
  const mid = ys.reduce((b, y, j) => (Math.abs(y) < Math.abs(ys[b]) ? j : b), 0), key = (i: number, j: number) => i + ',' + j, up = new Map<string, string>(), root = (k: string): string => { const p = up.get(k); return p === undefined || p === k ? k : root(p); };
  const all: [number, number, number, number][] = []; for (let j = 0; j < ys.length; j++) for (let i = 0; i < xs.length; i++) { if (ok(i, j) && ok(i + 1, j)) all.push([i, j, i + 1, j]); if (ok(i, j) && ok(i, j + 1)) all.push([i, j, i, j + 1]); }
  const spare = (e: number[]) => (e[1] === mid && e[3] === mid ? -1 : rng.f()), order = all.map((e) => [spare(e), e] as const).sort((p, q) => p[0] - q[0]), kept = new Set<string>(), left: number[][] = [];
  for (const [, e] of order) { const p = root(key(e[0], e[1])), q = root(key(e[2], e[3])); if (p !== q) { up.set(p, q); kept.add(e.join()); } else left.push(e); } for (const e of left) if (rng.ch(0.42)) kept.add(e.join());
  const lines: Line[] = [], run = (cells: XY[], main: boolean) => { if (cells.length > 1) lines.push({ main, pts: curve(cells, 7) }); };
  for (let j = 0; j < ys.length; j++) { let c: XY[] = []; for (let i = 0; i < xs.length; i++) { if (!c.length && ok(i, j)) c = [at(i, j)]; if (kept.has([i, j, i + 1, j].join())) c.push(at(i + 1, j)); else { run(c, j === mid); c = []; } } run(c, j === mid); }
  for (let i = 0; i < xs.length; i++) { let c: XY[] = []; for (let j = 0; j < ys.length; j++) { if (!c.length && ok(i, j)) c = [at(i, j)]; if (kept.has([i, j, i, j + 1].join())) c.push(at(i, j + 1)); else { run(c, false); c = []; } } run(c, false); }
  const deg = new Map<string, number>(); for (const k of kept) { const [i, j, m, n] = k.split(',').map(Number); for (const q of [key(i, j), key(m, n)]) deg.set(q, (deg.get(q) || 0) + 1); }
  for (const [k, d] of deg) if (d === 1) { const [i, j] = k.split(',').map(Number); if (j !== mid) { const q = at(i, j); lines.push({ main: false, disc: true, pts: [q, [q[0] + 0.1, q[1]]] }); } }
  return { lines, canals: [], square: false };
}
function rings(a: Ask): Net {
  const { r, block, rng } = a, lines: Line[] = [], r0 = Math.max(26, block[0] * 0.75), n = Math.max(5, Math.min(9, Math.round((r * 2.6) / block[1]))), turn = rng.r(0, 1), radii: number[] = []; for (let q = r0; q < r - 8; q += block[0]) radii.push(q);
  radii.forEach((q, i) => { const k = Math.max(24, Math.round(q / 2.2)); lines.push({ main: i === 0, pts: Array.from({ length: k + 1 }, (_, j): XY => [Math.cos((j / k) * Math.PI * 2) * q, Math.sin((j / k) * Math.PI * 2) * q]) }); });
  for (let i = 0; i < n * 2; i++) { const t = turn + (i / n) * Math.PI, from = i & 1 ? radii[1] : r0; if (from === undefined || (i & 1 && 2 * Math.PI * from / (n * 2) < 34)) continue; lines.push({ main: !(i & 1) && i % 4 === 0, pts: [[Math.cos(t) * from, Math.sin(t) * from], [Math.cos(t) * r, Math.sin(t) * r]] }); }
  return { lines, canals: [], square: false };
}
/** Streets that branch off others and wander until they meet one or leave the town. */
function grow(lines: Line[], a: Ask, o: { gap: number; wander: number; most: number; end?: number; short: number }) {
  const { r, rng } = a, G = o.gap, todo: { l: Line; t: number; s: number }[] = [], ask = (l: Line) => { const n = length(l.pts); let s = rng.ch(0.5) ? 1 : -1; for (let t = G * rng.r(0.5, 1); t < n - G * 0.3; t += G * rng.r(0.62, 1.05)) { todo.push({ l, t, s }); s = -s; if (rng.ch(0.45)) todo.push({ l, t: t + G * 0.12, s }); } };
  lines.slice().forEach(ask);
  while (todo.length && lines.length < o.most) {
    const { l, t, s } = todo.shift()!, q = along(l.pts, t), pts: XY[] = [[q.x, q.y]]; let dir = Math.atan2(q.dx * s, -q.dy * s), bend = rng.r(-1, 1) * o.wander, far = false, joined = false; const max = o.end ? o.end * rng.r(0.6, 1.2) : 1e9;
    for (let i = 0; i < 90; i++) {
      bend = bend * 0.8 + rng.r(-1, 1) * o.wander * 0.6; dir += bend; const [x, y] = pts[pts.length - 1], p: XY = [x + Math.cos(dir) * 6, y + Math.sin(dir) * 6]; if (Math.hypot(...p) > r) break; let hit: { d: number; x: number; y: number } | null = null;
      for (const m of lines) { const e = nearest(m.pts, p[0], p[1]); if (m === l && !far) { if (e.d > G * 0.75) far = true; else if (i > 9) i = 999; continue; } if (e.d < (i < 3 ? G * 0.3 : G * 0.62) && (!hit || e.d < hit.d)) hit = e; }
      if (hit) { if (i < 3) { pts.length = 1; break; } const h: XY = [hit.x, hit.y]; if (dist(pts[pts.length - 1], h) > 3) pts.push(h); else pts[pts.length - 1] = h; joined = true; break; } if (i === 999) { pts.length = 1; break; } pts.push(p); if (i * 6 > max) break;
    }
    const n = length(pts); if (pts.length < 3 || n < (joined ? G * 0.75 : o.short)) continue; const nu = { main: false, pts }; lines.push(nu); if (!o.end) ask(nu);
  }
}
function lanes(a: Ask): Net {
  const { r, rng, block } = a, t = rng.r(0, Math.PI), lines: Line[] = [], through = (q: number, k: number) => { const n = Math.max(3, Math.round(r / 45) * 2 + 1), seed = rng.i(1, 9999), p: XY[] = []; for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, v = (noise(i * 0.9, 3, seed) - 0.5) * r * k * (1 - u * u); p.push([(Math.cos(q) * u) * r - Math.sin(q) * v, Math.sin(q) * u * r + Math.cos(q) * v]); } return curve(p, 6); };
  lines.push({ main: true, pts: through(t, 0.5) }); lines.push({ main: true, pts: through(t + Math.PI / 2 + rng.r(-0.3, 0.3), 0.5) }); grow(lines, a, { gap: block[0], wander: 0.11, most: 140, short: block[0] * 0.8 }); return { lines, canals: [], square: false };
}
function ribbon(a: Ask): Net {
  const { r, rng, block } = a, t = rng.r(-0.35, 0.35) + (rng.ch(0.3) ? Math.PI / 2 : 0), seed = rng.i(1, 9999), n = Math.max(4, Math.round(r / 32)), p: XY[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, v = (noise(i * 0.8, 5, seed) - 0.5) * r * 0.45; p.push([Math.cos(t) * u * r - Math.sin(t) * v, Math.sin(t) * u * r + Math.cos(t) * v]); }
  const lines: Line[] = [{ main: true, pts: curve(p, 7) }]; grow(lines, a, { gap: block[0] * 1.5, wander: 0.05, most: 3 + Math.round(r / 28), end: Math.min(90, r * 0.6), short: 30 }); return { lines, canals: [], square: false };
}
/** a town smaller than one of its blocks still gets a crossroads */
const some = (f: (a: Ask) => Net) => (a: Ask): Net => { const n = f(a), { r } = a; return n.lines.some((l) => !l.disc) ? n : { ...n, lines: [{ main: true, pts: [[-r, 0], [r, 0]] }, { main: false, pts: [[0, -r], [0, r]] }] }; };
export const PATTERNS: Record<Pattern, (a: Ask) => Net> = { grid: some((a) => grid(a, false)), canals: some((a) => grid(a, true)), loops: some(loops), rings, lanes, ribbon };
