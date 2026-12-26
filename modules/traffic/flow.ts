// Everyday traffic. A car keeps to its lane, its distance and its turn at the crossing. When something hits it, it becomes a car like yours, with a shaken driver who finds the way back.
import type { Game } from '../../src/api';
import { angDiff, clamp, hyp } from '../../src/util';
import { Way, halt, place, type Thing } from './pilot';
import { isTurn, type Lane, type Roads } from './roads';
import type { Car, CarDef, CarInput, CarLive, Cars, TrafficOptions } from './types';

export interface Seat { v: Car; d: CarDef; way: Way; sp: number; /** metres beside the lane, to the right */ side: number; aim: number; /** 0 slow to 1 pushy */ mood: number; wait: number; honk: number; shock: number; loose: boolean; holds: { node: number; turn: Lane; t: number }[]; hurry: number; /** something stands in the lane and cannot be passed now: metres to it from the front bumper */ hold: number; /** and there is no way past it at all */ shut: boolean; /** turning around: the lane it is turning into */ back?: Lane; /** 1 forwards, -1 backwards */ gear: number; /** seconds off the lane */ lost: number; /** close behind this car, and for how many seconds */ by?: string; /** this car keeps it out of the crossing */ bar?: string; jam: number; /** how often it backed up for somebody without getting anywhere since */ tries: number; /** its speed over the last few seconds */ pace: number; /** backing up to let that one out: metres still to go, then seconds to wait */ yield: number; polite: number; after?: string; /** seconds for which it takes a person in its way for somebody who stays, and where that one stands */ sure: number; sx: number; sy: number; /** where it was sent */ trip?: { id: string; x: number; y: number; there: boolean } }
/** nearer than this can be on the screen */ export const VIEW = 54;
const NEAR = 56, FAR = 125, GONE = 150;
/** how busy the roads are over the day, by hour */
const DAY = [0.25, 0.18, 0.12, 0.12, 0.15, 0.3, 0.6, 0.95, 1, 0.8, 0.7, 0.75, 0.85, 0.8, 0.75, 0.8, 0.95, 1, 0.95, 0.8, 0.65, 0.55, 0.45, 0.35];
export const busyAt = (g: { hour: number; weather: { rain: number } }) => { const h = Math.floor(g.hour) % 24, k = g.hour % 1; return (DAY[h] * (1 - k) + DAY[(h + 1) % 24] * k) * (1 - g.weather.rain * 0.25); };

export class Flow {
  seats = new Map<string, Seat>(); /** left behind, until nobody looks */ litter: Car[] = []; things: Thing[] = []; t = 0; /** vehicles with a beacon on, others make room for them */ sirens: Car[] = [];
  private held: Map<string, Lane>[] = []; private spawnT = 0; private last = { x: 1e9, y: 0 };
  constructor(public roads: Roads, private cars: Cars, private opt: TrafficOptions, private rnd: () => number = Math.random) {}
  clear() { this.seats.clear(); this.held = []; this.litter = []; this.last.x = 1e9; }
  setRoads(r: Roads) { this.roads = r; this.held = []; for (const q of [...this.seats.values()]) { q.holds = []; const n = r.nearest(q.v.x, q.v.y, q.v.a, 6); if (!n) { this.drop(q, true); continue; } q.way = new Way(r); q.way.set([n.l], n.s); this.plan(q); } }

  /** everything solid that moves or was left near the player, as circles */
  look(g: Game) {
    const p = g.player, out: Thing[] = [];
    for (const v of this.cars.fleet()) { if (Math.abs(v.x - p.x) > GONE || Math.abs(v.y - p.y) > GONE) continue; const d = this.cars.VEHICLES[v.model], s = this.cars.live(v), c = Math.cos(v.a), n = Math.sin(v.a), q = this.seats.get(v.uid), k = Math.max(2, Math.ceil(d.L / d.W)), mine = p.vehicle?.uid === v.uid, vx = mine ? p.vx : s.u * c - s.w * n, vy = mine ? p.vy : s.u * n + s.w * c, still = !q || q.loose || !!q.trip?.there; for (let i = 0; i < k; i++) { const o = (i / (k - 1) - 0.5) * (d.L - d.W); out.push({ x: v.x + c * o, y: v.y + n * o, r: d.W / 2, vx, vy, uid: v.uid, still, mine }); } }
    if (!p.vehicle && !g.world.level) out.push({ x: p.x, y: p.y, r: 0.3, vx: p.vx, vy: p.vy, still: true }); for (const o of [...g.people, ...g.foes, ...g.animals]) if (!o.dead && !o.lv && o.r > 0.15 /* a crow on the road stops nobody */ && !(o as any).riding && !(o as any).hidden) out.push({ x: o.x, y: o.y, r: 0.3, vx: 0, vy: 0, still: true, wild: (o as any).flee !== undefined && !(o as any).ally ? o : undefined }); this.things = out;
  }
  /** a deer that grazes on the road gets out of the way of a car that waits for it: to the nearer side, and it looks for grass there from then on */
  private shoo(q: Seat, a: any) { if (a.flee > 0.5) return; const { v } = q, c = Math.cos(v.a), n = Math.sin(v.a), side = -(a.x - v.x) * n + (a.y - v.y) * c < 0 ? -1 : 1, x = -n * side, y = c * side; a.flee = 2.5; a.fx = a.x - x * 4; a.fy = a.y - y * 4; a.hx = a.x + x * 14; a.hy = a.y + y * 14; }

  /** the lanes ahead of it: to where it was sent, or wherever it likes */
  private plan(q: Seat) {
    const { way, trip } = q, r = trip && this.roads.route(way.path[0], way.s, trip.x, trip.y); way.end = undefined; if (!r) { q.trip = undefined; way.extend(this.rnd); return; }
    const last = r.path[r.path.length - 1]; way.set(r.path, way.s, clamp(r.end + q.d.wb / 2, Math.min(20, last.len / 2), Math.max(last.len - 18, last.len / 2)) /* clear of the crossings, where cars queue */); trip.there = false;
  }
  /** Sends a car to a place, where it pulls over and waits. It comes from out of sight, or is the one that has this id already. */
  send(g: Game, id: string, x: number, y: number, model?: string): boolean {
    let q = this.sent(id); const goal = this.roads.nearest(x, y); if (!goal) return false;
    if (!q) { const p = g.player, spots = this.roads.ring(x, y, 0, FAR).filter((o) => hyp(o.x - p.x, o.y - p.y) > NEAR && !this.cars.fleet().some((v) => hyp(v.x - o.x, v.y - o.y) < 12)); let best = 1e9, from: (typeof spots)[number] | null = null; for (let i = 0; i < 12 && spots.length; i++) { const o = spots[Math.floor(this.rnd() * spots.length)], w = this.roads.route(o.l, o.s, x, y); if (w && w.len < best) { best = w.len; from = o; } } q = (from && this.add(from.l, from.s, model)) || undefined; if (!q) return false; }
    q.trip = { id, x, y, there: false }; q.wait = 0; if (!q.loose) { while (isTurn(q.way.path[0]) && !q.way.path[1]) q.way.extend(this.rnd, 2); this.plan(q); } return !!q.trip;
  }
  /** the car with that id */
  sent(id: string) { for (const q of this.seats.values()) if (q.trip?.id === id) return q; }
  private arrive(g: Game, q: Seat) { const t = q.trip!; if (t.there) return; t.there = true; g.bus.emit('traffic.arrived', { id: t.id, v: q.v }); }
  /** back into everyday traffic */
  release(id: string) { const q = this.sent(id); if (!q) return; q.trip = undefined; q.wait = 0; q.way.end = undefined; q.way.extend(this.rnd); }

  add(l: Lane, s: number, model?: string): Seat | null {
    const mix = this.opt.mix || { wagon: 6, pickup: 3, muscle: 1, camper: 1, bus: 0.5 }; if (!model) { let k = this.rnd() * Object.values(mix).reduce((a, b) => a + b, 0); model = Object.keys(mix)[0]; for (const m in mix) if ((k -= mix[m]) < 0) { model = m; break; } }
    const d = this.cars.VEHICLES[model], p = this.roads.at(l, s); if (!d || d.L > l.len) return null; const v = this.cars.spawn(model, p.x, p.y, p.a); v.guest = true; v.lights = true; this.cars.rails.add(v.uid);
    const way = new Way(this.roads); way.set([l], s); way.extend(this.rnd); const q: Seat = { v, d, way, sp: l.speed * 0.8, side: 0, aim: 0, mood: this.rnd(), wait: 0, honk: 0, shock: 0, loose: false, holds: [], hurry: 0, hold: 1e9, shut: false, gear: 1, lost: 0, jam: 0, tries: 0, pace: l.speed * 0.8, yield: 0, polite: 0, sure: 0, sx: 0, sy: 0 }; place(v, this.cars.live(v), d, way, q.sp, 0, 0, true); this.seats.set(v.uid, q); return q;
  }
  /** forgets the driver; the car goes too, or stays where it is until nobody looks */
  drop(q: Seat, gone: boolean) { for (const h of q.holds) this.held[h.node]?.delete(q.v.uid); q.holds = []; this.seats.delete(q.v.uid); if (gone) this.cars.remove(q.v); else if (!q.v.owned) { this.cars.rails.delete(q.v.uid); this.litter.push(q.v); } }
  /** off the lane, and at the wheel: past whatever is there, or back the way it came */
  private byHand(q: Seat, back?: Lane) { q.loose = true; q.shock = q.lost = q.tries = 0; q.gear = -1; q.back = back; for (const h of q.holds) this.held[h.node]?.delete(q.v.uid); q.holds = []; this.cars.rails.delete(q.v.uid); }
  /** hit hard enough to leave the lane */
  knock(uid: string, speed: number) { const q = this.seats.get(uid); if (!q) return; if (!q.loose && !this.cars.rails.has(uid)) { q.loose = true; for (const h of q.holds) this.held[h.node]?.delete(uid); q.holds = []; } if (q.loose) q.shock = Math.max(q.shock, clamp(speed * 0.35, 0.8, 4)); }
  /** a shot or a blast: those who can, leave in a hurry */
  scare(x: number, y: number, r: number) { for (const q of this.seats.values()) if (hyp(q.v.x - x, q.v.y - y) < r) q.hurry = 7; }

  /** metres of free road ahead of the front bumper, and what ends them */
  private ahead(q: Seat, range: number, side: number): { gap: number; by: Thing | null } {
    const { v, d, way } = q, over = (d.L - d.wb) / 2, near = this.things.filter((o) => o.uid !== v.uid && Math.abs(o.x - v.x) < range + 7 && Math.abs(o.y - v.y) < range + 7); if (!near.length) return { gap: 1e9, by: null };
    for (let s = 0.6; s < range + over; s += 1.1) { const p = way.point(way.s + s), n = Math.sin(p.a), c = Math.cos(p.a), x = p.x - n * side, y = p.y + c * side; for (const o of near) { const dx = o.x - x, dy = o.y - y, a = dx * c + dy * n, b = -dx * n + dy * c; if (a > -0.6 && a < 0.9 && Math.abs(b) < o.r + d.W / 2 + 0.18) { const on = Math.max(0, o.vx * c + o.vy * n); return { gap: Math.max(0, s + a - o.r - over) + (on * on) / 13, by: o }; } } }
    return { gap: 1e9, by: null };
  }
  /** How far beside the lane this car has to keep to get past whatever stands in it: 0 when nothing does, or when there is no room now, and then q.hold says how far it is. */
  private round(q: Seat, range: number, mid: number): number {
    const { v, d, way } = q, first = way.path[0], curve = isTurn(first), lane = curve ? way.path[1] : first, s0 = curve ? way.s - first.len : way.s, over = (d.L - d.wb) / 2; q.hold = 1e9; q.shut = false; if (!lane || s0 < -9) return 0; // from the last bit of a curve it looks into the next road
    const near = this.things.filter((o) => o.uid !== v.uid && hyp(o.vx, o.vy) < 0.5 && Math.abs(o.x - v.x) < range + 7 && Math.abs(o.y - v.y) < range + 7 && this.stays(o, q)); if (!near.length) return 0;
    let lo = 0, hi = 0, from = 1e9, end = -1e9; // how far it reaches to the left and right of the lane's middle, and along it
    for (let s = -d.wb - over - 0.6; s < Math.min(range, lane.len - s0 + 1); s += 1) {
      if (s0 + s < 0) continue; const p = this.roads.at(lane, s0 + s), n = Math.sin(p.a), c = Math.cos(p.a);
      for (const o of near) { const dx = o.x - p.x, dy = o.y - p.y, a = dx * c + dy * n, b = -dx * n + dy * c, w = o.r + d.W / 2 + 0.27 + d.L * 0.03; if (Math.abs(a) > 0.55 + o.r * 0.5 || b + w < lo || b - w > hi) continue; lo = Math.min(lo, b - w); hi = Math.max(hi, b + w); from = Math.min(from, s - o.r); end = Math.max(end, s + o.r); }
    }
    if (from > 1e8) return 0; const kerb = Math.max(0.2, (lane.half / lane.of - d.W) / 2 + 0.15), out = mid < 0 ? hi : -lo, inn = mid < 0 ? -lo : hi;
    const free = (side: number) => this.ahead(q, Math.max(6, end + 3), side).gap > Math.max(4, end + 1); // nobody else is there already
    for (const side of [mid * inn, -mid * out]) if (from < over + 0.3 && Math.abs(q.side) > 0.15 && Math.abs(q.side - side) < 0.5) return side; // already beside it: on, and past
    if (out <= kerb && out <= inn && free(-mid * out)) return -mid * out; q.shut = inn > 3.7;
    const full = Math.abs(q.side) < 0.3 && [...this.seats.values()].some((o) => { const tail = o.way.s - (o.d.L + o.d.wb) / 2 - s0; return o !== q && !o.loose && !o.trip?.there && o.way.path[0] === lane && o.sp < 1.5 && tail > end - 1 && tail < end + d.L * 1.5 + 2.5; }); // a queue right behind it: no room to get back into the lane and straighten out
    if (!q.shut && !full && (inn <= kerb || this.roomFor(q, lane, s0, end)) && (Math.abs(q.side - mid * inn) < 0.4 || free(mid * inn))) return mid * inn; q.hold = Math.max(0, from - over); return 0;
  }
  /** metres of free ground right in front of it (1) or behind it (-1), up to 7 */
  private space(q: Seat, dir: number): number { const { v, d } = q, c = Math.cos(v.a) * dir, n = Math.sin(v.a) * dir; let gap = 7; for (const o of this.things) { if (o.uid === v.uid) continue; const dx = o.x - v.x, dy = o.y - v.y, a = dx * c + dy * n - d.L / 2 - o.r, b = Math.abs(-dx * n + dy * c); if (a > -o.r - 1 && a < gap && b < o.r + d.W / 2 + 0.2) gap = a; } return gap; }
  /** Turning around in the road, forwards and backwards, until it points down that lane. Then null. */
  private about(q: Seat, s: CarLive, lane: Lane): CarInput | null {
    const { v, d } = q, R = this.roads, p = R.at(lane, R.on(lane, v.x, v.y).s), turn = R.left ? 1 : -1; if (Math.abs(angDiff(v.a, p.a)) < 0.6) return null;
    const x = v.x + (Math.cos(v.a) * d.L * q.gear) / 2, y = v.y + (Math.sin(v.a) * d.L * q.gear) / 2, mid = (turn * lane.half) / lane.of / 2, off = -(x - p.x) * Math.sin(p.a) + (y - p.y) * Math.cos(p.a) - mid, goes = Math.sin(angDiff(p.a, v.a)) * q.gear; // the bumper, from the middle of the road, and which way that moves
    if (this.space(q, q.gear) < 0.6 || (off * goes > 0 && Math.abs(off) > Math.max(lane.half, d.L * 0.45) + 0.4)) { if (s.u * q.gear > 0.65) return halt(s); q.gear = -q.gear; }
    const u = s.u * q.gear; return { throttle: q.gear > 0 && u < 2.2 ? 0.5 : 0, brake: q.gear < 0 && u < 2.2 ? 0.8 : 0, steer: turn * q.gear, hand: false };
  }
  /** a car on an errand that is stuck where nobody looks: on past it */
  private slip(q: Seat, near: { x: number; y: number }): boolean {
    if (q.loose) { const n = this.roads.nearest(q.v.x, q.v.y, q.v.a, 30); if (!n) return false; q.loose = false; q.back = undefined; q.way.set([n.l], n.s); this.cars.driven.delete(q.v.uid); this.cars.rails.add(q.v.uid); this.plan(q); if (!q.trip) return false; }
    const way = q.way, far = way.left - 1; let to = 0; for (let d = 6; d < Math.min(48, far) && !to; d += 6) { const p = way.point(way.s + d); if (hyp(p.x - near.x, p.y - near.y) < VIEW + 4) break; if (!this.things.some((o) => o.uid !== q.v.uid && hyp(o.x - p.x, o.y - p.y) < q.d.L)) to = d; }
    if (!to) return true; way.s += to; way.trim(); // never into view
    for (const h of q.holds) this.held[h.node]?.delete(q.v.uid); q.holds = []; q.side = q.sp = q.wait = q.lost = 0; place(q.v, this.cars.live(q.v), q.d, way, 0, 0, 0, true); return true;
  }
  /** Two or more drivers who all wait for each other: one of them, always the same, has to give way. Is it this one? */
  private knot(q: Seat): boolean {
    const cost = (k: Seat) => (k.bar ? 4 : 0) + /* backing away from a crossing helps nobody */ (this.space(k, -1) > 2.5 ? 0 : 2) + (Math.abs(k.side) < 0.4 ? 0 : k.hold > 0.6 && k.hold < 12 ? -1 : 1); // who has room behind, best of all somebody who swung out too early and is not beside the thing yet
    let best = q, least = cost(q), o = q; for (let i = 0; i < 12; i++) { const to = o.by || o.bar, n = to ? this.seats.get(to) : undefined; if (n === q) return best === q; if (!n || n.loose || n.trip?.there || n.yield > 0 || n.polite > 0) return false; const c = cost(n); if (c < least || (c === least && n.v.uid < best.v.uid)) { best = n; least = c; } o = n; }
    return false;
  }
  /** the lane that goes the other way on the same road */
  private other(l?: Lane) { return l && this.roads.lanes.find((o) => o.link === l.link && !isTurn(o) && !isTurn(l) && o.from === l.to && o.k === 0); }
  /** will it still be there in a moment? Drivers and people get some time to move on */
  private stays(o: Thing, q: Seat) { if (!o.still) return false; if (!o.uid || o.mine) return (q.sure > 0 && hyp(o.x - q.sx, o.y - q.sy) < 4) || Math.abs(q.side) > 0.3; const s = this.seats.get(o.uid); return !s || !!s.trip?.there || q.wait > 2.5 || Math.abs(q.side) > 0.3; }
  /** nobody comes towards this car, or up beside it on the next lane, until it is past */
  private roomFor(q: Seat, lane: Lane, s0: number, end: number): boolean {
    const next = lane.k > 0, out = Math.abs(q.side) > 0.5; /* already half out: only somebody close can stop it */ for (const o of this.seats.values()) { if (o === q || o.loose || (o.polite > 0 && o.after === q.v.uid)) continue; let l = o.way.path[0], s = o.way.s; if (isTurn(l)) { if (o.wait > 1 || !o.way.path[1]) continue; s -= l.len; l = o.way.path[1]; } if (l.link !== lane.link) continue;
      if (next) { if (l.from === lane.from && l.k === lane.k - 1 && s > s0 - 6 - o.sp * 2 && s < s0 + end + 4) return false; } else if (l.from !== lane.from && l.k === 0) { const at = lane.len - s; /* where it is, on this car's lane */ if (at > s0 - 4 && at < s0 + end + (out ? 5 + o.sp * 1.6 : 12 + o.sp * 4) && !(o.wait > 2 && q.wait > 2 && q.v.uid < o.v.uid && at > s0 + end + 4)) return false; } }
    return true;
  }
  /** nothing at all stands on that way across the crossing, or right behind it */
  private free(q: Seat, turn: Lane): boolean {
    const n = this.roads.nodes[turn.from], near = this.things.filter((o) => o.uid !== q.v.uid && hyp(o.x - n.x, o.y - n.y) < 40), way = new Way(this.roads); way.set([turn, this.roads.lanes[turn.next[0]]], 0);
    for (let s = 0; s < turn.len + q.d.L + 2; s++) { const p = way.point(s); if (near.some((o) => hyp(o.x - p.x, o.y - p.y) < o.r + q.d.W / 2 + 0.3)) return false; } return true;
  }
  /** does it wait for that one with the beacon to come past? */
  private lets(q: Seat, v: Car) { const dx = v.x - q.v.x, dy = v.y - q.v.y, c = Math.cos(q.v.a), k = Math.sin(q.v.a); return !(hyp(dx, dy) < 8 && (Math.abs(this.cars.live(v).u) < 1 || (dx * c + dy * k < 0 && Math.abs(-dx * k + dy * c) < 1.2))); }
  /** may this car enter the crossing now? */
  private ask(q: Seat, turn: Lane, left: number): boolean {
    const node = turn.from, H = (this.held[node] ||= new Map()); if (H.has(q.v.uid)) return true; const lane = q.way.path[0], light = this.roads.light(node, this.t), n = this.roads.nodes[node];
    for (const [id, t] of H) if (this.roads.clashes(t, turn)) { const o = this.seats.get(id); if (q.wait > 10 && o && o.pace < 0.3 && o.way.path[0].to !== node && this.free(q, turn)) continue; q.bar = id; return false; } // somebody is stuck right behind it: past them, if they left this way open. Not while they still have to cross, or the two meet in the middle
    if (light !== null && light !== lane.phase) return false;
    for (const v of this.sirens) if (hyp(v.x - n.x, v.y - n.y) < 26 && this.lets(q, v)) return false; // it waits while one comes past. Only with one right behind it, or one that is stuck there itself, it drives on
    const out = turn.next[0]; let need = q.d.L + 2; for (const [id, t] of H) { const o = this.seats.get(id); if (o && t.next[0] === out && o.way.path[0].id !== out) need += o.d.L + 2; } // it, and who is on the way there already
    for (const o of this.seats.values()) { const l = o.way.path[0]; if (o === q || o.loose || o.trip?.there) continue; if (l.id === out && (o.sp < 2.5 || (o.hold < 20 && !o.aim)) && o.way.s + (o.hold < 20 && !o.aim ? Math.max(0, o.hold - 6) : 0) - (o.d.L + o.d.wb) / 2 < need) { q.bar = o.v.uid; return false; } // no room on the far side
      if (l.to !== node || isTurn(l) || H.has(o.v.uid)) continue; const u = o.way.path[1]; if (!u || o.wait > 1 || q.wait > 8) continue; const T = (l.len - o.way.s) / Math.max(1, o.sp), first = u.rank > turn.rank || (u.rank === turn.rank && T < left / Math.max(1, q.sp) - 0.6); if (first && T < 3.2 && o.sp > 1.5 && (light === null || light === l.phase) && this.roads.clashes(u, turn)) return false; }
    H.set(q.v.uid, turn); q.holds.push({ node, turn, t: this.t }); return true;
  }

  update(g: Game, dt: number) {
    this.t += dt; const p = g.player, { cars, roads: R, rnd } = this, wet = Math.max(g.weather.wet, (g.weather.cover || 0) * 1.4), here = new Set(cars.fleet());
    this.litter = this.litter.filter((v) => { if (v.owned) return false; if (hyp(v.x - p.x, v.y - p.y) < 75) return true; cars.remove(v); return false; });
    for (const q of [...this.seats.values()]) {
      const { v, d, way } = q, s = cars.live(v), far = hyp(v.x - p.x, v.y - p.y); if (!here.has(v)) { this.drop(q, true); continue; } if (v.owned || v.wrecked) { this.drop(q, false); continue; } const jam = far > VIEW && (q.loose || q.tries > 3 || q.wait > (q.shut ? 15 : 40)); if (q.trip && far < FAR * 6 ? jam && !this.slip(q, p) : jam || far > GONE) { this.drop(q, true); continue; }
      q.honk -= dt; q.hurry = Math.max(0, q.hurry - dt);
      if (q.loose) { // shaken: sits for a moment, then drives like everybody else, by the same physics
        if ((q.shock -= dt) > 0 || this.sirens.some((o) => hyp(o.x - v.x, o.y - v.y) < 11 && this.lets(q, o))) { cars.driven.set(v.uid, halt(s)); continue; } q.lost += dt; if (q.lost > 25) q.back = undefined; // no room to turn around either
        if (q.back) { const inp = this.about(q, s, q.back); if (inp) { cars.driven.set(v.uid, inp); continue; } q.back = undefined; } const n = R.nearest(v.x, v.y, v.a, 30); if (!n) { cars.driven.set(v.uid, halt(s)); continue; }
        if (!way.path.length || way.path[0] !== n.l) { way.set([n.l], n.s); way.extend(rnd); } const inp = way.drive(v, s, d, dt, n.l.speed * 0.8, this.things, wet); if (s.u > (q.lost < 12 ? 0.5 : 0.8) && this.space(q, 1) < 0.5 + s.u * 0.35) { inp.throttle = 0; inp.brake = q.lost < 12 || s.u > 1.2 ? 1 : 0; } /* too close: stops, and tries again from further back. In a hopeless jam it pushes through in the end, at a crawl */ else if (inp.brake && s.u < 0.5 && this.space(q, -1) < 0.6 - Math.min(0, s.u) * 0.5) { if (q.lost < 12) Object.assign(inp, halt(s)); else if (s.u < -0.8) inp.brake = 0; } // nor into somebody behind it
         cars.driven.set(v.uid, inp); way.extend(rnd);
        const a = R.at(n.l, n.s); if (n.d < 1.3 && Math.abs(angDiff(a.a, v.a)) < 0.2 && s.u > 2.5 && Math.abs(s.w) < 1 && n.l.len - n.s > 10 && this.space(q, 1) > 5) { const c = Math.cos(v.a), k = Math.sin(v.a), f = R.nearest(v.x + (c * d.wb) / 2, v.y + (k * d.wb) / 2, v.a, 6); if (f && f.l === n.l) { const b = R.at(f.l, f.s); q.loose = false; q.back = undefined; q.lost = q.wait = 0; q.side = -(v.x + (c * d.wb) / 2 - b.x) * Math.sin(b.a) + (v.y + (k * d.wb) / 2 - b.y) * Math.cos(b.a); q.aim = 0; q.sp = s.u; way.set([f.l], f.s); this.plan(q); cars.driven.delete(v.uid); cars.rails.add(v.uid); } } continue;
      }
      way.trim(); if (!q.trip) way.extend(rnd); q.bar = undefined; const lane = way.path[0], over = (d.L - d.wb) / 2, brake = 5.5 * (1 - wet * 0.2), top = Math.min(d.top, lane.speed * (0.85 + q.mood * 0.3) * (q.hurry ? 1.5 : 1) * (1 - wet * 0.1));
      let want = Math.min(top, way.bends(q.sp, 3.4, 3.5, top)), stop = 1e9; const left = lane.len - way.s - over, next = way.path[1];
      if (!isTurn(lane) && next && left < (q.sp * q.sp) / (2 * brake) + 7 && !q.holds.some((h) => h.turn === next) && !this.ask(q, next, left)) stop = Math.max(0, left - 0.4);
      else if (!isTurn(lane) && next) { const h = q.holds.find((k) => k.turn === next), light = h ? this.roads.light(h.node, this.t) : null; if (h && light !== null && light !== lane.phase && left > (q.sp * q.sp) / (2 * brake) + 1) { this.held[h.node].delete(v.uid); q.holds = q.holds.filter((k) => k !== h); stop = Math.max(0, left - 0.4); } } // it turned red while there was still time to stop
      if (q.pace < 0.4 && !isTurn(lane) && left > 0.3) for (const h of q.holds) if (h.turn === next && this.t - h.t > 8) { this.held[h.node].delete(v.uid); q.holds = q.holds.filter((k) => k !== h); q.polite = 3; } // cannot get to the crossing after all: the others first
      const rest = q.trip ? way.left : 1e9; if (q.trip) { stop = Math.min(stop, Math.max(0, rest - 0.3)); if (rest < 1 && q.sp < 0.2) this.arrive(g, q); if (q.trip.there) { q.sp = q.wait = 0; s.brake = 1; s.throttle = 0; place(v, s, d, way, 0, q.side, dt); continue; } }
      const A = this.ahead(q, 6 + q.sp * 1.6, q.side); if (q.trip && A.by?.still && rest < 16 && way.path.length === 1 && q.wait > 4) { this.arrive(g, q); continue; } // somebody has taken the place itself
      q.pace += (q.sp - q.pace) * Math.min(1, dt / 3); let gap = A.gap; q.by = gap < 3 ? A.by?.uid : undefined; q.jam = q.sp < 0.4 && q.by ? q.jam + dt : Math.max(0, q.jam - dt * 2);
      if (q.pace > 1.5) q.tries = 0; if (q.jam > 3 && q.yield <= 0 && this.knot(q)) { if (q.tries++ > 1 && far < VIEW - 6) { this.byHand(q); continue; } /* backing up twice did not help */ q.yield = 7; q.jam = 0; q.after = q.by; } q.sure -= dt; if (A.by?.wild && gap < 6 && q.wait > 1.2) this.shoo(q, A.by.wild); if (q.wait > 4 && gap < 6 && A.by && (!A.by.uid || A.by.mine)) { q.sure = 8; q.sx = A.by.x; q.sy = A.by.y; } if (q.polite > 0 && (q.polite -= dt) < 1) { const o = q.after && this.seats.get(q.after); if (o && o.pace > 0.3 && hyp(o.v.x - v.x, o.v.y - v.y) < 13) q.polite = 1; }
      if (q.yield > 0) { if (way.s > 0.5 && this.space(q, -1) > 0.8) { q.yield -= 1.3 * dt; way.s -= 1.3 * dt; q.sp = 0; q.wait = 0; q.polite = 4; if (q.hold > 0.6 && q.hold < 12) q.side -= clamp(q.side, -0.8 * dt, 0.8 * dt); /* back into its own lane */ place(v, s, d, way, -1.3, q.side, dt); continue; } q.yield = 0; }
      if (q.polite > 0) stop = 0; // and lets them go first
      // something that will not move: around it, on the move when there is room, and back into the lane behind it
      const mid = R.left ? 1 : -1, on = q.aim; q.aim = this.round(q, 12 + q.sp * 2.2, mid); if (q.aim && gap < 9 + q.sp) want = Math.min(want, 5.5, Math.max(0.5, gap - 1.8) / Math.max(0.1, (Math.abs(q.aim - q.side) - 0.1) / 1.1)); // no faster than it can steer out
      if (!q.aim && !on) stop = Math.min(stop, Math.max(0, q.hold - 6)); // waits where it can still steer out
      if (((A.by?.still && gap < 6) || q.hold < 12) && q.wait > (q.shut ? 6 : q.hold < 1e8 ? 25 : 9) && far < VIEW - 6) { this.byHand(q, q.shut ? this.other(lane) : undefined); continue; } // boxed in: squeezes past by hand, or turns around
      if (!q.aim && !isTurn(lane)) for (const o of this.seats.values()) { const l = o.way.path[0]; if (o.aim && o.pace > 0.6 && !o.trip?.there && l.link === lane.link && l.from !== lane.from) { const d = l.len - o.way.s - way.s; if (d > 6) stop = Math.min(stop, Math.max(0, d - 24)); } } // somebody comes around something on this side: let them, unless they wait too
      let aim = q.aim || (rest < 14 && !isTurn(lane) ? -mid * Math.max(0, lane.half / lane.of / 2 - d.W / 2 + 0.2) : 0); for (const o of this.sirens) { const dx = o.x - v.x, dy = o.y - v.y; if (hyp(dx, dy) < 38 && dx * Math.cos(v.a) + dy * Math.sin(v.a) < 2 && Math.cos(angDiff(v.a, o.a)) > 0.3 && !isTurn(lane)) { aim = -mid * 0.8; want *= 0.45; if (hyp(dx, dy) < 18 && this.cars.live(o).u > 1.5) want = Math.min(want, Math.abs(aim - q.side) < 0.25 ? 0 : 2.5); /* right behind: over to the kerb, and stop until it is past */ } }
      q.side += clamp(aim - q.side, -1, 1) * Math.min(1, dt * 1.1 * Math.min(1, Math.max(q.sp / 1.5, q.aim && q.wait > 3 ? 0.25 : 0)));
      if (((q.aim && Math.abs(aim - q.side) > 0.2 && gap < 2 + Math.abs(aim - q.side) * 1.1) || (!aim && q.hold > 0.6 && q.hold < 10 && Math.abs(q.side) > 0.4)) && q.sp < 0.3 && way.s > 0.3 && this.space(q, -1) > 1.2) { way.s -= 1.3 * dt; q.side += clamp(aim - q.side, -0.8 * dt, 0.8 * dt); q.sp = 0; q.wait = 0; place(v, s, d, way, -1.3, q.side, dt); continue; } // too close to steer out, or in the way of somebody: back a little
      stop = Math.min(stop, gap - 1.6); const acc = stop < 1e8 && q.sp > 0.05 ? -(q.sp * q.sp) / (2 * Math.max(0.15, stop)) : 0; let a = clamp((want - q.sp) * 1.4, -brake, d.accel * 0.45 * (q.hurry ? 1.6 : 1)); if (acc < -brake * 0.45) a = Math.min(a, Math.max(acc * 1.1, -15)); if (stop < 0.25) a = q.sp > 0 ? -15 : 0; else if (stop < 8 && a > 0) a = Math.min(a, stop * 0.8 - q.sp * 0.4);
      q.sp = clamp(q.sp + a * dt, 0, d.top); way.s += q.sp * dt; s.brake = a < -1 ? 1 : 0; s.throttle = a > 0.2 ? 0.5 : 0; if (q.sp < 0.4) q.wait += dt; else if (q.pace > 0.6) q.wait = 0; /* a short crawl is still waiting */
      if (A.by?.still && q.wait > 2 + q.mood * -1 + 1.5 && gap < 6 && q.honk <= 0 && far < 45) { q.honk = 3.5 + rnd() * 6; g.sound.play('car.horn', { x: v.x, y: v.y, vol: 0.55, pitch: 0.85 + (v.seed % 7) * 0.05 }); g.noise(v.x, v.y, 14, 'horn'); }
      way.trim(); place(v, s, d, way, q.sp, q.side, dt); q.holds = q.holds.filter((h) => { if (way.path[0] === h.turn || (!isTurn(way.path[0]) && way.path[0].to === h.node && way.path[1] === h.turn) || way.s - d.wb - over < 0.3) return true; this.held[h.node]?.delete(v.uid); return false; });
    }
    this.fill(g, dt);
  }
  private fill(g: Game, dt: number) {
    const p = g.player, jump = hyp(p.x - this.last.x, p.y - this.last.y) > 60; this.last = { x: p.x, y: p.y }; if (!jump && (this.spawnT -= dt) > 0) return; this.spawnT = 0.25; const most = this.opt.most ?? 32; if (!most) return;
    const spots = this.roads.ring(p.x, p.y, jump ? 9 : NEAR, FAR), goal = Math.min(most, spots.length / 6) * clamp(this.opt.busy ? this.opt.busy(g) : busyAt(g)); const inIt = this.cars.fleet().filter((v) => Math.abs(v.x - p.x) < GONE && Math.abs(v.y - p.y) < GONE);
    for (let n = jump ? 90 : 5; n && spots.length && this.seats.size < goal; n--) { const q = spots[Math.floor(this.rnd() * spots.length)]; if (inIt.some((v) => hyp(v.x - q.x, v.y - q.y) < 12)) continue; const e = this.add(q.l, q.s); if (e) { inIt.push(e.v); if (!jump) break; } }
  }
}
