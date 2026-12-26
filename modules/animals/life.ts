// What an animal does without meaning to: it breathes, turns an ear, swishes its tail, takes the weight off a leg. One small record for each, moved once a frame.
// It has dice of its own, so the world rolls the same numbers with and without it. Needs no browser.
import { angDiff, clamp, hash } from '../../src/util';
import { advance, foot, gait, type Gait } from './gait';

export interface Live {
  id: number; n: number; x: number; y: number; a: number; gait: Gait; /** how hard it turns, -1 to 1 */ turn: number;
  /** the breath, in radians, and how winded it is, 0 to 1 */ air: number; puff: number; /** seconds left of the cloud before its mouth */ steam: number;
  /** each ear, -1 back to 1 forward to where it listens, and out to the side */ earL: number; earR: number; flickL: number; flickR: number; back: number; hearT: number; hear: number;
  /** the tail from side to side, and 0 hanging to 1 straight up */ tail: number; tailUp: number; tailT: number; swish: number;
  /** the weight on one side, and the hind leg that rests: 2, 3 or -1 */ shift: number; shiftTo: number; shiftT: number; rest: number; restK: number;
  blink: number; blinkT: number; chew: number; chewT: number; /** seconds left of shaking itself dry */ shake: number; wade: number; /** 0 stands, 1 lies or sits */ sit: number; startle: number; /** which feet are down, one bit each */ down: number; walked: number; limp: number;
  /** how it was drawn last, so a pose can be read without moving it */ hp: number; seen: number;
}
export const live = (id: number, x = 0, y = 0, a = 0): Live => ({ id, n: 0, x, y, a, gait: gait(hash(id, 1, 5)), turn: 0, air: hash(id, 2, 5) * 6.28, puff: 0, steam: 0, earL: 0, earR: 0, flickL: 0, flickR: 0, back: 0, hearT: 0, hear: 0, tail: 0, tailUp: 0, tailT: hash(id, 3, 5) * 3, swish: 0, shift: 0, shiftTo: 0, shiftT: hash(id, 4, 5) * 5, rest: -1, restK: 0, blink: 0, blinkT: 2, chew: 0, chewT: 0, shake: 0, wade: 0, sit: 0, startle: 0, down: 15, walked: 0, limp: 0, hp: -1, seen: 0 });
const roll = (l: Live) => hash(l.id, ++l.n, 91), to = (a: number, b: number, k: number) => a + (b - a) * k;
const spot = [0, 0];

/** what the world tells it: how high its back is, how cold it is, what it is up to */
export interface Around { h: number; cold: number; /** it means to fight, or runs for its life */ mad: boolean; flee: boolean; graze: number; sit: number; lame: boolean; dead: boolean; /** deep in water, 0 to 1 */ water: number; flag: boolean; hoof: boolean; /** the player is somebody it belongs to and is near */ glad: boolean }
/** Lets dt seconds go by for an animal that now stands at x, y and faces a. Returns the feet that came down just now, one bit each */
export function move(l: Live, x: number, y: number, a: number, dt: number, w: Around): number {
  if (dt <= 0) return 0; const dx = x - l.x, dy = y - l.y; let d = Math.sqrt(dx * dx + dy * dy); l.x = x; l.y = y; const da = angDiff(l.a, a); l.a = a; if (d > 2) d = 0; /* put somewhere else */
  if (w.dead) { l.gait.v = l.gait.go = 0; l.puff = 0; return 0; }
  const g = l.gait, h = w.h; if (d > 0 && dx * Math.cos(a) + dy * Math.sin(a) < -.4 * d) d = -d; /* pushed or stepping back */ advance(g, Math.abs(d), h, dt); if (d < 0) { g.ph = (((g.ph + 2 * d / Math.max(.05, g.len)) % 1) + 1) % 1; } l.walked += Math.abs(d);
  const fast = clamp(g.v / (5 * Math.sqrt(h)) - .25), k4 = 1 - Math.exp(-4 * dt), k9 = 1 - Math.exp(-9 * dt), still = g.go < .1; l.turn = to(l.turn, clamp(da / dt * .22, -1, 1), k9);
  // breath: quick after a run, and it takes a while to come back
  l.puff = clamp(l.puff + dt * (fast > .15 ? fast * .22 : -.055)); l.air += dt * 6.283 * (.32 + .1 / h + l.puff * 1.9 + (still ? 0 : .3)); if (l.air > 6.283) { l.air -= 6.283; if (w.cold > .45 || l.puff > .5 && w.cold > .25) l.steam = 1; } l.steam = Math.max(0, l.steam - dt * 1.1);
  // ears: to a noise, back when angry, and a flick at a fly now and then
  l.hearT = Math.max(0, l.hearT - dt); l.startle = Math.max(0, l.startle - dt * 2); l.back = to(l.back, w.mad ? 1 : w.flee ? .55 : 0, k9); const e = l.hearT > 0 ? clamp(angDiff(a, l.hear) / 1.4, -1.2, 1.2) : 0; l.earL = to(l.earL, e, k9); l.earR = to(l.earR, l.hearT > 0 ? e : -l.shift * .3, k9);
  l.flickL = Math.max(0, l.flickL - dt * 5); l.flickR = Math.max(0, l.flickR - dt * 5); if (roll(l) < dt * .22) roll(l) < .5 ? (l.flickL = 1) : (l.flickR = 1);
  // tail
  if ((l.tailT -= dt) <= 0) { l.tailT = .5 + roll(l) * (w.glad ? .4 : 4.5); l.swish = 1; } l.swish = Math.max(0, l.swish - dt * (w.glad ? .8 : 1.3)); l.tail = Math.sin(l.swish * (w.glad ? 16 : 9)) * l.swish * (.5 + .5 * (l.id % 3)) - l.turn * .5; l.tailUp = to(l.tailUp, w.flee && w.flag ? 1 : w.mad ? .55 : w.glad ? .6 : fast * .5, k9);
  // weight from one side to the other, and a hind leg that rests
  if ((l.shiftT -= dt) <= 0) { l.shiftT = 4 + roll(l) * 9; l.shiftTo = roll(l) * 2 - 1; l.rest = w.hoof && roll(l) < .6 ? (l.shiftTo > 0 ? 3 : 2) : -1; } l.shift = to(l.shift, still ? l.shiftTo : 0, 1 - Math.exp(-2.2 * dt)); l.restK = to(l.restK, still && l.rest > 0 && !w.flee && !w.mad && w.sit < .1 ? 1 : 0, k4);
  if ((l.blinkT -= dt) <= 0) { l.blinkT = 1.5 + roll(l) * 5; l.blink = 1; } l.blink = Math.max(0, l.blink - dt * 6);
  if ((l.chewT -= dt) <= 0) { l.chewT = 3 + roll(l) * 8; l.chew = w.hoof && still && !w.flee && !w.mad ? (roll(l) < .6 ? 1 : 0) : 0; }
  l.sit = to(l.sit, w.sit, k4); l.limp = to(l.limp, w.lame ? 1 : 0, k4);
  // out of the water: one good shake
  if (w.water > .1) l.wade = Math.min(1, l.wade + dt * .6); else if (l.wade > .25 && still) { l.shake = 1; l.wade = 0; } else l.wade = Math.max(0, l.wade - dt * .02); l.shake = Math.max(0, l.shake - dt * .9);
  let now = 0; if (g.go > .3) for (let i = 0; i < 4; i++) if (foot(g, i, spot)) now |= 1 << i; const fresh = g.go > .3 ? now & ~l.down : 0; l.down = g.go > .3 ? now : 15; return fresh;
}
/** something was loud over there */
export function listen(l: Live, x: number, y: number, k: number) { l.hear = Math.atan2(y - l.y, x - l.x); l.hearT = Math.max(l.hearT, 1 + k * 2.5); l.startle = Math.max(l.startle, k); }
