// Where people live and what stands alone in the country. Towns are placed one after the other and each gets its road before the next one is looked for, so a sixth town leaves the first five alone.
import { Rng, hash, noise } from '../../src/util';
import type { LandmarkSpec, PlaceSpec, TownSpec } from '../towns/types';
import { height } from './climes';
import { STEP } from './grid';
import { farmName, tongue, townName } from './names';
import type { CaveSpot, Ground, Plot, Recipe } from './types';

/** What everybody who looks for a place shares. `busy` is metres to the nearest road, town, place or kept square. */
export interface Field { r: Recipe; g: Ground; near: Float32Array; looks: string[]; busy: Float32Array; names: Set<string>; /** what stands already, to keep the next one away from it */ stood: { x: number; y: number }[] }
const STYLES: Record<string, string[]> = { green: ['midtown', 'village', 'oldtown', 'suburb', 'canals', 'rings', 'works', 'neon'], dry: ['frontier', 'midtown', 'frontier', 'works', 'village', 'neon'], cold: ['oldtown', 'village', 'works', 'village', 'midtown', 'rings'], hot: ['village', 'canals', 'suburb', 'rings', 'midtown', 'works'] };
/** marks the ground around a point as taken */
export function claim(f: Field, x: number, y: number, r: number) { const n = f.g.n, R = r + 520, i0 = Math.max(0, Math.floor((x - R) / STEP)), i1 = Math.min(n - 1, Math.ceil((x + R) / STEP)), j0 = Math.max(0, Math.floor((y - R) / STEP)), j1 = Math.min(n - 1, Math.ceil((y + R) / STEP)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const a = (i + 0.5) * STEP - x, b = (j + 0.5) * STEP - y, k = j * n + i; f.busy[k] = Math.min(f.busy[k], Math.sqrt(a * a + b * b) - r); } }
/** the best square, or -1. Nothing that scores 0 or less is taken */
function best(f: Field, edge: number, step: number, score: (k: number, x: number, y: number) => number) { const n = f.g.n, m = Math.ceil(edge / STEP); let b = -1, s = 0; for (let j = m; j < n - m; j += step) for (let i = m; i < n - m; i += step) { const k = j * n + i, v = score(k, (i + 0.5) * STEP, (j + 0.5) * STEP); if (v > s) { s = v; b = k; } } return b; }
/** how much the ground rises and falls around a square */
const rough = (g: Ground, k: number, d = 3) => { const n = g.n, i = k % n, j = (k / n) | 0, a = (u: number, v: number) => g.high[Math.max(0, Math.min(n - 1, j + v)) * n + Math.max(0, Math.min(n - 1, i + u))]; return Math.abs(a(d, 0) - a(-d, 0)) + Math.abs(a(0, d) - a(0, -d)); };

/** The next town, or null when there is no room. `closed` are squares that no road can reach. */
export function nextTown(f: Field, nr: number, towns: TownSpec[], closed: Uint8Array): TownSpec | null {
  const { r, g } = f, n = g.n, size = n * STEP, big = Math.max(78, Math.min(180, size * 0.082)), rr = Math.round(big * (nr === 0 ? 1.12 : 0.72 + hash(r.seed, nr, 521) * 0.4)), apart = Math.min(size * 0.2, 560);
  for (const R of [rr, Math.round(rr * 0.78), 70]) {
    const k = best(f, R + 40, 2, (k, x, y) => { if (closed[k] || g.water[k]) return 0; const sea = -g.sea[k], river = f.near[k]; if (sea < R + 26 || river < R + 14 || f.busy[k] < R + 34) return 0; let v = 6 - Math.min(5, rough(g, k) / 9) - height(g, k) * 5 + (sea < R + 110 ? 1.6 : 0) + (river < R + 90 ? 1.8 : 0) + hash(k, nr, r.seed + 522) * 1.4; let far = 1e9; for (const t of towns) { const a = t.x - x, b = t.y - y, d = Math.sqrt(a * a + b * b) - t.r - R; if (d < 90) return 0; far = Math.min(far, d); } if (towns.length) v -= far < apart ? ((apart - far) / apart) * 4 : 0; else { const a = x / size - 0.5, b = y / size - 0.5; v -= (a * a + b * b) * 12; } return v + 0.01; });
    if (k < 0) continue; const x = Math.round(((k % n) + 0.5) * STEP), y = Math.round((((k / n) | 0) + 0.5) * STEP), id = 'town' + (nr + 1), tongue_ = tongue(f.looks[k], r.kind), list = STYLES[tongue_], seed = hash(r.seed, nr, 523);
    let style = list[(nr + Math.floor(hash(r.seed, 0, 524) * 2)) % list.length]; if (style === 'neon' && R < 120) style = 'midtown'; const L: LandmarkSpec[] = nr === 0 ? [{ id: 'square', name: 'Market Square', ground: 'marketplace' }, { id: 'home', name: 'Your place', kind: style === 'village' || style === 'oldtown' ? 'cottage' : 'house', at: 'se', sign: false }, { id: 'inn', name: 'The Traveller’s Rest', kind: 'inn', at: [20, 0] }] : [];
    const name = townName(tongue_, seed, f.names); if (nr) { const q = new Rng(hash(r.seed, nr, 525)), b = q.f(); if (R > 95) L.push(b < 0.4 ? { id: id + '.park', name: name + ' Park', ground: 'park', at: q.pick(['nw', 'se', 'ne', 'sw'] as const) } : { id: id + '.square', name: name + ' Square', ground: b < 0.7 ? 'square' : 'marketplace' }); L.push({ id: id + '.church', name: name + ' Chapel', kind: 'church', at: 'n' }); }
    return { id, name, style, x, y, r: R, landmarks: L };
  } return null;
}
interface Want { ground: string; /** half the longer side */ half: number; name(seed: number): string; score(f: Field, k: number, x: number, y: number): number }
const fit = (f: Field, k: number, half: number) => f.g.sea[k] < -(half + 14) && f.near[k] > half + 12 && f.busy[k] > half + 18;
const pull = (d: number, want: number, w: number) => 1 - Math.min(1, Math.abs(d - want) / w);
export const FARM = (names: Set<string>): Want => ({ ground: 'farm', half: 38, name: (s) => farmName(s, names), score: (f, k) => (f.looks[k] === 'farmland' ? 1 : 0) * (0.3 + pull(f.busy[k], 85, 170) + hash(k, 5, f.r.seed) * 0.5) });
/** What stands alone in the country, in the order it is tried. */
export const MARKS: { id: string; want: Want }[] = [
  { id: 'lighthouse', want: { ground: 'lighthouse', half: 14, name: () => 'The Lighthouse', score: (f, k) => { const s = -f.g.sea[k], n = f.g.n, i = k % n, j = (k / n) | 0; if (s > 56 || !/beach|shingle/.test(f.looks[k])) return 0; let w = 0, all = 0; for (let b = -8; b < 9; b += 2) for (let a = -8; a < 9; a += 2) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= n) continue; all++; if (f.g.water[v * n + u] === 1) w++; } return (w / Math.max(1, all)) * 3 - 0.7; } } },
  { id: 'stones', want: { ground: 'stones', half: 15, name: () => 'The Standing Stones', score: (f, k) => (/crag/.test(f.looks[k]) ? 0.75 : 1) * (0.2 + height(f.g, k) * 1.6 - Math.min(1, rough(f.g, k, 1) / 40) + hash(k, 6, f.r.seed) * 0.3) } },
  { id: 'ruin', want: { ground: 'ruin', half: 17, name: () => 'The Old Abbey', score: (f, k) => (/woods|jungle|pines|green|snow|scrub/.test(f.looks[k]) ? 0.6 : 0) * (0.5 + pull(f.busy[k], 160, 260) + hash(k, 7, f.r.seed) * 0.6) } },
  { id: 'oasis', want: { ground: 'pool', half: 19, name: () => 'The Oasis', score: (f, k) => (f.looks[k] === 'desert' ? 1 : 0) * (0.4 + pull(f.busy[k], 200, 300) + hash(k, 8, f.r.seed) * 0.5) } },
  { id: 'camp', want: { ground: 'camp', half: 19, name: () => 'The Lookout Camp', score: (f, k) => (/crag|pines|snow|desert|meadow|jungle/.test(f.looks[k]) ? 0.8 : 0.3) * (0.4 + pull(f.busy[k], 140, 220) + hash(k, 9, f.r.seed) * 0.6) } },
];
export function nextPlace(f: Field, id: string, w: Want, seed: number, closed: Uint8Array): (PlaceSpec & { half: number }) | null {
  const n = f.g.n, k = best(f, w.half + 40, 1, (k, x, y) => (closed[k] || !fit(f, k, w.half) ? 0 : w.score(f, k, x, y) * (w.ground === 'farm' ? 1 : lonely(f, x, y)))); if (k < 0) return null; return { id, name: w.name(seed), x: Math.round(((k % n) + 0.5) * STEP), y: Math.round((((k / n) | 0) + 0.5) * STEP), ground: w.ground, half: w.half };
}
/** 1 far from everything else, less beside it */
function lonely(f: Field, x: number, y: number) { let d = 1e9; for (const p of f.stood) { const a = p.x - x, b = p.y - y; d = Math.min(d, a * a + b * b); } return 0.25 + 0.75 * Math.min(1, Math.sqrt(d) / Math.min(620, f.g.n * STEP * 0.3)); }
/** Mouths of caves, in rocky or high ground. */
export function nextCave(f: Field, nr: number, closed: Uint8Array): CaveSpot | null {
  const n = f.g.n, k = best(f, 70, 1, (k, x, y) => (closed[k] || !fit(f, k, 26) ? 0 : lonely(f, x, y) * (/crag/.test(f.looks[k]) ? 1.4 : 0.25) * (0.2 + height(f.g, k) + pull(f.busy[k], 110, 200) + hash(k, nr, f.r.seed + 531) * 0.6))); if (k < 0) return null;
  return { id: 'cave' + (nr + 1), name: ['The Glowing Hollow', 'Drip Cave', 'The Bear’s Den', 'Echo Cavern', 'The Low Dark', 'Lantern Cave'][nr % 6] + (nr > 5 ? ' ' + (nr + 1) : ''), x: Math.round(((k % n) + 0.5) * STEP), y: Math.round((((k / n) | 0) + 0.5) * STEP), seed: Math.floor(hash(f.r.seed, nr, 532) * 1e6) };
}
export type { Plot }; void noise;
