// What has happened to the plants of this game: felled, burnt, picked, sown. Everything counts from the day it happened, so nothing has to run while nobody is there.
import { clamp, hash } from '../../src/util';
import { KINDS } from './kinds';
import type { Kind, Rec, Sown } from './types';

const CH = 32, r2 = (v: number) => Math.round(v * 100) / 100, /** tiles that are remembered as burnt */ MOST = 24000;
export const keyOf = (x: number, y: number) => Math.round(x * 4) + '_' + Math.round(y * 4);
/** a plant's own number, 0 to 1, for everything that differs from one to the next */ export const own = (x: number, y: number) => hash((x * 7) | 0, (y * 7) | 0, 3);
export class Grove {
  kinds: Record<string, Kind> = { ...KINDS }; recs = new Map<string, Rec>(); sown = new Map<string, Sown>(); picked = new Map<string, number>(); burnt = new Map<string, Map<number, number>>(); private ash = 0;
  /** days from burnt or felled to whole again; 0 never */ regrow = 10;
  kind(k: string): Kind | undefined { return this.kinds[k]; }
  isTree(k: string) { return this.kinds[k]?.shape === 'tree'; }

  // ---------- trees
  /** how much of a new tree stands where the old one was, 0 to 1. A shoot shows after a quarter of the time */
  back(r: Rec, now: number) { if (!this.regrow || r.st === 'down') return 0; const q = (now - r.d) / this.regrow; return q < 0.25 ? 0 : clamp(0.12 + ((q - 0.25) / 0.75) * 0.88); }
  /** Lets time do its work. True when something has changed that has to be laid out again. */
  age(now: number, s: number | null) {
    let any = false; for (const [k, r] of this.recs) { if (r.st === 'down' && this.regrow && now - r.d > this.regrow * 1.2) { r.st = 'stump'; r.d = now; any = true; } else if (this.back(r, now) >= 1) { this.recs.delete(k); any = true; } }
    for (const [k, d] of this.picked) if (now - d > 40) this.picked.delete(k);
    for (const [k, m] of this.burnt) { if (!this.regrow) break; for (const [i, d] of m) if (now - d > this.regrow * 0.6) { m.delete(i); this.ash--; any = true; } if (!m.size) this.burnt.delete(k); }
    if (s !== null && (s > 0.95 || s < 0.1)) for (const [k, q] of this.sown) if (!this.isTree(q.k) && this.kinds[q.k]?.shape !== 'bush') { this.sown.delete(k); any = true; } return any; // winter takes the fields
  }
  // ---------- fruit and crops
  size(q: Sown, now: number) { return clamp(0.08 + ((now - q.d) / (this.kinds[q.k]?.grows ?? 6)) * 0.92, 0.08); }
  ripe(k: string, x: number, y: number, now: number, s: number | null) {
    const f = this.kinds[k]?.fruit; if (!f) return false; const q = this.sown.get(keyOf(x, y)); if (q) return this.size(q, now) >= 1; if (s !== null && (s < f.from || s > f.to)) return false; const p = this.picked.get(keyOf(x, y)); return p === undefined || now - p > (f.again ?? 30);
  }
  // ---------- burnt ground
  burn(x: number, y: number, now: number) { x = Math.floor(x); y = Math.floor(y); const k = Math.floor(x / CH) + ',' + Math.floor(y / CH), i = (((y % CH) + CH) % CH) * CH + (((x % CH) + CH) % CH); let m = this.burnt.get(k); if (!m) this.burnt.set(k, (m = new Map())); if (!m.has(i)) this.ash++; m.set(i, r2(now)); if (this.ash > MOST) { const [k0, m0] = this.burnt.entries().next().value!; if (k0 !== k) { this.burnt.delete(k0); this.ash -= m0.size; } } }
  /** null where nothing burnt, else how far the grass has come back, 0 to 1 */
  green(x: number, y: number, now: number): number | null { if (!this.burnt.size) return null; const d = this.burnt.get(Math.floor(x / CH) + ',' + Math.floor(y / CH))?.get((((y % CH) + CH) % CH) * CH + (((x % CH) + CH) % CH)); return d === undefined ? null : this.regrow ? clamp((now - d) / (this.regrow * 0.6)) : 0; }

  save() { return { trees: [...this.recs.values()].map((r) => ({ ...r, x: r2(r.x), y: r2(r.y), s: r2(r.s), d: r2(r.d), ...(r.a !== undefined ? { a: r2(r.a), t: r2(r.t || 0) } : {}) })), sown: [...this.sown.values()], picked: Object.fromEntries([...this.picked].map(([k, d]) => [k, r2(d)])), burnt: Object.fromEntries([...this.burnt].map(([k, m]) => [k, pack(m)])) }; }
  load(d: any) { this.recs.clear(); this.sown.clear(); this.picked.clear(); this.burnt.clear(); this.ash = 0; for (const r of d?.trees || []) this.recs.set(keyOf(r.x, r.y), r); for (const q of d?.sown || []) this.sown.set(keyOf(q.x, q.y), q); for (const k in d?.picked) this.picked.set(k, d.picked[k]); for (const k in d?.burnt) { const m = unpack(d.burnt[k]); this.ash += m.size; this.burnt.set(k, m); } }
}
/** burnt tiles of a chunk as runs: day, then start and length, start and length... Fires burn in blots, so this is short */
export function pack(m: Map<number, number>) { const by = new Map<number, number[]>(); for (const [i, d] of m) { const q = Math.round(d * 4) / 4; if (!by.has(q)) by.set(q, []); by.get(q)!.push(i); } return [...by].map(([d, L]) => { L.sort((a, b) => a - b); const o = [d]; let from = L[0], n = 1; for (let i = 1; i <= L.length; i++) { if (L[i] === from + n) n++; else { o.push(from, n); from = L[i]; n = 1; } } return o; }); }
export function unpack(L: number[][]) { const m = new Map<number, number>(); for (const o of L || []) for (let i = 1; i < o.length; i += 2) for (let n = 0; n < o[i + 1]; n++) m.set(o[i] + n, o[0]); return m; }
