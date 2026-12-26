// Following a list of lanes: with real physics (steer, throttle, brake), or gliding along when nobody can see it. No engine calls.
import { angDiff, clamp, hyp } from '../../src/util';
import { isTurn, type Lane, type Roads } from './roads';
import type { Car, CarDef, CarInput, CarLive } from './types';

/** something in the way: a circle, and how fast it moves */
export interface Thing { x: number; y: number; r: number; vx: number; vy: number; /** the vehicle it is part of */ uid?: string; /** it will not drive on by itself */ still?: boolean; /** the player's own */ mine?: boolean; /** a wild animal, which can be shooed off the road */ wild?: any }
export const idle = (o: Partial<CarInput> = {}): CarInput => ({ throttle: 0, brake: 0, steer: 0, hand: false, ...o });
/** stops, and stays */
export const halt = (s: CarLive): CarInput => (Math.abs(s.u) > 0.6 ? idle({ brake: s.u > 0 ? 1 : 0, throttle: s.u < 0 ? 0.6 : 0 }) : idle({ hand: true }));

/** Steers for a point at a speed: slower while it has to turn, brakes when too fast. */
export function toward(v: Car, s: CarLive, x: number, y: number, speed: number): CarInput {
  const off = angDiff(v.a, Math.atan2(y - v.y, x - v.x)), want = speed * clamp(1.3 - Math.abs(off) * 0.9, 0.25, 1);
  return { steer: clamp(off * 2.4 * (s.u < -0.5 ? -1 : 1), -1, 1), throttle: s.u < want ? clamp((want - s.u) * 0.6, 0.12, 1) : 0, brake: s.u > want + 1 ? clamp((s.u - want) * 0.3) : 0, hand: Math.abs(off) > 1.4 && s.u > 9 };
}

/** A place on a way: the lanes ahead, and how far along the first one. */
export class Way {
  path: Lane[] = []; s = 0; /** where on the last lane the way ends; endless when missing */ end?: number; private stuck = 0; private back = 0; private flip = 1;
  constructor(public roads: Roads) {}
  set(path: Lane[], s: number, end?: number) { this.path = path; this.s = s; this.end = end; }
  point(s: number) { let k = 0; while (k < this.path.length - 1 && s > this.path[k].len) s -= this.path[k++].len; return { ...this.roads.at(this.path[k], s), lane: this.path[k] }; }
  /** metres to the end of the way */ get left() { let l = -this.s; this.path.forEach((p, i) => (l += i === this.path.length - 1 && this.end !== undefined ? this.end : p.len)); return l; }
  /** drops the lanes that are done */ trim() { while (this.path.length > 1 && this.s > this.path[0].len) this.s -= this.path.shift()!.len; }
  /** keeps some lanes ahead: a random turn at each crossing */
  extend(rnd: () => number, n = 4) { while (this.path.length < n) { const l = this.path[this.path.length - 1]; if (!l?.next.length) break; const flat = l.next.filter((i) => Math.abs(this.roads.lanes[i].turn) < 0.4), from = !isTurn(l) && flat.length && rnd() < 0.4 ? flat : l.next; this.path.push(this.roads.lanes[from[Math.floor(rnd() * from.length)]]); } }
  /** how fast the bends ahead allow, for a grip in m/s2 */
  bends(speed: number, grip: number, brake: number, top: number) { let want = top; const far = (speed * speed) / (2 * brake) + 12; for (let q = 0; q < far; q += 3) { const a = this.point(this.s + q), k = Math.abs(angDiff(a.a, this.point(this.s + q + 4).a)) / 4; if (k > 0.01) want = Math.min(want, Math.sqrt(grip / k + 2 * brake * q)); } return want; }
  /** One frame at the wheel. `things` are steered around when there is room beside them. */
  drive(v: Car, s: CarLive, d: CarDef, dt: number, top: number, things: Thing[] = [], wet = 0): CarInput {
    if (!this.path.length) return halt(s);
    let best = 1e9, bs = this.s; for (let q = Math.max(0, this.s - 4); q < this.s + 14; q++) { const p = this.point(q), l = hyp(p.x - v.x, p.y - v.y); if (l < best) { best = l; bs = q; } } this.s = bs; this.trim();
    const sp = Math.max(0, s.u), look = this.point(this.s + 5 + sp * 0.42), rest = this.left; let want = this.bends(sp, d.grip * (0.75 - wet * 0.15), d.brake * 0.6, Math.min(top, d.top * 1.2)); if (this.end !== undefined) want = Math.min(want, Math.sqrt(Math.max(0, 2 * d.brake * 0.45 * (rest - 1))));
    if (this.end !== undefined && rest < 2.5) return halt(s);
    const c = Math.cos(v.a), n = Math.sin(v.a); const [l0, l1] = this.path, bend = isTurn(l0) ? l0.turn : l1 && l0.len - this.s < 16 ? l1.turn : 0, into = Math.abs(bend) > 0.6 ? Math.sign(bend) : 0; /* about to turn off, to that side */ let dodge = 0, near = 1e9, gap = 1e9, on = 0, least = 3; for (const o of things) {
      if (o.uid === v.uid) continue; const dx = o.x - v.x, dy = o.y - v.y, a = dx * c + dy * n, b = -dx * n + dy * c, w = o.r + d.W / 2 + 0.3, side = Math.abs(b), beside = a < d.L / 2 + o.r + 0.5, u = o.vx * c + o.vy * n;
      if (a < -d.L / 2 - o.r || a > 5 + d.L / 2 + sp * 1.1 || side > w + 0.5 || (!beside && u > s.u - 0.5)) continue;
      const yields = into && b * into > -0.3 && u > 0.8 && a > 0; if (yields) { want = Math.min(want, a > d.L / 2 + o.r + 2 ? u : Math.max(0, u - 2.5)); if (!beside) continue; } // it drives where this car has to turn off: in behind it, or the turn is missed
      if (Math.abs(a) < near) { near = Math.abs(a); dodge = (side < 0.3 ? (this.roads.left ? 1 : -1) : b > 0 ? -1 : 1) * (w - side + 0.5); } // keeps its distance until it is past
      if (!yields && a > 0 && side < w - 0.1 && a < gap && u < s.u - 0.5) { gap = a; on = Math.max(0, u); least = side > w - 0.25 ? 8 : 3; } // it fits past already: narrow, but no reason to crawl
    }
    if (near < 1e9) { const p = this.point(this.s); dodge += clamp(-(v.x - p.x) * Math.sin(p.a) + (v.y - p.y) * Math.cos(p.a), -4, 4); } // counted from where the car is, not from its lane
    if (gap < 1e9) want = Math.min(want, Math.max(least, on + Math.sqrt(2 * d.brake * 0.5 * Math.max(0, gap - d.L / 2 - 2.5)))); // no slower than what it is passing
    if (this.back > 0) { this.back -= dt; return idle({ brake: 1, steer: this.flip * 0.8 }); }
    if (Math.abs(s.u) < 0.8 && want > 2) { if ((this.stuck += dt) > 1.2) { this.stuck = 0; this.back = 1.3; this.flip = -Math.sign(angDiff(v.a, Math.atan2(look.y - v.y, look.x - v.x)) || this.flip); } } else this.stuck = Math.max(0, this.stuck - dt);
    return toward(v, s, look.x - Math.sin(look.a) * dodge, look.y + Math.cos(look.a) * dodge, want);
  }
}

/** Puts a vehicle where its way says. s is the front axle; the rear one is dragged along, so long vehicles cut corners as they should. side shifts it to the right. */
export function place(v: Car, s: CarLive, d: CarDef, way: Way, sp: number, side: number, dt: number, snap = false) {
  const p = way.point(way.s), fx = p.x - Math.sin(p.a) * side, fy = p.y + Math.cos(p.a) * side, h = d.wb / 2, was = v.a; let rx = v.x - Math.cos(v.a) * h, ry = v.y - Math.sin(v.a) * h; if (snap || hyp(fx - rx, fy - ry) > d.wb * 2) { rx = fx - Math.cos(p.a) * d.wb; ry = fy - Math.sin(p.a) * d.wb; }
  if (sp < 0 && !snap) { const b = way.point(Math.max(0, way.s - d.wb)), to = way.s > 1 ? Math.atan2(fy - b.y - Math.cos(b.a) * side, fx - b.x + Math.sin(b.a) * side) : p.a, most = -sp * dt * 0.6; v.a = was + clamp(angDiff(was, to), -most, most); } // backwards the rear one leads, or the car would fold like a pushed trailer
  else v.a = Math.atan2(fy - ry, fx - rx); v.x = fx - Math.cos(v.a) * h; v.y = fy - Math.sin(v.a) * h; s.u = sp; s.w = 0; s.wheel += sp * dt; const turn = dt > 0 ? angDiff(was, v.a) / dt : 0; s.yaw = snap ? 0 : clamp(turn, -3, 3); s.steer = snap ? 0 : clamp(sp > 0.5 ? (Math.atan((s.yaw * d.wb) / sp) / 0.62) : s.steer, -1, 1); s.rpm = clamp(sp / d.top);
}
