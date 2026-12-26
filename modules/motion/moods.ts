// How somebody feels, read from what the game already knows about them, and what that does to a body: fear, pain, distrust, a load, a bad leg, a fence in the way.
// Every function here changes a pose and nothing else, so it runs under node.
import type { Pose } from '../../src/rig';
import { clamp, ease, TAU } from '../../src/util';

export type Mood = 'fear' | 'pain' | 'doubt' | 'joy';
/** below this share of their health people hold their side and limp */ export const HURT = .35;
/** What is on their mind, or null. t: the time of the game */
export function moodOf(o: any, t: number, player = false): Mood | null {
  if (o.dead || o.rank && !o.pid) return null; if (t - (o.hurtT ?? -99) < .6) return 'pain'; if (player) return null;
  if (o.mode === 'flee' || o.m === 'run' || o.yield || !o.fi && o.noLook && o.crouch > .5 && o.mode === 'stand') return 'fear';
  if (o.fi && (o.m === 'look' || o.m === 'search' || o.sus > .25 && o.m === 'idle')) return 'doubt'; return null;
}
/** 0 to 1: how badly they are hurt, from the share where it starts to show */
export const wounded = (o: any): number => (o.dead || !(o.hpMax > 0) || o.hp <= 0 ? 0 : clamp((HURT - o.hp / o.hpMax) / HURT * 1.6 + (o.hp / o.hpMax < HURT ? .35 : 0)));

const RUN_R = [0, 0, 0], RUN_L = [0, 0, 0], BELLY_R = [.19, .0, 1.0], BELLY_L = [.2, .08, 1.02], SHADE = [.25, .09, 1.7], COVER_R = [.32, -.12, 1.42], COVER_L = [.27, .12, 1.44];
const nod = (s: Pose, a: number, b: number, out: [number, number]) => { const h = s.head; out[0] = clamp((h ? h[0] : 0) * .4 + a, -1.2, 1.2); out[1] = (h ? h[1] : 0) * .4 + b; s.head = out; };
/** Stands and walks the way they feel. free: 1 the right hand has nothing to do, 2 the left one. v: metres a second. look: the way they are looking, to the left. t: a clock, id: any number of their own */
export function feel(s: Pose, m: Mood, free: number, v: number, look: number, t: number, id: number, head: [number, number]) {
  const lean = s.lean || 0; switch (m) {
    case 'fear': if (s.sit || s.fall) break;
      if (v > 1.4) { // running for it: arms up, bent forward, and a look back over the shoulder now and then
        const p = s.ph || 0, q = Math.sin(p), back = Math.sin(t * 1.9 + id) > .35; s.lean = lean + .16; nod(s, back ? (id & 1 ? 1.1 : -1.1) : 0, -.14, head);
        if (free & 1) { RUN_R[0] = .24 + q * .16; RUN_R[1] = -.36; RUN_R[2] = 1.5 + q * .16; s.hr = RUN_R; } if (free & 2) { RUN_L[0] = .24 - q * .16; RUN_L[1] = .36; RUN_L[2] = 1.5 - q * .16; s.hl = RUN_L; }
      } else { const j = Math.sin(t * 39 + id) * .02; s.tw = (s.tw || 0) + j; if (free === 3) { /* the hands go on the head, wherever that has got to */ s.crouch = Math.max(s.crouch || 0, .55); s.lean = lean + .26; const c = s.crouch - .55, x = .32 + c * .24 + lean * .5, z = 1.42 - c * .53 - lean * .4; COVER_R[0] = x; COVER_R[2] = z + j * .5; COVER_L[0] = x - .05; COVER_L[2] = z + .02 - j * .5; s.hr = COVER_R; s.hl = COVER_L; } else s.lean = lean + .06; nod(s, look * .4, .24, head); } break;
    case 'pain': s.lean = lean + .3; s.crouch = clamp((s.crouch || 0) + .2); if (free & 2) s.hl = BELLY_L; if (free === 3) s.hr = BELLY_R; nod(s, 0, .28, head); break;
    case 'doubt': s.lean = lean + .17; s.crouch = clamp((s.crouch || 0) + .16); nod(s, clamp(look, -1.1, 1.1), -.04, head); if (free & 2 && v < .6) s.hl = SHADE; break;
    case 'joy': s.lean = lean - .04; nod(s, Math.sin(t * 2 + id) * .15, -.1, head); break;
  }
}
/** A bad leg, the left one: it takes shorter steps, the body dips when it has to stand on it, and the hand is on the wound. k: 0 to 1 */
export function limp(s: Pose, k: number, free: number, v: number) {
  s.limp = Math.max(s.limp || 0, k * .5); if (v > .15) { const u = (((s.ph || 0) / TAU + .5) % 1 + 1) % 1, on = s.gait ? s.gait.on : .5, dip = Math.max(0, Math.cos((u - on / 2) * TAU)); s.bob = (s.bob || 0) + dip * .13 * k; s.lean = (s.lean || 0) + dip * .12 * k; lay(s, 0, dip * .2 * k); }
  s.lean = (s.lean || 0) + .22 * k; s.crouch = clamp((s.crouch || 0) + .13 * k); lay(s, 0, .06 * k); const h = s.head; s.head = [h ? h[0] : 0, (h ? h[1] : 0) + .2 * k]; if (free & 2) s.hl = BELLY_L;
}
const lay = (s: Pose, f: number, l: number) => { const t = s.tilt; s.tilt = [(t ? t[0] : 0) + f, (t ? t[1] : 0) + l]; };
/** Something heavy. k: 0 to 1. front: in the arms, so they lean back against it. Otherwise it is on the back */
export function load(s: Pose, k: number, front: boolean, v: number) {
  s.crouch = clamp((s.crouch || 0) + .16 * k); s.lean = (s.lean || 0) + (front ? -.1 : .3) * k; const G = s.gait; if (G) { const c = 1 - .3 * k; G.st *= c; G.on *= c; G.lift *= 1 - .4 * k; } if (v > .2) { const q = Math.sin(s.ph || 0); lay(s, 0, q * .07 * k); s.bob = (s.bob || 0) + Math.abs(q) * .05 * k; }
}

/** how long a trip lasts */ export const TRIP = .55;
/** The foot caught on something: thrown forward, arms out, and caught again. q: 0 to 1. free as in feel() */
export function stumble(s: Pose, q: number, k: number, free: number) {
  const e = Math.sin(Math.min(1, q * 1.25) * Math.PI) * k, r = ease(q * 3); s.lean = (s.lean || 0) + (.46 - (s.run || 0) * .16) * e; s.crouch = clamp((s.crouch || 0) + .26 * e); s.reach = [.5 * r * e, -.34 * e]; lay(s, .1 * e, Math.sin(q * 9) * .16 * e);
  if (free & 1) s.hr = [.5, -.42, 1.12 + .12 * e]; if (free & 2) s.hl = [.36, .5, 1.3 + .1 * e]; const h = s.head; s.head = [h ? h[0] : 0, (h ? h[1] : 0) - .3 * e];
}

/** how high the top of a fence is, and how long somebody needs to get over it */ export const TOP = .92, OVER = .42;
/** how far along the way they are, and how high: hands on it first, then the body goes over, then down */
export const along = (q: number) => (q < .22 ? ease(q / .22) * .16 : .16 + .84 * ease((q - .22) / .62)), rise = (q: number) => Math.sin(clamp((q - .12) / .72) * Math.PI) * .62;
/** Over a fence. q: 0 to 1. f, l: the way over it, from where they face, forward and to the left. dist: how far away the top is on that way, less than 0 once it is behind them. z: how high they are now */
export function climb(s: Pose, q: number, f: number, l: number, dist: number, z: number, free: number) {
  const up = Math.sin(clamp((q - .15) / .6) * Math.PI), down = q > .72 ? Math.sin((q - .72) / .28 * Math.PI) : 0; s.amp = 0; s.gait = undefined; s.sit = up * .8; s.crouch = clamp(q < .22 ? ease(q / .22) * .5 : .2 + down * .55); s.lean = .4 * f * up + (q < .2 ? .35 : .12) + down * .2;
  s.tilt = [0, (Math.abs(l) > .5 ? l * .3 : .34) * up]; s.tw = 0; s.reach = [up * .12, -up * .18]; s.head = [0, .15 * up];
  if (q < .66) { const h = TOP - z + .04, b = Math.max(-.1, dist); if (free & 1) s.hr = [f * b + l * .2 + .04, l * b - f * .2, h]; if (free & 2) s.hl = [f * b - l * .2 + .04, l * b + f * .2, h]; } else { const k = (q - .66) / .34; if (free & 1) s.hr = [.25, -.52 + k * .1, 1.2 - k * .2]; if (free & 2) s.hl = [.25, .52 - k * .1, 1.2 - k * .2]; }
}
