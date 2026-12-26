// Chopping, falling and what lies under it. A tree is a line of wood that turns around its cut; when it lands, everything on that line pays.
import type { Game } from '../../src/api';
import { hitPerson } from '../../src/humans';
import { PROPS } from '../../src/props';
import { R, angDiff, clamp, hash, hyp } from '../../src/util';
import { HINGE, across, lean, sink, start, type Fall } from './fall';
import { keyOf, own, type Grove } from './grove';
import type { Rec } from './types';

/** damage to a trunk for one light blow. A heavy one does 2.4 times as much */
export const CHOP: Record<string, number> = { axe: 36, machete: 11, sledge: 9, crowbar: 5, bat: 3, pipe: 3, knife: 3 };
/** things a trunk flattens. What holds loot, belongs to a story or is heavy stays */
const FRAIL = /bench|sign|bin|trash|mail|hydrant|cone|barrier|crate|chair|table|lamp|pot|planter|tent|bike|grill|swing|post|hay|cross|grave|stall|umbrella/;
const TOOLS = /^(axe|machete|sledge)$/;
export interface Falling { r: Rec; f: Fall; a: number; by: string; hits: number }
export interface Timber { grove: Grove; /** the ground has to be laid out again around here */ relay(x: number, y: number): void; chop: Record<string, number>; wood(g: Game): string; now(g: Game): number; high(k: string, s: number): number; /** what it wears today */ look(t: any): any; thick(k: string, s: number): number; hurtLife(x: number, y: number, r: number): void }

export class Axe {
  falling: Falling[] = []; /** how far each trunk is through, by keyOf */ cuts = new Map<string, { x: number; y: number; hp: number; a: number; s: number }>(); private last: any = null; private struck = -1; private told = false;
  constructor(private o: Timber) {}
  clear() { this.falling = []; this.cuts.clear(); this.last = null; }
  /** something alive was hit, so this blow is spent */ blow(g: Game) { this.struck = g.t; }
  busy(r: Rec) { return this.falling.some((q) => q.r === r); }

  /** trees that stand near a point: trunk, kind and size */
  standing(g: Game, x: number, y: number, r: number) { return ((g.world as any).trees as any[]).filter((t) => !t.lies && !t.young && this.o.grove.isTree(t.k) && Math.abs(t.x - x) < r && Math.abs(t.y - y) < r && hyp(t.x - x, t.y - y) < r); }

  update(g: Game, dt: number) {
    const A = g.player.anim; if (A && A !== this.last && A.hit && (A.k === 'light' || A.k === 'heavy')) { this.last = A; if (g.t - this.struck > 0.02 && !g.player.vehicle) this.swing(g, A.k === 'heavy'); }
    for (const q of [...this.falling]) { if (q.f.t < 0.4 && q.f.t + dt >= 0.4) g.sound.play('wood.break', { x: q.r.x, y: q.r.y, pitch: 0.55, vol: 0.9 }); const hard = sink(q.f, dt); if (hard) this.land(g, q, hard); if (q.f.done) { this.falling.splice(this.falling.indexOf(q), 1); q.r.t = q.f.th; this.o.relay(q.r.x, q.r.y); } }
  }
  private swing(g: Game, heavy: boolean) {
    const p = g.player, base = p.weapon?.base || 'fists', reach = 1.7; let best: any = null, bd = 9; // the nearest trunk in front, standing or lying
    for (const t of this.standing(g, p.x, p.y, 3)) { const d = hyp(t.x - p.x, t.y - p.y) - this.o.thick(t.k, t.s) / 2; if (d < reach && d < bd && Math.abs(angDiff(p.a, Math.atan2(t.y - p.y, t.x - p.x))) < 0.85) { bd = d; best = { t, x: t.x, y: t.y }; } }
    for (const r of this.o.grove.recs.values()) if (r.st === 'down' && !this.busy(r) && Math.abs(r.x - p.x) < 14 && Math.abs(r.y - p.y) < 14) { const len = this.o.high(r.k, r.s) * 0.7, c = across(r.x, r.y, r.a || 0, p.x, p.y), u = clamp(c.u, 0.5, len), x = r.x + Math.cos(r.a || 0) * u, y = r.y + Math.sin(r.a || 0) * u, d = hyp(x - p.x, y - p.y) - 0.15; if (d < reach && d < bd && (d < 0.3 || Math.abs(angDiff(p.a, Math.atan2(y - p.y, x - p.x))) < 1)) { bd = d; best = { r, x, y }; } }
    if (!best) return; const e = (g as any).edgeBetween?.(p.x, p.y, best.x, best.y); if (e) return;
    const dmg = (this.o.chop[base] ?? 2) * (heavy ? 2.4 : 1), k = best.t || best.r, key = keyOf(k.x, k.y), a = Math.atan2(best.y - p.y, best.x - p.x), fx = g.fx, near = best.x - Math.cos(a) * 0.2, ny = best.y - Math.sin(a) * 0.2, good = TOOLS.test(base) || dmg > 8;
    const cut = this.cuts.get(key) || { x: k.x, y: k.y, hp: (best.r ? 80 : 150) * Math.max(0.12, k.s || 1) * (this.o.grove.kind(k.k)?.thick ? (this.o.grove.kind(k.k)!.thick! / 0.34 + 1) / 2 : 1), a: a + Math.PI, s: 0 }; cut.s ||= cut.hp; cut.hp -= dmg; cut.a = a + Math.PI; this.cuts.set(key, cut);
    g.sound.play(good ? 'hit.axe' : 'hit.blunt', { x: best.x, y: best.y, pitch: R.r(0.9, 1.08) }); fx.burst('wood', near, ny, 0.9, good ? 9 : 3, { a: a + Math.PI, sp: 2.6 }); fx.shake(heavy ? 0.35 : 0.18); fx.stop(0.035); fx.rumble(0.5, 0.3, 90); g.noise(best.x, best.y, good ? 16 : 8, 'player'); this.o.hurtLife(best.x, best.y, 9);
    if (best.t) { const c = this.o.grove.kind(k.k), H = this.o.high(k.k, k.s), L = this.o.look(best.t); if (c && (L?.leaf ?? 1) > 0.1 && k.k !== 'dead') fx.burst('leaf', k.x, k.y, H * 0.7, heavy ? 14 : 7, { sp: 0.9, up: 0.2, life: 3, c: L?.tint?.[1] > 0.4 ? L.tint[0] : c.green ? '#3d5a40' : '#5f8a3c' }); if (cut.hp <= 0) this.fell(g, best.t, a, 'player'); else if (!good && !this.told) { this.told = true; g.ui.toast('This would go faster with an axe.'); } return; }
    if (cut.hp <= 0) this.split(g, best.r);
  }
  /** Brings down a tree: t is an entry of world.trees, a the way it goes. */
  fell(g: Game, t: any, a: number, by = 'player', push = 0.16): Rec | null {
    const G = this.o.grove, w = g.world as any; if (!G.isTree(t.k)) return null; const had = t.rec as Rec | undefined, r: Rec = { k: t.k, x: t.x, y: t.y, s: t.s || 1, st: 'down', d: this.o.now(g), a, t: Math.PI / 2 }; if (had?.st === 'down') return null; if (had?.st === 'char') r.d -= 0.001;
    const len = this.o.high(r.k, r.s) - HINGE; let rest = Math.PI / 2; for (let u = 0.7; u < len; u += 0.25) { const x = r.x + Math.cos(a) * u, y = r.y + Math.sin(a) * u, b = w.building(x, y); if (b && b.id !== w.building(r.x, r.y)?.id) { rest = lean(len, u, b.H || 3); break; } }
    r.burnt = had?.st === 'char' || undefined; G.recs.set(keyOf(r.x, r.y), r); G.sown.delete(keyOf(r.x, r.y)); this.cuts.delete(keyOf(r.x, r.y)); const q: Falling = { r, f: start(Math.max(1.2, len), rest, push), a, by, hits: 0 }; this.falling.push(q); this.o.relay(r.x, r.y);
    g.sound.play('wood.break', { x: r.x, y: r.y, pitch: 0.8 }); g.fx.burst('wood', r.x, r.y, 0.5, 14, { sp: 2 }); this.o.hurtLife(r.x, r.y, 16); g.bus.emit('timber', { x: r.x, y: r.y, a, k: r.k, s: r.s, by }); return r;
  }
  /** it has hit the ground, or a wall */
  private land(g: Game, q: Falling, hard: number) {
    const { r, a } = q, w = g.world as any, first = !q.hits++, L = q.f.len * Math.sin(q.f.th), up = q.f.rest < 1.4, C = Math.cos(a), S = Math.sin(a), at = (u: number): [number, number] => [r.x + C * u, r.y + S * u], heft = clamp(q.f.len / 6, 0.15, 1.3) * hard, p = g.player, [ex, ey] = at(L * 0.8);
    const near = clamp(1.3 - hyp(ex - p.x, ey - p.y) / 26); g.fx.shake(heft * 0.9 * near * (first ? 1 : 0.35)); if (near > 0.3) g.fx.rumble(heft * near, 0.4, 220); g.sound.play('quake', { x: ex, y: ey, vol: heft * (first ? 0.9 : 0.35), pitch: 1.15 }); g.sound.play('wood.break', { x: ex, y: ey, vol: heft, pitch: 0.7 });
    for (let u = 0.8; u < L; u += 0.55) { const [x, y] = at(u); g.fx.burst('dust', x, y, 0.08, Math.ceil(3 * heft), { sp: 2.2 }); } const leafy = r.k !== 'dead' && !r.burnt; if (leafy) g.fx.burst('leaf', ...at(L * 0.75), 0.6, 26 * heft, { sp: 2.6, up: 1.5, life: 3, c: this.o.grove.kind(r.k)?.green ? '#3d5a40' : '#6d8a3c' });
    if (!first) return; g.noise(ex, ey, 26 * heft, q.by === 'player' ? 'player' : 'world'); this.o.hurtLife(ex, ey, 26); const from = { x: r.x, y: r.y }, mine = q.by === 'player', dmg = 150 * heft, W = 0.45 + 0.5 * clamp(r.s), on = (o: any, wide = 0) => { const c = across(r.x, r.y, a, o.x, o.y); return c.u > 0.4 && c.u < L + wide && c.v < W + wide; };
    for (const d of [...g.foes]) if (!d.dead && on(d)) g.hurt(d, dmg, { kind: mine ? 'car' : 'fire', from, knock: 4, stagger: 1, heavy: true }); for (const d of [...g.animals] as any[]) if (!d.dead && !(d.z > 1) && on(d)) g.hurt(d, dmg, { kind: mine ? 'car' : 'fire', from, knock: 3 });
    for (const d of [...g.people] as any[]) if (!d.dead && !d.riding && !d.hidden && on(d)) hitPerson(g as any, d, dmg * 0.7, { kind: 'car', from, knock: 4, stagger: 1, by: mine ? undefined : 'foe' });
    if (!p.vehicle && !(p.lv || 0) && on(p)) { g.hurtPlayer(55 * heft, null, 'tree'); const c = Math.sin(Math.atan2(p.y - r.y, p.x - r.x) - a) >= 0 ? 1 : -1; p.vx -= S * c * 5; p.vy += C * c * 5; }
    for (const v of (g as any).veh?.fleet?.() || []) if (on(v, 0.8)) { const n = 45 * heft; if (p.vehicle?.uid === v.uid) p.vehicle.hurt(n); else v.hp = Math.max(1, v.hp - n); g.sound.play('car.crash', { x: v.x, y: v.y }); g.fx.burst('glass', v.x, v.y, 1, 18); }
    let c0 = L; if (up) for (let u = 0.2; u < L; u += 0.2) if (w.building(...at(u))) { c0 = u; break; } // it leans on this wall
    const e = { x: up ? at(c0)[0] : ex, y: up ? at(c0)[1] : ey, z: up ? 2.4 : 0.4, r: 1.2, dmg: 60 + 200 * clamp(heft), kind: 'tree', by: q.by }; if (up) g.bus.emit('impact', e);
    else for (let u = 1.2; u < L; u += 1.6) g.bus.emit('impact', { ...e, x: at(u)[0], y: at(u)[1], r: 0.9 });
    for (const o of [...w.props] as any[]) { const D = PROPS[o.k]; if (!D || o.tag || (D as any).cont || D.h > 3.4 || D.hw > 1.3 || !FRAIL.test(o.k) || !on(o)) continue; w.breakProp(o); g.fx.burst(/sign|hydrant|lamp|bin|mail/.test(o.k) ? 'spark' : 'wood', o.x, o.y, 0.6, 14, { sp: 3 }); w.redraw(o.x, o.y); }
    let i = Math.floor(r.x), j = Math.floor(r.y); const edge = (x: number, y: number, d: 'n' | 'w') => { const c = w.edge(x, y, d); if (c === 6 || c === 7 || c === 9 || c === 10) { const G = g as any; if (G.breaking && G.wreck?.hit) G.wreck.hit({ x, y, d }, 200, 'tree'); else w.setEdge(x, y, d, 0); /* where things break, a fence leaves its stumps */ g.fx.burst(c === 10 ? 'leaf' : c === 7 ? 'spark' : 'wood', x + (d === 'n' ? 0.5 : 0), y + (d === 'w' ? 0.5 : 0), 0.7, 16, { sp: 2.4 }); } };
    for (let u = 0.1; u < L; u += 0.1) { const [x, y] = at(u), I = Math.floor(x), J = Math.floor(y); if (I !== i) edge(Math.max(I, i), j, 'w'); if (J !== j) edge(I, Math.max(J, j), 'n'); i = I; j = J; }
    // its neighbours: small ones go down with it, big ones stand
    let n = 0; for (const t of this.standing(g, r.x + C * L * 0.5, r.y + S * L * 0.5, L * 0.6 + 1)) { const c = across(r.x, r.y, a, t.x, t.y); if (t.rec === r || c.u < 1 || c.u > L * 0.9 || c.v > 0.7 || n >= 2 || (t.s || 1) * (0.75 + own(t.x, t.y) * 0.5) > r.s * 0.9 || this.falling.length > 7) continue; n++; this.fell(g, t, a + (hash(t.x | 0, t.y | 0, 9) - 0.5) * 0.7, q.by, 0.5); }
  }
  /** a lying trunk becomes logs */
  split(g: Game, r: Rec) {
    const G = this.o.grove, a = r.a || 0, len = this.o.high(r.k, r.s) * 0.62, n = Math.max(1, Math.round((G.kind(r.k)?.wood ?? 6) * clamp(r.s, 0.15, 1.6))), e: any = { x: r.x + Math.cos(a) * len * 0.5, y: r.y + Math.sin(a) * len * 0.5, a, n, len: 1, r: this.o.thick(r.k, r.s) / 2, kind: r.k }; r.st = 'stump'; r.d = this.o.now(g); this.cuts.delete(keyOf(r.x, r.y));
    for (let u = 0.8; u < len; u += 0.8) g.fx.burst('wood', r.x + Math.cos(a) * u, r.y + Math.sin(a) * u, 0.4, 7, { sp: 2 }); g.sound.play('wood.break', { x: e.x, y: e.y }); g.bus.emit('logs', e); if (!e.taken) g.give(this.o.wood(g), n); this.o.relay(r.x, r.y); g.saveSoon();
  }
}
