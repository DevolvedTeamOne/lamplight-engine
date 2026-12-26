// Cars with an order: they set off from a real place, drive there, follow, cut off, lean on somebody, ram, and set up roadblocks. Who is wanted, and what they know, is decided elsewhere.
// Far away they glide along the lanes; within reach of the camera they are driven by the same physics as the player's car.
import type { Game } from '../../src/api';
import { angDiff, clamp, hyp } from '../../src/util';
import { VIEW, type Flow } from './flow';
import { Way, halt, idle, place, toward, type Thing } from './pilot';
import { isTurn, type Roads } from './roads';
import type { Car, CarDef, CarInput, Cars, Drive, Goal, UnitAt, UnitSpec } from './types';

const REAL = 46, LAPSE = 0.6;
interface Slot { x: number; y: number; a: number }
interface Unit { id: string; spec: UnitSpec; v: Car; d: CarDef; goal: Goal; at: number; way: Way; sp: number; plan: number; ram: number; rest: number; side: number; leaving: boolean; tier: number; slot: Slot | null; parked: boolean; n: number }
export interface Plank { x: number; y: number; a: number; vx: number; vy: number; spin: number; down: number }
export interface Block { id: string; x: number; y: number; a: number; half: number; up: boolean; units: string[]; planks: Plank[]; posts: { x: number; y: number; a: number }[]; since: number; done: boolean; /** the nearest the player came */ least: number }
interface Target { x: number; y: number; vx: number; vy: number; sp: number; car: string | null }

export class Drivers implements Drive {
  units = new Map<string, Unit>(); blocks: Block[] = []; boxed = 0; private n = 0; private blockT = 1; private blockN = 0; private t = 0;
  constructor(public roads: Roads, private cars: Cars, private flow: Flow) {}
  clear() { this.units.clear(); this.blocks = []; this.boxed = 0; }
  setRoads(r: Roads) { this.roads = r; for (const u of this.units.values()) { u.way = new Way(r); u.plan = 0; } }

  // ---------- what others may ask ----------
  send(_g: Game, spec: UnitSpec, goal: Goal) {
    if (this.units.has(spec.id)) return false; let n = this.roads.nearest(spec.x, spec.y, Math.atan2(goal.y - spec.y, goal.x - spec.x), 60); if (!n) return false; const model = spec.car?.model || 'wagon', d = this.cars.VEHICLES[model]; if (!d) return false;
    for (let i = 0; i < 6; i++) { const p = this.roads.at(n.l, n.s); if (!this.cars.fleet().some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 6)) break; n = { ...n, s: n.s > 9 ? n.s - 7 : Math.min(n.l.len, n.s + 7 * (i + 1)) }; } // one after the other out of the yard
    const p = this.roads.at(n.l, n.s), v = this.cars.spawn(model, p.x, p.y, p.a); v.guest = true; v.lights = true; if (spec.car?.cols?.length) v.paint = [spec.car.cols[0], spec.car.cols[1] || spec.car.cols[0]]; for (const id in spec.car?.parts) v.parts.push({ id, mk: spec.car!.parts![id] }); this.cars.rails.add(v.uid);
    const way = new Way(this.roads); way.set([n.l], n.s); const u: Unit = { id: spec.id, spec, v, d, goal, at: this.t, way, sp: 2, plan: 0, ram: 0, rest: 2, side: this.n % 2 ? 1 : -1, leaving: false, tier: clamp(spec.tier ?? 1, 1, 5), slot: null, parked: false, n: this.n++ }; place(v, this.cars.live(v), d, way, 2, 0, 0, true); this.units.set(spec.id, u); return true;
  }
  steer(_g: Game, id: string, goal: Goal) { const u = this.units.get(id); if (!u || u.leaving) return; if (goal.mode !== u.goal.mode || hyp(goal.x - u.goal.x, goal.y - u.goal.y) > 12) u.plan = Math.min(u.plan, 0.2); if (goal.mode !== 'chase' && u.slot) this.free(u); u.goal = goal; u.at = this.t; }
  at(_g: Game, id: string): UnitAt | null { const u = this.units.get(id); if (!u || u.leaving) return null; const speed = this.speed(u); return { x: u.v.x, y: u.v.y, a: u.v.a, speed, stopped: speed < 0.6, boxed: this.boxed, car: u.v }; }
  sees(g: Game, id: string) {
    const u = this.units.get(id), p = g.player; if (!u || u.v.wrecked || g.world.level) return 0; const d = hyp(p.x - u.v.x, p.y - u.v.y), dark = g.night; let r = 60 * (1 - g.weather.fog * 0.6) * (1 - g.weather.rain * 0.15);
    if (p.vehicle) { const v = this.cars.fleet().find((q) => q.uid === p.vehicle.uid); if (v && !v.lights) r *= 1 - 0.45 * dark; } else r *= (p.crouch ? 0.35 : 0.6) * (1 - 0.3 * dark) * (p.flash && dark > 0.4 ? 1.5 : 1);
    if (d >= r || d > 58) return 0; return d < 3 || g.world.ray(u.v.x, u.v.y, p.x, p.y) ? 1 - (d / r) ** 2 : 0;
  }
  recall(g: Game, id: string) { const u = this.units.get(id); if (!u) return; if (hyp(u.v.x - g.player.x, u.v.y - g.player.y) > VIEW) return this.gone(u, true); this.free(u); u.leaving = true; const r = this.roads.ring(g.player.x, g.player.y, 90, 130), q = r.sort((a, b) => hyp(a.x - u.v.x, a.y - u.v.y) - hyp(b.x - u.v.x, b.y - u.v.y))[0]; u.goal = { mode: 'home', x: q?.x ?? u.spec.x, y: q?.y ?? u.spec.y }; u.plan = 0; }

  private gone(u: Unit, car: boolean) { this.free(u); this.units.delete(u.id); if (car) this.cars.remove(u.v); else if (!u.v.owned) { this.cars.driven.delete(u.v.uid); this.cars.rails.delete(u.v.uid); this.flow.litter.push(u.v); } }
  private free(u: Unit) { u.slot = null; u.parked = false; for (const b of this.blocks) b.units = b.units.filter((i) => i !== u.id); }
  private speed(u: Unit) { return this.cars.rails.has(u.v.uid) ? u.sp : Math.abs(this.cars.live(u.v).u); }
  /** the real thing, only while the order says so */
  private contact(u: Unit) { return !!u.goal.contact && this.t - u.at < LAPSE; }
  private target(g: Game): Target { const p = g.player; return { x: p.x, y: p.y, vx: p.vx, vy: p.vy, sp: hyp(p.vx, p.vy), car: p.vehicle?.uid || null }; }

  // ---------- a frame ----------
  update(g: Game, dt: number, things: Thing[]) {
    this.t += dt; const p = g.player, T = this.target(g), here = new Set(this.cars.fleet()); let close = 0, near = 0;
    for (const u of [...this.units.values()]) {
      const { v, d } = u, far = hyp(v.x - p.x, v.y - p.y); if (!here.has(v)) { this.free(u); this.units.delete(u.id); continue; } /* somebody took the car off the map */ if (v.wrecked || v.owned) { this.gone(u, false); if (!u.leaving) g.bus.emit('drive.wrecked', { id: u.id, taken: v.owned }); continue; } if (u.leaving && far > VIEW + 4) { this.gone(u, true); continue; }
      if (u.goal.mode === 'chase') { near++; if (far < 10.5) close++; } const s = this.cars.live(v), rails = this.cars.rails.has(v.uid);
      if (u.parked) { this.cars.driven.set(v.uid, idle({ hand: true })); continue; }
      const room = rails && far < REAL && !u.slot ? this.room(u) : 2; if (!room || (rails && far < 20 && !u.slot)) { this.cars.rails.delete(v.uid); s.u = u.sp; u.plan = 0; } else if (!rails && far > VIEW) { const n = this.roads.nearest(v.x, v.y, v.a, 60); if (n) { this.cars.driven.delete(v.uid); this.cars.rails.add(v.uid); u.sp = Math.max(4, s.u); u.way.set([n.l], n.s); u.plan = 0; place(v, s, d, u.way, u.sp, 0, 0, true); } }
      if (this.cars.rails.has(v.uid)) this.glide(u, dt, far, room === 1); else this.cars.driven.set(v.uid, this.think(g, u, T, far, dt, things));
    }
    const held = !!T.car && T.sp < 1.8 && close >= Math.min(2, Math.max(1, near)); this.boxed = held ? this.boxed + dt : Math.max(0, this.boxed - dt * 2); this.roadblocks(g, T, dt);
  }
  /** where this unit wants to be */
  private aim(u: Unit) {
    const G = u.goal; if (u.slot) return u.slot; const vx = G.vx || 0, vy = G.vy || 0, d = hyp(G.x - u.v.x, G.y - u.v.y); if (G.mode === 'chase') { const lead = clamp(d / 26, 0, 1.6) * (G.lead || u.tier < 2 ? 1 : 2.2); return { x: G.x + vx * lead, y: G.y + vy * lead }; }
    if (G.mode === 'search') { const a = u.n * 2.4 + Math.floor((this.t + u.n) / 9) * 1.3; return { x: G.x + Math.cos(a) * 34, y: G.y + Math.sin(a) * 34 }; } return G;
  }
  private replan(u: Unit, dt: number, l = u.way.path[0], s = u.way.s) { if ((u.plan -= dt) > 0 && u.way.path.length) return; if (l && isTurn(l) && u.plan > -3) return; u.plan = u.goal.mode === 'chase' ? 1.1 + (u.n % 5) * 0.12 : 2.5; const A = this.aim(u), r = l && this.roads.route(l, s, A.x, A.y); if (r) u.way.set(r.path, s, r.end); }
  /** out of sight: along the lanes, without minding anybody */
  private glide(u: Unit, dt: number, far: number, brake = false) {
    const { v, d, way } = u; this.replan(u, dt); if (!way.path.length) return; const mode = u.goal.mode, lane = way.path[0], calm = mode === 'home', top = Math.min(d.top * 0.95, lane.speed * (calm ? 1 : mode === 'search' ? 1.2 : 1.9)), left = way.left; let want = mode === 'wait' ? 0 : way.bends(u.sp, 7, 6, top); if (!(mode === 'chase' && !u.slot)) want = Math.min(want, Math.sqrt(Math.max(0, 8 * (left - 0.5))));
    if (brake) want = 0; u.sp += clamp(want - u.sp, (brake ? -14 : -8) * dt, d.accel * 0.8 * dt); way.s = Math.min(way.s + u.sp * dt * (u.goal.haste && far > VIEW + 8 ? 1.5 : 1), lane.len + 20); way.trim(); if (way.path.length === 1) way.s = Math.min(way.s, way.end ?? lane.len); place(v, this.cars.live(v), d, way, u.sp, 0, dt);
    if (u.slot && left < 3) { if (far > VIEW) { u.parked = true; this.cars.rails.delete(v.uid); v.x = u.slot.x; v.y = u.slot.y; v.a = u.slot.a; this.cars.live(v).u = 0; } else this.free(u); }
  }
  /** at the wheel, close to the player */
  private think(g: Game, u: Unit, T: Target, far: number, dt: number, things: Thing[]): CarInput {
    const { v, d } = u, s = this.cars.live(v), G = u.goal; if (G.mode === 'wait') return halt(s); u.rest -= dt; const seen = G.mode === 'chase' && this.contact(u);
    if (seen && !T.car && far < 11) return halt(s); // on foot: stop and let them out
    const open = u.ram > 0 || this.open(u, far, things, T); if (open && seen && T.car && far < 40 && g.world.ray(v.x, v.y, T.x, T.y)) { const r = this.close(u, T, far, dt); if (r) return r; }
    const at = u.way.path.length ? u.way.point(u.way.s) : null; if (!at || hyp(at.x - v.x, at.y - v.y) > (Math.abs(s.u) > 1 ? 12 : 7)) { const n = this.roads.nearest(v.x, v.y, v.a, 60); if (!n) return seen ? toward(v, s, T.x, T.y, 8) : halt(s); u.way.set([n.l], n.s); u.plan = 0; } // pushed off its way
    this.replan(u, dt); if (open && seen && T.car && far < 58 && u.way.left > far * 1.8 + 25 && g.world.ray(v.x, v.y, T.x, T.y)) return toward(v, s, T.x, T.y, 10); // it is right there: turn around on the spot instead of driving round the block
    if (G.mode === 'chase' && far > 26) s.kick = 0.3; // they know these streets: a little faster while they catch up
    const lane = u.way.path[0], top = G.mode === 'home' || u.leaving ? lane.speed : G.mode === 'search' ? 11 : d.top * 1.1; if (G.mode === 'chase') { u.way.end = undefined; u.way.extend(Math.random); } return u.way.drive(v, s, d, dt, top, things, g.weather.wet);
  }
  /** Room to become a real car here? On the lanes it minded nobody. 0: yes, 1: somebody is too close in front, 2: it is in the middle of another car. */
  private room(u: Unit) {
    const { v, d } = u, c = Math.cos(v.a), n = Math.sin(v.a); let r = 0; for (const o of this.cars.fleet()) { if (o === v) continue; const dx = o.x - v.x, dy = o.y - v.y; if (Math.abs(dx) > 30 || Math.abs(dy) > 30) continue;
      const D = this.cars.VEHICLES[o.model], k = Math.abs(Math.cos(o.a - v.a)), m = Math.abs(Math.sin(o.a - v.a)), a = dx * c + dy * n, l = (d.L + D.L * k + D.W * m) / 2 + 0.3; if (Math.abs(-dx * n + dy * c) > (d.W + D.W * k + D.L * m) / 2 + 0.2 || a < -l) continue; if (a < l) return 2; const on = u.sp - this.cars.live(o).u * Math.cos(o.a - v.a); if (on > 0.5 && a < l + 0.7 + (on * on) / 18) r = 1; } return r;
  }
  /** nobody slower between this car and the target? Otherwise it goes by the lanes, which know how to pass */
  private open(u: Unit, far: number, things: Thing[], T: Target) {
    const { v, d } = u, c = Math.cos(v.a), n = Math.sin(v.a), sp = Math.max(0, this.cars.live(v).u), at = Math.atan2(T.y - v.y, T.x - v.x), C = Math.cos(at), N = Math.sin(at), turns = Math.abs(angDiff(v.a, at)) > 0.35; return !things.some((o) => { if (!o.uid || o.uid === v.uid || o.mine) return false; const dx = o.x - v.x, dy = o.y - v.y, a = dx * c + dy * n, to = dx * C + dy * N; if (turns && to > 0 && to < Math.min(far - 3, d.L / 2 + o.r + 1.5) && Math.abs(-dx * N + dy * C) < o.r + d.W / 2) return true; /* right beside it, on the side it wants to turn to */ return a > 0 && a < Math.min(far - 3, d.L / 2 + 4 + sp) && Math.abs(-dx * n + dy * c) < o.r + d.W / 2 && o.vx * c + o.vy * n < Math.max(sp, 1) - 0.5; });
  }
  /** Beside the target: tier 1 follows, 2 comes up beside it, 3 leans on it, 4 and 5 take a run at it. */
  private close(u: Unit, T: Target, far: number, dt: number): CarInput | null {
    const { v, d } = u, s = this.cars.live(v), h = T.sp > 3 ? Math.atan2(T.vy, T.vx) : Math.atan2(T.y - v.y, T.x - v.x);
    if (u.ram > 0) { u.ram -= dt; s.kick = 0.3; const t = clamp(far / Math.max(8, s.u), 0, 0.9), q = toward(v, s, T.x + T.vx * t, T.y + T.vy * t, d.top * 1.15); if (u.ram <= 0 || far < 2.6) { u.ram = 0; u.rest = u.tier > 4 ? 3 : 6; } return { ...q, brake: 0, hand: false, throttle: 1 }; }
    const at = Math.atan2(T.y - v.y, T.x - v.x); if (u.tier >= 4 && u.rest <= 0 && far > 9 && far < 32 && Math.abs(angDiff(v.a, at)) < 0.35 && s.u > 5 && ![...this.units.values()].some((o) => o !== u && o.ram > 0)) { u.ram = 2.4; return this.close(u, T, far, dt); }
    if (T.sp < 2 && (far < 6.8 || (far < 10 && Math.abs(angDiff(v.a, at)) > 1.2))) return halt(s); // there, or beside it and too near to turn in
    const lean = u.tier >= 3 && far < 12 && u.rest > -8, back = u.goal.lead && u.tier < 3 ? 7 : lean ? 0.6 : 3, side = u.side * (lean ? 0.6 : u.goal.lead && u.tier < 3 ? 0.4 : 2.6);
    const x = T.x - Math.cos(h) * back - Math.sin(h) * side + T.vx * 0.3, y = T.y - Math.sin(h) * back + Math.cos(h) * side + T.vy * 0.3; if (far > 18 && T.sp > 8) s.kick = 0.3; if (Math.abs(s.u) < 0.8 && far > 8 && (u.plan -= dt) < -1.5) return null; if (s.u > 1) u.plan = 0.3; // stuck: the way by road knows how to back out
    return toward(v, s, x, y, T.sp + clamp((hyp(x - v.x, y - v.y) - 1.4) * 1.1, T.sp < 2 ? 0 : -3, 13));
  }

  // ---------- roadblocks ----------
  private roadblocks(g: Game, T: Target, dt: number) {
    const p = g.player; for (const b of this.blocks) {
      for (const q of b.planks) this.plank(g, q, dt); const away = hyp(p.x - b.x, p.y - b.y), units = b.units.map((i) => this.units.get(i)).filter((u): u is Unit => !!u);
      if (!b.up && units.some((u) => u.parked)) { b.up = true; b.since = this.t; g.bus.emit('drive.block', { id: b.id, x: b.x, y: b.y, a: b.a, posts: b.posts }); }
      b.least = Math.min(b.least, away); if (!b.done) { const past = away < 90 && (p.x - b.x) * Math.cos(b.a) + (p.y - b.y) * Math.sin(b.a) > 9; if (!units.length || past || away > b.least + 70 || this.t - b.since > 45) { b.done = true; for (const u of units) this.free(u); if (b.up) g.bus.emit('drive.unblock', { id: b.id }); } }
    }
    this.blocks = this.blocks.filter((b) => !b.done || (b.up && hyp(p.x - b.x, p.y - b.y) < 80)); if ((this.blockT -= dt) > 0) return; this.blockT = 0.5; if (!T.car || T.sp < 6 || this.blocks.some((b) => !b.done)) return;
    const all = [...this.units.values()], seen = all.some((u) => u.goal.mode === 'chase' && this.contact(u)); if (!seen) return; const free = all.filter((u) => u.tier >= 3 && u.goal.mode === 'chase' && !u.goal.lead && !u.leaving && this.cars.rails.has(u.v.uid) && u.way.path.length); if (!free.length) return;
    const n = this.roads.nearest(T.x, T.y, Math.atan2(T.vy, T.vx), 12); if (!n) return; let l = n.l, t = l.len - n.s; const way = new Way(this.roads); way.set([l], n.s); for (let i = 0; i < 14 && t < 360 && l.next.length; i++) { l = this.roads.lanes[l.next.reduce((a, b) => (Math.abs(this.roads.lanes[b].turn) < Math.abs(this.roads.lanes[a].turn) ? b : a))]; way.path.push(l); t += l.len; }
    for (let q = 80; q < Math.min(t, 340); q += 18) { const c = way.point(way.s + q), k = c.lane; if (isTurn(k) || k.len < 24 || hyp(c.x - T.x, c.y - T.y) < VIEW + 8) continue; const time = q / T.sp, ok = free.map((u) => { const r = this.roads.route(u.way.path[0], u.way.s, c.x, c.y); return { u, eta: r ? r.path.reduce((e, l, i) => e + (isTurn(l) ? (Math.abs(l.turn) > 0.4 ? 2.6 : 0.6) : ((i === r.path.length - 1 ? r.end : i ? l.len : l.len - u.way.s) / Math.min(u.d.top * 0.9, l.speed * 1.7))), 2) : 99 }; }).filter((e) => e.eta + 1 < time).sort((a, b) => a.eta - b.eta); if (ok.length) { this.setUp(c, k.half, ok.map((e) => e.u), k); return; } }
  }
  private setUp(c: { x: number; y: number; a: number }, half: number, units: Unit[], lane: { pts: [number, number][]; k: number; of: number }) {
    const net = this.roads.net.links[(lane as any).link], s = Math.sin(c.a), k = Math.cos(c.a); let mx = c.x, my = c.y, bd = 1e9; for (let i = 0; i + 1 < net.pts.length; i++) { const [ax, ay] = net.pts[i], [bx, by] = net.pts[i + 1], ex = bx - ax, ey = by - ay, t = clamp(((c.x - ax) * ex + (c.y - ay) * ey) / (ex * ex + ey * ey || 1)), X = ax + ex * t, Y = ay + ey * t, d = hyp(X - c.x, Y - c.y); if (d < bd) { bd = d; mx = X; my = Y; } } // the middle of the road
    const tier = Math.max(...units.map((u) => u.tier)), across = (o: number, f = 0) => ({ x: mx - s * o + k * f, y: my + k * o + s * f }), want = clamp(Math.floor((half * 2 + 1.5) / 5.4), 1, 4), use = units.slice(0, want + (tier > 4 ? 1 : 0)), b: Block = { id: 'block.' + this.blockN++, x: mx, y: my, a: c.a, half, up: false, units: use.map((u) => u.id), planks: [], posts: [], since: this.t, done: false, least: 1e9 }, step = (half * 2) / want, taken: [number, number][] = [];
    use.forEach((u, i) => { const row = i >= want ? 1 : 0, o = row ? 0 : -half + step * (i + 0.5) + (want === 1 ? (half - u.d.L / 2) * u.side * 0.8 : 0); if (!row) taken.push([o - u.d.L / 2, o + u.d.L / 2]); u.slot = { ...across(o, row * 7 + (i % 2) * 0.8), a: c.a + Math.PI / 2 + (i % 2 ? 0.16 : -0.12) }; u.plan = 0; b.posts.push({ ...across(o - 0.8, row * 7 + 2.6), a: c.a + Math.PI }, { ...across(o + 1, row * 7 + 2.8), a: c.a + Math.PI }); });
    // planks close what the cars leave open; below tier 4 one gap stays for somebody with nerve
    let gap = tier < 4 ? 1 : 0; for (let o = -half + 0.9; o < half; o += 1.9) { if (taken.some(([a, e]) => o > a - 0.5 && o < e + 0.5)) continue; if (gap-- > 0) continue; b.planks.push({ ...across(o, -1.2), a: c.a, vx: 0, vy: 0, spin: 0, down: 0 }); } for (const o of [-half + 1, 0, half - 1]) b.planks.push({ ...across(o, -9), a: c.a, vx: 0, vy: 0, spin: 0, down: 0 }); this.blocks.push(b);
  }
  /** light things that fly when a car meets them, and stop nobody for long */
  private plank(g: Game, q: Plank, dt: number) {
    const p = g.player; if (hyp(p.x - q.x, p.y - q.y) > 60) return; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.spin * dt; const k = Math.exp(-2.6 * dt); q.vx *= k; q.vy *= k; q.spin *= k; q.down = Math.min(1, q.down + (q.down ? dt * 3 : 0)); if (!p.vehicle && !q.down) { const d = hyp(p.x - q.x, p.y - q.y); if (d < 0.75 && d > 0.01) { const z = g.world.slide(q.x + ((p.x - q.x) / d) * 0.75, q.y + ((p.y - q.y) / d) * 0.75, 0.3); p.x = z.x; p.y = z.y; } }
    for (const v of this.cars.fleet()) { if (Math.abs(v.x - q.x) > 5 || Math.abs(v.y - q.y) > 5) continue; const s = this.cars.live(v), d = this.cars.VEHICLES[v.model], c = Math.cos(v.a), n = Math.sin(v.a), dx = q.x - v.x, dy = q.y - v.y, lx = dx * c + dy * n, ly = -dx * n + dy * c; if (Math.abs(lx) > d.L / 2 + 0.3 || Math.abs(ly) > d.W / 2 + 0.7 || Math.abs(s.u) < 1.5 || hyp(q.vx, q.vy) > Math.abs(s.u)) continue; q.vx = c * s.u * 1.15 - n * ly * 2; q.vy = n * s.u * 1.15 + c * ly * 2; q.spin = (ly || 1) * 5; if (!q.down) { q.down = 0.01; s.u *= 0.9; g.sound.play('wood.break', { x: q.x, y: q.y, vol: 0.7 }); g.fx.burst('wood', q.x, q.y, 0.7, 9, { sp: 4, up: 2 }); g.noise(q.x, q.y, 12, 'crash'); } }
  }
}
