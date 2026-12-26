// Fire in the green: grass that chars and carries the flames on, trees that catch. The flames themselves are the engine's (g.fx.fire), this only says where the next one goes.
import type { Game } from '../../src/api';
import { T } from '../../src/tex';
import { R, TAU, clamp, hyp } from '../../src/util';
import { keyOf, type Grove } from './grove';
import type { Rec } from './types';

/** fires of ours at one time */ const MOST = 10;
interface Flame { x: number; y: number; end: number }
export class Burn {
  heat = new Map<string, { t: any; h: number; end: number }>(); own: Flame[] = []; private tick = 0; /** metres it may still go before it has burnt out; every new fire from outside gives it some */ budget = 0; private known = new WeakSet<any>();
  clear() { this.heat.clear(); this.own = []; this.budget = 0; this.known = new WeakSet(); }
  update(g: Game, dt: number, o: { grove: Grove; now: number; dry: number; /** changed ground */ mark(x: number, y: number): void; tree(t: any, r: Rec): void; fell(t: any): void; leafy(t: any): boolean }) {
    if ((this.tick -= dt) > 0) return; const step = 0.4; this.tick = step; const w = g.world as any, W = g.weather, G = o.grove, wet = clamp(Math.max(W.wet * 1.2, W.rain * 2, (W.cover || 0) * 3)), dry = o.dry * (1 - wet); if (w.level) return;
    this.own = this.own.filter((f) => f.end > g.t); const fires = (g.fx as any).fires as any[]; if (!fires.length && !this.heat.size) { this.budget = 0; return; }
    for (const f of fires) {
      if (w.indoor(f.x, f.y) || f.ind) continue; if (!this.known.has(f)) { this.known.add(f); if (!f.wild) this.budget = Math.min(60, this.budget + 14 * dry * Math.min(2, f.r)); }
      for (let n = 0; n < 5; n++) { const a = R.r(0, TAU), d = Math.sqrt(R.f()) * f.r * 0.95, x = Math.floor(f.x + Math.cos(a) * d), y = Math.floor(f.y + Math.sin(a) * d), k = w.idx(x, y), m = k < 0 ? -1 : w.mat[k]; if (k < 0 || w.fl[k] & 1 || (m !== T.grass && m !== T.moss && m !== T.leaflitter) || G.green(x, y, o.now) === 0 || wet > 0.8) continue; G.burn(x, y, o.now); w.mat[k] = T.char; o.mark(x, y); }
      for (const t of w.trees) { if (t.lies || t.st === 'stump' || Math.abs(t.x - f.x) > f.r + 0.8 || Math.abs(t.y - f.y) > f.r + 0.8 || t.rec?.st === 'char') continue; const kd = G.kind(t.k); if (!kd || hyp(t.x - f.x, t.y - f.y) > f.r + 0.6) continue; const K = keyOf(t.x, t.y), q = this.heat.get(K) || { t, h: 0, end: 0 }; q.t = t; if (!q.end) { q.h += step * (kd.shape === 'tree' ? (kd.green ? 0.22 : 0.13) : 0.5) * (1 - wet * 0.8) * (0.5 + o.dry); if (q.h > 1) { q.end = g.t + (kd.shape === 'tree' ? 16 + 8 * (t.s || 1) : 4); if (kd.shape === 'tree') { g.fx.fire(t.x, t.y, 1.1, 18, 0.7, 'world').wild = true; g.sound.play('fire.ignite', { x: t.x, y: t.y }); this.budget += 5 * dry; } } this.heat.set(K, q); } }
      if (dry > 0.12 && this.budget > 0 && this.own.length < MOST && f.r > 0.6 && R.ch(step * 0.35 * dry)) { const wind = W.wind || 0, A = (g as any).atmos?.w, v = A?.windX || A?.windY ? Math.atan2(A.windY, A.windX) : 0.6, a = wind > 0.6 && R.ch(clamp(wind * 0.35, 0, 0.85)) ? v + R.r(-0.6, 0.6) : R.r(0, TAU), d = f.r * 0.8 + R.r(0.5, 1.1 + Math.min(2.5, wind * 0.4)), x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d, m = w.material(x, y); if ((m === T.grass || m === T.moss || m === T.leaflitter) && !w.indoor(x, y) && !w.blocked(x, y, 0.1)) { const secs = R.r(5, 9), n = g.fx.fire(x, y, R.r(0.8, 1.35), secs, 0.8, 'world'); if (n) { n.wild = true; this.known.add(n); } this.own.push({ x, y, end: g.t + secs }); this.budget -= 1; } }
    }
    for (const [K, q] of this.heat) { if (!q.end) { q.h -= step * 0.03; if (q.h <= 0) this.heat.delete(K); continue; } const t = q.t, tree = G.isTree(t.k); if (tree && R.ch(0.7)) g.fx.burst('ember', t.x, t.y, 2.5 * (t.s || 1), 4, { sp: 1.2, up: 2 }); if (W.rain > 0.5) q.end -= step * 1.5; if (g.t < q.end) continue; this.heat.delete(K); o.tree(t, { k: t.k, x: t.x, y: t.y, s: t.s || 1, st: 'char', d: o.now }); }
  }
  /** the crowns that burn right now, for flames and light up there */
  crowns() { return [...this.heat.values()].filter((q) => q.end); }
}
