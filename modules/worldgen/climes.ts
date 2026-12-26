// Which country lies where: warmth (north and height) and wetness (rain, water nearby, chance) choose a look from LANDS, by a small table for each kind.
import { noise } from '../../src/util';
import type { TownSpec } from '../towns/types';
import { STEP, groups, share } from './grid';
import type { Ground, Kind, Recipe } from './types';

interface Here { /** 0 to 1 */ high: number; /** the highest part of the country, as large as the hills are */ peak: boolean; /** 0 dry to 1 */ wet: number; /** 0 in the north to 1 in the south, ragged */ south: number; /** changes slowly over the map */ a: number }
const green = (o: Here) => (o.high > 0.4 ? 'pines' : o.a > 0.56 ? 'woods' : o.a < 0.4 ? 'meadow' : 'green');
const TABLE: Record<Kind, (o: Here) => string> = {
  temperate: (o) => (o.peak ? 'crag' : o.wet > 0.8 && o.high < 0.2 ? 'marsh' : green(o)),
  desert: (o) => (o.peak ? 'crag' : o.wet > 0.72 ? 'oasis' : o.wet > 0.52 || o.a > 0.66 ? 'scrub' : 'desert'),
  jungle: (o) => (o.peak ? 'crag' : o.wet > 0.8 && o.high < 0.2 ? 'marsh' : o.a < 0.33 ? 'meadow' : 'jungle'),
  snow: (o) => (o.peak ? 'snowcrag' : o.high < 0.16 && o.a > 0.48 ? 'pines' : 'snow'),
  islands: (o) => (o.peak ? 'crag' : o.a > 0.46 ? 'jungle' : 'meadow'),
  mixed: (o) => (o.south < 0.3 ? (o.peak ? 'snowcrag' : 'snow') : o.peak ? 'crag' : o.south < 0.42 ? 'pines' : o.south > 0.74 ? (o.wet > 0.66 ? 'jungle' : o.south < 0.8 || o.wet > 0.5 ? 'scrub' : 'desert') : o.wet > 0.8 && o.high < 0.2 ? 'marsh' : green(o)),
};

/** How high a square is, 0 to 1, for climes, the map and the weather. */
export const height = (g: Ground, k: number) => Math.max(0, Math.min(1, (g.high[k] - 1) / 125));
/** The name of the country of every square. `near` is metres to the nearest river. */
export function climesOf(r: Recipe, g: Ground, near: Float32Array): string[] {
  const n = g.n, S = r.seed * 7, size = n * STEP, rule = TABLE[r.kind], cold = r.kind === 'snow' ? 1 : 0, land = g.high.filter((_, k) => !g.water[k]), peak = Math.max(18, share(land, 1 - (0.03 + r.hills * 0.17))), out: string[] = new Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = (i + 0.5) * STEP, y = (j + 0.5) * STEP, d = Math.min(near[k], g.water[k] === 2 ? 0 : 1e6, lakeside(g, k)), wet = Math.max(0, 1 - d / 95) * 0.62 + noise(x / 240, y / 240, S + 41) * 0.45 + (r.wet - 0.5) * 0.35, south = y / size + (noise(x / 330, y / 330, S + 42) - 0.5) * 0.3 + (noise(x / 90, y / 90, S + 43) - 0.5) * 0.08, a = noise(x / 300, y / 300, S + 44) * 0.75 + noise(x / 110, y / 110, S + 45) * 0.25;
    const hi = height(g, k), shore = -g.sea[k], wide = 20 + noise(x / 170, y / 170, S + 46) * 22, coast = coastal(g, k);
    if (coast && shore < wide) { const c = noise(x / 380, y / 380, S + 47); out[k] = cold || (r.kind === 'mixed' && south < 0.36) ? 'shingle' : r.kind === 'temperate' && c > 0.56 ? 'shingle' : 'beach'; continue; }
    out[k] = rule({ high: hi, peak: g.high[k] + (noise(x / 60, y / 60, S + 49) - 0.5) * 9 > peak, wet, south, a });
  }
  return tidy(out, n);
}
/** the sea, not a lake, is the water closest to here */
function coastal(g: Ground, k: number) { if (g.water[k] === 1) return true; if (g.water[k] === 2 || g.sea[k] < -48) return false; const n = g.n, i = k % n, j = (k / n) | 0; for (let b = -3; b < 4; b++) for (let a = -3; a < 4; a++) { const u = i + a, v = j + b; if (u >= 0 && v >= 0 && u < n && v < n && g.water[v * n + u] === 1) return true; } return false; }
function lakeside(g: Ground, k: number) { return g.water[k] ? 0 : coastal(g, k) ? 1e6 : -g.sea[k]; }
/** countries of only a few squares join the one around them */
function tidy(a: string[], n: number) { for (let pass = 0; pass < 2; pass++) for (const name of new Set(a)) { if (name === 'beach' || name === 'shingle') continue; const p = groups(n, (k) => a[k] === name), to = new Map<number, string>(); for (let k = 0; k < a.length; k++) { const id = p.of[k]; if (!id || p.size[id] > 16) continue; if (!to.has(id)) for (const q of [k - 1, k + 1, k - n, k + n]) if (q >= 0 && q < a.length && a[q] !== name && a[q] !== 'beach' && a[q] !== 'shingle') { to.set(id, a[q]); break; } const t = to.get(id); if (t) a[k] = t; } } return a; }
const GREEN = new Set(['green', 'meadow', 'woods', 'pines', 'scrub', 'jungle']);
/** Farmland lies around the towns of green country. */
export function farmland(r: Recipe, g: Ground, a: string[], towns: TownSpec[]): string[] {
  const n = g.n, o = a.slice(); if (!r.farms || r.kind === 'desert' || r.kind === 'snow') return o;
  for (const t of towns) { const R = t.r + 190, i0 = Math.max(0, Math.floor((t.x - R * 1.4) / STEP)), i1 = Math.min(n - 1, Math.ceil((t.x + R * 1.4) / STEP)), j0 = Math.max(0, Math.floor((t.y - R * 1.4) / STEP)), j1 = Math.min(n - 1, Math.ceil((t.y + R * 1.4) / STEP)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * n + i, x = (i + 0.5) * STEP - t.x, y = (j + 0.5) * STEP - t.y, d = Math.sqrt(x * x + y * y); if (GREEN.has(o[k]) && height(g, k) < 0.42 && d < R * (0.72 + noise((x + t.x) / 130, (y + t.y) / 130, r.seed + 48) * 0.6)) o[k] = 'farmland'; } }
  return tidy(o, n);
}
