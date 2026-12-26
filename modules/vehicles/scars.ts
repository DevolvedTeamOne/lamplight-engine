// What a vehicle has been through: where it was hit, what broke there and what came off, what that does to the driving, and what a repair leaves.
// Rules only: no drawing and no engine calls. models.ts and bend.ts draw it, life.ts turns what happens in the world into blows. Plain JSON, saved with the vehicle.
import { clamp, hash } from '../../src/util';
import { VEHICLES, type ModelId } from './data';

/** The switch and its settings, `vehicles.life`. null is off: picture and driving are as they were before there were scars */
export interface LifeOptions {
  /** how much a flat tire or a crushed nose changes the driving, 0 not at all to 1 (1) */ handling?: number;
  /** bumpers, doors and hoods work loose and fall off (true) */ parts?: boolean; /** tires can go flat (true) */ tires?: boolean;
  /** shots leave holes, break glass and hurt vehicles (true) */ shots?: boolean; /** blasts do (true) */ blasts?: boolean; /** old damage rusts in the wet (true) */ rust?: boolean;
  /** which vehicles have a life (all of them) */ only?(v: any): boolean; /** steam, black smoke and sparks (true) */ smoke?: boolean; /** pieces that lie on the ground at most (24). They are gone after a minute and a half */ keep?: number;
}
/** Everything runs from 0 whole to 1 ruined. Left is the driver's left. */
export interface Scars {
  /** eight zones: 0 front, 1 front right, 2 right, 3 rear right, 4 rear, 5 rear left, 6 left, 7 front left */ dent: number[]; /** the roof */ top: number;
  /** front, rear, left, right: 0 whole, 1 cracked, 2 gone */ glass: number[]; /** front left, front right, rear left, rear right: 1 dead */ lamp: number[];
  /** front bumper, rear bumper, left door, right door, hood: 0 on, 1 loose, 2 gone */ part: number[]; /** front left, front right, rear left, rear right: 1 flat. Two wheels use 0 and 2 */ tire: number[];
  /** shot holes, the newest twelve: x forward, y to the right, z up, in metres of the vehicle */ hole: number[][];
  rust: number; /** zones in grey primer after a repair by hand, one bit each, and bit 8 for the roof */ patch: number; /** goes up with every change, so that a drawing knows when it is out of date */ n: number;
}
export interface Blow { /** where, in metres of the vehicle */ x: number; y: number; z?: number; dmg: number; by: 'crash' | 'body' | 'gun' | 'blast' | 'melee' | 'roof' }
export type Broke = { t: 'loose' | 'lost' | 'glass' | 'lamp' | 'flat'; i: number };
type Car = { model: ModelId; seed: number; parts: { id: string; mk: number }[]; scars?: Scars };

export const PIECES = ['bumperF', 'bumperR', 'doorL', 'doorR', 'hood'];
const HOLES = 12, zeros = (n: number) => new Array<number>(n).fill(0);
export const fresh = (): Scars => ({ dent: zeros(8), top: 0, glass: zeros(4), lamp: zeros(4), part: zeros(5), tire: zeros(4), hole: [], rust: 0, patch: 0, n: 0 });
/** From a save: whatever is missing or odd becomes "whole". undefined when there is nothing worth keeping */
export function tidy(s: any): Scars | undefined {
  if (!s || typeof s !== 'object') return undefined; const list = (a: any, n: number, most: number, whole = true) => Array.from({ length: n }, (_, i) => { const v = clamp(+a?.[i] || 0, 0, most); return whole ? Math.round(v) : v; });
  return { dent: list(s.dent, 8, 1, false), top: clamp(+s.top || 0), glass: list(s.glass, 4, 2), lamp: list(s.lamp, 4, 1), part: list(s.part, 5, 2), tire: list(s.tire, 4, 1), hole: (Array.isArray(s.hole) ? s.hole : []).filter((h: any) => Array.isArray(h) && h.length > 2 && h.every(Number.isFinite)).slice(-HOLES), rust: clamp(+s.rust || 0), patch: (s.patch | 0) & 511, n: Math.max(0, s.n | 0) };
}
/** which of the eight zones, as a number from 0 to 8 with fractions */
export const zoneAt = (model: ModelId, x: number, y: number) => { const d = VEHICLES[model], a = Math.atan2(y / d.W, x / d.L) / (Math.PI / 4); return a < 0 ? a + 8 : a; };
const apart = (a: number, b: number) => { const d = Math.abs(a - b) % 8; return d > 4 ? 8 - d : d; };
const mkOf = (v: Car, id: string) => { for (const p of v.parts) if (p.id === id) return p.mk; return 0; };
/** What fitted iron takes off a blow there: 1 nothing, 0 everything */
export function shield(v: Car, zone: number, top = false): number {
  if (top) return 1 - mkOf(v, 'braced') * .2; const nose = apart(zone, 0) < 1.6, side = apart(zone, 2) < 1.1 || apart(zone, 6) < 1.1; let k = 1 - mkOf(v, 'braced') * .06;
  if (nose) k *= 1 - Math.max(mkOf(v, 'cattle') * .22, mkOf(v, 'plow') * .2, mkOf(v, 'crash') * .15); if (side) k *= 1 - mkOf(v, 'doors') * .17; return k;
}
/** how bad it is at a place: the zone there, and a share of its neighbours */
const worst = (s: Scars, z: number, near = .72) => Math.max(s.dent[z & 7], s.dent[(z + 1) & 7] * near, s.dent[(z + 7) & 7] * near);

/** One blow. Changes `v.scars` (made when there are none) and returns what gave way. The same blows on the same vehicle always end the same. */
export function strike(v: Car, hpMax: number, b: Blow, o: LifeOptions = {}): Broke[] {
  if (!(b.dmg > 0) || !Number.isFinite(b.x + b.y)) return []; const s = v.scars ||= fresh(), d = VEHICLES[v.model], car = d.kind === 'car', out: Broke[] = [], n = ++s.n, luck = (i: number) => hash(v.seed, n, 700 + i), nerve = (i: number) => hash(v.seed, i, 811); // nerve: each lamp and hinge of this car has its own weak spot
  const zone = zoneAt(v.model, b.x, b.y), z = Math.round(zone) & 7, bullet = b.by === 'gun', k = b.dmg / (hpMax * .2) * (bullet ? .35 : 1);
  if (b.by === 'roof') s.top = Math.min(1, s.top + k * shield(v, 0, true));
  else for (let i = 0; i < 8; i++) { const a = apart(i, zone), share = b.by === 'blast' ? Math.max(0, 1 - a * .3) : a < .5 ? 1 : a < 1 ? 1 - (a - .5) * 1.2 : a < 1.6 ? .4 - (a - 1) * .66 : 0; if (share > .02) { s.dent[i] = bullet ? Math.max(s.dent[i], Math.min(.24, s.dent[i] + k * share * .5)) : Math.min(1, s.dent[i] + k * share * shield(v, i)); if (k * share > .08) s.patch &= ~(1 << i); } } // a new dent goes through the primer
  if (bullet) { s.hole.push([b.x, b.y, b.z ?? .7].map((q) => Math.round(q * 100) / 100)); if (s.hole.length > HOLES) s.hole.shift(); }
  const set = (list: number[], i: number, to: number, t: (to: number) => Broke['t']) => { if (list[i] >= to) return; list[i] = to; out.push({ t: t(to), i }); };
  // lamps: the corner they sit on. Head on, one often dies before the other
  const corner = [Math.max(s.dent[7], s.dent[0] * .85, s.dent[6] * .3), Math.max(s.dent[1], s.dent[0] * .85, s.dent[2] * .3), Math.max(s.dent[5], s.dent[4] * .85), Math.max(s.dent[3], s.dent[4] * .85)];
  for (let i = 0; i < 4; i++) if (corner[i] > .34 + nerve(i) * .24 || bullet && i === (b.x > 0 ? 0 : 2) + (b.y > 0 ? 1 : 0) && Math.abs(b.x) > d.L * .42 && k > .02 && luck(5) < .6) set(s.lamp, i, 1, () => 'lamp');
  if (car) {
    const pane = [worst(s, 0, .85), worst(s, 4, .85), worst(s, 6), worst(s, 2)]; for (let i = 0; i < 4; i++) { const w = Math.max(pane[i], s.top * 1.1); if (w > .7) set(s.glass, i, 2, () => 'glass'); else if (w > .3) set(s.glass, i, 1, () => 'glass'); }
    if ((bullet || b.by === 'melee' && b.dmg > 5 && luck(4) < .6) && (b.z ?? 0) > .85) { const i = z === 0 || z === 1 && b.x > d.L * .3 || z === 7 && b.x > d.L * .3 ? 0 : z === 4 ? 1 : b.y < 0 ? 2 : 3; set(s.glass, i, Math.min(2, s.glass[i] + 1), () => 'glass'); }
    if (o.parts !== false) { const doors = v.model !== 'jeep' && v.model !== 'bus' && v.model !== 'camper', at = [worst(s, 0, .9), worst(s, 4, .9), worst(s, 6, .7), worst(s, 2, .7), Math.max(worst(s, 0, .85), s.top * .5)], lo = [.35, .35, .4, .4, .55], hi = [.8, .8, .85, .85, .93]; for (let i = 0; i < 5; i++) if (i > 1 && i < 4 && !doors || i === 4 && v.model === 'camper') continue; else if (at[i] > hi[i] + (nerve(i + 4) - .5) * .1) set(s.part, i, 2, () => 'lost'); else if (at[i] > lo[i] + (nerve(i + 4) - .5) * .1) set(s.part, i, 1, () => 'loose'); }
  }
  if (o.tires !== false) { // a shot at a wheel, or a hard blow beside one
    const ax = d.wb / 2, side = car && b.y > 0 ? 1 : 0, i = (b.x > 0 ? 0 : 2) + side, near = Math.abs(Math.abs(b.x) - ax) < (car ? .5 : .4);
    if (bullet ? near && (b.z ?? 1) < .75 && luck(1) < .75 : b.dmg > hpMax * .25 && b.by !== 'roof' && Math.abs(b.x) > ax * .5 && luck(2) < .34) set(s.tire, i, 1, () => 'flat');
  }
  return out;
}
/** Lets the air out of one tire. false when it was flat already, or when there is no such tire */
export function flat(v: Car, i: number): boolean { if (VEHICLES[v.model].kind !== 'car') i &= 2; if (!(i >= 0 && i < 4)) return false; const s = v.scars ||= fresh(); if (s.tire[i]) return false; s.tire[i] = 1; s.n++; return true; }

/** Where a wall touched: nx, ny is the way it pushes back in the world, lever how far along the vehicle that push sits. In metres of the vehicle. */
export function contact(v: { model: ModelId; a: number }, nx: number, ny: number, lever = 0): { x: number; y: number } {
  const d = VEHICLES[v.model], c = Math.cos(v.a), n = Math.sin(v.a), fx = nx * c + ny * n, fy = -nx * n + ny * c, half = (d.L - d.W) / 2, o = Math.abs(fy) > .25 ? clamp(lever / fy, -half, half) : -Math.sign(fx || -1) * half;
  return { x: o - fx * d.W / 2, y: -fy * d.W / 2 };
}
/** the damage before there were scars: a car that starts out hurt, or comes from an old save */
export function fromHealth(v: Car, hurt: number, o: LifeOptions = {}): Scars {
  const s = v.scars = fresh(), d = VEHICLES[v.model], n = Math.round(clamp(hurt) * 6); for (let i = 0; i < n; i++) { const a = Math.floor(hash(v.seed, i, 41) * 8) * Math.PI / 4 + (hash(v.seed, i, 42) - .5) * .5, front = i === 0 ? 0 : a; strike(v, 100, { x: Math.cos(front) * d.L / 2, y: Math.sin(front) * d.W / 2, dmg: 7 + hurt * 9, by: 'crash' }, { ...o, tires: false }); } s.rust = clamp(hurt * .5); return s;
}

// ---------- driving ----------
export interface Ail { top: number; pull: number; brake: number; grip: number; veer: number; drag: number; /** how many tires are flat */ flats: number }
/** What the damage does to the driving, as factors. null when it does nothing. Never so bad that it cannot get home. */
export function ailing(v: Car, handling = 1): Ail | null {
  const s = v.scars; if (!s || !(handling > 0)) return null; const bike = VEHICLES[v.model].kind !== 'car', a: Ail = { top: 1, pull: 1, brake: 1, grip: 1, veer: 0, drag: 0, flats: 0 };
  for (let i = 0; i < 4; i++) if (s.tire[i]) { a.flats++; a.top *= .88; a.grip *= .86; a.brake *= .93; a.drag += .35; if (!bike) a.veer += (i & 1 ? 1 : -1) * (i < 2 ? .1 : .05); }
  const nose = Math.max(s.dent[0], s.dent[1] * .8, s.dent[7] * .8); if (nose > .45 && !bike) { a.pull *= 1 - (nose - .45) / .55 * .35; a.top *= 1 - (nose - .45) * .18; } if (!bike) a.veer += (s.dent[1] - s.dent[7]) * .05; // a bent corner drags as well
  if (!a.flats && nose <= .45 && Math.abs(a.veer) < .012) return null;
  const h = clamp(handling), soft = (f: number, least: number) => Math.max(least, 1 - (1 - f) * h); return { top: soft(a.top, .45), pull: soft(a.pull, .5), brake: soft(a.brake, .6), grip: soft(a.grip, .55), veer: clamp(a.veer * h, -.2, .2), drag: a.drag * h, flats: a.flats };
}

// ---------- repairs ----------
/** kit: by the road, with primer over what was hammered out. shop: whole again, only old primer and rust stay. paint: covers those too */
export function mend(v: Car, how: 'kit' | 'shop' | 'paint') {
  const s = v.scars; if (!s) return; s.n++;
  if (how === 'paint') { s.patch = 0; s.rust = 0; if (!s.dent.some((q) => q > .02) && !s.top && !s.hole.length && !s.tire.some(Boolean) && !s.part.some(Boolean) && !s.glass.some(Boolean) && !s.lamp.some(Boolean)) delete v.scars; return; }
  if (how === 'kit') { for (let i = 0; i < 8; i++) { if (s.dent[i] > .16) s.patch |= 1 << i; s.dent[i] = s.dent[i] < .1 ? 0 : s.dent[i] * .35; } if (s.top > .16) s.patch |= 256; s.top *= .35; } else { s.dent.fill(0); s.top = 0; }
  s.glass.fill(0); s.lamp.fill(0); s.part.fill(0); s.tire.fill(0); s.hole = [];
}
/** Bare metal rusts, faster in the wet. `hours` of the game */
export function weather(s: Scars, hours: number, wet: number) { let bare = 0; for (const q of s.dent) bare = Math.max(bare, q); const was = Math.floor(s.rust * 8); s.rust = Math.min(Math.max(s.rust, bare * .9), s.rust + bare * hours * (.002 + wet * .02)); if (Math.floor(s.rust * 8) !== was) s.n++; }
/** is there anything a kit or a workshop could mend: dents deeper than `deep`, or something broken. A kit leaves up to .35 of a dent, so what it has mended does not ask for the next one */
export const worn = (s?: Scars | null, deep = .1) => !!s && (s.top > deep || s.dent.some((q) => q > deep) || s.hole.length > 0 || [s.glass, s.lamp, s.part, s.tire].some((l) => l.some(Boolean)));
