// How lamps behave. Every kind of lamp is one small function here: how bright it is right now, and whether it buzzes, warms up, gutters or has gone out.
// A game adds a kind with LAMPS.lantern = (l, c, o, h) => ..., and gives a prop `light: { ..., kind: 'lantern' }`. Only lamps that can reach the picture are asked.
import type { Light } from './gfx'; import type { PLight, World } from './world'; import type { Sky } from './sky'; import { clamp, ease, hash, noise, lerp, hyp } from './util';

/** What a lamp may want to know. */
export interface LampSay {
  t: number; hour: number; night: number; /** how much lamps are needed: 0 on a bright day, 1 at night, in between at dusk and under dark clouds */ dark: number;
  power: boolean; /** seconds since the power went off or came back */ since: number; stage: number; /** the house the player is in, or 0 */ inside: number; /** share of the windows that are lit */ win: number;
}
/** l: the lamp. o: the light it gives this frame, whose colour, place and size may be changed. h: a number from 0 to 1 that is this lamp's own. Returns how bright it is, 1 being what its prop says. */
export type LampKind = (l: PLight, c: LampSay, o: Light, h: number) => number;

// ---------- habits, to build kinds from ----------
/** a living flame, about 0.6 to 1.1: a slow breath, a fast tremble, and now and then a gust */
export function flame(t: number, seed: number) { const s = seed * 977 | 0, gust = noise(t * .7, s, 5); return .66 + .22 * noise(t * 5.5, s, 1) + .2 * noise(t * 13, s, 2) - (gust > .8 ? (gust - .8) * 1.4 : 0); }
/** a flame moves, so the shadows it throws move with it */
export function dance(o: Light, t: number, seed: number, r = .09) { const s = seed * 977 | 0; o.x += (noise(t * 6, s, 3) - .5) * 2 * r; o.y += (noise(t * 5.3, s, 4) - .5) * 2 * r; }
/** a tube at the end of its life: quiet for a while, then it stutters, and sometimes it stays dark for a moment */
export function stutter(t: number, seed: number) { const s = seed * 977 | 0, k = Math.floor(t * .55 + seed * 40), m = hash(k, s, 6); return m < .5 ? 1 : m < .62 ? .06 : noise(t * 21, s, 7) > .46 ? 1 : .12; }
/** how a lamp on the mains comes on and goes off with the power. lag: over how many seconds the street follows; warm: how long one lamp takes */
export function mains(c: LampSay, h: number, lag = 1.2, warm = .15) { return c.power ? clamp((c.since - h * lag) / warm) : c.since < h * .7 ? (noise(c.t * 26, h * 977 | 0, 8) > .4 ? .8 : .1) : 0; }
const home = (c: LampSay) => .35 + c.dark * .65, late = (h: number) => (h > 21.5 ? ease((h - 21.5) / 3) : h < 5 ? 1 : 1 - ease((h - 5) / 1.5));

export const LAMPS: Record<string, LampKind> = {
  /** a sodium lamp: each has its own idea of when it is dark, strikes pink and needs a while to reach its amber */
  street(l, c, o, h) {
    const on = c.dark - .1 - h * .26; let w = Math.min(clamp(on / .2), c.power ? clamp((c.since - h * 2.5) / 5) : 1) * (c.power ? 1 : mains(c, h)); if (w <= 0) return 0;
    if (h > .955) w *= stutter(c.t, h); else if (h > .92) { const q = (c.t + h * 900) % 55; w *= q < 7 ? 0 : clamp((q - 7) / 6); } // worn out: goes dark, cools down, strikes again
    if (w < .12) w *= noise(c.t * 18, h * 977 | 0, 9) > .35 ? 1.6 : .3; const k = 1 - w; if (k > .01) o.c = [l.c[0], l.c[1] * (1 - k * .45), l.c[2] + k * .22 * l.c[0]]; o.size = .22; return w * 1.45;
  },
  /** neon and lit boards: on all day, stronger at night, with a hum in them. One in seven is broken */
  neon(l, c, o, h) { o.size = .3; return mains(c, h) * (.25 + c.dark * .75) * (.95 + .05 * Math.sin(c.t * 47 + h * 60)) * (h > .86 ? stutter(c.t, h) : 1); },
  sign(l, c, o, h) { o.size = .5; return mains(c, h) * (.25 + c.dark * .75) * (h > .86 ? .35 + .65 * stutter(c.t, h) : 1); },
  /** bulbs in a home, off while the day is bright enough. Somebody is still up in most houses in the evening, and in few at three in the morning */
  home(l, c, o, h) { const up = h > lerp(c.stage === 0 ? .25 : .5, .74, late(c.hour)) || c.inside && l.bid === c.inside; o.size = .16; return up && c.dark > .08 + h * .2 ? mains(c, h, .8, .3) * home(c) : 0; },
  /** a fluorescent tube blinks before it catches */
  tube(l, c, o, h) { const m = mains(c, h, 1, .01); o.size = .5; o.air = .5; if (m <= 0) return 0; const q = c.since - h; return home(c) * (c.power && q < 1.1 ? (noise(q * 15, h * 977 | 0, 10) > .55 ? .9 : .05) : h > .84 ? .12 + .88 * stutter(c.t, h) : 1); },
  /** a screen: the picture on it changes */
  screen(l, c, o, h) { o.size = .3; return mains(c, h, 2, .1) * home(c) * (.82 + .3 * noise(c.t * 1.6, h * 977 | 0, 11)); },
  /** what falls out of a lit window. The same dice decide in the window picture, so light only falls from windows that glow. Behind a few, a television is on */
  window(l, c, o, h) { if (!c.power || l.bid === c.inside || c.dark < .05 || !litWindow(l.bid, l.wk, c.win)) return 0; o.size = .6; if (h > .86 && (c.hour > 18 || c.hour < 1)) { const s = h * 977 | 0, cut = hash(Math.floor(c.t * 1.3 + noise(c.t * .4, s, 12) * 5), s, 13); o.c = [.62, .72, 1]; return c.dark * (.55 + .6 * cut); } if (h < .2) o.c = [1, .78, .48]; return c.dark; },
  /** a bare bulb on a cord. It sways a little, and the shadows with it */
  bulb(l, c, o, h) { const a = c.t * 1.35 + h * 20; o.x += Math.sin(a) * .13; o.y += Math.cos(a * .83) * .08; o.size = .06; return mains(c, h, 1, .2) * (h > .8 ? .3 + .7 * stutter(c.t, h) : .96 + .04 * noise(c.t * 9, h * 977 | 0, 15)); },
  camp(l, c) { return .15 + c.dark * .85; },
  army(l, c, o) { o.size = .3; return .3 + c.dark * .7; },
  fire(l, c, o, h) { o.size = .35; dance(o, c.t, h); const f = flame(c.t, h); o.c = [l.c[0], l.c[1] * (.82 + .2 * f), l.c[2] * (.7 + .3 * f)]; return f * (.55 + c.dark * .55); },
  candle(l, c, o, h) { o.size = .08; dance(o, c.t, h, .03); return .25 + .75 * flame(c.t * .8, h); },
};

/** the same dice the window picture rolls (gfx.ts) */
export function litWindow(id: number, seg = 0, k = 0) { let h = Math.imul(id & 1023, 374761393) ^ Math.imul(seg + 3, 668265263); h = Math.imul(h ^ h >>> 13, 1103515245); h ^= h >>> 16; h = Math.imul(h, -2048144777); h ^= h >>> 13; return (h >>> 0) / 4294967295 <= k; }
/** how many of the windows that could be lit are, by the hour: supper, bedtime, the early shift */
export const awake = (h: number) => { const K = [[0, .5], [2, .3], [4.5, .3], [6, .8], [8, .7], [17, .9], [19, 1.2], [22, 1.05], [24, .5]]; let i = 0; while (i < K.length - 2 && h >= K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], clamp((h - K[i][0]) / (K[i + 1][0] - K[i][0]))); };

/** All lamps of one game: what happened to the mains, and which of them light the picture. */
export class Lamps {
  /** exposure of the picture, which eases when the player steps out of the sun into a room */ eye = 1;
  private power: boolean | null = null; private at = -99; private jolts: { x: number; y: number; r: number; t: number; secs: number }[] = []; private pane: { of: string; L: Light[]; n: number[][] } = { of: '', L: [], n: [] };
  /** lamps on the mains within r metres flicker for a moment: lightning nearby, an explosion, something heavy hitting a pole */
  jolt(x: number, y: number, r: number, t: number, secs = 1) { if (this.jolts.length < 8) this.jolts.push({ x, y, r, t, secs }); }
  /** call once a frame, before the lamps are asked */
  mains(power: boolean, t: number) { if (power !== this.power || t < this.at) { this.at = this.power === null || t < this.at ? t - 99 : t; this.power = power; } if (this.jolts.length) this.jolts = this.jolts.filter(j => t >= j.t && t - j.t < j.secs * 2); return t - this.at; }
  /** The light one lamp gives now, or null when it is dark. */
  light(l: PLight & { h?: number }, c: LampSay): Light | null {
    const h = l.h ??= hash(Math.round(l.x * 8), Math.round(l.y * 8), 9), o: Light = { x: l.x, y: l.y, z: l.z, r: l.r, c: l.c, i: l.i, dir: l.dir, cone: l.cone, key: l.key, lv: l.lv, base: l.base, lo: l.lo, hi: l.hi }, kind = LAMPS[l.kind];
    if (kind) o.i *= kind(l, c, o, h); if (o.i <= .02) return null;
    if (this.jolts.length && l.kind !== 'fire' && l.kind !== 'candle') for (const j of this.jolts) { const q = c.t - j.t; if (hyp(l.x - j.x, l.y - j.y) < j.r && q < j.secs * (.4 + h * 1.4)) o.i *= noise(q * 17, h * 977 | 0, 14) > .48 ? 1 : .12; } return o;
  }
  /** Daylight that comes in through the windows and open doors of the house the player is in. Lightning comes the same way. */
  panes(w: World, id: number, s: Sky, flash: number, px: number, py: number): Light[] {
    const b = w.buildings.get(id); if (!b) return []; const of = id + '|' + w.level + '|' + w.version, P = this.pane;
    if (P.of !== of) { P.of = of; P.L = []; P.n = []; for (let side = 0; side < 4; side++) { const ew = side > 1, far = side & 1, len = ew ? b.h : b.w; let a = -1; for (let i = 0; i <= len; i++) { const k = i < len ? ew ? w.idx(b.x + (far ? b.w : 0), b.y + i) : w.idx(b.x + i, b.y + (far ? b.h : 0)) : -1, e = k < 0 ? 0 : ew ? w.ww[k] : w.wn[k], open = e === 2 || e === 3 || e === 5; if (open && a < 0) a = i; if (a >= 0 && (!open || i - a > 2)) { const m = (a + i) / 2, q = far ? -.3 : .3, dir = ew ? (far ? Math.PI : 0) : far ? -Math.PI / 2 : Math.PI / 2; P.L.push({ x: ew ? b.x + (far ? b.w : 0) + q : b.x + m, y: ew ? b.y + m : b.y + (far ? b.h : 0) + q, z: 1.7, r: 6.5, c: [0, 0, 0], i: 1, dir, cone: 1.35, key: `day${id}_${side}_${a}_${w.level}`, sh: 0, size: .7, air: 0 }); P.n.push(ew ? [far ? 1 : -1, 0] : [0, far ? 1 : -1]); a = open ? i : -1; } } } }
    const out: Light[] = []; for (let i = 0; i < P.L.length; i++) { const l = P.L[i], n = P.n[i], sun = Math.max(0, n[0] * s.d[0] + n[1] * s.d[1]) * .42; l.c = s.a.map((v, j) => v * (.75 + s.day) + s.c[j] * sun + flash * flash * [2, 2.3, 3][j]); out.push(l); }
    return out.length > 12 ? out.sort((a, c) => hyp(a.x - px, a.y - py) - hyp(c.x - px, c.y - py)).slice(0, 12) : out;
  }
}
