// The swell of open water. The ground shader draws it and whatever floats rides on it, so both read the same table.
// A game without a sea (`g.sea` is null) keeps the flat water of old.
import { TAU, clamp } from './util';

/** Every wave: where it runs (x, y), metres from crest to crest, height as a share, and where it starts. */
export const WAVES: [number, number, number, number, number][] = [
  [0.92, 0.39, 34, 0.42, 0],
  [0.6, -0.8, 17, 0.2, 1.7],
  [0.99, -0.12, 53, 0.36, 4.1],
  [-0.35, 0.94, 9, 0.13, 2.6],
];
/** How many rings can spread at once. */
export const RINGS = 24;
/** Metres from the bank at which the swell has its full height. */
export const OPEN = 14;
/** How much of the swell reaches a place this far from the bank. Ponds only ripple. */
export const openness = (shore: number) => { const k = clamp(shore / OPEN); return 0.12 + 0.88 * k * k * (3 - 2 * k); };

const speed = (len: number) => Math.sqrt((9.8 * TAU) / len); // deep water: long waves run faster
const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

export class Sea {
  /** metres from the middle of the water to the highest crest, far from any bank */ amp = 0.2;
  /** 0 to 1: how much white there is on the crests */ foam = 0;
  t = 0;
  /** x, y, metres across, strength: what the shader gets. In world metres; draw() makes them local */ private rings: { x: number; y: number; r: number; k: number; v: number }[] = [];
  /** A ring that spreads from here: a stroke, a drop, the wake of a boat. k is its strength, 0 to 1. */
  ring(x: number, y: number, k = 0.5, v = 1.5) { if (this.rings.length >= RINGS) { let j = 0; this.rings.forEach((q, i) => { if (q.k < this.rings[j].k) j = i; }); if (this.rings[j].k > k) return; this.rings.splice(j, 1); } this.rings.push({ x, y, r: 0.1, k: clamp(k), v }); }
  step(dt: number) { this.t += dt; for (const q of this.rings) { q.r += q.v * dt; q.k -= dt * (0.16 + q.k * 0.4); } this.rings = this.rings.filter((q) => q.k > 0.02); }
  get count() { return this.rings.length; }
  /** Where each wave is right now, seen from a corner of the world. Kept small, so that nothing jumps after hours or far from the middle. */
  phases(x: number, y: number) { return WAVES.map(([dx, dy, len, , p]) => wrap(((dx * x + dy * y) * TAU) / len - speed(len) * this.t + p)); }
  /** Metres above the still water. `open` comes from openness(). */
  height(x: number, y: number, open = 1) { let s = 0; for (const [dx, dy, len, h, p] of WAVES) s += h * Math.sin(((dx * x + dy * y) * TAU) / len - speed(len) * this.t + p); return s * this.amp * open; }
  /** what the shader needs */
  data(ox: number, oy: number) { const rings = new Float32Array(RINGS * 4); this.rings.forEach((q, i) => rings.set([q.x - ox, q.y - oy, q.r, q.k], i * 4)); return { amp: this.amp, foam: this.foam, phase: this.phases(ox, oy), rings, n: this.rings.length }; }
}
export type SeaData = ReturnType<Sea['data']>;

const f = (n: number) => n.toFixed(5);
/** The same table as GLSL. `p` is local, `uPhase` holds what belongs to the corner of the world. vec3: slope x, slope y, height. */
export const WAVE_GLSL = `uniform vec4 uPhase;uniform vec2 uSea;uniform vec4 uRing[${RINGS}];uniform int uRings;
vec3 swell(vec2 p){vec3 s=vec3(0);float a;${WAVES.map(([x, y, len, h], i) => `a=dot(p,vec2(${f((x * TAU) / len)},${f((y * TAU) / len)}))+uPhase[${i}];s+=vec3(${f((h * x * TAU) / len)}*cos(a),${f((h * y * TAU) / len)}*cos(a),${f(h)}*sin(a));`).join('')}return s;}`;
