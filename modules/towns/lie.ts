// The lie of the land: where the sea is, what kind of country lies where and how high it is, for a whole map in three small grids. A map without one is a single country, as before.
// Written by modules/worldgen, kept in MapDoc.lie as plain text, read by genCell, by Ways and by the map screen. Nobody walks uphill: height decides rivers and climes and shades the map.
import { hash, noise } from '../../src/util';
import { LANDS } from './styles';
import type { LandLook, LieDoc, MapDoc } from './types';

/** the farthest a grid of the sea knows, in metres */
export const FAR = 127;
/** bytes as runs of [count, value], as text */
export function pack(a: ArrayLike<number>): string { let s = ''; for (let i = 0; i < a.length;) { let n = 1; while (n < 255 && i + n < a.length && a[i + n] === a[i]) n++; s += String.fromCharCode(n, a[i]); i += n; } return btoa(s); }
export function unpack(t: string, size: number): Uint8Array { const s = atob(t), o = new Uint8Array(size); let k = 0; for (let i = 0; i + 1 < s.length; i += 2) { const n = s.charCodeAt(i), v = s.charCodeAt(i + 1); for (let j = 0; j < n && k < size; j++) o[k++] = v; } return o; }

export class Lie {
  readonly n: number; readonly step: number; readonly looks: LandLook[]; readonly names: string[]; private c: Uint8Array; private s: Uint8Array; private h: Uint8Array;
  constructor(d: LieDoc) { const q = d.n * d.n; this.n = d.n; this.step = d.step; this.names = d.looks.map((l) => (typeof l === 'string' ? l : l.name || 'land')); this.looks = d.looks.map((l) => (typeof l === 'string' ? LANDS[l] || LANDS.green : l)); this.c = unpack(d.clime, q); this.s = unpack(d.sea, q); this.h = unpack(d.high, q); }
  private at(a: Uint8Array, x: number, y: number) { const n = this.n, u = Math.max(0, Math.min(n - 1.001, x / this.step - 0.5)), v = Math.max(0, Math.min(n - 1.001, y / this.step - 0.5)), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * n + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + n] * (1 - p) + a[k + n + 1] * p) * q; }
  /** metres to the shore without the ragged edge: above 0 in the sea and in lakes. At most FAR either way */
  shore(x: number, y: number) { return this.at(this.s, x, y) - 128; }
  /** how deep inside the sea or a lake a point is, in metres, as Ways.depth means it; 0 or less is dry */
  depth(x: number, y: number) { const d = this.at(this.s, x, y) - 128; return d > 8 || d < -8 ? d : d + (noise(x / 9, y / 9, 71) - 0.5) * 5 + (noise(x / 2.7, y / 2.7, 72) - 0.5) * 1.6; }
  /** how high the country lies, from 0 at the shore to 1 */
  high(x: number, y: number) { return this.at(this.h, x, y) / 255; }
  /** which look a tile has, as an index. The border between two countries is ragged by some ten metres, in clusters */
  which(x: number, y: number) { const n = this.n, X = Math.floor(x), Y = Math.floor(y), u = x + (noise(X / 11, Y / 11, 73) - 0.5) * 26 + (hash(X >> 1, Y >> 1, 74) - 0.5) * 9, v = y + (noise(X / 11, Y / 11, 75) - 0.5) * 26 + (hash(X >> 1, Y >> 1, 76) - 0.5) * 9, i = Math.max(0, Math.min(n - 1, Math.floor(u / this.step))), j = Math.max(0, Math.min(n - 1, Math.floor(v / this.step))); return this.c[j * n + i]; }
  look(x: number, y: number) { return this.looks[this.which(x, y)]; }
  name(x: number, y: number) { return this.names[this.which(x, y)]; }
  /** the one look of a whole box, or -1 when there are several */
  only(x: number, y: number, w: number) { const n = this.n, a = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v / this.step))), i0 = a(x - 18), i1 = a(x + w + 18), j0 = a(y - 18), j1 = a(y + w + 18), k = this.c[j0 * n + i0]; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.c[j * n + i] !== k) return -1; return k; }
  /** which() for every tile of a box of w x w. Most of a border cell lies away from the border, so squares of 8 m with one look are filled in one go */
  each(X: number, Y: number, w: number, out: Uint8Array) { for (let J = 0; J < w; J += 8) for (let I = 0; I < w; I += 8) { const k = this.only(X + I, Y + J, 8), e = Math.min(w, I + 8), f = Math.min(w, J + 8); for (let j = J; j < f; j++) for (let i = I; i < e; i++) out[j * w + i] = k < 0 ? this.which(X + i + 0.5, Y + j + 0.5) : k; } }
  /** is there any sea or lake, or a bank of one, in a box */
  near(x: number, y: number, w: number) { const n = this.n, a = (v: number) => Math.max(0, Math.min(n - 1, Math.floor(v / this.step - 0.5))), i1 = Math.min(n - 1, a(x + w) + 1), j1 = Math.min(n - 1, a(y + w) + 1); for (let j = a(y); j <= j1; j++) for (let i = a(x); i <= i1; i++) if (this.s[j * n + i] > 122) return true; return false; }
}
const made = new WeakMap<LieDoc, Lie>();
/** The lie of a map, or null for a map that is one country. Unpacked once, so an editor can ask after every change. */
export function lieOf(doc: Pick<MapDoc, 'lie'>): Lie | null { const d = doc.lie; if (!d) return null; let l = made.get(d); if (!l) made.set(d, (l = new Lie(d))); return l; }
/** For `look` of modules/water: what kind of water is where on a map */
export function waterLook(doc: MapDoc): (x: number, y: number) => 'sea' | 'lake' | 'swamp' | 'river' { const l = lieOf(doc); return (x, y) => { if (!l || l.shore(x, y) < -3) return 'river'; const k = l.name(x, y); return k === 'beach' || k === 'shingle' ? 'sea' : k === 'marsh' ? 'swamp' : 'lake'; }; }
/** For `flow.rivers` of modules/water: the rivers of a map with their current. Points run downstream on maps from modules/worldgen */
export const currents = (doc: MapDoc) => doc.water.filter((w) => !w.rx && !w.straight).map((w) => ({ pts: w.pts, w: w.w, speed: Math.round((0.5 + Math.min(1, w.w / 24) * 0.6) * 100) / 100 }));
