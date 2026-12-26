// Traffic, cars with an order, and pursuits, on any road network. roads.ts makes the lanes, flow.ts is everyday traffic, drivers.ts the units, chase.ts a pursuit in one call. README.md says how to use it.
import type { Game } from '../../src/api';
import { yawFrame } from '../../src/util';
import { Chases } from './chase';
import { Drivers } from './drivers';
import { Flow } from './flow';
import { Roads } from './roads';
import type { TrafficModule, TrafficOptions } from './types';
export type * from './types';

const RED = [1, 0.2, 0.14], GREEN = [0.25, 1, 0.5], GREY = '#30343d';
export function traffic(opt: TrafficOptions): TrafficModule {
  let roads = new Roads(opt.roads, opt.left, opt.lights), G: Game; const flow = new Flow(roads, opt.cars, opt), units = new Drivers(roads, opt.cars, flow), chases = new Chases(units, () => roads);
  const on = (g: Game) => g === G; // listeners of a game that is over keep quiet
  return {
    id: 'traffic', drive: units, chase: { start: (s) => chases.start(s), end: (id, how) => chases.end(id, how), get: (id) => chases.get(id) },
    trips: { send: (g, id, x, y, model) => flow.send(g, id, x, y, model), release: (id) => flow.release(id), at(id) { const q = flow.sent(id); return q ? { car: q.v, there: !!q.trip!.there, left: q.loose ? Math.hypot(q.v.x - q.trip!.x, q.v.y - q.trip!.y) : Math.max(0, q.way.left) } : null; } },
    setRoads(net) { roads = new Roads(net, opt.left, opt.lights); flow.setRoads(roads); units.setRoads(roads); },
    route(x, y, tx, ty) { const n = roads.nearest(x, y); const r = n && roads.route(n.l, n.s, tx, ty); if (!r) return null; const out: { x: number; y: number }[] = []; r.path.forEach((l, i) => { const a = i ? 0 : n.s, b = i === r.path.length - 1 ? r.end : l.len; for (let s = a; s < b; s += 4) { const p = roads.at(l, s); out.push({ x: p.x, y: p.y }); } }); out.push(roads.at(r.path[r.path.length - 1], r.end)); return out; },
    light: (node) => roads.light(node, flow.t), census: () => ({ cars: flow.seats.size, loose: [...flow.seats.values()].filter((q) => q.loose).length, waiting: [...flow.seats.values()].filter((q) => q.wait > 1).length, units: units.units.size, blocks: units.blocks.length }),
    load() { flow.clear(); units.clear(); chases.runs.clear(); }, // nothing here is saved: the road fills up again, and whoever is after the player starts again
    init(g) {
      G = g; flow.clear(); units.clear(); chases.runs.clear(); chases.g = g; (g as any).drive = units; (g as any).chase = this.chase; (g as any).trips = this.trips;
      g.bus.on('vehicleBump', (e) => { if (!on(g)) return; const mine = g.player.vehicle?.uid; for (const [v, o] of [[e.a, e.b], [e.b, e.a]]) if (flow.seats.has(v.uid)) { flow.knock(v.uid, e.speed); if (e.speed > 2) g.bus.emit('traffic.hit', { v, by: o.uid === mine ? 'player' : o.uid, speed: e.speed }); } });
      g.bus.on('noise', (e) => { if (on(g) && (e.src === 'gun' || e.src === 'blast')) flow.scare(e.x, e.y, Math.min(45, e.r)); });
      g.bus.on('carjack', (e) => { const q = flow.seats.get(e.v.uid); if (!on(g) || !q) return; flow.drop(q, false); const who = opt.driver?.(e.v); if (!who) return; const off = (x: number, y: number) => { const l = roads.nearest(x, y); return !l || l.d > l.l.half + 0.5; }, c = Math.cos(e.v.a), n = Math.sin(e.v.a), s = opt.left ? 1 : -1, at = g.world.slide(e.v.x - n * s * 1.6, e.v.y + c * s * 1.6, 0.3), half = q.way.path[0]?.half || 4, spots = [7, 2.5].flatMap((w) => [-9, 9, -18, 18, 0].map((f) => g.world.slide(e.v.x - n * s * (half + w) + c * f, e.v.y + c * s * (half + w) + n * f, 0.3))), to = spots.find((k) => off(k.x, k.y) && g.world.ray(at.x, at.y, k.x, k.y)) || spots.find((k) => off(k.x, k.y)) || spots[5]; /* not into the next car */ g.spawnPerson({ pid: 'driver.' + e.v.uid, mode: 'flee', a: e.v.a, tx: to.x, ty: to.y, ...who, x: at.x, y: at.y } as any); });
    },
    update(g, dt) { if (!dt) return; flow.sirens = [...units.units.values()].filter((u) => u.spec.car?.beacon !== false && u.goal.mode !== 'home' && u.goal.mode !== 'wait').map((u) => u.v); flow.look(g); flow.update(g, dt); chases.update(dt); units.update(g, dt, flow.things); },
    draw(g) {
      if (g.world.level < 0) return; const p = g.player, P = g.fx.parts, near = (x: number, y: number, r = 44) => Math.abs(x - p.x) < r && Math.abs(y - p.y) < r, was = P.lift; P.lift = g.world.level * -3;
      roads.nodes.forEach((n, id) => { if (!n?.lit || !near(n.x, n.y)) return; const go = roads.light(id, flow.t); for (const l of n.inn) { if (l.k !== l.of - 1) continue; const e = roads.at(l, l.len), side = (opt.left ? -1 : 1) * (l.half / l.of / 2 + 0.55), x = e.x - Math.sin(e.a) * side, y = e.y + Math.cos(e.a) * side, F = yawFrame(x, y, 0, e.a), free = go === l.phase; P.cyl(F, 0, 0, 1.45, 0.1, 2.9, GREY); P.box(F, 0, 0, 2.95, 0.24, 0.26, 0.8, '#1a1c22'); P.box(F, -0.13, 0, 3.15, 0.05, 0.18, 0.2, free ? '#4a1512' : '#ff4a30', free ? 0 : 1); P.box(F, -0.13, 0, 2.78, 0.05, 0.18, 0.2, free ? '#48ff90' : '#12402a', free ? 1 : 0); if (g.night > 0.2) g.fx.light({ x: x - Math.cos(e.a) * 0.4, y: y - Math.sin(e.a) * 0.4, z: 2.9, r: 4.5, c: free ? GREEN : RED, i: 0.9, sh: 0 }); } });
      for (const u of units.units.values()) { const b = u.spec.car?.beacon ?? ['#ff3a3a', '#3a78ff']; if (!b || !near(u.v.x, u.v.y, 48) || opt.cars.VEHICLES[u.v.model].kind !== 'car') continue; const act = u.goal.mode !== 'home' && !u.v.wrecked, k = Math.floor(g.t * 5 + u.n) % 2, z = opt.cars.roofOf(u.v.model) + 0.06, F = yawFrame(u.v.x, u.v.y, 0, u.v.a); P.box(F, -0.1, 0, z, 0.24, 1.1, 0.05, '#16181d'); for (const s of [0, 1]) P.box(F, -0.1, s ? 0.32 : -0.32, z + 0.07, 0.2, 0.42, 0.12, b[s], act && k === s ? 1 : 0.1); if (act) { const c = b[k], h = (i: number) => parseInt(c.slice(i, i + 2), 16) / 255; g.fx.light({ x: u.v.x, y: u.v.y, z: z + 1.3, r: 13, c: [h(1), h(3), h(5)], i: 0.35 + g.night * 0.55, sh: 0 }); } }
      for (const b of units.blocks) if (b.up && near(b.x, b.y, 60)) for (const q of b.planks) { const F = yawFrame(q.x, q.y, 0, q.a), h = 0.85 * (1 - q.down * 0.88), t = q.down * 0.4; for (const s of [-0.7, 0.7]) { P.limb(F, [0.22 + t, s, 0.02], [0, s, h], 0.06, 0.06, '#5a5d66'); P.limb(F, [-0.22 - t, s, 0.02], [0, s, h], 0.06, 0.06, '#5a5d66'); } for (let i = 0; i < 6; i++) P.box(F, -0.05, -0.78 + i * 0.31, h, 0.06, 0.31, 0.24, i % 2 ? '#e8e4da' : '#d2452e', 0.08); if (!q.down && g.night > 0.2 && Math.floor(g.t * 2 + q.x) % 2) { P.box(F, 0, 0, h + 0.18, 0.12, 0.12, 0.12, '#ffb03a', 1); g.fx.light({ x: q.x, y: q.y, z: 1.2, r: 3.5, c: [1, 0.65, 0.2], i: 0.8, sh: 0 }); } }
      P.lift = was;
    },
  };
}
export default traffic;
