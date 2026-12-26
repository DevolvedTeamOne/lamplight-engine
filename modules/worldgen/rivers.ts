// Rivers: rain runs down the filled ground, and where enough of it has come together a river starts. It ends in the sea, in a lake, in a bigger river or at the edge of the map, and never runs uphill.
import { hash, noise } from '../../src/util';
import type { XY } from '../towns/geo';
import { D8, STEP, spread } from './grid';
import type { Ground, Recipe, River } from './types';

export function riversOf(r: Recipe, g: Ground): River[] {
  const n = g.n, q = n * n, flow = new Float32Array(q), dry = r.kind === 'desert' ? 0.45 : 1; if (r.wet < 0.03) return [];
  for (let k = 0; k < q; k++) flow[k] = g.water[k] === 1 ? 0 : (0.5 + Math.max(0, Math.min(1, g.high[k] / 90))) * dry; for (let c = q - 1; c >= 0; c--) { const k = g.order[c]; if (g.down[k] >= 0) flow[g.down[k]] += flow[k]; }
  const need = Math.max(70, Math.min(700, q * 0.017)) * (1.75 - r.wet * 1.35) * (r.kind === 'islands' ? 0.5 : 1), wet = (k: number) => flow[k] >= need && !g.water[k], ups = new Uint8Array(q); for (let k = 0; k < q; k++) if (wet(k) && g.down[k] >= 0) ups[g.down[k]]++;
  const width = (f: number) => Math.min(28, 4.5 + Math.sqrt(f / need) * 3.4), P = (k: number): XY => { const x = ((k % n) + 0.5) * STEP, y = (((k / n) | 0) + 0.5) * STEP; if (g.water[k]) return [x, y]; return [Math.round((x + (noise(x / 52, y / 52, r.seed + 61) - 0.5) * 44 + (hash(k, 3, r.seed) - 0.5) * 4) * 10) / 10, Math.round((y + (noise(x / 52, y / 52, r.seed + 62) - 0.5) * 44 + (hash(k, 4, r.seed) - 0.5) * 4) * 10) / 10]; };
  // a stretch starts at a spring, below a joining and where a lake runs over
  const starts: number[] = []; for (let c = q - 1; c >= 0; c--) { const k = g.order[c]; if (wet(k) && ups[k] !== 1) starts.push(k); else if (wet(k)) { let above = -1; const i = k % n, j = (k / n) | 0; for (const [a, b] of D8) { const u = i + a, v = j + b, m = v * n + u; if (u >= 0 && v >= 0 && u < n && v < n && g.down[m] === k && flow[m] >= need) above = m; } if (above >= 0 && g.water[above]) starts.push(k); } }
  const head = new Set(starts), from = new Map<number, number>(), out: (River & { end: number; spring: boolean; cells: number[] })[] = [];
  for (const s of starts) {
    const cells = [s]; let k = s, into: River['into'] = 'edge', end = -1; for (; ;) { const m = g.down[k]; if (m < 0) break; if (g.water[m]) { into = g.water[m] === 1 ? 'sea' : 'lake'; cells.push(m); const o = g.down[m]; if (g.water[m] === 1 && o >= 0) cells.push(o); break; } if (head.has(m)) { cells.push(m); end = m; break; } cells.push(m); k = m; }
    const i = k % n, j = (k / n) | 0; if (into === 'edge' && end < 0 && !(i && j && i < n - 1 && j < n - 1)) { cells.push(k); }
    from.set(s, out.length); out.push({ pts: [], w: 0, z: [], into, end, spring: ups[s] === 0 && !(((): boolean => { const a = s % n, b = (s / n) | 0; for (const [u, v] of D8) { const x = a + u, y = b + v; if (x >= 0 && y >= 0 && x < n && y < n && g.water[y * n + x] === 2 && g.down[y * n + x] === s) return true; } return false; })()), cells });
  }
  // short brooks at the top are not worth a bridge
  const gone = new Set<number>(); out.forEach((o, i) => { if (o.spring && o.cells.length < 9 && o.into !== 'sea') gone.add(i); }); const at = new Map<number, number>(); let m = 0; out.forEach((_, i) => { if (!gone.has(i)) at.set(i, m++); });
  return out.flatMap((o, i) => {
    if (gone.has(i)) return []; const c = o.cells, last = c.length - 1, keep = c.filter((_, j) => j === 0 || j === last || (j % 3 === 0 && last - j > 1)), pts = keep.map(P), z: number[] = []; let low = 1e9; for (const k of keep) { low = Math.min(low, g.level[k]); z.push(low); }
    if (o.into === 'edge' && o.end < 0) { const k = c[last], a = k % n, b = (k / n) | 0, S = n * STEP, e = pts[pts.length - 1]; pts[pts.length - 1] = [a === 0 ? -8 : a === n - 1 ? S + 8 : e[0], b === 0 ? -8 : b === n - 1 ? S + 8 : e[1]]; }
    const f = flow[c[Math.max(0, last - 1)]]; return [{ pts, w: Math.round(width(Math.max(need, f)) * 2) / 2, z, into: o.end >= 0 ? at.get(from.get(o.end)!) ?? 'edge' : o.into }];
  });
}
/** Metres from every square to the bank of the nearest river; below 0 in it. */
export function banks(g: Ground, rivers: River[]): Float32Array {
  const n = g.n, d = new Float32Array(n * n).fill(1e6); for (const r of rivers) for (let i = 1; i < r.pts.length; i++) { const [ax, ay] = r.pts[i - 1], [bx, by] = r.pts[i], R = r.w / 2 + 42, x0 = Math.max(0, Math.floor((Math.min(ax, bx) - R) / STEP)), x1 = Math.min(n - 1, Math.floor((Math.max(ax, bx) + R) / STEP)), y0 = Math.max(0, Math.floor((Math.min(ay, by) - R) / STEP)), y1 = Math.min(n - 1, Math.floor((Math.max(ay, by) + R) / STEP)), dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1; for (let v = y0; v <= y1; v++) for (let u = x0; u <= x1; u++) { const x = (u + 0.5) * STEP, y = (v + 0.5) * STEP, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)), ex = x - ax - dx * t, ey = y - ay - dy * t, k = v * n + u; d[k] = Math.min(d[k], Math.sqrt(ex * ex + ey * ey) - r.w / 2); } }
  const s = Float32Array.from(d, (v) => Math.max(0, v)); spread(s, n); for (let k = 0; k < d.length; k++) if (d[k] > 0) d[k] = Math.min(d[k], s[k]); return d;
}
