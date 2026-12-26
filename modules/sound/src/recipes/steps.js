import { def } from '../registry.js';
import { buf, add, env, dec, ad, bell, lp, hp, bp, white, pink, thump, click, scatter, modal, RATIO, drive, pts, resonate } from '../dsp.js';
import { clang, knockWood, glassBit, bubbles, squish, creak, patter, iceSnap, cloth } from '../kit.js';
// Footsteps. A step is a heel, the weight rolling over the sole, and a toe that pushes off. What it lands on decides how much of each is heard.
const S = { bus: 'sfx', db: -15, v: 8, r: 18, cap: '' };
/** heel, weight and toe. f: how deep the ground answers, roll: the sound of the sole, hard: the tick of heel and toe */
const foot = (r, { f = 95, tau = 0.03, hard = 1, lo = 900, hi = 2600, roll = 0.5, at = 900, q = 0.6, d = 0.34, body = 1, toe = 0.45 } = {}) => {
  const o = buf(d), t2 = r.r(0.085, 0.125), g = r.r(0.85, 1.1);
  add(o, thump(0.16, f * 1.7 * g, f * 0.75 * g, { sweep: 0.012, tau }), 0, body * 1.3); add(o, lp(env(white(0.05, r), dec(0.006)), 1500), 0, body * 0.5);
  if (hard) { add(o, click(r, { f: r.g(lo, hi), tau: 0.0022 }), 0, hard); add(o, modal(0.05, r.g(420, 640), RATIO.wood, r, { decay: 0.007, spread: 0.08 }), 0.001, hard * 0.35); add(o, click(r, { f: r.g(lo, hi) * 1.15, tau: 0.0016 }), t2, hard * toe); }
  if (roll) add(o, bp(env(pink(0.2, r), bell(0.2, 0.42, 1.4)), at * g, q), 0.012, roll);
  add(o, thump(0.1, f * 1.5 * g, f * g, { tau: tau * 0.6 }), t2, body * toe); return o;
};
/** many small grains crushed under the heel, then under the toe */
const grit = (r, d, rate, lo, hi, second = 0.6) => patter(r, d, (t) => rate * (bell(d * 0.5, 0.2, 1.3)(t) + second * bell(d * 0.55, 0.3, 1.2)(t - d * 0.38)), lo, hi, { vol: () => Math.pow(r.f(), 1.5) + 0.12 });
def('step.road', S, (r) => add(foot(r, { roll: 0.4, at: 1500 }), grit(r, 0.24, 60, 2500, 7000), 0, 0.18));
def('step.stone', S, (r) => add(foot(r, { f: 110, hard: 1.3, lo: 1300, hi: 3400, roll: 0.35, at: 1900 }), grit(r, 0.24, 40, 3000, 7500), 0, 0.16));
def('step.wood', S, (r) => { const o = foot(r, { f: 105, hard: 0.7, roll: 0.25, at: 700, d: 0.5, tau: 0.045 }); add(o, knockWood(r, r.r(105, 165), 0.05, 0.25), 0, 1.25); add(o, knockWood(r, r.r(150, 230), 0.025, 0.2), r.r(0.09, 0.12), 0.45); if (r.f() < 0.3) add(o, creak(r, 0.3, r.r(50, 90), r.r(90, 150), [260, 540, 980, 1900]), 0.08, 0.35); return o; });
def('step.tile', S, (r) => add(foot(r, { f: 130, hard: 1.8, lo: 2000, hi: 4300, roll: 0.18, at: 2400, tau: 0.018 }), modal(0.12, r.g(900, 1300), RATIO.plate, r, { decay: 0.014, spread: 0.05 }), 0, 0.35));
def('step.carpet', S, (r) => foot(r, { f: 78, hard: 0, roll: 0.75, at: 420, q: 0.7, tau: 0.035 }));
def('step.metal', S, (r) => { const o = foot(r, { f: 120, hard: 1.2, lo: 1800, hi: 4200, roll: 0.15, d: 0.9 }), f = r.r(190, 270); add(o, clang(r, f, 0.17, RATIO.plate, 0.5), 0, 0.75); add(o, clang(r, f * 1.5, 0.08, RATIO.plate, 0.3), r.r(0.09, 0.12), 0.3); return o; });
def('step.grate', S, (r) => { const o = foot(r, { f: 130, hard: 0.8, roll: 0.1, d: 0.9 }); add(o, clang(r, r.r(520, 760), 0.13, RATIO.bar, 0.9), 0, 0.6); add(o, scatter(0.3, r, 30, (r) => clang(r, r.g(1100, 2600), 0.03, RATIO.bar, 0.4), { vol: () => r.r(0.05, 0.3) }), 0.02, 1); return o; });
def('step.grass', S, (r) => { const o = foot(r, { f: 76, hard: 0, roll: 0.35, at: 600, body: 0.7, d: 0.4 }); add(o, bp(env(white(0.17, r), bell(0.17, 0.35, 1.5)), r.g(2600, 3800), 0.7), 0, 0.55); add(o, bp(env(white(0.16, r), bell(0.16, 0.4, 1.5)), r.g(3200, 4600), 0.8), 0.13, 0.35); add(o, grit(r, 0.36, 55, 1800, 6000), 0, 0.45); return o; });
def('step.dirt', S, (r) => add(foot(r, { f: 82, hard: 0.15, roll: 0.7, at: 650, body: 1.1 }), grit(r, 0.26, 95, 900, 3400), 0, 0.4));
def('step.brush', S, (r) => { const o = foot(r, { f: 72, hard: 0, roll: 0.2, body: 0.5, d: 0.5 }); add(o, bp(env(white(0.42, r), bell(0.42, 0.35, 1.2)), pts([[0, 2200], [0.2, 4200], [0.42, 2600]], true), 0.6), 0, 0.8); add(o, grit(r, 0.45, 110, 1500, 5500), 0, 0.7); return o; });
def('step.leaves', S, (r) => { const o = foot(r, { f: 76, hard: 0, roll: 0.25, body: 0.6, d: 0.45 }); add(o, grit(r, 0.4, 260, 1500, 7500, 0.8), 0, 1.3); add(o, bp(env(white(0.3, r), bell(0.3, 0.3)), 4200, 0.6), 0, 0.3); if (r.f() < 0.25) add(o, knockWood(r, r.g(900, 1700), 0.01, 1), r.r(0, 0.05), 0.7); return o; });
def('step.gravel', S, (r) => { const o = foot(r, { f: 88, hard: 0.2, roll: 0.3, d: 0.42 }); add(o, grit(r, 0.34, 330, 800, 5200, 0.8), 0, 1.3); add(o, scatter(0.36, r, 26, (r) => clang(r, r.g(1700, 4200), 0.006, RATIO.wood, 0.5), { vol: () => r.r(0.1, 0.5) }), 0.02, 0.6); return o; });
def('step.sand', S, (r) => { const o = foot(r, { f: 66, hard: 0, roll: 0.5, at: 500, body: 0.9, d: 0.42 }); add(o, bp(env(white(0.34, r), bell(0.34, 0.45, 1.3)), 1900, 0.5), 0, 0.5); add(o, grit(r, 0.36, 380, 2200, 7800, 0.9), 0, 0.35); return o; });
def('step.snow', S, (r) => { const o = foot(r, { f: 70, hard: 0, roll: 0.2, body: 0.7, d: 0.46 }), n = bp(env(white(0.34, r), bell(0.34, 0.4)), 1100, 0.8); add(o, grit(r, 0.36, 520, 500, 2600, 0.8), 0, 1.2); add(o, resonate(gate(r, n), [640, 910, 1480], 9, 0.8), 0.01, 0.55); return o; });
/** snow and ice squeak because the grains stick and slip */ const gate = (r, x) => { let on = 0, left = 0; for (let i = 0; i < x.length; i++) { if (left-- <= 0) { on = on ? 0 : 1; left = (on ? r.r(20, 60) : r.r(80, 240)) | 0; } x[i] *= on; } return x; };
def('step.ice', S, (r) => { const o = foot(r, { f: 120, hard: 1.2, lo: 2600, hi: 5200, roll: 0.1, d: 0.5 }); add(o, iceSnap(r, r.g(1700, 3800), 0.03), r.r(0, 0.05), 0.35); return o; });
def('step.mud', S, (r) => { const o = foot(r, { f: 62, hard: 0, roll: 0.4, at: 380, d: 0.5, tau: 0.045 }); for (let i = 0; i < 5; i++) add(o, squish(r, r.r(0.03, 0.07)), r.r(0.01, 0.12), 0.7); add(o, bp(env(white(0.12, r), bell(0.12, 0.7)), pts([[0, 380], [0.12, 1500]], true), 3), 0.2, 1); add(o, squish(r, 0.02), 0.31, 0.8); return o; });
def('step.water', S, (r) => { const o = foot(r, { f: 78, hard: 0, roll: 0.2, d: 0.7 }); add(o, bp(env(white(0.34, r), ad(0.012, 0.07)), 1400, 0.5), 0, 1.1); add(o, bp(env(white(0.4, r), bell(0.4, 0.4)), 2600, 0.6), 0.09, 0.45); add(o, bubbles(r, 0.6, 50, { lo: 320, hi: 1500 }), 0.03, 0.9); return o; });
def('step.glass', S, (r) => add(foot(r, {}), scatter(0.32, r, (t) => 120 * Math.exp(-t / 0.12), (r) => glassBit(r, r.g(2600, 9000), r.g(0.008, 0.04)), { vol: () => r.r(0.15, 0.8) }), 0, 1.1));
/** laid over a step: the weight of a runner, and clothes and straps moving */
def('step.weight', { ...S, db: -19, v: 5 }, (r) => add(thump(0.22, 105, 44, { sweep: 0.02, tau: 0.05 }), lp(env(white(0.06, r), dec(0.01)), 500), 0, 0.6));
def('step.gear', { ...S, db: -27, v: 8 }, (r) => { const o = buf(0.34); add(o, cloth(r, r.r(0.14, 0.26), r.r(1200, 2400)), r.r(0, 0.05), 1); if (r.f() < 0.5) add(o, clang(r, r.g(2200, 4600), 0.012, RATIO.bar, 0.2), r.r(0.02, 0.15), 0.22); return o; });
