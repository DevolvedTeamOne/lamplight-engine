// What flowing water does to whoever and whatever stands in it: it slows, pushes, lifts, sweeps away, and stops engines.
// It runs after everybody has moved, and only corrects where they got to, so no other module has to know about water.
import type { Game } from '../../src/api';
import { buoy, type Floater, type Wet } from '../../src/flood';
import { R, clamp, damp, hyp } from '../../src/util';

/** So deep water carries people instead of letting them walk. */ export const FLOAT = 1.25;
/** Deeper than this nobody who can choose goes in. */ export const AVOID = 0.85;
/** Share of their speed that is left on foot in so much water. */
export const slowed = (depth: number, tall = 1) => 1 - clamp((depth / tall - 0.05) / 1.1) * 0.62;
/** How much of the current takes somebody along: nothing at the ankles, all of it when afloat. */
export const taken = (depth: number, speed: number, tall = 1) => { const d = depth / tall; if (d >= FLOAT) return 1; const force = d * speed * speed; return clamp((force - 0.22) / 1.3) * clamp(d / 0.7); };
/** Metres of water at which an engine takes in water. */
export const intake = (d: { kind: string; mass: number; wb: number }) => (d.kind === 'bicycle' ? 9 : d.kind === 'moto' ? 0.5 : d.mass > 5000 ? 0.95 : d.mass > 1700 ? 0.75 : 0.62);

/** as in modules/loose, where things fall faster than real ones */ const G0 = 13;
/** What a thing of some stuff weighs against water, all its hollows counted. */ const SINKS: Record<string, number> = { wood: 0.42, metal: 0.5, glass: 0.75, pottery: 1.7, stone: 2.3, plastic: 0.2, card: 0.3, cloth: 0.8 };
const heft = (t: any, kinds: any) => { const K = kinds[t.k], r = SINKS[t.bit ? t.tag : K?.stuff] || 0.5; return t.bit && r > 0.45 && r < 1 ? 1.6 : r; };
interface Was { x: number; y: number; step: number; wet: boolean }
export interface WadeHost { at(x: number, y: number, lv?: number): Wet; splash(x: number, y: number, mass: number, speed: number): void; k: number }
/** which way it gets shallower */
function shore(h: WadeHost, x: number, y: number) { let bx = 0, by = 0, best = 1e9; for (let i = 0; i < 12; i++) { const a = i * 0.5236, r = i & 1 ? 5 : 9, d = h.at(x + Math.cos(a) * r, y + Math.sin(a) * r).depth; if (d < best) { best = d; bx = Math.cos(a); by = Math.sin(a); } } return { x: bx, y: by, d: best }; }

export class Wade {
  private was = new WeakMap<object, Was>(); private bob = new WeakMap<object, Floater>(); private stalled = new Set<string>();
  /** the player's own share of slowness, for others to read */ slow = 1;
  update(g: Game, h: WadeHost, dt: number) {
    const G = g as any, p = G.player; if (!p.vehicle && !p.down) { const w = h.at(p.x, p.y); this.walk(g, h, p, w, dt, 1); } else this.was.delete(p);
    for (const o of G.foes) if (!o.dead) this.body(g, h, o, dt, 1); for (const o of G.people) if (!o.dead && !o.riding) this.body(g, h, o, dt, 1); for (const o of G.animals) if (!o.dead && !(o.z > 1.5)) this.body(g, h, o, dt, clamp((o.r || 0.3) * 2.2, 0.35, 1.3), true);
    for (const o of G.bodies) this.loose(g, h, o, dt, { r: 0.3, h: 0.35, density: 0.94 }); for (const o of G.animals) if (o.dead) this.loose(g, h, o, dt, { r: o.r, h: o.r, density: 0.9 }); for (const o of G.drops) this.loose(g, h, o, dt, { r: 0.12, h: 0.2, density: o.k === 'weapon' ? 5 : 0.6 });
    if (G.veh?.fleet && !g.world.level) this.cars(g, h, dt); if (G.loose?.things) this.things(g, h, dt);
  }
  /** somebody on their feet */
  private walk(g: Game, h: WadeHost, o: any, w: Wet, dt: number, tall: number) {
    let m = this.was.get(o); if (w.depth < 0.04) { if (m) { this.was.delete(o); if (o.sunk) { o.z = 0; o.sunk = 0; } } if (o === g.player) this.slow = 1; return; } if (!m) this.was.set(o, (m = { x: o.x, y: o.y, step: 0, wet: false }));
    const dx = o.x - m.x, dy = o.y - m.y, l = hyp(dx, dy), k = 1 - (1 - slowed(w.depth, tall)) * h.k, sp = hyp(w.vx, w.vy), t = taken(w.depth, sp, tall) * h.k; if (o === g.player) this.slow = k; let x = o.x, y = o.y;
    if (l < 1.2) { x = m.x + dx * k; y = m.y + dy * k; } if (t > 0) { x += w.vx * t * dt; y += w.vy * t * dt; } if (x !== o.x || y !== o.y) { const q = g.world.slide(x, y, Math.min(o.r, 0.4)); o.x = q.x; o.y = q.y; }
    m.step += l * k; if (!m.wet) { m.wet = true; if (w.depth > 0.12 && l > 0) h.splash(o.x, o.y, 60 * tall, l / dt); } else if (m.step > (l / dt > 3 ? 1.1 : 0.72)) { m.step = 0; h.splash(o.x, o.y, 8 * tall + w.depth * 14, Math.min(6, (l * k) / dt)); } m.x = o.x; m.y = o.y;
  }
  private body(g: Game, h: WadeHost, o: any, dt: number, tall: number, animal = false) {
    const w = h.at(o.x, o.y); this.walk(g, h, o, w, dt, tall); if (w.depth < 0.04) return; const deep = w.depth / tall, sp = hyp(w.vx, w.vy);
    // afloat: only the head and the shoulders are out
    if (deep > FLOAT) { o.z = damp(o.sunk ? o.z : 0, w.depth - FLOAT * tall + (w.wave || 0) * 0.6, 6, dt); o.sunk = 1; } else if (o.sunk) { o.z = damp(o.z, 0, 8, dt); if (o.z < 0.03) { o.z = 0; o.sunk = 0; } }
    if (taken(w.depth, sp, tall) > 0.75 && o.stag !== undefined && h.k) o.stag = Math.max(o.stag, 0.25); // off their feet
    if (animal && deep > 0.45 && !o.ally && !(o.flee > 0.5)) { const s = shore(h, o.x, o.y); o.flee = 1.5; o.fx = o.x - s.x * 5; o.fy = o.y - s.y * 5; }
  }
  /** what lies about: bodies, things that were dropped */
  private loose(g: Game, h: WadeHost, o: any, dt: number, d: { r: number; h: number; density: number }) {
    const w = h.at(o.x, o.y); let b = this.bob.get(o); if (w.depth < 0.05 && !b) return; if (!b) this.bob.set(o, (b = { x: o.x, y: o.y, z: 0, vx: 0, vy: 0, vz: 0, ...d })); buoy(b, w, dt); if (w.depth < 0.05 && b.z <= 0) { this.bob.delete(o); o.k ? (o.up = 0) : (o.z = 0); return; }
    const v = hyp(b.vx, b.vy); if (v > 0.02) { const q = g.world.slide(o.x + b.vx * dt * h.k, o.y + b.vy * dt * h.k, 0.2, { fly: true }); o.x = q.x; o.y = q.y; if (q.hit) { b.vx *= 0.5; b.vy *= 0.5; } } if (o.k) o.up = b.z; else o.z = b.z;
  }

  // ---------- loose things, in a game with modules/loose ----------
  private inside = new WeakSet<object>(); private look = 0; private fixed = new WeakSet<object>();
  /** Lifts, turns and carries them. Their own simulation still does walls, stacks and falling. */
  private things(g: Game, h: WadeHost, dt: number) {
    const L = (g as any).loose, p = g.player; let busy = 0;
    for (const t of L.things.values()) {
      if (t === L.held) continue; const b = t.b, P = b.p, V = b.v; if (Math.abs(P[0] - p.x) > 70 || Math.abs(P[1] - p.y) > 70) continue; const w = h.at(P[0], P[1], t.lv); if (w.depth < 0.04) { this.inside.delete(t); continue; }
      const m = b.m, high = Math.abs(m[2]) * b.h[0] + Math.abs(m[5]) * b.h[1] + Math.abs(m[8]) * b.h[2], top = (w.top ?? w.depth) + (w.wave || 0), sub = clamp((top - P[2] + high) / (2 * high)); if (sub <= 0) continue;
      const rho = heft(t, L.kinds), sp = hyp(w.vx, w.vy), up = (G0 * sub) / rho, drag = (1.1 * sub) / Math.sqrt(rho);
      if (b.rest) { if (busy > 70 || (up < G0 * 1.03 && drag * sp * (1 + sp) < 0.45 * (G0 - up))) continue; L.wake(t.prop || { thing: t }); if (b.rest) continue; }
      busy++; if (!this.inside.has(t)) { this.inside.add(t); const v = Math.hypot(V[0], V[1], V[2]); if (v > 1.4) h.splash(P[0], P[1], b.mass, v); if (V[2] < -2) V[2] *= 0.4; }
      V[2] += (Math.min(up, G0 * 2.6) - V[2] * 5 * sub) * dt; const k = 1 - Math.exp(-drag * (1 + hyp(w.vx - V[0], w.vy - V[1])) * dt); V[0] += (w.vx * h.k - V[0]) * k; V[1] += (w.vy * h.k - V[1]) * k;
      const s = Math.exp(-2.6 * sub * dt); for (let i = 0; i < 3; i++) b.w[i] *= s; if (up > G0 * 0.9) { b.still = 0; b.w[2] += (w.vx - w.vy) * 0.25 * sub * dt * Math.sin(P[0] + P[1]); if (b.shape !== 'ball') { const flat = m[8] < 0 ? -1 : 1; b.w[0] += m[7] * flat * 5 * sub * dt; b.w[1] -= m[6] * flat * 5 * sub * dt; } }
    }
    // furniture of the map that begins to swim
    if ((this.look -= dt) > 0 || busy > 60) return; this.look = 0.35; let n = 0; for (const q of (g.world as any).props) { if (q.thing || this.fixed.has(q) || Math.abs(q.x - p.x) > 45 || Math.abs(q.y - p.y) > 45) continue; const K = L.kinds[q.k]; if (!K) { this.fixed.add(q); continue; } const w = h.at(q.x, q.y); if (w.depth < 0.2) continue; const rho = SINKS[K.stuff] || 0.4; if (rho >= 1 || w.depth < 0.15 + rho * 0.4) continue; const t = L.wake(q); if (!t) { this.fixed.add(q); continue; } if (++n > 3) break; }
  }

  // ---------- cars ----------
  private cars(g: Game, h: WadeHost, dt: number) {
    const V = (g as any).veh, p = g.player as any; for (const v of V.fleet()) {
      if (Math.abs(v.x - p.x) > 75 || Math.abs(v.y - p.y) > 75) continue; const w = h.at(v.x, v.y), s = V.live(v), d = V.VEHICLES[v.model]; if (w.depth < 0.05) { if (v.soaked) { v.soaked -= dt; if (v.soaked <= 0) { delete v.soaked; this.stalled.delete(v.uid); if (p.vehicle?.uid === v.uid) { g.sound.play('car.start', v); g.ui.toast('It coughs, and runs again', 'car'); } } } if (s.float) s.float = damp(s.float, 0, 6, dt) < 0.02 ? 0 : damp(s.float, 0, 6, dt); continue; }
      const u = Math.abs(s.u), wet = clamp((w.depth - 0.08) / 0.9), sp = hyp(w.vx, w.vy); s.u *= Math.exp(-wet * (0.5 + u * 0.16) * dt); if (u > 2) { s.tide = (s.tide || 0) + u * dt; if (s.tide > 0.8) { s.tide = 0; h.splash(v.x + Math.cos(v.a) * d.L * 0.45, v.y + Math.sin(v.a) * d.L * 0.45, d.mass * 0.1 * (0.3 + wet), u); } }
      // the engine drowns
      if (d.kind !== 'bicycle' && w.depth > intake(d)) { if (!v.soaked) s.gulp = (s.gulp || 0) + dt; if (s.gulp > 1.1 || v.soaked) { if (!v.soaked) { s.gulp = 0; g.bus.emit('carStalled', { v }); g.fx.burst('steam', v.x + Math.cos(v.a) * d.L * 0.4, v.y + Math.sin(v.a) * d.L * 0.4, 0.9, 14); if (p.vehicle?.uid === v.uid) { g.sound.play('car.skid', { x: v.x, y: v.y, vol: 0.3, pitch: 0.5 }); g.ui.toast('The water got into the engine', 'car'); } } v.soaked = 9; } } else { s.gulp = 0; if (v.soaked && w.depth < intake(d) * 0.6) v.soaked = Math.max(0.01, v.soaked - dt); }
      // and deep enough, a car is a bad boat
      const lift = d.kind === 'car' ? clamp((w.depth - 0.55 - d.mass / 9000) / 0.35) : 0, go = Math.max(lift, d.kind === 'car' ? clamp((w.depth * sp * sp - 1.6) / 3) : clamp((w.depth * sp * sp - 0.3) / 1.2)) * h.k;
      s.float = damp(s.float || 0, lift ? Math.max(0, w.depth - 0.62) + (w.wave || 0) * 0.5 : 0, 2.5, dt); if (s.float < 0.02 && !lift) s.float = 0; if (go > 0.02 && !V.rails.has(v.uid)) { const x = v.x + w.vx * go * dt, y = v.y + w.vy * go * dt, q = this.hull(g, V, v, d, x, y), a = v.a + (R.f() - 0.5) * 0.02 * lift + lift * 0.12 * dt * Math.sin(v.x * 0.3 + v.y * 0.7) * clamp(sp); if (hyp(q.x - v.x, q.y - v.y) > 0.002) { V.nudge(v, q.x, q.y, a); if (p.vehicle?.uid === v.uid) { p.x = v.x; p.y = v.y; } } }
    }
  }
  private hull(g: Game, V: any, v: any, d: any, x: number, y: number) {
    const c = Math.cos(v.a), n = Math.sin(v.a), off = d.kind === 'car' ? (d.L - d.W) / 2 : 0; V.lifted(v); for (const o of off ? [-off, 0, off] : [0]) { const X = x + c * o, Y = y + n * o, q = g.world.slide(X, Y, d.W * 0.45, { fly: true }); x += q.x - X; y += q.y - Y; }
    for (const o of V.fleet()) if (o !== v) { const r = (V.VEHICLES[o.model].W + d.W) * 0.62, dx = x - o.x, dy = y - o.y, l = hyp(dx, dy); if (l < r && l > 0.01) { x = o.x + (dx / l) * r; y = o.y + (dy / l) * r; } } return { x, y };
  }
}
