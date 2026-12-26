// What the things of a base do: light, power, plants, water, traps, alarms, a gun, and friends who stand guard.
import { LH } from '../../src/api';
import { R, angDiff, clamp, hyp, turn, yawFrame } from '../../src/util';
import type { Builder } from './index';
import { cable } from './look';
import { solve, wire, type Grid, type Node } from './power';
import type { Thing } from './types';

/** hours one can of fuel lasts, and how many fit */ const CAN = 10, TANK = 30;
/** litres in a barrel, and how far it reaches */ const FULL = 100, WATERS = 7;
/** hours from seed to harvest: with water, and without */ const GROW = 18, DRY = 48;
/** a new electric thing joins the nearest one this close */ const NEAR = 9;
/** rounds in a sentry */ const BELT = 60, SIGHT = 11;

/** what a thing remembers while the game runs and nobody saves */
interface Now { a: number; t: number; shot: number; ring: number; live: boolean; foe: any }

export class Doings {
  on = new Set<number>(); grids: Grid[] = []; /** hours since the first midnight */ now = 0; private t = 0; private slow = 0; private temp = new Map<number, Now>(); private loops = new Set<string>(); private due: { t: number; f: () => void }[] = []; private sweep = 2; private trapT = new Map<any, number>(); private seen: number;
  constructor(private b: Builder) { const g = b.g; this.now = g.day * 24 + g.hour; this.seen = Math.min((b.base.S as any).at ?? this.now, this.now); }
  private get S() { return this.b.base.S; }
  p(t: Thing) { return this.b.base.pieces.get(t.p)!; }
  mem(t: Thing): Now { let m = this.temp.get(t.id); if (!m) this.temp.set(t.id, (m = { a: (t.rot * Math.PI) / 2 + Math.PI / 2, t: 0, shot: 0, ring: 0, live: false, foe: null })); return m; }
  electric(t: Thing) { const p = this.p(t); return !!(p.gives || p.takes || p.keeps || p.does === 'switch'); }
  later(secs: number, f: () => void) { this.due.push({ t: secs, f }); }

  /** a new thing: electric ones are wired to what is nearest */
  join(t: Thing) { if (!this.electric(t)) return; let o: Thing | null = null, d = NEAR; for (const q of this.S.things) if (q !== t && Math.abs(q.lv - t.lv) < 2 && this.electric(q)) { const k = hyp(q.x - t.x, q.y - t.y) + (q.lv === t.lv ? 0 : 3); if (k < d) { d = k; o = q; } } if (o) wire(this.S.wires, o.id, t.id); this.slow = 0; }
  gone(t: Thing) { const m = this.temp.get(t.id); if (m?.live) this.bare(t, false); this.temp.delete(t.id); this.b.g.sound.loop('base.' + t.id, 'generator', null); this.loops.delete('base.' + t.id); if (t.who) this.relieve(t); this.slow = 0; }
  /** smashed, not taken down */
  broken(t: Thing) { const g = this.b.g, at = { x: t.x, y: t.y, lv: t.lv }; if (t.p === 'generator' || this.p(t).does === 'generator') { if ((t.fuel || 0) > 1) { g.bus.emit('spill', { what: 'fuel', ...at, n: t.fuel, by: 'building' }); if (t.lv === g.world.level) g.fx.fire(t.x, t.y, 1.2, 7, 1, 'world'); } } if (t.water) g.bus.emit('spill', { what: 'water', ...at, n: t.water, by: 'building' }); }
  private bare(t: Thing, on: boolean) { this.mem(t).live = on; this.b.g.bus.emit('live', { own: true, id: 'base.' + t.id, x: t.x, y: t.y, lv: t.lv, on, by: 'building' }); }
  short(e: any) { const m = /^base\.(\d+)$/.exec(String(e?.id)); const t = m && this.S.things.find((q) => q.id === +m[1]); if (t) { this.mem(t).t = this.b.g.t + 6; this.b.g.fx.burst('spark', t.x, t.y, 0.4, 14); } }

  // ---------- every frame ----------
  update(dt: number) {
    const g = this.b.g as any, S = this.S; this.t += dt; this.now = g.day * 24 + g.hour; const dh = Math.max(0, Math.min(72, this.now - this.seen)); for (const d of [...this.due]) if ((d.t -= dt) <= 0) { this.due.splice(this.due.indexOf(d), 1); d.f(); } if (!S.things.length) { this.seen = this.now; return; }
    if ((this.slow -= dt) <= 0 || dh > 0.25) { this.slow = 0.4; this.hours(dh); this.seen = this.now; }
    for (const t of S.things) { const f = this.p(t).does; if (f === 'spikes' || f === 'shock' || f === 'alarm' || f === 'sentry') { if (Math.abs(t.x - g.player.x) < 60 && Math.abs(t.y - g.player.y) < 60) g.floors.on(t.lv, () => (this as any)[f](t, dt)); } }
    this.guards(dt); if ((this.sweep -= dt) <= 0) { this.sweep = 2; // nobody turns up inside four walls
      if (this.b.base.houses.length) g.foes = g.foes.filter((d: any) => !(d.home && !d.raid && d.st === 'idle' && !d.met && (g.world.building(d.x, d.y)?.type === 'base') && hyp(d.x - g.player.x, d.y - g.player.y) > 12 && !g.world.ray(g.player.x, g.player.y, d.x, d.y))); if (this.trapT.size > 200) this.trapT.clear(); }
  }
  /** what takes hours: fuel, batteries, water, plants. dh can be a whole night, after sleeping */
  private hours(dh: number) {
    const g = this.b.g, S = this.S, sun = (1 - g.night) * (1 - g.weather.rain * 0.5) * (1 - g.weather.fog * 0.3), day = dh > 1 ? 0.5 : sun, dry = (t: Thing) => { const x = Math.floor(t.x), y = Math.floor(t.y); return (g.world as any).idx(x, y) < 0 ? this.b.base.roofed(x, y, t.lv) : g.world.at(t.lv, () => g.world.indoor(x, y)); };
    const nodes: Node[] = []; for (const t of S.things) { const p = this.p(t); if (!this.electric(t)) continue; const out = this.mem(t).t > g.t; nodes.push({ id: t.id, gives: p.does === 'solar' ? (p.gives || 0) * day : p.gives && t.on && (t.fuel || 0) > 0 && !out ? p.gives : 0, takes: p.takes && t.on !== false && !out ? p.takes : 0, charge: t.charge || 0, keeps: p.keeps || 0, open: p.does === 'switch' && !t.on }); }
    const was = this.on, r = solve(nodes, S.wires, dh); this.on = r.on; this.grids = r.grids; for (const n of nodes) { const t = S.things.find((q) => q.id === n.id)!; if (n.keeps) t.charge = n.charge; }
    for (const t of S.things) {
      const p = this.p(t), m = this.mem(t);
      if (p.does === 'generator') { const run = !!t.on && (t.fuel || 0) > 0; if (run) { t.fuel = Math.max(0, t.fuel! - dh); if (!t.fuel) { g.ui.toast('The generator is out of fuel', 'fuel'); g.sound.play('power.down', t); } } const id = 'base.' + t.id, close = run && t.lv === g.world.level && hyp(t.x - g.player.x, t.y - g.player.y) < 45; if (close) { g.sound.loop(id, 'generator', { x: t.x, y: t.y, vol: 0.6 }); this.loops.add(id); if ((m.shot -= 0.4) <= 0) { m.shot = 5; g.noise(t.x, t.y, 13, 'generator'); } } else if (this.loops.delete(id)) g.sound.loop(id, 'generator', null); }
      else if (p.does === 'barrel') { if (!dry(t)) t.water = Math.min(FULL, (t.water || 0) + g.weather.rain * dh * 40); }
      else if (p.does === 'planter' && t.grown !== undefined && t.grown < 1) {
        let wet = !dry(t) && g.weather.rain > 0.1; if (!wet) { const q = S.things.find((o) => this.p(o).does === 'barrel' && o.lv === t.lv && (o.water || 0) > 0 && hyp(o.x - t.x, o.y - t.y) < WATERS); if (q) { q.water = Math.max(0, q.water! - dh * 1.5); wet = true; } }
        const a = t.grown; t.grown = Math.min(1, a + dh / (wet ? GROW : DRY)); if ((a < 0.34) !== (t.grown < 0.34) || t.grown === 1) this.b.show(t);
      } else if (p.does === 'shock') { const on = this.on.has(t.id); if (on !== m.live) this.bare(t, on); }
      if (p.takes && was.has(t.id) && !this.on.has(t.id) && t.on !== false && t.lv === g.world.level && hyp(t.x - g.player.x, t.y - g.player.y) < 20) g.sound.play('power.down', { x: t.x, y: t.y, vol: 0.5 });
    }
  }

  // ---------- traps ----------
  private under(t: Thing) { const q = t.rot & 1, hx = q ? 0.55 : 1.05, hy = q ? 1.05 : 0.55, a = this.p(t).does === 'shock' ? 0.65 : 0; return (o: any) => Math.abs(o.x - t.x) < (a || hx) && Math.abs(o.y - t.y) < (a || hy); }
  private due_(t: Thing, o: any, gap: number) { const k = this.trapT.get(o); if (k !== undefined && k > this.b.g.t) return false; this.trapT.set(o, this.b.g.t + gap); void t; return true; }
  spikes(t: Thing, dt: number) {
    const g = this.b.g as any, on = this.under(t); for (const d of g.foes) if (!d.dead && on(d)) { d.x -= d.vx * dt * 0.55; d.y -= d.vy * dt * 0.55; if (hyp(d.vx, d.vy) > 0.2 && this.due_(t, d, 0.7)) { g.hurt(d, 16, { kind: 'skill', from: t, stagger: 0.25, status: { bleed: 3 } }); g.sound.play('trap.snap', { x: d.x, y: d.y, vol: 0.5 }); this.b.hurtThing(t, 6, 'claw'); } }
    const p = g.player; if (t.lv === g.world.level && !p.vehicle && on(p)) { p.vx *= 1 - dt * 5; p.vy *= 1 - dt * 5; }
  }
  shock(t: Thing) {
    if (!this.on.has(t.id)) return; const g = this.b.g as any, on = this.under(t), zap = (o: any) => { g.fx.burst('spark', o.x, o.y, 0.5, 16, { sp: 3 }); g.sound.play('wire.cut', { x: o.x, y: o.y }); g.flashes.push({ x: o.x, y: o.y, r: 5, t: 0.1 }); this.mem(t).ring = g.t + 0.2; };
    for (const d of g.foes) if (!d.dead && on(d) && this.due_(t, d, 1.1)) { zap(d); g.hurt(d, 26, { kind: 'skill', from: t, stagger: 1.6 }); }
    for (const o of g.people) if (!o.dead && o.fi && g.isFoe(o) && on(o) && this.due_(t, o, 1.5)) { zap(o); g.hitPerson(o, 20, { kind: 'skill', from: t, stagger: 1.4 }); }
  }
  alarm(t: Thing, dt: number) {
    const g = this.b.g as any, m = this.mem(t); if (m.ring > 0) { m.ring -= dt; if ((m.shot -= dt) <= 0) { m.shot = 1.1; g.sound.play('bell.alarm', { x: t.x, y: t.y, vol: 0.8 }); } return; } if (t.on === false || m.t > g.t) return;
    if (g.foes.some((d: any) => !d.dead && hyp(d.x - t.x, d.y - t.y) < 10) || g.people.some((o: any) => !o.dead && o.fi && g.isFoe(o) && hyp(o.x - t.x, o.y - t.y) < 10)) { m.ring = 3.6; m.shot = 0; m.t = g.t + 25; g.noise(t.x, t.y, 16, 'alarm'); g.ui.toast('Your alarm bell is ringing', 'star'); g.bus.emit('baseAlarm', { x: t.x, y: t.y, lv: t.lv }); }
  }
  sentry(t: Thing, dt: number) {
    const g = this.b.g as any, m = this.mem(t), w = g.world; if (!this.on.has(t.id) || !(t.rounds! > 0) || t.on === false) { m.foe = null; return; } m.shot -= dt; m.t -= dt;
    if (!m.foe || m.foe.dead || hyp(m.foe.x - t.x, m.foe.y - t.y) > SIGHT + 1 || m.t <= 0) { m.t = 0.35; m.foe = null; let d = SIGHT; for (const o of [...g.foes, ...g.people.filter((q: any) => q.fi && g.isFoe(q) && !q.yield)]) { if (o.dead) continue; const k = hyp(o.x - t.x, o.y - t.y); if (k < d && w.ray(t.x, t.y, o.x, o.y)) { d = k; m.foe = o; } } }
    if (!m.foe) { m.a += dt * 0.5 * Math.sin(g.t * 0.7 + t.id); return; } const a = Math.atan2(m.foe.y - t.y, m.foe.x - t.x); m.a = turn(m.a, a, dt * 9); if (m.shot > 0 || Math.abs(angDiff(m.a, a)) > 0.15) return;
    m.shot = 0.26; t.rounds!--; const x = t.x + Math.cos(m.a) * 0.6, y = t.y + Math.sin(m.a) * 0.6, o = m.foe; if (t.lv === w.level) g.tracer(x, y, o.x, o.y); g.flashes.push({ x, y, r: 6, t: 0.07 }); g.fx.burst('spark', x, y, 1, 3, { a: m.a, sp: 4 }); g.sound.play('pistol', { x, y, vol: 0.6, pitch: 1.25 }); g.noise(t.x, t.y, 20, 'ally');
    if (o.affix) g.hurt(o, 13, { kind: 'person', from: t, knock: 0.7, stagger: 0.12 }); else g.hitPerson(o, 9, { kind: 'gun', from: t }); if (!t.rounds) g.ui.toast('A sentry gun is empty', 'shells');
  }

  // ---------- friends on guard ----------
  private relieve(t: Thing) { const o: any = this.b.g.person(t.who!); if (o) { o.guard = undefined; if (o.mode === 'wait' || o.mode === 'walk') this.tell(o, 'with'); } delete t.who; }
  private tell(o: any, to: 'wait' | 'with') { const c = (this.b.g as any).ppl; if (c?.send && c.people?.S?.people?.[o.pid]) { c.send(o.pid, to); } o.mode = to === 'wait' ? 'wait' : 'follow'; o.path = null; }
  private post(t: Thing, o: any) { for (const q of this.S.things) if (q.who === o.pid) delete q.who; t.who = o.pid; this.tell(o, 'wait'); o.say = { text: 'I have got this.', t: 2.5 }; }
  private guards(dt: number) {
    const g = this.b.g as any; for (const t of this.S.things) {
      if (!t.who || t.lv !== g.world.level) continue; const o: any = g.person(t.who); if (!o) continue; if (o.dead) { delete t.who; continue; } if (o.mode === 'follow') { delete t.who; continue; } if (o.mode !== 'wait') continue; const m = this.mem(t); m.t -= dt; if (o.atk > 0 || g.foes.some((d: any) => !d.dead && d.st === 'chase' && hyp(d.x - o.x, d.y - o.y) < 9)) { m.foe = null; continue; }
      // calm: walk to what is broken and mend it, then back to the post
      if (!m.foe && m.t <= 0) { m.t = 1.5; m.foe = this.b.damaged(t.x, t.y, 12)[0] || null; m.shot = 9; } const to = m.foe || { x: t.x + 0.5, y: t.y + 0.6 }, d = hyp(to.x - o.x, to.y - o.y); m.shot -= dt;
      if (d > (m.foe ? 1.2 : 0.5)) { const s = g.world.clearWalk(o.x, o.y, to.x, to.y) ? [to] : (o.path = o.path?.length && (o.pt -= dt) > 0 ? o.path : ((o.pt = 1.4), g.world.path(o.x, o.y, to.x, to.y))) || [to], q = s[0], l = hyp(q.x - o.x, q.y - o.y) || 1, n = g.world.slide(o.x + ((q.x - o.x) / l) * 2 * dt, o.y + ((q.y - o.y) / l) * 2 * dt, o.r); if (l < 0.4 && s.length > 1) s.shift(); o.a = turn(o.a, Math.atan2(q.y - o.y, q.x - o.x), dt * 8); o.ph += hyp(n.x - o.x, n.y - o.y) * 2.75; o.amp = 0.8; o.x = n.x; o.y = n.y; if (m.shot <= 0) m.foe = null; }
      else if (m.foe && m.shot < 8.2) { const q = m.foe, items = g.items.scrap; g.items.scrap = Math.max(1, items || 0); this.b.mend(q); g.items.scrap = items; m.foe = null; m.t = 1; }
    }
  }

  // ---------- the use key ----------
  acts() {
    const g = this.b.g as any, L: any[] = [], p = g.player; if (p.vehicle) return L; const has = (k: string) => g.has(k), use = (k: string, n = 1) => { g.items[k] = has(k) - n; };
    for (const t of this.S.things) {
      if (t.lv !== g.world.level || Math.abs(t.x - p.x) > 3 || Math.abs(t.y - p.y) > 3) continue; const q = this.p(t), at = { x: t.x, y: t.y, r: 1.7, pr: 0.25, h: 1 }, flip = (a: string, b: string) => L.push({ ...at, label: t.on === false ? a : b, go: () => { t.on = t.on === false; this.slow = 0; g.sound.play('ui.move', t); } });
      switch (q.does) {
        case 'bed': L.push({ ...at, label: 'Sleep', go: () => { g.flags.homeAt = { x: t.x + (t.rot & 1 ? 0 : 0.9), y: t.y + (t.rot & 1 ? 0.9 : 0), lv: t.lv }; (g.ui.sleep || g.ui.camp)?.(); } }); break;
        case 'generator': if ((t.fuel || 0) <= TANK - CAN && has('fuel')) L.push({ ...at, label: 'Pour in fuel', go: () => { use('fuel'); t.fuel = (t.fuel || 0) + CAN; t.on = true; this.slow = 0; g.sound.play('pump', t); } }); else if ((t.fuel || 0) > 0) flip('Start the generator', 'Stop the generator'); else L.push({ ...at, label: 'The generator needs fuel', go: () => g.ui.toast('You have no fuel', 'fuel') }); break;
        case 'switch': flip('Switch on', 'Switch off'); break;
        case 'lamp': case 'flood': flip('Lamp on', 'Lamp off'); break;
        case 'alarm': flip('Set the alarm', 'Silence the alarm'); break;
        case 'sentry': { const n = Math.min(BELT - (t.rounds || 0), has('rounds')); if (n > 0 && (t.rounds || 0) < BELT - 9) L.push({ ...at, label: 'Load the gun', go: () => { use('rounds', n); t.rounds = (t.rounds || 0) + n; g.sound.play('reload', t); } }); else if (!t.rounds) L.push({ ...at, label: 'The gun needs rounds', go: () => g.ui.toast('You have no rounds', 'shells') }); else flip('Arm the gun', 'Disarm the gun'); break; }
        case 'planter': if (t.grown === undefined) L.push({ ...at, label: 'Plant vegetables', go: () => { t.grown = 0.01; this.b.show(t); g.sound.play('step.leaves', t); } }); else if (t.grown >= 1) L.push({ ...at, label: 'Harvest', go: () => { t.grown = 0.01; g.give('food', 3); this.b.show(t); g.sound.play('loot', t); g.fx.burst('leaf', t.x, t.y, 0.7, 10); g.bus.emit('harvest', { x: t.x, y: t.y }); } }); break;
        case 'post': { if (t.who) L.push({ ...at, label: 'Call the guard off', go: () => this.relieve(t) }); else { const o = g.people.filter((q: any) => q.mode === 'follow' && !q.dead).sort((a: any, b: any) => hyp(a.x - t.x, a.y - t.y) - hyp(b.x - t.x, b.y - t.y))[0]; if (o) L.push({ ...at, label: 'Stand guard here', go: () => this.post(t, o) }); } break; }
      }
    }
    return L;
  }
  /** one line about a thing, for build mode */
  about(t: Thing): string {
    const p = this.p(t); switch (p.does) {
      case 'generator': return (t.fuel || 0) > 0 ? `Hours of fuel: ${Math.ceil(t.fuel!)}` : 'No fuel'; case 'battery': return `Charge ${Math.round(((t.charge || 0) / (p.keeps || 1)) * 100)} percent`; case 'barrel': return `Water ${Math.round(t.water || 0)} percent`;
      case 'planter': return t.grown === undefined ? 'Nothing planted' : t.grown >= 1 ? 'Ready to harvest' : `Grown ${Math.round(t.grown * 100)} percent`; case 'sentry': return !this.on.has(t.id) ? 'No power' : `Rounds left: ${t.rounds || 0}`;
    } if (!this.electric(t)) return ''; const q = this.grids.find((o) => o.ids.includes(t.id)); return !q ? 'Cut off' : p.takes && !this.on.has(t.id) ? 'No power' : `Power: ${Math.round(q.fed)} of ${Math.round(q.gives)} in use`;
  }

  // ---------- drawing ----------
  /** where the wire is tied */ private peg(t: Thing) { return ({ lamp: 1.5, flood: 2.7, generator: 0.95, solar: 0.7, battery: 0.72, switch: 1.3, sentry: 0.62, shock: 0.08 } as any)[this.p(t).does || ''] ?? 0.6; }
  draw() {
    const g = this.b.g as any, P = g.fx.parts, lv = g.world.level, cam = g.cam, near = (t: Thing) => Math.abs(t.x - cam.x) < 34 && Math.abs(t.y - cam.y) < 34 && t.lv <= lv, up = (t: Thing) => (t.lv - lv) * LH;
    for (const [a, b] of this.S.wires) { const p = this.S.things.find((t) => t.id === a), q = this.S.things.find((t) => t.id === b); if (!p || !q || !near(p) || !near(q)) continue; const on = this.on.has(a) && this.on.has(b); P.shadow = 0; P.indoor = g.world.indoor(p.x, p.y) && p.lv === lv ? 1 : 0; cable(P, [p.x, p.y, this.peg(p) + up(p)], [q.x, q.y, this.peg(q) + up(q)], this.b.building ? (on ? '#ffd24a' : '#c05a40') : '#23262e', this.b.building ? 0.8 : 0); } P.reset();
    for (const t of this.S.things) {
      if (!near(t)) continue; const f = this.p(t).does, on = this.on.has(t.id) && t.on !== false, z = up(t), F = yawFrame(t.x, t.y, z, (t.rot * Math.PI) / 2), lk = clamp(g.night * 1.6 + g.weather.rain * 0.3), ind = g.world.at(t.lv, () => g.world.indoor(t.x, t.y)); P.indoor = ind ? 1 : 0; P.shadow = f === 'sentry' ? 1 : 0; // a glowing shade would throw the shadow of its own light
      const lit = (o: any) => g.fx.light({ ...o, z: o.z, ...(t.lv === lv ? {} : { lv: t.lv, base: z, z: o.z + z }), still: 'base.' + t.id });
      if (f === 'lamp' && on) { P.box(F, 0, 0, 1.5, 0.38, 0.38, 0.27, '#ffdf9a', 1); lit({ x: t.x, y: t.y + 0.01, z: 1.75, r: 7.5, c: [1, 0.74, 0.42], i: 1.5 * (0.3 + 0.7 * (ind ? Math.max(0.35, lk) : lk)) }); }
      else if (f === 'flood' && on) { for (const s of [-1, 1]) P.box(F, s * 0.24, 0.16, 2.98, 0.34, 0.03, 0.27, '#fff3cf', 1); const a = (t.rot * Math.PI) / 2 + Math.PI / 2; if (lk > 0.02) lit({ x: t.x + Math.cos(a) * 0.5, y: t.y + Math.sin(a) * 0.5, z: 3, r: 16, c: [1, 0.93, 0.78], i: 2.4 * lk, dir: a, cone: 1 }); }
      else if (f === 'fire') { const k = 0.82 + 0.18 * Math.sin(g.t * 13 + t.id) * Math.sin(g.t * 7.7 + t.id * 2); lit({ x: t.x, y: t.y, z: 0.7, r: 8.5, c: [1, 0.52, 0.2], i: 1.8 * k * (0.5 + lk * 0.5) }); if (t.lv === lv && R.ch((g.dt || 0) * 9)) g.fx.flame(t.x + R.r(-0.15, 0.15), t.y + R.r(-0.15, 0.15), 0.15, 0.55); }
      else if (f === 'switch') P.box(F, 0.08, 0.13, 1.18, 0.07, 0.03, 0.07, t.on === false ? '#ff5a3c' : '#6dff7a', 0.9);
      else if (f === 'battery') { const k = (t.charge || 0) / (this.p(t).keeps || 1); for (let i = 0; i < 4; i++) P.box(F, -0.18 + i * 0.12, 0.3, 0.35, 0.08, 0.02, 0.2, k > i / 4 + 0.02 ? '#6dff7a' : '#27303a', k > i / 4 + 0.02 ? 0.9 : 0); }
      else if (f === 'generator' && t.on && (t.fuel || 0) > 0) { P.box(F, -0.44, 0.32, 0.72, 0.08, 0.03, 0.06, '#6dff7a', 1); if (t.lv === lv && R.ch((g.dt || 0) * 1.5)) g.fx.burst('smoke', t.x + 0.4, t.y - 0.2, 1.4, 1, { up: 0.6, sp: 0.2 }); }
      else if (f === 'sentry') { const m = this.mem(t), H = yawFrame(t.x, t.y, z, m.a), kick = m.shot > 0.18 ? -0.06 : 0; P.box(H, kick, 0, 0.93, 0.46, 0.3, 0.3, '#5d6975', 0); P.box(H, 0.42 + kick, 0, 0.95, 0.5, 0.08, 0.08, '#2c3038'); P.box(H, -0.05, 0.22, 0.9, 0.24, 0.16, 0.22, '#7a6a3a'); P.box(H, 0.2, 0, 1.12, 0.08, 0.1, 0.07, on && t.rounds ? (m.foe ? '#ff3a2a' : '#6dff7a') : '#333', on && t.rounds ? 1 : 0); if (m.foe) lit({ x: t.x, y: t.y, z: 1.2, r: 2, c: [1, 0.2, 0.1], i: 0.5, sh: 0 }); }
      else if (f === 'shock' && on) { const m = this.mem(t); for (const s of [-0.3, 0, 0.3]) P.box(F, s, 0, 0.075, 0.03, 0.84, 0.008, '#8fd0ff', 0.45 + 0.3 * Math.sin(g.t * 9 + s * 5)); if (m.ring > g.t) lit({ x: t.x, y: t.y, z: 0.5, r: 5, c: [0.5, 0.75, 1], i: 2, sh: 0 }); else if (t.lv === lv && R.ch((g.dt || 0) * 1.2)) g.fx.burst('spark', t.x + R.r(-0.4, 0.4), t.y + R.r(-0.4, 0.4), 0.12, 2, { sp: 1 }); }
      else if (f === 'alarm') { const m = this.mem(t); if (m.ring > 0) lit({ x: t.x, y: t.y, z: 2, r: 6, c: [1, 0.25, 0.15], i: 1 + Math.sin(g.t * 18), sh: 0 }); }
    }
    P.reset();
  }
}
