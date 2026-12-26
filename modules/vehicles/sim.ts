// How a vehicle moves, breaks, burns fuel and makes noise. No drawing and no engine calls: everything it needs from the world comes through SimWorld,
// everything that happens comes back as events. The same code runs in the game, on the test track and in test.ts.
import { clamp, damp, hyp, turn as turnTo, angDiff } from '../../src/util';
import { VEHICLES, PART, MAX_UPGRADES, TRACKS, PAVED, type Ground, type ModelId, type Mods, type Track, type Twist, type VehicleDef } from './data';
import type { Ail, Scars } from './scars';

export interface Fitted { id: string; mk: number; used?: boolean } // used: already paid out its half track
export interface Offer { track: Track; picks: { id: string; mk: number }[] }
/** The saved part of a vehicle. Plain JSON. */
export interface Vehicle {
  uid: string; model: ModelId; col: number; seed: number; owned: boolean; tag?: string;
  x: number; y: number; a: number; hp: number; fuel: number; mud: number;
  parts: Fitted[]; tracks: Record<Track, number>; earned: Record<Track, number>; offers: Offer[];
  trunk: Record<string, number>; dist: number; kills: number; wrecked: boolean; lights: boolean; name?: string;
  /** belongs to somebody in the world, not to the player: never saved */ guest?: boolean; /** other colours than the model's own: body and second */ paint?: [string, string];
  /** seconds until the engine has dried after it took in water */ soaked?: number;
  /** where it was hit, what broke and what was mended: scars.ts. Missing means whole */ scars?: Scars;
  seen: number[];              // ground already paid for: cell keys and the hour, flattened, oldest first
}
/** Live state, never saved. */
export interface Live {
  u: number; w: number; yaw: number;    // forward speed, sideways speed (to the right), turn rate
  steer: number; throttle: number; brake: number; hand: boolean; gear: number; rpm: number; shift: number;
  roll: number; pitch: number; lean: number; bump: number; wheel: number; // wheel = distance rolled, for spokes and pedals
  slip: number; clog: number; ground: Ground; groundName: string; carry: number; // carry: metres its noise reaches right now
  corner: { on: number; clean: boolean }; kick: number; lift: number; liftFrom: number[] | null; crashT: number; /** seconds until it can ram again: a wall that held is not hit twice */ wallT: number; firstHit: number; reserve: number; last: number;
  /** metres the water lifts it, seconds it swallows, metres since the last splash: modules/water sets them */ float?: number; gulp?: number; tide?: number;
  hitIds: Map<number, number>; quiet: Map<number, number>; passed: Map<number, number>; load: number; mods: Mods; tw: Set<Twist>; def: VehicleDef; hpMax: number; tankMax: number; cargoMax: number; seats: number;
  /** what its scars do to the driving, from ailing(). Without it, it drives like new */ ail?: Ail | null;
}
export interface Drive { throttle: number; brake: number; steer: number; hand: boolean; /** may go through walls. Always so for the player's own, left out by traffic */ ram?: boolean }
export interface Body { id: number; x: number; y: number; r: number; hp: number; aware: number; heavy?: boolean }
export interface SimWorld {
  ground(x: number, y: number): string;
  /** corrected position of a circle against walls and props */ slide(x: number, y: number, r: number): { x: number; y: number; hit: boolean };
  /** something breakable (fence, boards, barricade) across the line from a to b, half = half the vehicle's width */ breakable?(ax: number, ay: number, bx: number, by: number, half: number): { kind: 'fence' | 'boards' | 'hedge' | 'barricade' | 'gate'; tough: number; smash: () => void } | null;
  /** the walls right in front, struck at this speed. force: damage for each metre a second. null when none are there. Only in games where buildings break */ ram?(vx: number, vy: number, front: number, force: number): { through: boolean; cost: number } | null;
  bodies(x: number, y: number, r: number): Body[];
  wet: number; /** 0 to 1, snow lying on the ground */ snow?: number; night: number; hour: number;   // hour counts up for ever, for fresh ground
  stat(k: 'drive' | 'ram' | 'fuel' | 'noise'): number;
}
export type SimEvent =
  | { t: 'hit'; body: Body; speed: number; dmg: number; dx: number; dy: number; bleed?: boolean; blade?: boolean; behind?: boolean; /** what it cost the vehicle, and where on it: metres forward and to the right */ own?: number; lx?: number; ly?: number }
  | { t: 'crash'; speed: number; x: number; y: number; dmg: number; nx: number; ny: number; /** how far along the vehicle the push sat, for contact() in scars.ts */ lever?: number }
  | { t: 'through'; speed: number; lost: number; x: number; y: number; dmg: number }
  | { t: 'smash'; kind: string; x: number; y: number; speed: number; dmg?: number }
  | { t: 'thrown'; vx: number; vy: number; speed: number } | { t: 'wrecked' } | { t: 'dry' } | { t: 'gear'; up: boolean } | { t: 'liftOver' } | { t: 'kick' }
  | { t: 'points'; track: Track; n: number; why: string } | { t: 'full'; track: Track } | { t: 'cleanCorner' };

const ZERO: Mods = { top: 0, accel: 0, brake: 0, gripRoad: 0, dirt: 0, dirtPull: 0, turn: 0, noise: 0, coastNoise: 0, nightNoise: 0, armor: 0, scenery: 0, hp: 0, ramSpeed: 0, ramDmg: 0, clog: 0, blades: 0, tank: 0, burn: 0, cargo: 0, seats: 0, loadPen: 0, ice: 0, repair: 0, decoy: 0, melee: 0, light: 0 };
/** How good it is at each of the five things, 0 to 5, from the vehicle and its parts. The gauges on the card show these, so a new part moves one. */
export function ratings(v: Vehicle, extra?: Fitted): Record<Track, number> {
  const parts = extra ? [...v.parts.filter(p => PART[p.id].slot !== PART[extra.id].slot), extra] : v.parts, d = VEHICLES[v.model], m: Mods = { ...ZERO }; for (const p of parts) for (const k in PART[p.id].mods) m[k as keyof Mods] += PART[p.id].mods[k as keyof Mods]! * p.mk;
  const r = (x: number) => clamp(x, .2, 5), tw = parts.filter(p => p.mk >= 3), third = (t: Track) => tw.filter(p => PART[p.id].track === t).length * .25;
  return { road: r((d.top * (1 + m.top + m.accel * .4) / 30 * .55 + d.grip * (1 + m.gripRoad + m.turn * .3 + m.brake * .2) / 11.5 * .45 - .4) / .6 * 4.6 - m.burn + third('road')), dirt: r((d.dirt + m.dirt + m.dirtPull * .7 + m.scenery * .5 + m.ice * .3 + m.light * .3) * 4 + third('dirt')),
    ram: r(Math.sqrt(d.mass / 6500) * 3.2 + (m.armor + m.ramDmg + m.ramSpeed + m.clog + m.blades * .12) * 2.6 + m.hp * 1.4 + m.melee * .02 + third('ram')), haul: r(Math.sqrt((d.cargo * (1 + m.cargo) + (d.seats + m.seats) * 2) / 72) * 4.6 + m.tank * .7 + m.loadPen * .8 + m.repair * .8 + third('haul')),
    quiet: r(5 * (1 - d.noise * Math.max(.1, 1 + m.noise + m.coastNoise * .3 + m.nightNoise * .5) / 44) + m.decoy * .03 + third('quiet')) };
}
export const upgradesUsed = (v: Vehicle) => v.parts.reduce((s, p) => s + p.mk, 0);
export const trackNeed = (v: Vehicle, t: Track) => Math.round(130 * (1 + .3 * v.earned[t]));

export function makeVehicle(model: ModelId, x: number, y: number, a: number, seed = 1, owned = false): Vehicle {
  const d = VEHICLES[model], z = () => ({ road: 0, dirt: 0, ram: 0, haul: 0, quiet: 0 });
  return { uid: `${model}-${seed.toString(36)}`, model, col: seed % 5 < 3 ? 0 : seed % d.cols.length, // most wear the color on the board
    seed, owned, x, y, a, hp: d.hp, fuel: d.tank * .6, mud: 0, parts: [], tracks: z(), earned: z(), offers: [], trunk: {}, dist: 0, kills: 0, wrecked: false, lights: true, seen: [] };
}
/** Adds up the fitted parts. Call again after any change to v.parts. */
export function refit(v: Vehicle, s: Live) {
  const m: Mods = { ...ZERO }, tw = new Set<Twist>();
  for (const p of v.parts) { const d = PART[p.id]; if (!d) continue; for (const k in d.mods) m[k as keyof Mods] += d.mods[k as keyof Mods]! * p.mk; if (p.mk >= 3) tw.add(d.twist); }
  const d = VEHICLES[v.model], old = s.hpMax; s.def = d; s.mods = m; s.tw = tw; s.hpMax = Math.round(d.hp * (1 + m.hp)); s.tankMax = d.tank * (1 + m.tank); s.cargoMax = Math.round(d.cargo * (1 + m.cargo)); s.seats = d.seats + m.seats;
  if (old && s.hpMax > old && !v.wrecked) v.hp += s.hpMax - old; v.hp = Math.min(v.hp, s.hpMax); v.fuel = Math.min(v.fuel, s.tankMax);
}
export function makeLive(v: Vehicle): Live {
  const s: Live = { u: 0, w: 0, yaw: 0, steer: 0, throttle: 0, brake: 0, hand: false, gear: 1, rpm: 0, shift: 0, roll: 0, pitch: 0, lean: 0, bump: 0, wheel: 0, slip: 0, clog: 0, ground: PAVED, groundName: 'asphalt', carry: 0,
    corner: { on: 0, clean: true }, kick: 0, lift: 0, liftFrom: null, crashT: 9, wallT: 0, firstHit: 99, reserve: 40, last: 20, hitIds: new Map(), quiet: new Map(), passed: new Map(), load: 0, mods: ZERO, tw: new Set(), def: VEHICLES[v.model], hpMax: 0, tankMax: 0, cargoMax: 0, seats: 0 };
  refit(v, s); return s;
}
export const speedOf = (s: Live) => hyp(s.u, s.w);
/** Speedometer reading. The map is squeezed, so the dial is generous. */
export const dial = (s: Live) => Math.round(speedOf(s) * 3.3);

// ---------- points ----------
const CELLM = 8, FRESH = 24, KEEP = 3000;
const at = new WeakMap<Vehicle, [number, number]>();
const seenIx = new WeakMap<Vehicle, Map<number, number>>();
function freshness(v: Vehicle, x: number, y: number, hour: number): number { // 0..1, and marks the ground as used
  let m = seenIx.get(v); if (!m) { m = new Map(); for (let i = 0; i < v.seen.length; i += 2) m.set(v.seen[i], v.seen[i + 1]); seenIx.set(v, m); }
  const k = Math.floor(x / CELLM) * 65536 + Math.floor(y / CELLM), here = at.get(v); if (here && here[0] === k) return here[1]; // still on the same patch
  const t = m.get(k), val = t !== undefined && hour - t < FRESH ? 0 : 1; at.set(v, [k, val]); if (!val) return 0; m.delete(k); m.set(k, Math.round(hour * 100) / 100); if (m.size > KEEP) m.delete(m.keys().next().value!); return 1;
}
export function packSeen(v: Vehicle) { const m = seenIx.get(v); if (m) { v.seen = []; for (const [k, t] of m) v.seen.push(k, t); } }
export function addPoints(v: Vehicle, track: Track, n: number, why: string, ev: SimEvent[]) {
  if (n <= 0) return; v.tracks[track] += n; if (n >= 3) ev.push({ t: 'points', track, n, why });
  while (v.tracks[track] >= trackNeed(v, track)) { v.tracks[track] -= trackNeed(v, track); v.earned[track]++; ev.push({ t: 'full', track }); }
}
/** Three part cards from a full track: the next Mk of what is fitted, or something new. */
export function rollOffer(v: Vehicle, track: Track, rnd: () => number): Offer {
  const kind = VEHICLES[v.model].kind, taken = new Set(v.offers.flatMap(o => o.track === track ? o.picks.map(p => p.id) : []));
  const next = (id: string) => (v.parts.find(p => p.id === id)?.mk ?? 0) + 1;
  const pool = (t: Track | null) => Object.values(PART).filter(p => p.kinds.includes(kind) && (t ? p.track === t : p.track !== track) && next(p.id) <= 3);
  const picks: Offer['picks'] = []; const draw = (a: ReturnType<typeof pool>) => { while (picks.length < 3 && a.length) {
    const w = a.map(p => (taken.has(p.id) ? .4 : 1) * (next(p.id) > 1 ? 1.6 : v.parts.some(f => PART[f.id].slot === p.slot) ? .6 : 1)); let r = rnd() * w.reduce((x, y) => x + y, 0), i = 0; while (i < a.length - 1 && (r -= w[i]) > 0) i++;
    const p = a.splice(i, 1)[0]; if (!picks.some(q => q.id === p.id)) picks.push({ id: p.id, mk: next(p.id) }); } };
  draw(pool(track)); draw(pool(null)); return { track, picks };
}
export type FitResult = { ok: boolean; off?: Fitted; toShelf?: Fitted };
/** Fits a part. Anything it replaces comes back in `off`; if the vehicle is full it comes back in `toShelf`. */
export function fit(v: Vehicle, s: Live, part: Fitted, ev: SimEvent[], found = false): FitResult {
  const d = PART[part.id]; if (!d || !d.kinds.includes(VEHICLES[v.model].kind)) return { ok: false };
  const i = v.parts.findIndex(p => PART[p.id].slot === d.slot), old = i >= 0 ? v.parts[i] : undefined;
  if (upgradesUsed(v) - (old?.mk ?? 0) + part.mk > MAX_UPGRADES) return { ok: false, toShelf: part };
  if (old) v.parts.splice(i, 1); v.parts.push(part); refit(v, s);
  if (found && !part.used) { part.used = true; addPoints(v, d.track, trackNeed(v, d.track) / 2, 'New part fitted', ev); }
  return { ok: true, off: old && old.id !== part.id ? old : undefined };
}

// ---------- damage ----------
export function damage(v: Vehicle, s: Live, n: number, scenery: boolean, ev: SimEvent[]) {
  if (v.wrecked || n <= 0) return 0; if (scenery && s.tw.has('firsthit') && s.firstHit > 60) { s.firstHit = 0; return 0; }
  n *= Math.max(.15, 1 - s.mods.armor) * (scenery ? Math.max(.15, 1 - s.mods.scenery) : 1); v.hp = Math.max(0, v.hp - n);
  if (v.hp <= 0 && !(s.tw.has('stubborn') && s.last > 0)) { v.wrecked = true; ev.push({ t: 'wrecked' }); } return n;
}
export function repair(v: Vehicle, s: Live, share = .5) { v.hp = Math.min(s.hpMax, v.hp + s.hpMax * share * (1 + s.mods.repair)); v.wrecked = false; s.last = 20; }

// ---------- one frame ----------
const STEP = 1 / 120;
/** Rolls the vehicle forward. x, y, a on the vehicle move; the events say what happened on the way. */
export function step(v: Vehicle, s: Live, inp: Drive, W: SimWorld, dt: number, passengers = 0): SimEvent[] {
  const ev: SimEvent[] = []; let cargo = passengers * 3; for (const k in v.trunk) cargo += v.trunk[k]; s.load = clamp(cargo / Math.max(1, s.cargoMax));
  s.firstHit += dt; s.crashT += dt; s.wallT = Math.max(0, s.wallT - dt); s.kick = Math.max(0, s.kick - dt); s.clog = Math.max(0, s.clog - dt * (s.clog > 6 ? 1.6 : 1.1)); s.bump = damp(s.bump, 0, 5, dt); s.shift = Math.max(0, s.shift - dt);
  if (v.hp <= 0 && !v.wrecked) { s.last -= dt; if (s.last <= 0) { v.wrecked = true; ev.push({ t: 'wrecked' }); } }
  if (s.lift > 0) { liftOver(v, s, dt); s.carry = 0; return ev; }
  const x0 = v.x, y0 = v.y; let n = Math.max(1, Math.round(dt / STEP)); const h = dt / n; for (let i = 0; i < n; i++) { sub(v, s, inp, W, h, ev); if (s.lift > 0) break; }
  hitBodies(v, s, W, dt, ev); afterFrame(v, s, inp, W, dt, hyp(v.x - x0, v.y - y0), ev); return ev;
}
export function running(v: Vehicle, s: Live) { return !v.wrecked && !v.soaked && (s.def.kind === 'bicycle' || v.fuel > 0 || (s.tw.has('reserve') && s.reserve > 0)); }

function sub(v: Vehicle, s: Live, inp: Drive, W: SimWorld, h: number, ev: SimEvent[]) {
  const d = s.def, m = s.mods, A = s.ail, name = W.ground(v.x, v.y), g = (s.ground = d && groundOf(name)); s.groundName = name;
  const off = g.soft > 0, dirt = clamp(d.dirt + m.dirt, 0, 1.15), wetRoad = off ? 0 : Math.max(s.tw.has('rainline') ? 0 : W.wet * .16, s.tw.has('icegrip') ? 0 : (W.snow || 0) * Math.max(0, .34 - m.ice));
  // how much of its road speed and grip it keeps here
  let soft = g.soft; if (name === 'mud' && s.tw.has('mud')) soft = Math.min(soft, .35);
  const keep = 1 - Math.min(.82, soft * Math.max(0, 1.08 - dirt) * .85); let grip = off ? g.grip + (1 - g.grip) * clamp(dirt, 0, 1) * .75 : (1 + m.gripRoad) * (1 - wetRoad);
  if (name === 'frost') grip = s.tw.has('icegrip') ? 1 : Math.min(1, g.grip + dirt * .15 + m.ice); const ay = d.grip * grip * (A ? A.grip : 1);
  const loadK = s.tw.has('strapped') ? 0 : s.load * Math.max(0, 1 - m.loadPen), hurt = v.hp < s.hpMax * .3 ? .82 : 1;
  const top = d.top * (1 + m.top + W.stat('drive') / 100 + (s.kick > 0 ? .1 : 0)) * keep * hurt * (1 - .1 * loadK) * (A ? A.top : 1), pull = d.accel * (1 + m.accel + (off ? m.dirtPull : 0) + (s.kick > 0 ? .5 : 0)) * hurt * (1 - .35 * loadK) * (.55 + .45 * keep) * Math.min(1, .45 + .55 * grip) * (off && s.tw.has('crawl') && s.u < d.top / 3 ? 1.6 : 1) * (A ? A.pull : 1), stop = A ? A.brake : 1;
  const on = running(v, s); s.throttle = on ? clamp(inp.throttle) : 0; s.brake = clamp(inp.brake); s.hand = inp.hand;
  // wheel turns quickly toward the input and back faster
  const st = clamp(inp.steer, -1, 1), rate = Math.abs(st) < Math.abs(s.steer) || st * s.steer < 0 ? 8 : 5; s.steer += clamp(st - s.steer, -rate * h, rate * h);
  // forward
  const dragU = s.clog * .55 * Math.max(0, 1 - m.clog) * 1; let au = 0; const sp = Math.abs(s.u);
  if (s.throttle > 0 && s.u > -.5) { const r = clamp(s.u / Math.max(1, top)); au += s.throttle * pull * (1 - r * r * r) * (s.shift > .05 ? .35 : 1); }
  else if (s.u < 0 && (s.throttle > 0 || inp.hand)) au += Math.min(-s.u / h, Math.max(s.throttle, inp.hand ? .6 : 0) * d.brake * (1 + m.brake) * Math.min(1, .35 + .65 * grip)); // rolling backwards: the gas and the handbrake stop it first
  if (s.brake > 0) { if (s.u > .4) au -= s.brake * d.brake * (1 + m.brake) * Math.min(1, .35 + .65 * grip) * stop; else if (on || d.kind === 'bicycle') { const rev = d.kind === 'car' ? 5.5 : 1.6; au -= s.brake * Math.max(0, 1 + s.u / rev) * (d.kind === 'car' ? 4 : 2.5); } }
  if (s.u > top) au -= Math.min((s.u - top) * 2.2, 14); // ran out of road
  const roll = s.throttle > 0 ? .15 : s.tw.has('freewheel') ? .12 : .9 + sp * .05; au -= Math.sign(s.u) * Math.min(sp / h, roll + soft * (1 - Math.min(1, dirt)) * 1.4 + (v.wrecked ? 1.5 : 0) + (A ? A.drag : 0));
  if (s.u > 0) { au -= Math.min(s.u / h, dragU * (s.u > 2 ? 1 : .5)); }
  if (inp.hand && s.u > 0) au -= Math.min(s.u / h, s.tw.has('slide') ? 1 : 4.2);
  s.u += au * h; if (s.throttle === 0 && s.brake === 0 && Math.abs(s.u) < .05) s.u = 0; if (s.tw.has('train') && s.clog > 0 && s.throttle > .5 && s.u < 5 && s.u > 0) s.u = Math.min(5, s.u + 8 * h);
  // turning: follow the front wheels when slow, limited by tire grip when fast
  const lock = d.kind === 'car' ? .62 : .75, geo = s.u * Math.tan((A ? s.steer + A.veer * 5 / (5 + sp) : s.steer) * lock) / d.wb; const slide = inp.hand && sp > 3 ? 1.75 : 1, tuck = s.tw.has('tuck') && s.brake > .2 ? 1.25 : 1;
  const lim = (ay * 1.12 * (1 + m.turn) * slide * tuck) / Math.max(2.5, sp); const want = clamp(geo, -lim, lim) * (Math.abs(geo) > lim ? Math.max(.35, Math.abs(s.steer)) : 1);
  s.yaw += clamp(want - s.yaw, -1, 1) * Math.min(1, d.yaw * (inp.hand ? 1.3 : 1) * h) ; s.yaw = clamp(s.yaw, -6, 6);
  const da = s.yaw * h; v.a += da; const cu = Math.cos(da), su = Math.sin(da), u1 = s.u * cu + s.w * su, w1 = -s.u * su + s.w * cu; s.u = u1; s.w = w1; // same world velocity, seen from the turned body
  const hold = ay * (inp.hand ? .42 : 1) * h; const before = Math.abs(s.w); s.w -= clamp(s.w, -hold, hold); s.slip = damp(s.slip, clamp((before - 1.2) / 5), 14, h);
  if (s.tw.has('slide') && inp.hand && before > 1 && s.u > 0) s.u += (before - Math.abs(s.w)) * .55;
  // move, then get pushed out of whatever is solid
  const c = Math.cos(v.a), n = Math.sin(v.a), vx = s.u * c - s.w * n, vy = s.u * n + s.w * c, dir = Math.sign(s.u) || 1;
  if (W.breakable && Math.abs(s.u) > 1.2) { const e = d.L / 2 * dir, ax = v.x + c * e * .6, ay2 = v.y + n * e * .6, bx = v.x + c * (e + dir * .25) + vx * h * 2, by = v.y + n * (e + dir * .25) + vy * h * 2, b = W.breakable(ax, ay2, bx, by, d.W * .5); if (b && meet(v, s, b, bx, by, W, ev)) return; }
  if (W.ram && s.wallT <= 0 && d.kind !== 'bicycle' && Math.abs(s.u) > 4) plough(v, s, vx, vy, dir, W, ev);
  v.x += vx * h; v.y += vy * h; const r = d.W / 2, k = d.kind === 'car' ? Math.max(3, Math.ceil(d.L / d.W)) : 2; let px = 0, py = 0, tq = 0, touched = false;
  for (let i = 0; i < k; i++) { const o = (i / (k - 1) - .5) * (d.L - d.W), cx = v.x + c * o + px, cy = v.y + n * o + py, q = W.slide(cx, cy, r); if (!q.hit) continue; const dx = q.x - cx, dy = q.y - cy; if (dx * dx + dy * dy < 1e-8) continue; touched = true; px += dx; py += dy; tq += o * (c * dy - n * dx); }
  if (touched) { v.x += px; v.y += py; const l = hyp(px, py) || 1, nx = px / l, ny = py / l, into = -(vx * nx + vy * ny); if (into > 0) {
    const bounce = into > 3 ? 1.22 : 1, nvx = (vx + nx * into * bounce) * (1 - .05), nvy = (vy + ny * into * bounce) * (1 - .05); s.u = nvx * c + nvy * n; s.w = -nvx * n + nvy * c; s.yaw += clamp(tq / l * into * .22, -2.2, 2.2);
    if (into > 3.2 && s.crashT > .15) { s.crashT = 0; s.bump = Math.min(1, into / 14); s.corner.clean = false; const raw = Math.pow(into - 2.5, 1.45) * 1.15 * (d.kind === 'car' ? 1 : .8), dmg = damage(v, s, raw, true, ev); ev.push({ t: 'crash', speed: into, x: v.x - nx * r, y: v.y - ny * r, dmg, nx, ny, lever: tq / l });
      if (d.kind !== 'car' && into > (d.kind === 'bicycle' ? 6 : 8)) { ev.push({ t: 'thrown', vx: vx * .8, vy: vy * .8, speed: into }); s.u *= .3; } } } }
  s.wheel += s.u * h; if (on && s.def.burn) { const use = (.06 + s.throttle * (.55 + .45 * clamp(sp / d.top))) * d.burn * (1 + loadK * .3) * Math.max(.2, 1 + m.burn - W.stat('fuel') / 100) * h * (s.tw.has('breathe') && s.ground.pay > 0 ? .5 : 1); const idleFree = s.tw.has('freewheel') && s.throttle === 0;
    if (!idleFree) { if (v.fuel > 0) { v.fuel = Math.max(0, v.fuel - use); if (v.fuel === 0) ev.push({ t: 'dry' }); } else s.reserve -= h; } }
}
import { GROUND } from './data';
const groundOf = (name: string): Ground => GROUND[name] || PAVED;

/** how hard it strikes a wall: nine for each metre a second in an ordinary car, twice that in a bus, a quarter on a motorcycle */
const force = (s: Live) => 9 * Math.sqrt(s.def.mass / 1500) * (s.def.kind === 'moto' ? .6 : 1) * (1 + s.mods.ramDmg * .5);
/** A wall ahead. Gives way: on it goes, slower and dented. Holds: the crash comes a moment later, as with any wall. */
function plough(v: Vehicle, s: Live, vx: number, vy: number, dir: number, W: SimWorld, ev: SimEvent[]) {
  const d = s.def, sp = hyp(vx, vy), q = W.ram!(vx, vy, d.L / 2 * dir, force(s)); if (!q) return; if (!q.through) { s.wallT = .35; return; }
  const k = clamp(q.cost * .55 * Math.max(.4, 1 - s.mods.ramSpeed), .03, .75), dmg = damage(v, s, Math.pow(Math.max(0, sp - 2.5), 1.45) * .7 * q.cost, true, ev); s.u *= 1 - k; s.w *= 1 - k; s.bump = Math.min(1, .3 + q.cost); s.corner.clean = false;
  ev.push({ t: 'through', speed: sp, lost: sp * k, x: v.x + Math.cos(v.a) * d.L / 2 * dir, y: v.y + Math.sin(v.a) * d.L / 2 * dir, dmg }); addPoints(v, 'ram', 14, 'Broke through', ev); if (d.kind !== 'car' && q.cost > .3) ev.push({ t: 'thrown', vx: vx * .8, vy: vy * .8, speed: sp });
}
/** The nose has met something that can break. Returns true when the vehicle is now being lifted over it. */
function meet(v: Vehicle, s: Live, b: { kind: string; tough: number; smash: () => void }, x: number, y: number, W: SimWorld, ev: SimEvent[]): boolean {
  const d = s.def, sp = Math.abs(s.u), low = b.kind === 'fence' || b.kind === 'hedge';
  if (low && d.kind === 'bicycle' && sp < 5.5 && s.u > 0) { s.lift = .9; s.liftFrom = [v.x, v.y]; s.u = 0; s.w = 0; s.yaw = 0; ev.push({ t: 'liftOver' }); return true; }
  if (low && s.tw.has('hop') && sp > 2.5) { const L = d.L / 2 + .8, c = Math.cos(v.a) * Math.sign(s.u), n = Math.sin(v.a) * Math.sign(s.u); s.bump = .8; v.x += c * L; v.y += n * L; const q = W.slide(v.x, v.y, d.W / 2); if (q.hit) { v.x -= c * L; v.y -= n * L; return false; } return false; }
  const need = b.tough * (1500 / (d.mass * (1 + s.mods.ramDmg * .5))) ** .5; if (sp < need) return false;
  b.smash(); const cost = clamp(b.tough / sp * .5 * Math.min(2.2, (1500 / d.mass) ** .6) * Math.max(.3, 1 - s.mods.ramSpeed), 0, .7); s.u *= 1 - cost; s.bump = .7; const dmg = damage(v, s, b.tough * (d.kind === 'car' ? .8 : 1.6), true, ev);
  ev.push({ t: 'smash', kind: b.kind, x, y, speed: sp, dmg }); addPoints(v, 'ram', b.kind === 'barricade' ? 14 : b.kind === 'boards' ? 9 : 5, 'Broke through', ev); return false;
}
function liftOver(v: Vehicle, s: Live, dt: number) { const T = .9, k0 = 1 - s.lift / T; s.lift = Math.max(0, s.lift - dt); const k = 1 - s.lift / T, L = s.def.L + .5; v.x += Math.cos(v.a) * L * (k - k0); v.y += Math.sin(v.a) * L * (k - k0); if (s.lift === 0) { s.liftFrom = null; s.u = 1.6; } }

function hitBodies(v: Vehicle, s: Live, W: SimWorld, dt: number, ev: SimEvent[]) {
  const d = s.def, m = s.mods, sp = speedOf(s); for (const [k, t] of s.hitIds) { if (t - dt <= 0) s.hitIds.delete(k); else s.hitIds.set(k, t - dt); }
  if (sp < .3) return; const c = Math.cos(v.a), n = Math.sin(v.a), vx = s.u * c - s.w * n, vy = s.u * n + s.w * c, blade = m.blades ? .3 + m.blades * .25 : 0, ram = 1 + m.ramDmg + W.stat('ram') / 100 + (s.tw.has('heavyhit') ? s.load * .6 : 0) + (s.tw.has('glare') && v.lights && W.night > .5 ? .4 : 0);
  for (const b of W.bodies(v.x, v.y, d.L / 2 + 2.6)) { if (b.hp <= 0 || s.hitIds.has(b.id)) continue; const dx = b.x - v.x, dy = b.y - v.y, lx = dx * c + dy * n, ly = -dx * n + dy * c, ox = Math.abs(lx) - d.L / 2, oy = Math.abs(ly) - d.W / 2;
    const touch = ox < b.r && oy < b.r; if (!touch) { if (blade && sp > 3 && ox < 0 && oy < b.r + blade) { s.hitIds.set(b.id, .7); ev.push({ t: 'hit', body: b, speed: sp, dmg: (8 + sp * 1.6) * (1 + m.blades * .3), dx: vx / sp, dy: vy / sp, bleed: s.tw.has('bleed'), blade: true }); addPoints(v, 'ram', 4, 'Wheel blades', ev); } continue; }
    if ((vx * dx + vy * dy) <= 0 && ox < -.2) continue; // already going past
    const side = Math.sign(ly) || 1;
    if (sp < 3) { s.u *= Math.exp(-dt * 5); s.clog = Math.min(9, s.clog + dt * 3); continue; } // too slow to hurt: they lean on it
    const heavy = b.heavy ? 6 : 1, massK = Math.sqrt(d.mass / 1500), dmg = Math.pow(sp, 1.45) * 1.55 * massK * ram; s.hitIds.set(b.id, .8); let kx = vx / sp - n * side * .55, ky = vy / sp + c * side * .55; const kl = hyp(kx, ky); kx /= kl; ky /= kl;
    const met: SimEvent = { t: 'hit', body: b, speed: sp, dmg, dx: kx, dy: ky, lx, ly }; ev.push(met); const lose = clamp(.045 * heavy * Math.min(5, (1500 / d.mass) ** .8) * Math.max(.2, 1 - m.ramSpeed), 0, .6); s.u *= 1 - lose; s.clog = Math.min(16, s.clog + 1.15 * heavy); s.bump = Math.min(1, s.bump + .35); s.corner.clean = false;
    met.own = damage(v, s, (d.kind === 'car' ? 1.6 : 4) * heavy * (.6 + sp / 20), false, ev); addPoints(v, 'ram', 4 + Math.min(4, sp / 6), 'Hit', ev);
    if (s.tw.has('bowl') && sp > 6) for (const q of W.bodies(b.x + kx * 1.6, b.y + ky * 1.6, 1.7)) if (q.id !== b.id && q.hp > 0 && !s.hitIds.has(q.id)) { s.hitIds.set(q.id, .4); ev.push({ t: 'hit', body: q, speed: sp * .6, dmg: dmg * .45, dx: kx, dy: ky, behind: true }); }
    if (d.kind !== 'car' && !s.tw.has('seatbelt') && (sp > 5 && Math.abs(ly) < .55 || heavy > 1)) { ev.push({ t: 'thrown', vx: vx * .7, vy: vy * .7, speed: sp }); s.u *= .35; break; }
  }
}

function afterFrame(v: Vehicle, s: Live, inp: Drive, W: SimWorld, dt: number, moved: number, ev: SimEvent[]) {
  const d = s.def, m = s.mods, sp = speedOf(s), g = s.ground; v.dist += moved;
  // gears and engine note
  const top = d.top * (1 + m.top), per = top / d.gears, gear = clamp(Math.floor(sp / per * 1.02) + 1, 1, d.gears); if (gear !== s.gear && s.shift <= 0 && (gear > s.gear || sp < (s.gear - 1) * per * .86)) { ev.push({ t: 'gear', up: gear > s.gear }); s.gear = gear; s.shift = d.kind === 'bicycle' ? 0 : .16; }
  const rp = clamp(.22 + (sp - (s.gear - 1) * per) / per * .62 + s.throttle * .16 + (s.gear > 1 ? .08 : 0)); s.rpm = damp(s.rpm, running(v, s) ? rp : 0, 9, dt);
  // body movement
  const lat = clamp(s.yaw * s.u / 9, -1.3, 1.3); if (d.kind === 'car') { s.roll = damp(s.roll, lat * .075, 7, dt); s.lean = 0; } else { s.lean = damp(s.lean, clamp(s.yaw * s.u / 9.5, -.85, .85), 8, dt); s.roll = 0; }
  const acc = s.throttle * (1 - clamp(s.u / d.top)) - (s.u > .5 ? s.brake + (inp.hand ? .4 : 0) : 0); s.pitch = damp(s.pitch, -acc * (d.kind === 'car' ? .035 : .05), 6, dt); if (g.soft && sp > 2) s.bump = Math.max(s.bump, Math.min(.4, g.soft * sp * .03) * (.5 + .5 * Math.sin(v.dist * 2.7)));
  // mud on the paint, and rain washing it off
  v.mud = clamp(v.mud + (g.mud || 0) * moved * .006 - W.wet * dt * .002 * (g.mud ? 0 : 1));
  // noise
  const coast = s.throttle < .05, eng = running(v, s) ? d.noise * (.3 + .5 * s.throttle + .2 * clamp(sp / d.top)) : 0; let c = eng * Math.max(.15, 1 + m.noise + (coast ? m.coastNoise : 0) + (W.night > .5 ? m.nightNoise : 0) - W.stat('noise') / 100);
  if (coast && s.tw.has('glide') && sp > 1 || sp < d.top / 3 && s.tw.has('creep')) c = 0; if (d.kind === 'bicycle' && sp > 1 && !s.tw.has('softstep')) c = g.loud * clamp(sp / 6); if (s.slip > .35 && !g.soft) c = Math.max(c, 14 + s.slip * 10); if (W.night > .5 && !v.lights && s.tw.has('dark')) c *= .5; s.carry = c;
  if (sp > 1) for (const [k] of s.quiet) if (!s.passed.has(k) && s.quiet.size > 60) s.quiet.delete(k);
  // points from driving
  const fresh = moved > .001 ? freshness(v, v.x, v.y, W.hour) : 0;
  if (fresh && sp > 1.5) { const pay = d.kind === 'bicycle' ? 2.2 : 1; // legs cover less ground, so each metre counts for more
    if (g.pay === 0) addPoints(v, 'road', moved * .036 * pay * clamp((sp / d.top - .3) / .45), '', ev); else addPoints(v, 'dirt', moved * .048 * g.pay * pay, '', ev); if (s.load > .15) addPoints(v, 'haul', moved * .05 * s.load, '', ev); }
  // clean corners: hold a real turn at speed, on pavement, without sliding or touching anything
  const turning = Math.abs(s.yaw) * sp > d.grip * .42 && sp > d.top * .34; if (turning) { if (!s.corner.on) s.corner.clean = true; s.corner.on += dt; if (s.slip > .45 || g.soft || s.hand) s.corner.clean = false; } else if (s.corner.on) { if (s.corner.on > .55 && s.corner.clean && fresh) { ev.push({ t: 'cleanCorner' }); addPoints(v, 'road', 6, 'Clean corner', ev); if (s.tw.has('kick')) { s.kick = 2; ev.push({ t: 'kick' }); } } s.corner.on = 0; }
  // slipping past sleepers
  if (sp > .8) for (const b of W.bodies(v.x, v.y, 13)) { if (s.passed.has(b.id)) continue; if (b.aware > .35 || b.hp <= 0) { s.quiet.delete(b.id); s.passed.set(b.id, 1); continue; } const r = hyp(b.x - v.x, b.y - v.y), was = s.quiet.get(b.id) ?? 99; if (r < 9) s.quiet.set(b.id, Math.min(was, r)); else if (was < 9 && r > 11) { s.passed.set(b.id, 1); s.quiet.delete(b.id); addPoints(v, 'quiet', 4 + (9 - was) * .8, 'Slipped past', ev); } }
}

/** Turns "point the stick where you want to go" into a steering amount. */
export function steerToward(v: Vehicle, s: Live, angle: number) { const d = angDiff(v.a, angle); return clamp(d * 2.2 * (s.u < -.5 ? -1 : 1), -1, 1); }
export { turnTo };
