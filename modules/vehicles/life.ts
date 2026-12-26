// The life of a vehicle in the world: what hits it, what flies off, what it smokes, how its headlights shine. scars.ts holds the rules, models.ts the picture.
import type { Game, Impact } from '../../src/api';
import { R, TAU, clamp, damp, hyp, mul, rx, ry, yawFrame } from '../../src/util';
import { VEHICLES } from './data';
import { drawPiece } from './models';
import { PIECES, ailing, contact, flat, fresh, fromHealth, mend, strike, weather, type Blow, type LifeOptions } from './scars';
import { running, speedOf, type Live, type SimEvent, type Vehicle } from './sim';

export interface Host { game(): Game; fleet(): Vehicle[]; live(v: Vehicle): Live; mine(): Vehicle | null; /** health lost, with all that follows from it */ hurt(v: Vehicle, n: number): void; /** the settings, null while it is off, or for a vehicle that has none */ on(v?: Vehicle): LifeOptions | null }
/** a bumper, a door or a hood on its way to the ground, or lying there */
interface Piece { i: number; v: Vehicle; bare: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; va: number; tx: number; ty: number; rest: boolean; t: number }
const LIES = 90, /** the nearest whole turn: it comes to rest the right way up */ flatOut = (a: number) => Math.round(a / TAU) * TAU;

export function life(h: Host) {
  let pieces: Piece[] = [], /** seconds a blow keeps an engine steaming */ hot = new WeakMap<Vehicle, number>(), rustT = 0, was = 0, glow: { x: number; y: number; t: number } | null = null;
  const world = (v: Vehicle, x: number, y: number) => { const c = Math.cos(v.a), n = Math.sin(v.a); return { x: v.x + c * x - n * y, y: v.y + n * x + c * y }; };
  const local = (v: Vehicle, x: number, y: number) => { const c = Math.cos(v.a), n = Math.sin(v.a), dx = x - v.x, dy = y - v.y; return { x: dx * c + dy * n, y: -dx * n + dy * c }; };
  const near = (v: Vehicle, r = 55) => { const p = h.game().player; return Math.abs(v.x - p.x) < r && Math.abs(v.y - p.y) < r; };
  const refresh = (v: Vehicle) => { const o = h.on(v); h.live(v).ail = o ? ailing(v, o.handling ?? 1) : null; };

  /** where each piece sits on the vehicle, and which way it leaves */
  function lose(v: Vehicle, i: number) {
    const g = h.game(), d = VEHICLES[v.model], s = h.live(v), side = i === 2 ? -1 : i === 3 ? 1 : 0, lx = i === 0 ? d.L / 2 + .1 : i === 1 ? -d.L / 2 - .1 : i === 4 ? d.L * .3 : d.L * .05, ly = side * (d.W / 2 + .1), at = world(v, lx, ly), c = Math.cos(v.a), n = Math.sin(v.a), out = i === 0 ? 1 : i === 1 ? -1 : 0, k = R.r(1.4, 2.6);
    const vx = (s.u * c - s.w * n) * .45 + (c * out - n * side) * k + R.r(-.6, .6), vy = (s.u * n + s.w * c) * .45 + (n * out + c * side) * k + R.r(-.6, .6);
    if (near(v)) { pieces.push({ i, v, bare: !!v.scars && v.scars.glass[side < 0 ? 2 : 3] > 1, ...at, z: i === 4 ? 1.2 : i > 1 ? .7 : .4, vx, vy, vz: i === 4 ? 4.2 : 2.4, a: v.a, va: R.r(-2.5, 2.5), tx: side ? -side * 1.5 : 0, ty: 0, rest: false, t: 0 }); const most = h.on()?.keep ?? 24, k = (g as any).gfx?.level === 1 ? Math.min(6, most) : most; while (pieces.length > k) pieces.shift(); g.sound.play('hit.metal', { ...at, vol: .7, pitch: .8 }); g.fx.burst('spark', at.x, at.y, .5, 8, { sp: 3, up: 2 }); }
    g.bus.emit('vehicleLost', { v, part: PIECES[i], ...at, a: v.a, vx, vy });
  }
  /** One blow at a place on the vehicle, in its own metres. Health is somebody else's business: this is what it leaves behind. */
  function struck(v: Vehicle, b: Blow) {
    const o = h.on(v); if (!o || !(b.dmg > 0)) return; const g = h.game(), s = h.live(v), nose = () => Math.max(v.scars?.dent[0] || 0, (v.scars?.dent[1] || 0) * .8, (v.scars?.dent[7] || 0) * .8), before = nose(), broke = strike(v, s.hpMax, b, o), at = world(v, b.x, b.y), seen = near(v), mine = v === h.mine(); if (b.dmg > 4) hot.set(v, 40);
    g.bus.emit('vehicleHurt', { v, ...at, zone: Math.round(((Math.atan2(b.y / VEHICLES[v.model].W, b.x / VEHICLES[v.model].L) / (Math.PI / 4)) + 8)) % 8, k: clamp(b.dmg / (s.hpMax * .2)), by: b.by });
    for (const e of broke) {
      const d = VEHICLES[v.model]; if (e.t === 'glass') { const w = world(v, e.i === 0 ? d.L * .16 : e.i === 1 ? -d.L * .36 : 0, e.i === 2 ? -d.W * .45 : e.i === 3 ? d.W * .45 : 0), gone = v.scars!.glass[e.i] > 1; if (seen) { g.fx.burst('glass', w.x, w.y, 1.1, gone ? 22 : 5, { sp: gone ? 3.6 : 1.8, up: 2.2, life: 1 }); g.sound.play('glass', { ...w, vol: gone ? 1 : .45, pitch: gone ? 1 : 1.3 }); } g.bus.emit('vehicleGlass', { v, ...w, i: e.i }); }
      else if (e.t === 'lamp') { const w = world(v, (e.i < 2 ? .5 : -.5) * d.L, (e.i & 1 ? .38 : -.38) * d.W); if (seen) { g.fx.burst('glass', w.x, w.y, .7, 7, { sp: 2, up: 1.4 }); g.fx.burst('spark', w.x, w.y, .7, 5, { sp: 2 }); } }
      else if (e.t === 'flat') burst(v, e.i); else if (e.t === 'lost') lose(v, e.i);
    }
    if (mine && before <= .45 && nose() > .45 && VEHICLES[v.model].kind === 'car') g.ui.toast('The radiator leaks. The engine is weaker until it is mended.', 'car');
    refresh(v);
  }
  function burst(v: Vehicle, i: number) { const g = h.game(), d = VEHICLES[v.model], w = world(v, (i < 2 ? .5 : -.5) * d.wb, d.kind === 'car' ? (i & 1 ? .45 : -.45) * d.W : 0); if (near(v)) { g.fx.burst('dust', w.x, w.y, .25, 14, { sp: 2.4, up: 1, c: '#8d8a86', life: .7 }); g.sound.play('fire.out', { ...w, vol: .7, pitch: 1.5 }); g.sound.play('hit.blunt', { ...w, vol: .6, pitch: .7 }); } if (v === h.mine()) g.ui.toast('A tire is flat. A repair kit or a garage mends it.', 'car'); g.bus.emit('vehicleFlat', { v, ...w, i }); }

  /** what the simulation says happened, turned into blows */
  function felt(v: Vehicle, evs: SimEvent[]) {
    if (!h.on(v)) return; const d = VEHICLES[v.model]; for (const e of evs) switch (e.t) {
      case 'crash': struck(v, { ...contact(v, e.nx, e.ny, e.lever), dmg: e.dmg, by: 'crash' }); break;
      case 'through': case 'smash': { const q = local(v, e.x, e.y); struck(v, { x: Math.sign(q.x || 1) * d.L / 2, y: clamp(q.y, -d.W * .3, d.W * .3), dmg: e.dmg || 0, by: 'crash' }); break; }
      case 'hit': if (e.own && e.own > .6) struck(v, { x: clamp(e.lx || 0, -d.L / 2, d.L / 2), y: clamp(e.ly || 0, -d.W / 2, d.W / 2), dmg: e.own, by: 'body' }); break;
    }
  }
  /** how far along a line a vehicle begins, or -1 */
  function meets(v: Vehicle, x: number, y: number, dx: number, dy: number, far: number): number {
    const d = VEHICLES[v.model], c = Math.cos(v.a), n = Math.sin(v.a), px = (x - v.x) * c + (y - v.y) * n, py = -(x - v.x) * n + (y - v.y) * c, qx = dx * c + dy * n, qy = -dx * n + dy * c, hx = d.L / 2, hy = d.W / 2; if (Math.abs(px) < hx && Math.abs(py) < hy) return -1; let t0 = 0, t1 = far;
    for (const [p, q, w] of [[px, qx, hx], [py, qy, hy]]) { if (Math.abs(q) < 1e-6) { if (Math.abs(p) > w) return -1; continue; } const a = (-w - p) / q, b = (w - p) / q; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } return t0 <= t1 ? t0 : -1;
  }
  /** shots, blasts and blows out of the world */
  function impact(e: Impact) {
    const o = h.on(), g = h.game(); if (!o || g.world.level || !(e.dmg > 0)) return;
    if (e.kind === 'gun') {
      if (o.shots === false || e.x0 === undefined || e.y0 === undefined) return; const dx = e.x - e.x0, dy = e.y - e.y0, l = hyp(dx, dy); if (l < .1) return; let hit: Vehicle | null = null, t = e.hit ? l : l + .6;
      for (const v of h.fleet()) { if (Math.abs(v.x - e.x0) > l + 5 || Math.abs(v.y - e.y0) > l + 5) continue; const q = meets(v, e.x0, e.y0, dx / l, dy / l, t); if (q >= 0) { hit = v; t = q; } } if (!hit) return;
      const v = hit, d = VEHICLES[v.model], q = local(v, e.x0 + dx / l * t, e.y0 + dy / l * t), wheel = Math.abs(Math.abs(q.x) - d.wb / 2) < .5, u = R.f(), z = wheel && u < .7 ? .4 : .35 + R.f() * (d.kind === 'car' ? 1.05 : .5), at = world(v, q.x, q.y);
      if (!(v === h.mine() && e.hit)) h.hurt(v, e.dmg * .3); struck(v, { ...q, z, dmg: e.dmg, by: 'gun' }); g.fx.burst('spark', at.x, at.y, z, 7, { a: Math.atan2(-dy, -dx), sp: 3, up: 1.5 }); g.sound.play('hit.metal', { ...at, vol: .45, pitch: 1.25 }); return;
    }
    if (e.kind === 'blast') {
      if (o.blasts === false) return; const r = e.r || 3; for (const v of [...h.fleet()]) { const d = VEHICLES[v.model]; if (Math.abs(v.x - e.x) > r + d.L || Math.abs(v.y - e.y) > r + d.L) continue; const q = local(v, e.x, e.y), x = clamp(q.x, -d.L / 2, d.L / 2), y = clamp(q.y, -d.W / 2, d.W / 2), far = hyp(q.x - x, q.y - y); if (far > r) continue; const k = 1 - far / r * .7, n = e.dmg * .55 * k; h.hurt(v, v === h.mine() ? n * .5 : n); struck(v, { x: far ? x : q.x, y: far ? y : q.y, dmg: Math.min(n, h.live(v).hpMax * .34), by: 'blast' }); } return;
    }
    if (e.hit || !['melee', 'claw', 'thrown', 'tree'].includes(e.kind) || e.by && e.kind === 'melee' && (e.by as any).vehicle) return;
    for (const v of h.fleet()) { const d = VEHICLES[v.model]; if (Math.abs(v.x - e.x) > 6 || Math.abs(v.y - e.y) > 6) continue; const q = local(v, e.x, e.y), m = e.kind === 'tree' ? 1 : .3; if (Math.abs(q.x) > d.L / 2 + m || Math.abs(q.y) > d.W / 2 + m) continue; const n = e.dmg * (e.kind === 'tree' ? .3 : .12); h.hurt(v, n); if (e.kind === 'tree') struck(v, { x: 0, y: 0, dmg: n, by: 'roof' }); else struck(v, { x: clamp(q.x, -d.L / 2, d.L / 2), y: clamp(q.y, -d.W / 2, d.W / 2), z: 1, dmg: e.dmg * .25, by: 'melee' }); g.sound.play('hit.metal', { x: e.x, y: e.y, vol: .7 }); g.fx.burst('spark', e.x, e.y, .9, 5, { sp: 2 }); break; }
  }

  function update(dt: number) {
    const o = h.on(); if (!o) { pieces.length = 0; return; } const g = h.game(), low = (g as any).gfx?.level === 1, me = h.mine(); glow = null;
    for (const p of pieces) { p.t += dt; if (p.rest) { if (me && hyp(p.x - me.x, p.y - me.y) < VEHICLES[me.model].L * .5) { const s = h.live(me), sp = speedOf(s); if (sp > 4) { const c = Math.cos(me.a), n = Math.sin(me.a), q = local(me, p.x, p.y); p.rest = false; p.vx = (c * s.u) * .8 - n * Math.sign(q.y || 1) * 2; p.vy = (n * s.u) * .8 + c * Math.sign(q.y || 1) * 2; p.vz = 1.5 + sp * .08; p.va = R.r(-6, 6); g.sound.play('hit.metal', { x: p.x, y: p.y, vol: .5 }); } } continue; }
      p.vz -= 11 * dt; p.z += p.vz * dt; p.a += p.va * dt; const q = g.world.slide(p.x + p.vx * dt, p.y + p.vy * dt, .25); p.x = q.x; p.y = q.y; if (q.hit) { p.vx *= .5; p.vy *= .5; }
      if (p.z > .02) { p.ty += dt * 3 * (p.i & 1 ? 1 : -1); p.tx += p.i > 1 && p.i < 4 ? (flatOut(p.tx) - p.tx) * dt * 3 : 0; } else { if (p.vz < -1.2) { g.fx.burst('spark', p.x, p.y, .1, 4, { sp: 2, up: 1 }); g.sound.play('hit.metal', { x: p.x, y: p.y, vol: clamp(-p.vz * .12, .1, .6), pitch: .9 + p.i * .06 }); } p.z = 0; p.vz = p.vz < -1.2 ? -p.vz * .32 : 0; const k = Math.exp(-dt * 3.2); p.vx *= k; p.vy *= k; p.va *= k; p.ty = damp(p.ty, flatOut(p.ty), 14, dt); p.tx = damp(p.tx, flatOut(p.tx), 14, dt); if (!p.vz && hyp(p.vx, p.vy) < .12) { p.rest = true; p.tx = flatOut(p.tx); p.ty = flatOut(p.ty); } } }
    if (pieces.length && pieces[0].t > LIES) pieces.shift();
    const now = g.day * 24 + g.hour, hours = was && now > was ? Math.min(1000, now - was) : 0; if ((rustT -= dt) <= 0 || hours > 1) { rustT = 2; was = now; if (o.rust !== false && hours) for (const v of h.fleet()) if (v.scars && h.on(v)) weather(v.scars, hours, g.weather.wet); }
    for (const v of h.fleet()) {
      if (!h.on(v)) continue; const s = h.live(v), hurt = 1 - v.hp / s.hpMax; if (!v.scars) { if (hurt < .2) continue; fromHealth(v, hurt, o); refresh(v); } if (!near(v, 45)) continue; const S = v.scars!, d = VEHICLES[v.model], sp = speedOf(s), car = d.kind === 'car', heat = hot.get(v) || 0; if (heat > 0) hot.set(v, heat - dt); const on = v === me || sp > .5;
      if (o.smoke !== false && d.kind !== 'bicycle') { const nose = Math.max(S.dent[0], S.dent[1] * .8, S.dent[7] * .8), bare = S.part[4] > 0, k = low ? .5 : 1; // steam out of a holed radiator, black smoke out of a dying engine
        const at = world(v, car ? d.L * (bare ? .33 : .42) : .1, R.r(-.25, .25) * d.W); if (car && nose > .45 && !v.wrecked && (on && running(v, s) || heat > 0) && R.ch(dt * k * (6 + nose * 9))) g.fx.burst('steam', at.x, at.y, 1, 1, { up: 2.1, sp: .3, life: 1, s: .042, c: R.ch(.5) ? '#eef2f4' : '#c9d2d8' });
        if (hurt > .66 && R.ch(dt * k * (3 + hurt * 7))) g.fx.burst('smoke', at.x, at.y, 1, 1, { up: 2.1, sp: .25, life: 1.7, s: .066, c: v.wrecked ? '#3a3a40' : R.ch(.6) ? '#26262c' : '#45454d' }); }
      if (sp > 3.5) { for (let i = 0; i < 4; i++) if (S.tire[i]) { const w = world(v, (i < 2 ? .5 : -.5) * d.wb, car ? (i & 1 ? .44 : -.44) * d.W : 0); if (!s.ground.soft && o.smoke !== false && R.ch(dt * (8 + sp * 1.6))) { g.fx.burst('spark', w.x, w.y, .08, 3, { a: v.a + Math.PI, sp: 1.5 + sp * .22, up: 1.3 }); if (v === me) glow = { ...w, t: 1 }; } if (R.ch(dt * sp * .9)) g.fx.decal('skid', w.x, w.y, .4, v.a); s.bump = Math.max(s.bump, .16 + .14 * Math.sin(s.wheel * 2.8 + i)); }
        for (let i = 0; i < 5; i++) if (S.part[i] === 1) { if (i < 2 && !s.ground.soft && R.ch(dt * sp)) { const w = world(v, (i ? -.5 : .5) * d.L, (S.dent[i ? 5 : 7] > S.dent[i ? 3 : 1] ? -.42 : .42) * d.W); g.fx.burst('spark', w.x, w.y, .06, 2, { a: v.a + Math.PI, sp: 1 + sp * .15, up: .9 }); if (v === me) glow = { ...w, t: .8 }; } if (sp > 7 && R.ch(dt * (sp - 6) * .02)) { S.part[i] = 2; S.n++; lose(v, i); } } }
    }
  }
  function draw(g: Game) { if (glow && g.world.level === 0) g.fx.light({ x: glow.x, y: glow.y, z: .3, r: 3.4, c: [1, .62, .26], i: 1.1 * glow.t * R.r(.6, 1), sh: 0 }); if (g.world.level < 0) return; const P = g.fx.parts, z = g.world.level * -3; for (const p of pieces) { if (Math.abs(p.x - g.player.x) > 44 || Math.abs(p.y - g.player.y) > 44) continue; const left = LIES - p.t; if (left < 3 && Math.sin(left * 12) > .4) continue; P.reset(); P.indoor = g.world.indoor(p.x, p.y) ? 1 : 0; const F = yawFrame(p.x, p.y, z + p.z + .03 + Math.abs(Math.sin(p.ty)) * .5 + Math.abs(Math.sin(p.tx)) * .4, p.a); drawPiece(P, mul(F, mul(rx(p.tx), ry(p.ty))), p.i, p.v, p.bare); } P.reset(); }

  /** How its headlights shine: 1 as new, less with one dead, 0 with none, and how far to the side the light that is left sits */
  function beam(v: Vehicle): { k: number; side: number; turn: number } {
    const s = h.on(v) ? v.scars : undefined; if (!s) return { k: 1, side: 0, turn: 0 }; if (VEHICLES[v.model].kind !== 'car') return { k: s.lamp[0] ? 0 : 1, side: 0, turn: 0 };
    const l = 1 - s.lamp[0], r = 1 - s.lamp[1], bad = s.dent[1] - s.dent[7]; return { k: l + r > 1 ? 1 : l + r ? .6 : 0, side: (r - l) * VEHICLES[v.model].W * .36, turn: l + r === 1 ? (l ? .5 : -.5) * .16 + bad * .05 : 0 };
  }
  return {
    struck, felt, impact, update, draw, beam, refresh, /** forgets what lies on the ground */ clear() { pieces = []; hot = new WeakMap(); was = 0; }, pieces: () => pieces,
    /** the scars to draw, null while life is off */ of: (v: Vehicle) => (h.on(v) ? v.scars ?? null : null),
    /** a blow at a place in the world */ hit(v: Vehicle, x: number, y: number, dmg: number, by: Blow['by'] = 'crash') { const d = VEHICLES[v.model], q = local(v, x, y); struck(v, { x: clamp(q.x, -d.L / 2, d.L / 2), y: clamp(q.y, -d.W / 2, d.W / 2), dmg, by }); },
    flat(v: Vehicle, i: number) { if (h.on(v) && flat(v, i)) { burst(v, i); refresh(v); } },
    mend(v: Vehicle, how: 'kit' | 'shop' | 'paint') { hot.delete(v); if (v.scars) { mend(v, how); if (!v.scars && h.on(v)) v.scars = fresh(); refresh(v); } /* whole, and not one from an old save that needs dents to fit its health */ h.game().bus.emit('vehicleMended', { v, how }); },
  };
}
