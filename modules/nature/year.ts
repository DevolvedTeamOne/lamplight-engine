// The year in numbers: what leaves, grass and flowers look like on any day. No engine state, so test.ts runs it under node.
import { clamp, col, hash, lerp } from '../../src/util';
/** 0 before a, 1 after b, smooth in between */
export const ramp = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const wrap = (s: number) => ((s % 1) + 1) % 1;
export interface Dress { /** leaves on the tree, 0 to 1 */ leaf: number; /** how young and light they are */ fresh: number; /** how far they have turned */ turn: number; /** flowers on the branches */ bloom: number }
/** no seasons: everything stands as it always did */ export const STILL: Dress = { leaf: 1, fresh: 0, turn: 0, bloom: 0 };
/** What a tree that drops its leaves wears. j from -.5 to .5 makes some earlier than others. */
export function dress(s: number | null, j = 0): Dress {
  if (s === null) return STILL; const q = wrap(s + j * 0.06);
  return { leaf: q < 0.5 ? ramp(0.17, 0.3, q) : 1 - ramp(0.76, 0.9, q), fresh: q < 0.5 ? ramp(0.02, 0.12, q) * (1 - ramp(0.26, 0.42, q)) : 0, turn: ramp(0.63, 0.76, q) * (1 - ramp(0.92, 0.98, q)), bloom: ramp(0.17, 0.21, q) * (1 - ramp(0.27, 0.31, q)) };
}
type Key = [at: number, v: number[]];
/** a value that runs around the year */
function around(keys: Key[], s: number) { const q = wrap(s); let i = keys.findIndex((k) => k[0] > q); if (i < 0) i = keys.length; const a = keys[(i + keys.length - 1) % keys.length], b = keys[i % keys.length]; const from = a[0] > q ? a[0] - 1 : a[0], to = b[0] <= from ? b[0] + 1 : b[0], k = clamp((q - from) / (to - from || 1)); return a[1].map((v, n) => lerp(v, b[1][n], k * k * (3 - 2 * k))); }
const C = (h: string) => col(h);
// what the grass turns to: a colour, how much of it, and the height
const GRASS: Key[] = [[0, [...C('#7f7650'), 0.8, 0.6]], [0.17, [...C('#79744a'), 0.75, 0.6]], [0.28, [...C('#5f9a38'), 0.7, 0.85]], [0.48, [...C('#5a8a3a'), 0.25, 1.1]], [0.62, [...C('#8f9246'), 0.45, 1.1]], [0.78, [...C('#96803f'), 0.75, 0.9]], [0.92, [...C('#80734c'), 0.8, 0.65]]];
const hex2 = (v: number) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
/** the colour grass moves towards on a day, and how far it goes there */
export function grassTint(s: number): [string, number] { const g = around(GRASS, s); return ['#' + hex2(g[0]) + hex2(g[1]) + hex2(g[2]), g[3]]; }
export const grassHeight = (s: number | null) => (s === null ? 1 : around(GRASS, s)[4]);
const LITTER: Key[] = [[0, [2.2]], [0.2, [1.4]], [0.35, [0.5]], [0.62, [0.5]], [0.74, [1.6]], [0.88, [4]]];
/** how many leaves lie about, against what the game says */
export const litterAt = (s: number | null) => (s === null ? 1 : around(LITTER, s)[0]);
/** how dry things are: 0 nothing burns, 1 high summer */
export const dryness = (s: number | null) => (s === null ? 0.45 : around([[0, [0.12]], [0.3, [0.3]], [0.52, [1]], [0.68, [0.8]], [0.92, [0.2]]], s)[0]);
/** what flowers when, in patches: colour, from, to, height */
export const FLOWERS: [string, number, number, number][] = [['#efeaf6', 0.15, 0.27, 0.13], ['#8d63cc', 0.17, 0.3, 0.13], ['#f2ca34', 0.24, 0.5, 0.18], ['#f4f0e2', 0.34, 0.68, 0.26], ['#dc4530', 0.38, 0.6, 0.34], ['#5272dc', 0.42, 0.68, 0.32], ['#e07fae', 0.45, 0.72, 0.36], ['#a565c4', 0.62, 0.84, 0.32], ['#e8b62c', 0.6, 0.82, 0.42]];
/** the flower that grows on this tile today, if one does. Eight by eight metres share two kinds */
export function flowerAt(x: number, y: number, s: number, much = 1): { col: string; tall: number } | null {
  const px = x >> 3, py = y >> 3, field = hash(px, py, 311); if (hash(x, y, 312) > (field > 0.62 ? 0.42 : field > 0.3 ? 0.07 : 0.012) * much) return null;
  const f = FLOWERS[(hash(px, py, 313 + (hash(x, y, 314) > 0.7 ? 1 : 0)) * FLOWERS.length) | 0], late = hash(x, y, 315) * 0.04; return s > f[1] + late && s < f[2] - late ? { col: f[0], tall: f[3] } : null;
}
export const mushroomTime = (s: number) => s > 0.64 && s < 0.9;
