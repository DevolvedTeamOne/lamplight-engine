// One plant as a picture on a page, for palettes and handbooks. It is painted from the same triangles the game draws, without the graphics card.
import { MB } from '../mesh'; import { FL0 } from '../tex'; import { drawFlora, PX } from './art'; import { RIGHT, UP, VIEW, CAST } from './build'; import { plant } from './index'; import type { PlantLook } from './trees';

const SUN = [.62, -.05, .78];
/** the plant k with transparent ground around it, as large as fits in w by h pixels. `at` picks another one of the same kind */
export function portrait(k: string, w: number, h: number, look?: PlantLook, at = 3): ImageData {
  const m = new MB(), sheets = drawFlora(), out = new ImageData(w, h); plant(m, 0, 0, { x: at, y: at * 2, k, s: 1 }, look);
  const n = m.q * 4, s = new Int8Array(m.ab), paint = new Uint8Array(m.ab), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { const F = i * 7, p = [m.f[F], m.f[F + 1], m.f[F + 2]], on = (d: number[]) => p[0] * d[0] + p[1] * d[1] + p[2] * d[2]; X[i] = on(RIGHT); Y[i] = on(UP); Z[i] = on(VIEW); if (s[i * 28 + 15] === CAST) continue; x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); }
  const S = Math.min((w - 2) / (x1 - x0 || 1), (h - 2) / (y1 - y0 || 1), 44), ox = w / 2 - (x0 + x1) / 2 * S, oy = h / 2 + (y0 + y1) / 2 * S, deep = new Float32Array(w * h).fill(-1e9);
  for (let q = 0; q < m.q; q++) { const o = q * 4; if (s[o * 28 + 15] === CAST) continue; const d = sheets[paint[o * 28 + 20] - FL0]; if (!d) continue;
    for (const [a, b, c] of [[o, o + 1, o + 2], [o, o + 2, o + 3]]) { const V = [a, b, c], px = V.map((i) => ox + X[i] * S), py = V.map((i) => oy - Y[i] * S), area = (px[1] - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (py[1] - py[0]); if (Math.abs(area) < 1e-6) continue;
      const pack = V.map((i) => m.f[i * 7 + 6]), tu = pack.map((v) => v % 1024 / 8), tv = pack.map((v) => Math.floor(v / 1024) / 8), lit = V.map((i) => .52 + .62 * Math.max(0, (s[i * 28 + 12] * SUN[0] + s[i * 28 + 13] * SUN[1] + s[i * 28 + 14] * SUN[2]) / 126));
      for (let y = Math.max(0, Math.floor(Math.min(...py))); y < Math.min(h, Math.ceil(Math.max(...py))); y++) for (let x = Math.max(0, Math.floor(Math.min(...px))); x < Math.min(w, Math.ceil(Math.max(...px))); x++) {
        const g1 = ((x + .5 - px[0]) * (py[2] - py[0]) - (px[2] - px[0]) * (y + .5 - py[0])) / area, g2 = ((px[1] - px[0]) * (y + .5 - py[0]) - (x + .5 - px[0]) * (py[1] - py[0])) / area, g0 = 1 - g1 - g2; if (g0 < -1e-4 || g1 < -1e-4 || g2 < -1e-4) continue;
        const mix = (v: number[]) => v[0] * g0 + v[1] * g1 + v[2] * g2, z = mix(V.map((i) => Z[i])), at = y * w + x; if (z <= deep[at]) continue; const t = (Math.floor(mix(tv)) % PX * PX + Math.floor(mix(tu)) % PX) * 4, al = d[t + 3]; if (al < 102) continue; deep[at] = z;
        const L = mix(lit); for (let j = 0; j < 3; j++) out.data[at * 4 + j] = d[t + j] * 1.5 * L * (al < 178 ? 1 : mix(V.map((i) => paint[i * 28 + 16 + j])) / 255); out.data[at * 4 + 3] = 255; } } }
  return out;
}
