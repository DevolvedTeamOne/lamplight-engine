// What is left when the fire is over: a bed of coals that cools from orange to black, and a column of smoke that leans with the wind.
import { R, TAU, clamp, hash, hyp } from '../../src/util';
export interface Bed { x: number; y: number; lv: number; r: number; fuel: string; /** seconds left, and at the start */ t: number; T: number; next?: number; ind?: boolean }
/** as it is saved: x, y, level, size, fuel, seconds left */ export type Kept = [number, number, number, number, string, number];
export const BEDS = [4, 6, 8, 12], MOST = 12, /** seconds one of its puffs lasts */ LIFE = 9;
export class Embers {
  list: Bed[] = [];
  /** a place that goes on smoking. Two in the same spot are one */
  add(x: number, y: number, lv: number, r: number, fuel: string, secs: number, most = MOST) {
    if (!(secs > 1) || !isFinite(x + y)) return; for (const b of this.list) if (b.lv === lv && hyp(b.x - x, b.y - y) < Math.max(b.r, r) * .8) { b.t = Math.max(b.t, secs); b.T = Math.max(b.T, b.t); b.r = Math.max(b.r, r); return; }
    this.list.push({ x, y, lv, r, fuel, t: secs, T: secs }); while (this.list.length > most) { let k = 0; this.list.forEach((b, i) => { if (b.t < this.list[k].t) k = i; }); this.list.splice(k, 1); }
  }
  /** rain puts them out three times as fast, and water that stands over them within seconds */
  update(dt: number, rain: number, under?: (b: Bed) => boolean) { let n = 0; for (const b of this.list) { b.t -= dt * (under?.(b) ? 25 : b.ind ? 1 : 1 + 2 * clamp(rain * 1.5)); if (b.t > 0) this.list[n++] = b; } this.list.length = n; }
  /** the smoke of the beds at most `far` metres along the streets from x, y: n slow, large puffs at a time, thinner as the bed cools */
  smoke(dt: number, lv: number, x: number, y: number, far: number, n: number, go: (b: Bed, k: number) => void) { for (const b of this.list) { if (b.lv !== lv || Math.abs(b.x - x) + Math.abs(b.y - y) > far) continue; if ((b.next = (b.next ?? 0) - dt) > 0) continue; const k = b.t / b.T; b.next = R.r(.8, 1.2) * LIFE / (n * (.45 + .55 * k)); go(b, k); } }
  save(): Kept[] { return this.list.slice(-MOST).map((b) => [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, b.lv, Math.round(b.r * 10) / 10, b.fuel, Math.round(b.t)]); }
  load(s: any) { this.list = []; if (Array.isArray(s)) for (const q of s.slice(-MOST)) { if (!Array.isArray(q) || ![0, 1, 2, 3, 5].every((i) => Number.isFinite(q[i]))) continue; const t = clamp(q[5], 0, 120); if (t > 1) this.list.push({ x: q[0], y: q[1], lv: q[2], r: clamp(q[3], .3, 8), fuel: typeof q[4] === 'string' ? q[4] : 'plain', t, T: Math.max(t, 45) }); } }
  /** the coals: small squares on the ground, each with its own moment to go black */
  coals(b: Bed, t: number, hot: number[], mid: number[], edge: number[], put: (x: number, y: number, s: number, c: number[], em: number) => void, most = 40) {
    const k = b.t / b.T, s0 = (b.x * 91 + b.y * 57) | 0, n = Math.min(most, Math.round(10 + b.r * 9)); for (let i = 0; i < n; i++) {
      const h = hash(s0, i, 1), a = i * 2.4 + h * .8, q = Math.sqrt((i + .5) / n) * Math.min(b.r * .62, 2.6), left = clamp((k - (q / (b.r * .62 + .01)) * .3 - h * .45) * 1.9), w = .035 + .055 * hash(s0, i, 2); const breath = .72 + .28 * Math.sin(t * (1.3 + h * 2.2) + i * 1.7) * Math.sin(t * .7 + h * TAU), g = left * breath;
      const c = g > .62 ? mid.map((v, j) => v * .6 + hot[j] * .4) : g > .34 ? mid : g > .1 ? edge : [.075, .062, .066]; put(b.x + Math.cos(a) * q, b.y + Math.sin(a) * q, w, c.map((v) => Math.min(1, v)), g > .1 ? .35 + .65 * g : 0);
    }
  }
}
