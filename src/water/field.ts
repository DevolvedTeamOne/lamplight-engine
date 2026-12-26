// All the water around the player, one entry per tile: how high it stands, how deep it is, where it runs.
// modules that move water hand in their own (g.waters). Without one, this file works it out from the water tiles of the map.
import { T } from '../tex';
import { clamp } from '../util';
import { kindOf } from './looks';

export interface WaterField {
  /** the north west tile in the world, and how many tiles it is wide and high */ x0: number; y0: number; n: number;
  /** goes up with every change, and only then */ version: number;
  /** per tile: height of the surface above the floor, depth, and how fast it runs to x and y, in metres and metres a second. Dry tiles have a depth of 0 or less; right beside water they carry the height of its surface */ field: Float32Array;
  /** per tile, 0 to 255: mud in it, kind (looks.ts, 0 dry), how wet the floor is where no water stands, foam */ tint: Uint8Array;
}
/** metres of water when nobody says otherwise, from the metres to the bank */
export const depthAt = (shore: number) => Math.min(4, 0.3 + shore * 0.42);
/** a dry tile beside water lies this far above the surface, so that the waterline runs between the two */ const BANK = 0.5;

/** What the still water of the map looks like as a field. One is kept, and filled anew when the window moves or a tile changes. */
export class StillWater implements WaterField {
  x0 = 0; y0 = 0; version = 0; field: Float32Array; tint: Uint8Array; any = false; private sig = '';
  constructor(public n = 160) { this.field = new Float32Array(n * n * 4); this.tint = new Uint8Array(n * n * 4); }
  /** w is the World. look names the kind of water at a place, depth its depth, flow where it runs */
  update(w: any, look?: (x: number, y: number) => string | undefined, depth?: (x: number, y: number) => number, flow?: (x: number, y: number) => number[] | null | undefined): this {
    const sig = [w.wx, w.wy, w.version, w.cur, w.queue?.length ? 1 : 0].join(); if (sig === this.sig) return this; this.sig = sig; this.version++; this.x0 = w.wx; this.y0 = w.wy; this.any = false;
    const { n, field: F, tint: K } = this; F.fill(0); K.fill(0); const lv = w.cur, names = new Map<string, number>();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const X = this.x0 + i, Y = this.y0 + j, k = w.idx(X, Y), o = (j * n + i) * 4; if (k < 0 || w.mat[k] !== T.water) { F[o + 1] = -BANK; continue; } this.any = true;
      const x = X + 0.5, y = Y + 0.5, at = look?.(x, y) || (lv < 0 ? 'cellar' : lv > 0 || w.fl[k] & 1 ? 'pool' : 'lake'); let id = names.get(at); if (id === undefined) names.set(at, (id = kindOf(at)));
      const flat = lv !== 0 || (w.fl[k] & 1) !== 0; F[o] = flat ? 0.14 : 0; F[o + 1] = flat ? 0.14 : Math.max(0.05, depth ? depth(x, y) : depthAt(w.shore(x, y))); K[o + 1] = id; const v = flow?.(x, y); if (v) { F[o + 2] = v[0]; F[o + 3] = v[1]; }
    }
    spread(this); return this;
  }
}
/** Gives dry tiles beside water the height of its surface and its kind. */
export function spread(q: WaterField) {
  const { n, field: F, tint: K } = q; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; if (F[o + 1] > 0) continue; let h = -99, id = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= n || y >= n) continue; const p = (y * n + x) * 4; if (F[p + 1] > 0 && F[p] > h) { h = F[p]; id = K[p + 1]; } } if (id) { F[o] = h; K[o + 1] = id; } }
}
/** the field at a place between tiles: surface, depth, flow */
export function sample(q: WaterField, x: number, y: number): [number, number, number, number] {
  const u = clamp(x - q.x0 - 0.5, 0, q.n - 1.001), v = clamp(y - q.y0 - 0.5, 0, q.n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, F = q.field, at = (k: number) => { const o = (j * q.n + i) * 4 + k, r = o + q.n * 4; return (F[o] * (1 - a) + F[o + 4] * a) * (1 - b) + (F[r] * (1 - a) + F[r + 4] * a) * b; }; return [at(0), at(1), at(2), at(3)];
}
