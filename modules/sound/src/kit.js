// Building blocks shared by many sounds.
import { SR, buf, gen, add, layers, white, pink, brown, osc, env, dec, ad, bell, pts, svf, lp, hp, bp, peak, comb, drive, modal, RATIO, click, thump, scatter, resonate, gain, fade, wander, room, clamp } from './dsp.js';

/** Air moved by a swing. f0..f1: where the rush peaks and ends. */
export function whoosh(r, dur = 0.3, lo = 400, hi = 1600, { q = 1.1, p = 0.55, sub = 0.25, flutter = 0 } = {}) {
  const c = pts([[0, lo], [dur * p, hi], [dur, lo * 0.7]], true), w = flutter ? wander(r, flutter, dur + 1) : null;
  const a = bp(white(dur, r), c, q), b = bp(pink(dur, r), (t) => c(t) * 0.45, 0.8), e = bell(dur, p, 2.6);
  return gen(dur, (t, i) => (a[i] + b[i] * (0.6 + sub)) * e(t) * (w ? 0.6 + 0.4 * w(t) : 1));
}
/** Wet, soft body impact. weight 0..1 */
export function flesh(r, weight = 0.5, wet = 0.5) {
  const d = 0.32, f = 190 - weight * 85, o = thump(d, f * 1.9, f * 0.55, { sweep: 0.018, tau: 0.05 + weight * 0.06 });
  add(o, lp(env(white(0.12, r), dec(0.012 + weight * 0.01)), 900 - weight * 300, 0.9), 0, 1.5);
  add(o, bp(env(pink(0.16, r), ad(0.002, 0.03)), 420, 1.2), 0.002, 1.3);
  const n = Math.round(wet * 9); for (let i = 0; i < n; i++) add(o, squish(r, r.g(0.015, 0.05)), r.r(0.005, 0.14), wet * r.r(0.15, 0.5));
  return o;
}
/** One small wet pop or smear. */
export function squish(r, tau = 0.03) { const f = r.g(350, 1500), up = r.r(0.6, 1.9); return bp(env(white(tau * 4, r), ad(tau * 0.3, tau)), (t) => f * (1 + up * t / (tau * 4)), 5); }
export function bone(r, size = 1) {
  const o = buf(0.2), n = 2 + r.i(3); let t = 0;
  for (let i = 0; i < n; i++) { add(o, modal(0.06, r.g(900, 1900) / size, RATIO.wood, r, { decay: 0.008, tilt: 0.4, spread: 0.1 }), t, r.r(0.5, 1)); add(o, click(r, { f: r.g(1800, 4500) / size, tau: 0.0016 }), t, 1.4); t += r.g(0.006, 0.035); }
  return o;
}
export function knockWood(r, f = 260, d = 0.05, hard = 0.6) {
  const o = modal(0.35, f, RATIO.wood, r, { decay: d, tilt: 0.55, bright: 0.72, spread: 0.05 }); add(o, click(r, { f: 1700 + hard * 1800, tau: 0.002 }), 0, hard * 1.6); add(o, thump(0.16, f * 0.9, f * 0.42, { tau: 0.035 }), 0, 0.7); return o;
}
export function clang(r, f = 520, d = 0.35, ratios = RATIO.bar, hard = 0.6) {
  const o = modal(Math.min(3, d * 5 + 0.1), f, ratios, r, { decay: d, tilt: 0.6, bright: 0.86, spread: 0.02 });
  add(o, modal(Math.min(3, d * 4 + 0.1), f * 1.007, ratios, r, { decay: d * 0.8, tilt: 0.6, bright: 0.8, spread: 0.004 }), 0, 0.6); add(o, click(r, { f: 5200, tau: 0.0014 }), 0, hard * 2); return o;
}
export function glassBit(r, f = r.g(2200, 7500), d = r.g(0.02, 0.14)) { return modal(d * 5 + 0.02, f, RATIO.glass, r, { decay: d, tilt: 0.3, bright: 0.7, spread: 0.03 }); }
export function shatter(r, dur = 1.1, n = 60, lo = 1800, hi = 8000) {
  const o = buf(dur); add(o, hp(env(white(0.25, r), dec(0.035)), 2600), 0, 1.5); add(o, bp(env(white(0.1, r), dec(0.012)), 1200, 0.8), 0, 1);
  for (let i = 0; i < n; i++) { const t = Math.pow(r.f(), 2.2) * dur * 0.8; add(o, glassBit(r, r.g(lo, hi)), t, 0.5 * r.f() * Math.exp(-t * 2.2)); } return o;
}
/** Fire crackle. Snap sizes follow a power law, as real fire does. */
export function crackle(r, dur, rate, { wrap = false, lo = 700, hi = 5200, size = 1 } = {}) {
  return scatter(dur, r, rate, (r) => { const a = Math.min(1, 0.045 / Math.pow(1 - r.f() * 0.995, 0.75)), f = r.g(lo, hi), o = click(r, { f, tau: r.g(0.0006, 0.004) * size, q: r.r(0.8, 3), dur: 0.03 * size }); if (a > 0.5) add(o, modal(0.03, f * 0.4, RATIO.wood, r, { decay: 0.006, spread: 0.1 }), 0, 0.9); return gain(o, a); }, { wrap });
}
/** The low, uneven breath of a fire. */
export function flame(r, dur, f = 260) { const a = wander(r, 7, dur + 1), b = wander(r, 2.2, dur + 1), x = lp(brown(dur, r), (t) => f * (1.4 + 0.7 * b(t)), 0.8); const h = bp(white(dur, r), 900, 0.5); return gen(dur, (t, i) => (x[i] * 2.4 + h[i] * 0.09) * (0.6 + 0.28 * a(t) + 0.2 * b(t))); }
/** Chest bass: a falling sine with its first overtones, so small speakers still hint at it. */
export function sub(dur, f0 = 90, f1 = 28, tau = 0.5, grit = 1.6) {
  const o = drive(osc(dur, (t) => f1 + (f0 - f1) * Math.exp(-t / (tau * 0.28))), grit), e = ad(0.004, tau); return fade(env(o, e), 0, 0.05);
}
/** Explosion: crack, chest bass, roaring body, a second wave, falling debris, distant rumble. */
export function blast(r, { size = 1, dur = 3.6, debris = 1, bright = 1, metal = 0 } = {}) {
  const o = buf(dur);
  add(o, drive(env(white(0.09, r), dec(0.012)), 4), 0, 0.9 * bright); add(o, sub(Math.min(dur, 1.9 * size), 120 / Math.sqrt(size), 25, 0.42 * size, 2.4), 0.003, 2.3);
  const body = lp(env(white(dur, r), (t) => (t < 0.012 ? t / 0.012 : Math.exp(-t / (0.2 * size)) * 0.9 + Math.exp(-t / (0.75 * size)) * 0.3)), pts([[0, 5200 * bright], [0.12, 1700], [0.6, 420], [dur, 110]], true), 0.8);
  add(o, drive(body, 2.6), 0.002, 1.15); const w = wander(r, 11, dur + 1), rum = lp(env(brown(dur, r), (t) => (1 - Math.exp(-t / 0.09)) * Math.exp(-t / (1.0 * size)) * (0.7 + 0.45 * w(t))), 130, 0.9); add(o, rum, 0, 3.8);
  // the fireball draws breath and lets it out again: a second, slower wave that carries most of the weight
  const v = wander(r, 5, dur + 1), late = lp(env(brown(dur, r), (t) => { const u = t - 0.16 * size; return u < 0 ? 0 : (1 - Math.exp(-u / (0.13 * size))) * Math.exp(-u / (0.62 * size)) * (0.75 + 0.4 * v(t)); }), (t) => 62 + 120 * Math.exp(-t / (0.5 * size)), 1.1); add(o, late, 0, 3.6); add(o, sub(Math.min(dur * 0.9, 2.6 * size), 58, 24, 0.6 * size, 1.8), 0.14 * size, 1.1);
  if (debris) add(o, scatter(dur * 0.8, r, (t) => (t < 0.18 ? 0 : 46 * debris * Math.exp(-(t - 0.18) / 0.55)), (r) => (r.f() < metal ? clang(r, r.g(500, 2600), r.g(0.03, 0.16), RATIO.plate) : r.f() < 0.5 ? knockWood(r, r.g(180, 900), 0.02) : click(r, { f: r.g(500, 4500), tau: r.g(0.002, 0.012), dur: 0.06 })), { vol: () => r.r(0.06, 0.3) }), 0.05, 1);
  return o;
}
export function gunshot(r, { body = 1, crack = 1, tail = 0.5, dur = 1.5, f = 95 } = {}) {
  const o = buf(dur); add(o, drive(env(white(0.05, r), dec(0.0045)), 6), 0, 1.3 * crack); add(o, drive(lp(env(white(0.3, r), ad(0.0006, 0.028 * body)), 2400, 0.9), 3.5), 0.0008, 1.2); add(o, sub(0.45, f * 2.4, f * 0.42, 0.075 * body, 3), 0.001, 1.9 * body);
  const t1 = lp(env(white(dur, r), (t) => (1 - Math.exp(-t / 0.03)) * Math.exp(-t / (0.32 * tail * 2))), pts([[0, 3000], [0.2, 1100], [dur, 260]], true), 0.6); add(o, t1, 0.004, 0.34 * tail);
  for (const [t, g, c] of [[0.11, 0.2, 1500], [0.19, 0.15, 1000], [0.34, 0.1, 700], [0.52, 0.06, 480]]) add(o, lp(env(white(0.22, r), ad(0.006, 0.035)), c), t * r.r(0.9, 1.1), g * tail * 2);
  return o;
}
export const cloth = (r, dur = 0.18, f = 1800) => bp(env(pink(dur, r), bell(dur, 0.35, 1.5)), (t) => f * (1 + 0.5 * Math.sin(t * 40)), 0.7);
/** Chain: many small links, each a short metal ring. */
export function chain(r, dur, rate, { lo = 1300, hi = 4200, vol } = {}) { return scatter(dur, r, rate, (r) => clang(r, r.g(lo, hi), r.g(0.012, 0.05), RATIO.bar, 0.3), { vol: vol || (() => r.r(0.15, 0.7)) }); }
export function bubbles(r, dur, rate, { lo = 160, hi = 900, wrap = false } = {}) { return scatter(dur, r, rate, (r) => { const f = r.g(lo, hi), d = 14 / f + 0.02; return env(osc(d * 4, (t) => f * (1 + (0.45 * t) / d)), ad(0.002, d)); }, { wrap, vol: () => r.r(0.1, 0.7) }); }
/** Ice under strain: high frequencies arrive first, giving the falling "pew" of a frozen lake. */
export function iceSnap(r, f = r.g(1500, 5000), d = r.g(0.03, 0.12)) { const o = env(osc(d * 5, (t) => f * (0.28 + 0.72 * Math.exp(-t / (d * 0.35)))), ad(0.0005, d)); add(o, click(r, { f: 6000, tau: 0.001 }), 0, 1); add(o, modal(d * 4, f * 0.7, RATIO.ice, r, { decay: d * 0.7, tilt: 0.3, spread: 0.06 }), 0, 0.35); return o; }
export function scrape(r, dur, freqs, { q = 18, grain = 60, f = 2600, e = bell(dur, 0.4, 1) } = {}) {
  const n = white(dur, r), w = wander(r, grain, dur + 1), w2 = wander(r, 5, dur + 1), x = gen(dur, (t, i) => n[i] * Math.pow(Math.abs(w(t)), 1.6) * (0.65 + 0.35 * w2(t)) * e(t)); return add(resonate(x, freqs, q, 0.85), bp(x.slice(), f, 0.7), 0, 0.35);
}
export function creak(r, dur, f0 = 90, f1 = 160, res = [420, 780, 1350, 2300]) {
  const o = buf(dur), w = wander(r, 9, dur + 1); let t = 0.01; const e = bell(dur, 0.45, 1); while (t < dur - 0.02) { const f = (f0 + (f1 - f0) * (t / dur)) * (1 + 0.35 * w(t)); add(o, click(r, { f: 2200, tau: 0.001, dur: 0.012 }), t, e(t) * r.r(0.6, 1)); t += 1 / f; } return resonate(o, res.map((x) => r.j(x, 0.08)), 14, 0.8);
}
export const patter = (r, dur, rate, f0, f1, o) => scatter(dur, r, rate, (r) => click(r, { f: r.g(f0, f1), tau: r.g(0.0008, 0.004), q: r.r(1, 4), dur: 0.02 }), o);
export { room };
