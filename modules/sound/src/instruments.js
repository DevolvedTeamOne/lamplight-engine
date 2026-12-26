// Instruments for the score. One player each: a cello, a felted upright piano,
// a pump organ, a steel-string, a tape choir, bowed iron, and the mill itself.
import { SR, buf, gen, add, layers, env, ad, dec, bell, pts, osc, white, pink, brown, lp, hp, bp, peak, drive, svf, wander, fade, modal, RATIO, thump, click, pluck, scatter, mtof, verb, mono, comb } from './dsp.js';
import { voice, mouth } from './voice.js';
import { clang, knockWood, sub, scrape } from './kit.js';

export function cello(r, midi, dur, { vel = 0.7, vib = 1, att = 0.09 } = {}) {
  const f = mtof(midi), w = wander(r, 4, dur + 1), v = r.r(4.9, 5.7), a = att * (1.6 - vel), pitch = (t) => f * (1 - 0.012 * Math.exp(-t / 0.035)) * (1 + 0.0045 * vib * Math.min(1, Math.max(0, t - 0.3) / 0.7) * Math.sin(t * v * 6.283) + 0.0014 * w(t));
  const s = osc(dur, pitch, 'saw', r.f()), s2 = osc(dur, (t) => pitch(t) * 1.0021, 'saw', r.f()), n = white(dur, r), grit = wander(r, 45, dur + 1);
  const e = (t) => Math.min(1, t / a) * Math.min(1, Math.max(0, dur - t) / Math.min(0.5, dur * 0.3)) * (0.9 + 0.1 * w(t + 3));
  let x = gen(dur, (t, i) => (s[i] * 0.7 + s2[i] * 0.3) * (1 + 0.1 * grit(t)) + n[i] * (0.05 + 0.32 * Math.exp(-t / 0.05)) * vel);
  x = lp(x, (t) => (700 + 2600 * vel) * (0.55 + 0.45 * Math.min(1, t / (a * 2.5))) + f * 2, 0.7);
  // body of the instrument
  const o = gen(dur, (t, i) => x[i] * 0.42); for (const [bf, q, g] of [[104, 5, 0.8], [186, 6, 0.75], [232, 7, 0.55], [310, 7, 0.4], [445, 6, 0.45], [720, 4, 0.34], [1150, 4, 0.22], [2400, 2.2, 0.3]]) { const y = bp(x.slice(), bf, q); add(o, y, 0, g); }
  return env(hp(o, 45), (t) => e(t) * 0.5);
}
export function felt(r, midi, dur = 3, { vel = 0.6 } = {}) {
  const f = mtof(midi), o = buf(dur), B = 0.00035, N = Math.min(14, Math.floor(7000 / f)), T = 3.4 * Math.pow(110 / f, 0.45);
  for (let k = 1; k <= N; k++) { const fk = f * k * Math.sqrt(1 + B * k * k), a = Math.pow(k, -1.15 - (1 - vel) * 0.9) * (k === 7 ? 0.3 : 1), tau = T / (1 + 0.42 * k); for (const d of [-0.0006, 0.0007]) { const ph = r.f(); add(o, gen(dur, (t) => Math.sin(6.28318 * (fk * (1 + d) * t + ph)) * a * 0.5 * (0.35 * Math.exp(-t / (tau * 2.6)) + 0.65 * Math.exp(-t / (tau * 0.55))) * Math.min(1, t / 0.004))); } }
  add(o, lp(env(white(0.09, r), dec(0.012)), 900), 0, 0.5 * vel); add(o, thump(0.1, 160, 90, { tau: 0.018 }), 0, 0.28); const w = wander(r, 2, dur + 1); return fade(lp(o, 3400), 0, Math.min(0.2, dur * 0.3));
}
export function harmonium(r, midi, dur, { vel = 0.5 } = {}) {
  const f = mtof(midi), w = wander(r, 2.4, dur + 1), a = osc(dur, (t) => f * (1 + 0.0012 * w(t)), 'saw', r.f()), b = osc(dur, f * 1.0035, 'saw', r.f()), c = osc(dur, f * 2.002, 'square', r.f()), n = pink(dur, r);
  const x = gen(dur, (t, i) => (a[i] * 0.5 + b[i] * 0.4 + c[i] * 0.12 + n[i] * 0.06) * (0.88 + 0.12 * w(t))); return env(peak(lp(x, 1300 + vel * 1500, 0.7), 620, 2, 0.6), (t) => Math.min(1, t / 0.22) * Math.min(1, Math.max(0, dur - t) / 0.4) * 0.45);
}
export function guitar(r, midi, dur = 3, { vel = 0.6 } = {}) { const f = mtof(midi), o = pluck(dur, f, r, { bright: 0.18 + 0.5 * vel, sustain: 0.9965 }); add(o, pluck(dur, f * 1.0016, r, { bright: 0.18 + 0.5 * vel, sustain: 0.9955 }), 0, 0.5); peak(o, 105, 3, 0.8); peak(o, 215, 3, 0.6); add(o, click(r, { f: 2600, tau: 0.002 }), 0, 0.15); return hp(o, 65); }
export function choir(r, midi, dur, { vowel = 'o', vel = 0.5 } = {}) {
  const f = mtof(midi), o = buf(dur), high = f > 200; for (let k = 0; k < 5; k++) { const d = 1 + r.n() * 0.006, v = r.r(4.6, 5.8), p = r.f() * 6; add(o, voice(dur, r, { f0: (t) => f * d * (1 + 0.006 * Math.sin(t * v * 6.28 + p)), amp: (t) => Math.min(1, t / (0.35 + k * 0.06)) * Math.min(1, Math.max(0, dur - t) / 0.6), tract: mouth([[0, 'u'], [dur * 0.4, vowel], [dur, 'u']], high ? 1.14 : 1), jitter: 0.006, breath: 0.22, open: 0.7 }), 0, 0.35); }
  const w = wander(r, 6, dur + 1); return env(lp(o, 2600), (t) => 1 + 0.06 * w(t));
}
export function iron(r, midi, dur) { const f = mtof(midi), rat = [1, 1.49, 2.13, 2.91, 3.77, 4.63], o = buf(dur), w = rat.map(() => wander(r, 1.6, dur + 1)); rat.forEach((k, i) => add(o, osc(dur, (t) => f * k * (1 + 0.003 * w[i](t)), 'sine', r.f()).map((v, j) => v * Math.pow(Math.max(0, 0.5 + 0.5 * w[i](j / SR)), 1.5) / (1 + i * 0.35)))); add(o, bp(white(dur, r), f * 3, 3), 0, 0.12); return env(o, (t) => bell(dur, 0.55, 1.6)(t) * 0.5); }
// The mill: loom, press, hammer. Combat music is the town going back to work.
export const loom = (r) => layers(0.25, [[knockWood(r, 480, 0.012, 1), 0, 1], [knockWood(r, 330, 0.014, 0.8), 0.062, 0.7], [clang(r, 1500, 0.012, RATIO.bar, 0.6), 0.062, 0.3]]);
export const press = (r) => layers(1.6, [[sub(1.4, 98, 31, 0.32, 2.6), 0, 2], [lp(env(white(0.2, r), dec(0.03)), 700), 0, 1], [clang(r, 170, 0.18, RATIO.plate, 0.5), 0, 0.5]]);
export const anvil = (r) => clang(r, r.r(820, 840), 0.35, RATIO.bar, 0.8);
export const drum = (r, v = 1) => layers(0.9, [[thump(0.9, 115, 58, { sweep: 0.025, tau: 0.2 }), 0, 1.4], [lp(env(white(0.12, r), dec(0.012)), 1500), 0, 0.7], [thump(0.3, 190, 120, { tau: 0.05 }), 0, 0.4]]);
export const brush = (r) => bp(env(pink(0.22, r), bell(0.22, 0.25, 1.3)), 3200, 0.6);
export const shaker = (r) => hp(env(white(0.09, r), bell(0.09, 0.4)), 5200);
export const steam = (r) => hp(env(white(0.9, r), ad(0.03, 0.22)), 2600);
