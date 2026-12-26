// What the painters of a look share: dithering, drawn signs, and pictures that are painted once and kept. Everything is whole pixels.
import { mk } from '../pix';
import { hash } from '../util';
export type G2 = CanvasRenderingContext2D;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export const dot = (g: G2, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
/** Fills a box with single pixels, more of them where `f` is nearer to 1. x and y in f count from the corner of the box. */
export function dither(g: G2, x: number, y: number, w: number, h: number, c: string, f: (x: number, y: number) => number) { g.fillStyle = c; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (f(i, j) * 16 > BAYER[(j & 3) * 4 + (i & 3)] + .5) g.fillRect(x + i, y + j, 1, 1); }
/** a small drawing: rows with a bar between them, a letter for each colour, a dot for nothing */
export function sign(g: G2, rows: string, x: number, y: number, c: Record<string, string> | string, flipX = false, flipY = false) { const R = rows.split('|'); R.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const k = r[i]; if (k === '.') continue; const q = typeof c === 'string' ? c : c[k]; if (!q) continue; g.fillStyle = q; g.fillRect((x | 0) + (flipX ? r.length - 1 - i : i), (y | 0) + (flipY ? R.length - 1 - j : j), 1, 1); } }); }
const kept = new Map<string, HTMLCanvasElement>();
/** a picture that is painted the first time and then only copied */
export function keep(k: string, w: number, h: number, paint: (q: G2) => void) { k += w + 'x' + h; let c = kept.get(k); if (c) return c; c = mk(w, h); paint(c.getContext('2d')!); if (kept.size > 60) kept.clear(); kept.set(k, c); return c; }
/** the way in from the corner on row n of a round corner */ export const round = (n: number, r: number) => (n >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - n - .5) ** 2)));
/** a filled box with round corners */
export function pill(g: G2, x: number, y: number, w: number, h: number, r: number, c: string) { g.fillStyle = c; x |= 0; y |= 0; w |= 0; h |= 0; r = Math.min(r, h >> 1, w >> 1); for (let j = 0; j < h; j++) { const i = round(Math.min(j, h - 1 - j), r); g.fillRect(x + i, y + j, w - i * 2, 1); } }
/** the edge of a box with cut corners: a at the top left and bottom right, b at the other two */
export function chamfer(g: G2, x: number, y: number, w: number, h: number, a: number, b: number, c1: string, c2 = c1) {
  dot(g, x + a, y, w - a - b, 1, c1); dot(g, x, y + a, 1, h - a - b, c1); dot(g, x + b, y + h - 1, w - a - b, 1, c2); dot(g, x + w - 1, y + b, 1, h - a - b, c2);
  for (let i = 0; i <= a; i++) { dot(g, x + a - i, y + i, 1, 1, c1); dot(g, x + w - 1 - a + i, y + h - 1 - i, 1, 1, c2); } for (let i = 0; i <= b; i++) { dot(g, x + w - 1 - b + i, y + i, 1, 1, c1); dot(g, x + b - i, y + h - 1 - i, 1, 1, c2); }
}
/** takes the corners away that chamfer() goes around */
export function cutCorners(g: G2, w: number, h: number, a: number, b: number) { for (let i = 0; i < a; i++) { g.clearRect(0, i, a - i, 1); g.clearRect(w - a + i, h - 1 - i, a - i, 1); } for (let i = 0; i < b; i++) { g.clearRect(w - b + i, i, b - i, 1); g.clearRect(0, h - 1 - i, b - i, 1); } }
/** scattered marks, the same every time */ export function specks(g: G2, w: number, h: number, every: number, seed: number, cs: string[], long = 3) { const n = (w * h) / every; for (let i = 0; i < n; i++) dot(g, hash(i, 1, seed) * w, hash(i, 2, seed) * h, 1 + hash(i, 4, seed) * long, 1, cs[(hash(i, 3, seed) * cs.length) | 0]); }
/** a colour between two, k from 0 to 1 */ export const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
/** the set of menu sounds that modules/sound has under this name */ export const menuSounds = (set: string) => Object.fromEntries(['move', 'ok', 'back', 'open', 'lift', 'drop'].map((k) => ['ui.' + k, { play: `ui.${set}.${k}` }]));
