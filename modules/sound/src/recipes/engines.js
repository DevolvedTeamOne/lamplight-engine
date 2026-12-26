import { def } from '../registry.js';
import { SR, buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, brown, osc, thump, click, drive, comb, gen, wander, verb, loopify, stage, RATIO } from '../dsp.js';
import { clang, sub, crackle, blast } from '../kit.js';
// Engines, and what a big noise leaves in the air. Three loops per motor (idle, middle, high) are blended by ../engines.ts, which has to know at how many revs each was made: see MOTORS there.

/** One loop of a four-stroke, cycles long. fire: [crank angle, strength] of each cylinder. Every cylinder keeps its own small fault from round to round, which is what makes it a rattle and not a buzz. */
const engine = (r, { secs = 2.6, rpm, fire, pipe, body, grit = 2.4, tick = 0.1, low = 1, air = 0.25, rasp = 0.3, whine = 0, uneven = 0.1 }) => {
  const cyc = 120 / rpm, cycles = Math.max(4, Math.round(secs / cyc)), n = Math.round(cycles * cyc * SR), o = new Float32Array(n), e = new Float32Array(n), own = fire.map(() => [r.r(1 - uneven, 1 + uneven), r.r(-5, 5) * uneven * 10]), len = Math.min(0.1, cyc * 0.8);
  const put = (d, p, s, g) => { for (let i = 0; i < p.length; i++) d[(s + i) % n] += p[i] * g; };
  for (let c = 0; c < cycles; c++) fire.forEach(([a, g], k) => {
    const s = Math.round((c + (a + own[k][1] + r.n() * uneven * 14 + 720) / 720) * cyc * SR), v = g * own[k][0] * r.r(1 - uneven, 1 + uneven * 0.6);
    put(o, thump(len, body * 2.6, body, { sweep: 0.007, tau: Math.min(0.022, len * 0.3) }), s, v); put(o, lp(env(white(Math.min(0.05, len), r), ad(0.0008, 0.007)), 1900), s, v * 0.55);
    put(e, env(white(Math.min(0.06, len), r), ad(0.002, Math.min(0.016, len * 0.35))), s, v); if (tick) { put(o, click(r, { f: r.r(2300, 3900), tau: 0.0011 }), s + 210, tick); put(o, click(r, { f: r.r(3000, 5200), tau: 0.0008 }), s + Math.round(cyc * SR * 0.11), tick * 0.6); }
  });
  // everything with a memory runs over the loop twice, and the second round is kept: then the end fits the start
  const twice = (x, f) => { const y = new Float32Array(n * 2); y.set(x); y.set(x, n); return f(y).slice(n); };
  const x = twice(o, (y) => drive(hp(comb(comb(y, pipe, 0.58, 0.42, 0.8), pipe * 1.37, 0.35, 0.5, 0.4), 26), grit)), chest = twice(x, (y) => lp(y, 105, 1)), throat = twice(x, (y) => bp(y, 150 + body * 1.6, 0.8)), rush = twice(e, (y) => bp(y, 480 + rpm * 0.12, 0.7)), edge = twice(e, (y) => bp(comb(y, pipe * 0.5, 0.5, 0.3, 1), 1500 + rpm * 0.16, 1.1)), w = whine ? osc(n / SR, Math.round((whine * n) / SR) / (n / SR)) : null;
  for (let i = 0; i < n; i++) x[i] = x[i] * 0.4 + chest[i] * low * 0.25 + throat[i] * 2 + rush[i] * air * 2 + edge[i] * rasp * 1.8 + (w ? w[i] * 0.035 : 0); return x;
};
const I4 = [[0, 1], [180, 0.94], [360, 1], [540, 0.9]], V8 = [[0, 1], [90, 0.62], [180, 0.95], [270, 0.9], [360, 0.55], [450, 1], [540, 0.66], [630, 0.95]], V8D = [[0, 1], [90, 0.8], [180, 1], [270, 0.95], [360, 0.8], [450, 1], [540, 0.85], [630, 0.95]], VT = [[0, 1], [315, 0.92]], ONE = [[0, 1]];
const E = { bus: 'low', v: 1, loop: true, db: -5, r: 95, cap: 'an engine' };
/** idle, middle and high of one motor */
const motor = (name, meta, revs, o) => ['', '.mid', '.high'].forEach((k, i) => def('engine.' + name + k, { ...E, ...meta }, (r) => engine(r, { ...o, rpm: revs[i], low: o.low * [1.15, 1, 0.85][i], air: (o.air ?? 0.25) * [0.5, 1, 1.5][i], rasp: (o.rasp ?? 0.3) * [0.25, 0.8, 1.4][i], tick: o.tick * [1.3, 0.7, 0.4][i], uneven: (o.uneven ?? 0.1) * [1.4, 0.8, 0.5][i] })));
motor('wagon', {}, [850, 2200, 4200], { fire: I4, pipe: 0.0125, body: 58, low: 1, tick: 0.12 });
motor('muscle', { db: -1, r: 140 }, [680, 2000, 4100], { fire: V8, pipe: 0.0175, body: 42, grit: 3.2, low: 1.8, tick: 0.06, rasp: 0.42, uneven: 0.16 });
motor('truck', { db: -3, r: 120 }, [620, 1400, 2500], { fire: V8D, pipe: 0.0195, body: 40, grit: 2.7, low: 1.6, tick: 0.34, air: 0.4 });
motor('cruiser', { db: -3, r: 120 }, [800, 2100, 3900], { fire: VT, pipe: 0.0115, body: 47, grit: 3.1, low: 1.8, tick: 0.12, uneven: 0.18 });
motor('dirt', { db: -3, r: 130 }, [1500, 4200, 7800], { fire: ONE, pipe: 0.0056, body: 98, grit: 3.6, low: 0.55, tick: 0.3, rasp: 0.6 });
def(['engine.car'], E, (r) => engine(r, { rpm: 850, fire: I4, pipe: 0.0125, body: 58, low: 1.1, tick: 0.14, uneven: 0.14 }));
def(['engine.moto'], { ...E, db: -3, r: 120 }, (r) => engine(r, { rpm: 800, fire: VT, pipe: 0.0115, body: 47, grit: 3.1, low: 2, tick: 0.14, uneven: 0.2 }));
/** no pistons: magnets that sing, gears, and a weight that turns */
def('engine.electric', { ...E, db: -9, r: 60, cap: 'an electric motor' }, (r) => { const d = 4, w = wander(r, 2, 6), f = [110, 660, 1320, 1980, 2970], g = [0.45, 0.4, 0.26, 0.12, 0.06], s = f.map((q, k) => osc(d, q, k ? 'sine' : 'triangle')), n = bp(pink(d, r), 700, 0.8); return loopify(gen(d, (t, i) => s.reduce((a, x, k) => a + x[i] * g[k] * (1 + 0.12 * w(t + k)), 0) + n[i] * 0.22), 0.5); });
/** unburnt fuel going off in a hot exhaust when the foot comes off */
def('engine.pop', { bus: 'low', db: -5, v: 7, r: 70, cap: '' }, (r) => layers(0.4, [[drive(env(white(0.04, r), dec(0.004)), 4), 0, 0.7], [thump(0.3, 190, 58, { sweep: 0.01, tau: 0.04 }), 0, 1.6], [bp(env(white(0.2, r), ad(0.001, 0.025)), 620, 1), 0, 1]]));
/** a heavy lorry's brakes letting go of their air */
def('engine.air', { bus: 'sfx', db: -11, v: 3, r: 45, cap: '' }, (r) => hp(env(white(0.9, r), (t) => (t < 0.02 ? t / 0.02 : Math.exp(-(t - 0.02) / 0.16) + (t > 0.35 ? 0 : 0.15))), 1900));

// ---- tails: a shot or a blast is over at once, but the place answers. Which one is played depends on where the noise was made
const T = { bus: 'sfx', db: -7, v: 4, r: 260, cap: '' };
const burst = (r, d = 0.2, f = 2600) => lp(env(white(d, r), ad(0.002, d * 0.22)), f);
/** each echo comes back later, duller and from somewhere else */
const echoes = (r, d, n, first, last, f, fall) => stage(d, Array.from({ length: n }, (_, k) => { const u = k / Math.max(1, n - 1), at = first * Math.pow(last / first, u) * r.r(0.9, 1.12); return [burst(r, 0.12 + 0.3 * u, f * Math.pow(0.3, u)), at, Math.pow(fall, u) * r.r(0.7, 1), r.n()]; }));
const over = (a, b, g) => a.map((x, k) => add(x, b[k], 0, g));
def('tail.street', T, (r) => { const d = 3.4, e = echoes(r, d, 9, 0.07, 0.95, 2600, 0.12), v = verb(burst(r, 0.12), { size: 2.2, decay: 2.3, damp: 0.42, wet: 0.7, dry: 0, tail: d - 0.12 }); return over(e, v, 0.8); });
def('tail.field', T, (r) => { const d = 5.2, e = echoes(r, d, 6, 0.38, 2.1, 900, 0.25), w = wander(r, 3.5, d + 1), roll = () => env(lp(brown(d, r), (t) => 520 * Math.exp(-t / 1.8) + 80), (t) => (1 - Math.exp(-t / 0.12)) * Math.exp(-t / 1.15) * (0.65 + 0.5 * w(t))); return over(e, [roll(), roll()], 1.6); });
def('tail.forest', T, (r) => { const d = 3.8, v = verb(burst(r, 0.16, 1500), { size: 2.6, decay: 2.6, damp: 0.72, wet: 0.9, dry: 0, tail: d - 0.16, pre: 0.05 }), e = echoes(r, d, 26, 0.05, 1.1, 1300, 0.06); return over(e, v, 1.3); });
def('tail.room', T, (r) => { const d = 0.7, v = verb(burst(r, 0.05, 3600), { size: 0.55, decay: 0.42, damp: 0.35, wet: 0.9, dry: 0, tail: d - 0.05, pre: 0.002, low: 60 }), b = env(add(osc(d, 71), osc(d, 113), 0, 0.6), dec(0.075)); return v.map((x) => add(x, b, 0, 0.3)); });
def('tail.hall', T, (r) => { const d = 3, v = verb(burst(r, 0.08, 3800), { size: 1.7, decay: 2.3, damp: 0.24, wet: 0.9, dry: 0, tail: d - 0.08, pre: 0.02 }); return over(v, echoes(r, d, 5, 0.04, 0.3, 3000, 0.3), 0.6); });
def('tail.cellar', T, (r) => { const d = 2.4, v = verb(burst(r, 0.09, 1900), { size: 1.05, decay: 1.7, damp: 0.5, wet: 0.95, dry: 0, tail: d - 0.09, pre: 0.004, low: 45 }), b = env(add(osc(d, 47), osc(d, 73), 0, 0.7), dec(0.28)); return v.map((x) => add(x, b, 0, 0.35)); });
/** the blast you feel more than hear, laid under one that is close */
def('blast.chest', { bus: 'low', db: 6, v: 3, r: 90, cap: '' }, (r) => { const d = 2.6, w = wander(r, 7, 4); return layers(d, [[sub(1.5, 105, 31, 0.3, 2.6), 0, 1.6], [sub(d, 52, 23, 0.75, 1.8), 0.05, 1.3], [lp(env(brown(d, r), (t) => (1 - Math.exp(-t / 0.05)) * Math.exp(-t / 0.6) * (0.7 + 0.4 * w(t))), 95, 1), 0.02, 3]]); });
/** what the blast threw up comes down again */
def('blast.debris', { bus: 'sfx', db: -9, v: 4, r: 45, cap: 'debris falling' }, (r) => { const d = 3.4, o = buf(d), fall = (t) => bell(d, 0.28, 1.4)(t); add(o, crackle(r, d, (t) => 95 * fall(t), { lo: 600, hi: 5200 }), 0, 1); for (let i = 0; i < 16; i++) { const t = r.r(0.1, 1) * r.r(0.2, 1) * d * 0.85; add(o, r.f() < 0.4 ? clang(r, r.g(400, 2600), r.g(0.02, 0.12), RATIO.plate, 0.5) : thump(0.12, r.g(140, 420), r.g(70, 140), { tau: 0.02 }), t, r.r(0.15, 0.9) * (0.4 + fall(t))); } return o; });
/** tires of a car that goes by */
def('engine.roll', { bus: 'amb', db: -9, v: 1, r: 60, loop: true, cap: '' }, (r) => loopify(add(bp(pink(5, r), 950, 0.5), hp(lp(brown(5, r), 160), 48), 0, 1.4), 0.6));
