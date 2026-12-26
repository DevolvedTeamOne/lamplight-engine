// How the game feels in the hand: starting and stopping, feet that stay where they are put, bodies that give way to a blow, recoil,
// the push of the camera, and presses that are kept until they can be used. Nothing here changes damage, reach, aim or noise.
// The setting "Movement and hits" turns it off (`settings.feel = 0`), and everything moves as it did before version 1.6. Only numbers here, so it runs under node.
import { angDiff, clamp, damp, ease, hash, hyp, TAU } from './util';
import type { Pose } from './rig';

export const full = (g: any): boolean => (g.settings.feel ?? 1) > 0;

/** A value that is pushed away and swings back to nothing. w is how quick, z how soon it stops swinging (1: never past the middle) */
export class Spring {
  x = 0; y = 0; vx = 0; vy = 0; constructor(public w: number, public z: number, public most = 1) { }
  /** a push that carries it about as far as (x, y) */ push(x: number, y = 0) { const k = this.w / 0.58; this.vx += x * k; this.vy += y * k; const v = hyp(this.vx, this.vy), m = this.most * k; if (v > m) { this.vx *= m / v; this.vy *= m / v; } }
  step(dt: number) { for (let n = Math.ceil(dt / 0.009), h = dt / (n || 1); n > 0; n--) { this.vx -= (this.w * this.w * this.x + 2 * this.z * this.w * this.vx) * h; this.vy -= (this.w * this.w * this.y + 2 * this.z * this.w * this.vy) * h; this.x += this.vx * h; this.y += this.vy * h; } if (Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.vx) + Math.abs(this.vy) < 1e-3) this.x = this.y = this.vx = this.vy = 0; }
}
/** What a body remembers from one frame to the next. Kept beside the actors, never in them, so it is not saved. */
export class Body {
  /** how a blow bends it, in the world */ hit = new Spring(20, 0.42, 0.55); hitT = -9; /** 0 to 1: the gun jumps */ gun = new Spring(24, 0.5, 1.1); shotT = -9; shotK = 0;
  /** the speed that comes from walking. The rest of the speed is pushes: blows, lunges, crowds */ wx = 0; wy = 0; lx = 0; ly = 0;
  /** leaning into what it does, forward and to the left */ fwd = 0; side = 0; skid = 0; land = 0; busy = ''; a = 0; look = 0; shuffle = 0; turning = 0;
  /** the way it falls, from the direction it faces, and how hard it was hit */ fall: number | undefined = undefined; fx = 0; fy = 0; down = false;
}
const bodies = new WeakMap<object, Body>();
export const bodyOf = (o: object): Body => { let b = bodies.get(o); if (!b) bodies.set(o, b = new Body()); return b; };
export const known = (o: object) => bodies.get(o);
/** the time that passes for bodies in this frame: none while a hit holds the picture */
export const flow = (g: any) => (g.paused || g.fx.stopT > 0 ? 0 : Math.min(0.05, g.dt || 0) * (g.fx.slowT > 0 ? g.fx.slowK : 1));

/** dust from feet and falls: small, and soon gone */ export const PUFF = { s: 0.035, life: 0.35 };

// ---------- walking ----------
/** metres per second gained in a second: from standing, from walking to a sprint, when stopping, when stopping from a sprint, when turning round */
export const PACE = { go: 34, sprint: 15, stop: 30, skid: 21, back: 46 };
/** Moves p.vx, p.vy towards the wanted walking speed. Quick off the mark and quick to stop. A sprint takes a moment to build and to brake. Returns true when the feet start to slip. */
export function walk(p: any, wx: number, wy: number, dt: number): boolean {
  const b = bodyOf(p); if (!p.vx && !p.vy) b.wx = b.wy = 0; const k = Math.exp(-11 * dt), rx = (p.vx - b.wx) * k, ry = (p.vy - b.wy) * k; // pushes fade as they always did
  const have = hyp(b.wx, b.wy), want = hyp(wx, wy), along = have * want > 0.01 ? (b.wx * wx + b.wy * wy) / (have * want) : 1, brake = want < 0.1 || along < -0.3;
  const rate = want < 0.1 ? (have > 3.2 ? PACE.skid : PACE.stop) : along < -0.3 ? PACE.back : want > 3.2 && have > 2.6 && along > 0.7 ? PACE.sprint : PACE.go;
  const dx = wx - b.wx, dy = wy - b.wy, l = hyp(dx, dy), s = l > 0 ? Math.min(1, rate * dt / l) : 0; b.wx += dx * s; b.wy += dy * s; p.vx = b.wx + rx; p.vy = b.wy + ry;
  const slip = brake && have > 4 && b.skid < 0.1; if (slip) b.skid = 1; return slip;
}
/** after a dodge the walking goes on at the speed the dodge ends with */
export function carry(p: any, sp: number) { const b = bodyOf(p), v = hyp(p.vx, p.vy), k = v > sp ? sp / v : 1; b.wx = p.vx * k; b.wy = p.vy * k; }

/** How far the legs turn for each metre, by speed: small steps when slow, long ones when fast. For everybody but the player, whose steps are heard and keep their length. */
export const rate = (v: number) => 1.4 + 3.6 / (0.6 + 0.55 * v);
/** Puts the feet: each one stays on its spot on the ground while the body passes over it. perM: how far the phase moves per metre. way: where the body goes, from where it faces, to the left. */
export function feet(o: Pose, v: number, run: number, perM: number, way = 0, turning = 0) {
  const st = (0.34 + run * 0.1) * clamp(v / 0.8); o.gait = { st, on: clamp(st * perM / Math.PI, 0.16, 0.62), way, lift: Math.max(clamp(v / 1.4), turning) };
}
/** the angle of a direction in the world, from where somebody faces, to the left */
export const leftOf = (a: number, dir: number) => -angDiff(a, dir);

/** Every frame of the player, after moving. */
export function tick(g: any, p: any, dt: number) {
  const b = bodyOf(p); if (dt <= 0) return; const c = Math.cos(p.a), s = Math.sin(p.a), ax = (p.vx - b.lx) / dt, ay = (p.vy - b.ly) / dt; b.lx = p.vx; b.ly = p.vy;
  const roll = p.anim.k === 'dodge' || p.anim.k === 'vault', k = roll ? 0 : 0.0085, m = 0.2; b.fwd = damp(b.fwd, clamp((ax * c + ay * s) * k, -m, m), 13, dt); b.side = damp(b.side, clamp((ax * s - ay * c) * k, -m, m), 13, dt);
  b.skid = Math.max(0, b.skid - dt * 4.5); b.land = Math.max(0, b.land - dt * 6); if ((b.busy === 'dodge' || b.busy === 'vault') && p.anim.k !== b.busy) { b.land = 1; g.fx.burst('dust', p.x, p.y, 0.05, 4, { up: 0.5, ...PUFF }); g.fx.rumble(0.12, 0.2, 50); } b.busy = p.anim.k;
  const da = Math.abs(angDiff(b.a, p.a)); b.a = p.a; const still = hyp(p.vx, p.vy) < 0.5; b.turning = damp(b.turning, still && da / dt > 1.2 ? 1 : 0, still ? 14 : 20, dt); if (still) b.shuffle += Math.min(da, 0.3) * 1.7; else b.shuffle = damp(b.shuffle, Math.round(b.shuffle / TAU) * TAU, 10, dt);
  // the head goes first: to the mouse, or, when nothing happens, around
  const at = Math.atan2(g.aimY - p.y, g.aimX - p.x); let look = !g.input.pad && p.ready < 0.3 ? clamp(leftOf(p.a, at), -1, 1) : 0; if (g.input.pad && p.still > 3) { const n = Math.floor(g.t / 2.4), h = hash(n, 7); look = h > 0.45 ? (hash(n, 11) - 0.5) * 1.8 : 0; } b.look = damp(b.look, look, 9, dt);
}

// ---------- blows ----------
/** Somebody is hit from the direction `a` points away from. k: about 0.1 for a scratch, 0.5 for a hammer. Only bends the body, the push itself comes with the damage. */
export function jolt(g: any, o: any, a: number, k: number) { const b = bodyOf(o); b.hit.push(Math.cos(a) * k, Math.sin(a) * k); b.hitT = g.t; b.fx = Math.cos(a) * k; b.fy = Math.sin(a) * k; }
/** They go down the way the blow went */
export function topple(o: any, a: number, k: number) { const b = bodyOf(o); b.fall = leftOf(o.a, a); b.fx = Math.cos(a) * k; b.fy = Math.sin(a) * k; b.down = false; }
/** how far a falling body has gone over, 0 to 1, with a small bounce where it lands. t is `fall`, which grows evenly */
export const over = (t: number) => (t < LAND ? (t / LAND) ** 2 : 1 - 0.06 * Math.sin(((t - LAND) / (1 - LAND)) * Math.PI));
export const LAND = 0.66;
/** the freshly dead slide a little with the blow and hit the ground */
export function settleBodies(g: any, dt: number) {
  for (const d of g.bodies) { const age = g.t - d.dieT; if (age > 0.8 || age < 0) continue; const b = known(d); if (!b || b.fall === undefined || b.down) continue;
    if (age < 0.4) { const k = 9 * (1 - age / 0.4) ** 2 * dt, q = g.world.slide(d.x + b.fx * k, d.y + b.fy * k, 0.25); d.x = q.x; d.y = q.y; }
    if (age > LAND / 2.6) { b.down = true; const l = hyp(b.fx, b.fy) || 1, x = d.x + b.fx / l * 0.9, y = d.y + b.fy / l * 0.9; g.fx.burst('dust', x, y, 0.05, 7, { sp: 1.6, up: 0.6, ...PUFF }); if (hyp(d.x - g.player.x, d.y - g.player.y) < 7) { g.fx.shake(0.14); g.fx.rumble(0.25, 0, 60); } } }
}
/** Bends the pose of whoever was hit, and says how far the picture shivers while a hit holds it */
export function give(g: any, o: any, s: Pose, dt: number): number {
  const b = known(o); if (!b) return 0; b.hit.step(dt); const x = b.hit.x, y = b.hit.y; if (x || y) { const c = Math.cos(o.a), n = Math.sin(o.a), f = x * c + y * n, l = x * n - y * c; tilt(s, f, l); s.head = [(s.head?.[0] || 0) - l * 0.8, (s.head?.[1] || 0) + f * 1.1]; s.crouch = clamp((s.crouch || 0) + hyp(x, y) * 0.5); }
  return g.fx.stopT > 0 && g.t - b.hitT < 0.02 ? Math.sin(g.fx.stopT * 380) * 0.035 : 0;
}
export const tilt = (o: Pose, f: number, l: number) => { const t = o.tilt || [0, 0]; o.tilt = [t[0] + f, t[1] + l]; };

// ---------- swings ----------
const whip = (q: number, a: number, b: number) => { const c = clamp((q - a) / (b - a)); return c * c * c * (c * (c * 6 - 15) + 10); };
/** The time inside a swing, bent: it waits a moment longer, then comes through fast. The blow itself lands when it always did. */
export const bend = (kind: string, q: number) => (kind === 'light' && q < 0.46 ? 0.12 + 0.34 * whip(q, 0.17, 0.44) : kind === 'heavy' && q < 0.37 ? 0.1 + 0.27 * whip(q, 0.14, 0.355) : q);
/** hips, feet and weight behind a swing */
export function weigh(o: Pose, kind: string, q: number, side: number, fists: boolean) {
  const heavy = kind === 'heavy' || kind === 'charge', back = kind === 'wind' ? ease(q) : kind === 'charge' ? 1 : 1 - whip(q, 0.1, 0.34), through = kind === 'light' || kind === 'heavy' ? whip(q, 0.12, 0.34) * (1 - ease((q - 0.6) / 0.4)) : 0, m = heavy ? 1.5 : fists ? 0.8 : 1;
  tilt(o, (-0.09 * back + 0.15 * through) * m, side * 0.05 * (through - back) * (heavy ? 0 : 1)); o.tw = (o.tw || 0) * 1.25 + (fists ? 0 : heavy ? 0.12 * (back - through) : 0); o.crouch = clamp((o.crouch || 0) + 0.12 * back * m + 0.14 * through * m); o.reach = [0.2 * through * m - 0.04, -0.2 * through * m - 0.08 * back]; if (side < 0 && !heavy) o.reach.reverse();
}

// ---------- shots ----------
/** what a gun does to the hands, 0 to 1 */ export const punch = (base: string, B: any): number => ({ pistol: 0.55, shotgun: 1, rifle: 0.8, crossbow: 0.3 } as Record<string, number>)[base] ?? clamp(0.25 + (B.dmg || 10) * (B.pellets || 1) / 110, 0.3, 1);
/** where the muzzle is along the weapon, in metres */ export const MUZZLE: Record<string, [number, number]> = { pistol: [0.23, 0.05], shotgun: [0.69, 0.05], rifle: [0.87, 0.05] };
export function fired(g: any, o: any, k: number) { const b = bodyOf(o); b.gun.push(k); b.shotT = g.t; b.shotK = k; }

// ---------- the camera ----------
/** The camera is pushed and settles. Metres. "Screen shake" makes it weaker, and "Calm" camera movement keeps it still */
export class Kick { s = new Spring(17, 0.5, 0.35); /** what the last picture was moved by, so that the mouse still points where it did */ x = 0; y = 0;
  push(a: number, k: number) { this.s.push(Math.cos(a) * k, Math.sin(a) * k); }
  update(g: any, dt: number) { this.s.step(dt); const k = full(g) && g.settings.motion !== 0 && !g.cut ? g.settings.shake ?? 1 : 0; this.x = this.s.x * k; this.y = this.s.y * k; } }

// ---------- presses ----------
/** how long a press waits for its turn, in seconds */ export const KEEP = 0.2;
/** Presses that came a moment too early: during another move, or while a hit held the picture. */
export class Presses {
  private at: Record<string, number> = {}; private t = 0;
  /** every frame, also the ones in which nothing moves. keep: how long a press lasts */ feed(dt: number, now: Record<string, boolean>, keep: number) { this.t += dt; for (const k in this.at) if (this.t - this.at[k] > keep) delete this.at[k]; for (const k in now) if (now[k]) this.at[k] = this.t; }
  has(k: string) { return this.at[k] !== undefined; } used(k: string) { delete this.at[k]; } clear() { this.at = {}; }
}
