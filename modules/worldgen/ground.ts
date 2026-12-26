// Height, sea and lakes. The height field is warped noise and a slope towards the sea; the sea takes the lowest part of it, as large as the recipe says.
import { CELL } from '../../src/api';
import { hash, noise } from '../../src/util';
import { D8, Heap, STEP, groups, share, spread } from './grid';
import type { Ground, Recipe } from './types';

/** the sea lies to one of these sides */ const SIDE: [number, number][] = [[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]];
const layers = (x: number, y: number, s: number) => noise(x, y, s) * 0.5 + noise(x * 2.03 + 7, y * 2.03, s + 1) * 0.26 + noise(x * 4.1, y * 4.1 + 3, s + 2) * 0.15 + noise(x * 8.3, y * 8.3, s + 3) * 0.09;
/** `lift` are places that have to be dry whatever the number says: the ground rises there and water goes round */
export function groundOf(r: Recipe, lift: { x: number; y: number; r: number }[] = []): Ground {
  const n = (r.cells * CELL) / STEP, q = n * n, size = r.cells * CELL, S = Math.floor(hash(r.seed, 'temperate desert jungle snow islands mixed'.indexOf(r.kind), 501) * 1e6), wave = Math.max(420, Math.min(1500, size * 0.46)), raw = new Float32Array(q), isles = r.kind === 'islands';
  const [dx, dy] = SIDE[Math.floor(hash(S, 2, 501) * 8)], spots = Array.from({ length: Math.round(5 + size / 420) }, (_, i) => ({ x: size * (0.13 + hash(S, i, 502) * 0.74), y: size * (0.13 + hash(S, i, 503) * 0.74), r: size * (i ? 0.09 + hash(S, i, 504) * 0.13 : 0.24) })); if (isles) { spots[0].x = size * (0.4 + hash(S, 0, 502) * 0.2); spots[0].y = size * (0.4 + hash(S, 0, 503) * 0.2); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * STEP, y = (j + 0.5) * STEP, wx = x + (noise(x / 310, y / 310, S + 11) - 0.5) * 230, wy = y + (noise(x / 310, y / 310, S + 12) - 0.5) * 230, base = layers(wx / wave, wy / wave, S);
    if (!isles) { const t = ((x / size - 0.5) * dx + (y / size - 0.5) * dy) * 2; raw[j * n + i] = base - (r.sea > 0 ? Math.max(0, t + 0.12) * 0.62 : 0); continue; }
    let up = -0.4; for (const s of spots) { const ex = (wx - s.x) / s.r, ey = (wy - s.y) / s.r, d = Math.sqrt(ex * ex + ey * ey); up = Math.max(up, 0.62 - d * 0.55); } const rim = Math.min(x, y, size - x, size - y) / 110; raw[j * n + i] = base * 0.75 + up - (rim < 1 ? (1 - rim) * 0.7 : 0);
  }
  const at = r.sea > 0 ? share(raw, Math.min(0.85, r.sea)) : -9, top = share(raw, 0.995), span = Math.max(0.05, top - Math.max(at, share(raw, 0.005)));
  const dome = new Float32Array(q); for (const p of lift) { const R = p.r + 90; for (let j = Math.max(0, Math.floor((p.y - R) / STEP)); j <= Math.min(n - 1, (p.y + R) / STEP); j++) for (let i = Math.max(0, Math.floor((p.x - R) / STEP)); i <= Math.min(n - 1, (p.x + R) / STEP); i++) { const a = (i + 0.5) * STEP - p.x, b = (j + 0.5) * STEP - p.y, k = j * n + i; dome[k] = Math.max(dome[k], Math.min(1, (R - Math.sqrt(a * a + b * b)) / 60)); } } if (lift.length) for (let k = 0; k < q; k++) if (dome[k] > 0) raw[k] = Math.max(raw[k], at - 0.03 + dome[k] * 0.05);
  // specks of land and puddles by the shore go
  const land = groups(n, (k) => raw[k] >= at), low = groups(n, (k) => raw[k] < at); for (let k = 0; k < q; k++) { if (land.of[k] && land.size[land.of[k]] < 14 && !dome[k]) raw[k] = at - 0.02; if (low.of[k] && low.size[low.of[k]] < 90) raw[k] = at + 0.012; }
  const high = new Float32Array(q); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = (i + 0.5) * STEP, y = (j + 0.5) * STEP, h = Math.max(-1, Math.min(1.2, (raw[k] - Math.max(at, top - span)) / span)); if (raw[k] < at) { high[k] = Math.min(-0.2, h * 40); continue; } const rid = 1 - Math.abs(noise(x / 260 + 5, y / 260, S + 21) * 2 - 1), up = Math.max(0, h); high[k] = 0.6 + up * 34 + up * up * r.hills * (70 + rid * 110) + noise(x / 47, y / 47, S + 23) * 3.2 + dome[k] * 26; }
  // water fills every hollow up to where it runs over (priority flood), from the sea and the borders of the map inwards
  const level = new Float32Array(q).fill(1e9), down = new Int32Array(q).fill(-1), order = new Int32Array(q), rank = new Int32Array(q).fill(-1), heap = new Heap(); let c = 0;
  for (let k = 0; k < q; k++) { const i = k % n, j = (k / n) | 0; if (raw[k] < at || !i || !j || i === n - 1 || j === n - 1) { level[k] = raw[k] < at ? 0 : high[k]; heap.push(level[k], k); } }
  while (heap.size) { const k = heap.pop(); if (rank[k] >= 0) continue; rank[k] = c; order[c++] = k; const i = k % n, j = (k / n) | 0; for (const [a, b] of D8) { const u = i + a, v = j + b, m = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || level[m] < 1e8) continue; level[m] = Math.max(high[m], level[k] + 0.004); heap.push(level[m], m); } }
  // a hollow that holds enough water is a lake
  const deep = 2.6 + (1 - r.wet) * 5, pool = groups(n, (k) => raw[k] >= at && level[k] - high[k] > deep && !dome[k]), water = new Uint8Array(q), best = pool.size.map((s, i) => [s, i]).filter(([s, i]) => i && s >= 7 && s < q * 0.05).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, r.kind === 'desert' ? 1 : Math.round(1 + r.wet * 3 + size / 1500)).map((e) => e[1]), isLake = new Set(r.wet > 0.02 ? best : []);
  for (let k = 0; k < q; k++) water[k] = raw[k] < at ? 1 : isLake.has(pool.of[k]) ? 2 : 0;
  // steepest way down over the filled ground. A neighbour that was reached earlier is never higher
  for (let k = 0; k < q; k++) { if (water[k] === 1) continue; const i = k % n, j = (k / n) | 0; if (!i || !j || i === n - 1 || j === n - 1) continue; let s = -1; for (const [a, b, l] of D8) { const u = i + a, v = j + b, m = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || rank[m] > rank[k]) continue; const f = (level[k] - level[m]) / l + 1e-6; if (f > s) { s = f; down[k] = m; } } }
  // metres to the shore. Beside the shore the field itself says where between two squares it runs, so that the coast is no staircase
  const f = new Float32Array(q); for (let k = 0; k < q; k++) f[k] = Math.max((at - raw[k]) * 160, isLake.has(pool.of[k]) || near(k) ? level[k] - high[k] - deep : -30); function near(k: number) { const i = k % n, j = (k / n) | 0; for (const [a, b] of D8) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < n && v < n && isLake.has(pool.of[v * n + u])) return true; } return false; }
  const out = new Float32Array(q).fill(1e6), inn = new Float32Array(q).fill(1e6); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, on = water[k] > 0; for (const [a, b, l] of D8) { const u = i + a, v = j + b, m = v * n + u; if (u < 0 || v < 0 || u >= n || v >= n || water[m] > 0 === on) continue; const d = l * STEP * Math.max(0.12, Math.min(0.88, Math.abs(f[k]) / (Math.abs(f[k]) + Math.abs(f[m]) + 1e-6))); if (on) inn[k] = Math.min(inn[k], d); else out[k] = Math.min(out[k], d); } }
  spread(out, n); spread(inn, n); const sea = new Float32Array(q); for (let k = 0; k < q; k++) sea[k] = water[k] ? Math.min(900, inn[k]) : -Math.min(9000, out[k]); return { n, high, sea, level, water, down, order };
}
