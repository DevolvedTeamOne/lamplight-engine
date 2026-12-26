// How a boat moves. Slow, it pushes water and turns by its propeller. Past a hump in the drag it climbs onto its own wave and runs light.
import { TAU, clamp, damp, lerp } from '../../src/util';
import type { BoatDef } from './types';

/** The kinds that come with the engine. A game adds its own, or other numbers, with `boats`. */
export const BOATS: Record<string, BoatDef> = {
  rowboat: { name: 'Rowboat', style: 'oars', L: 3.4, W: 1.35, top: 2.9, accel: 1.5, turn: 0.8, mass: 160, seats: 2, noise: 0, cols: [['#8a5f3c', '#d9c9a4'], ['#5f7d86', '#e6dcc4'], ['#7a3f38', '#e0c9a0']] },
  motorboat: { name: 'Motorboat', style: 'motor', L: 4.9, W: 1.95, top: 13, accel: 5.2, turn: 1, mass: 700, seats: 3, noise: 30, cols: [['#d8d4c8', '#b2473c'], ['#3f6f8c', '#e6dcc4'], ['#c9962e', '#30343d']] },
  launch: { name: 'Launch', style: 'cabin', L: 8.2, W: 2.9, top: 7.5, accel: 1.9, turn: 0.55, mass: 5200, seats: 7, noise: 26, cols: [['#2f4a5c', '#e6dcc4'], ['#6d3b34', '#e0d2b4'], ['#3d5a48', '#e6dcc4']] },
};
/** What is not saved: speed, helm, and how the hull lies in the water. */
export interface Ride { /** ahead and sideways, m/s */ u: number; w: number; yaw: number; steer: number; gas: number; /** hull above the still water, and how fast it moves up */ z: number; vz: number; roll: number; pitch: number; /** seconds without water under the keel */ air: number; /** stroke of the oars */ ph: number }
export const ride = (): Ride => ({ u: 0, w: 0, yaw: 0, steer: 0, gas: 0, z: 0, vz: 0, roll: 0, pitch: 0, air: 0, ph: 0 });
export interface Helm { throttle: number; brake: number; steer: number; hand: boolean }
export const IDLE: Helm = { throttle: 0, brake: 0, steer: 0, hand: false };
export interface Water { /** height of the wave at a place */ wave(x: number, y: number): number; /** moves the hull to where it is afloat; hit is how much it had to move, nx and ny where to */ keep(x: number, y: number, a: number): { x: number; y: number; hit: number; nx: number; ny: number } }
export type BoatEvent = { t: 'bump' | 'slam' | 'stroke'; k: number };
const G = 9.8, /** where on its speed range a hull climbs onto the plane */ HUMP = 0.3;
/** 0 pushing water, 1 running on top of it. Oars never get there. */
export const plane = (s: Ride, d: BoatDef) => (d.style === 'motor' ? clamp((Math.abs(s.u) / d.top - 0.24) / 0.2) : 0);

export function sail(b: { x: number; y: number; a: number }, s: Ride, d: BoatDef, h: Helm, w: Water, dt: number): BoatEvent[] {
  const out: BoatEvent[] = [], c = Math.cos(b.a), n = Math.sin(b.a), l = d.L * 0.36, o = d.W * 0.5, at = (x: number, y: number) => w.wave(b.x + c * x - n * y, b.y + n * x + c * y);
  const bow = at(l, 0), stern = at(-l, 0), right = at(0, o), left = at(0, -o), mid = (bow + stern + right + left) / 4, r = Math.abs(s.u) / d.top, P = plane(s, d), oars = d.style === 'oars';
  // buoyancy only pushes, so a crest taken fast throws the hull clear of the water
  const rest = mid + P * 0.1, under = rest - s.z, clear = under < -0.14;
  if (clear) { s.air += dt; s.vz -= G * dt; } else { if (s.air > 0.12) { const hit = Math.max(0, -s.vz) + Math.abs(s.u) * 0.04; if (hit > 0.8) out.push({ t: 'slam', k: clamp(hit / 4) }); s.vz *= 0.35; s.u *= 1 - clamp(hit * 0.012, 0, 0.1); } s.air = 0; s.vz += (under * (under > 0 ? 66 : 46) - s.vz * 8) * dt; }
  s.z = clamp(s.z + s.vz * dt, rest - 0.4, rest + 2);
  // push and drag. The hump costs speed until the hull is over it
  const wet = clear ? 0.15 : 1, ph = s.ph; let pull = d.accel, fx = 0; s.gas = damp(s.gas, h.throttle, 5, dt);
  if (oars) { const row = Math.max(h.throttle, h.brake, Math.abs(h.steer) * 0.6); s.ph += dt * 3.4 * row; pull *= 1 + 0.8 * Math.sin(s.ph); if (row > 0.1 && Math.floor(ph / TAU) !== Math.floor(s.ph / TAU)) out.push({ t: 'stroke', k: row }); }
  const drag = d.accel * (0.2 * r + 0.8 * r * r + (d.style === 'motor' ? 0.3 * Math.exp(-(((r - HUMP) / 0.1) ** 2)) : 0));
  if (h.throttle) fx += h.throttle * pull * (s.u < -0.5 ? 1.5 : 1); if (h.brake) fx -= h.brake * pull * (s.u > 0.5 ? 1.1 : 0.55 * clamp((d.top * 0.3 + s.u) / (d.top * 0.12))); if (h.hand) fx -= s.u * 0.5;
  fx -= Math.sign(s.u) * drag; if (!h.throttle && !h.brake) fx -= s.u * 0.22; s.u += fx * wet * dt;
  if (!clear) { s.u -= ((bow - stern) / (2 * l)) * G * 0.5 * dt; s.w -= ((right - left) / (2 * o)) * G * 0.15 * dt; } // down the face of a wave, held back on the way up
  // the helm, and a keel that turns part of a slide back into speed
  s.steer = damp(s.steer, h.steer, 4.5, dt); const v = Math.abs(s.u), rate = Math.min(lerp(0.5 + 0.6 * Math.max(s.gas, h.brake * 0.6), 1.6, clamp(v / 8)), 11 / Math.max(2, v)) * d.turn * (h.hand ? 1.6 : 1), way = oars ? 1 : clamp(v / 1.6 + s.gas + h.brake * 0.4);
  s.yaw = damp(s.yaw, s.steer * rate * way * (s.u < -0.4 && !h.throttle && !oars ? -1 : 1), clear ? 1 : 4, dt); const turn = s.yaw * dt, u0 = s.u, w0 = s.w; b.a += turn; if (b.a > Math.PI) b.a -= TAU; else if (b.a < -Math.PI) b.a += TAU;
  s.u = u0 * Math.cos(turn) + w0 * Math.sin(turn); s.w = w0 * Math.cos(turn) - u0 * Math.sin(turn); const slid = s.w * Math.exp(-(h.hand ? 0.6 : lerp(1.4, 2.9, P)) * wet * dt); s.u += Math.abs(s.w - slid) * 0.4 * Math.sign(s.u || 1); s.w = slid;
  if (!h.throttle && !h.brake && Math.hypot(s.u, s.w) < 0.1) { s.u *= 0.9; s.w *= 0.9; }
  const C = Math.cos(b.a), N = Math.sin(b.a), steps = Math.max(1, Math.ceil((v * dt) / 0.3)); for (let i = 0; i < steps; i++) {
    const vx = s.u * C - s.w * N, vy = s.u * N + s.w * C, q = w.keep(b.x + (vx * dt) / steps, b.y + (vy * dt) / steps, b.a); b.x = q.x; b.y = q.y;
    if (q.hit > 0) { const into = -(vx * q.nx + vy * q.ny); if (into > 0) { const X = vx + q.nx * into * 1.25, Y = vy + q.ny * into * 1.25; s.u = (X * C + Y * N) * 0.96; s.w = -X * N + Y * C; if (into > 0.8) out.push({ t: 'bump', k: clamp(into / 8) }); } } }
  // it leans into the turn, lifts its nose over the hump and follows the slope of the sea
  const lean = clamp((s.yaw * Math.min(v, 14)) / 14, -1, 1) * 0.28, nose = 0.15 * Math.exp(-(((r - HUMP) / 0.17) ** 2)) * (s.u > 0 && !oars ? 1 : 0) * clamp(s.gas * 2) + 0.04 * P;
  s.roll = damp(s.roll, clear ? s.roll : lean + Math.atan2(right - left, 2 * o) * 0.6, 6, dt); s.pitch = damp(s.pitch, clear ? clamp(s.vz * 0.05, -0.25, 0.3) : Math.atan2(bow - stern, 2 * l) * 0.9 + nose, 6, dt);
  return out;
}
/** A boat without anybody at the helm lies where it is and rides the water. */
export function lie(b: { x: number; y: number; a: number }, s: Ride, d: BoatDef, wave: Water['wave'], dt: number) { const c = Math.cos(b.a), n = Math.sin(b.a), l = d.L * 0.36, o = d.W * 0.5, at = (x: number, y: number) => wave(b.x + c * x - n * y, b.y + n * x + c * y), f = at(l, 0), k = at(-l, 0), r = at(0, o), q = at(0, -o); s.vz = s.air = 0; s.gas = 0; s.steer = damp(s.steer, 0, 3, dt); s.z = damp(s.z, (f + k + r + q) / 4, 5, dt); s.roll = damp(s.roll, Math.atan2(r - q, 2 * o) * 0.6, 4, dt); s.pitch = damp(s.pitch, Math.atan2(f - k, 2 * l) * 0.9, 4, dt); }
