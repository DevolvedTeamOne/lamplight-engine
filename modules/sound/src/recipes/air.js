import { def } from '../registry.js';
import { SR, buf, add, env, dec, ad, bell, lp, hp, bp, white, pink, brown, osc, modal, RATIO, thump, click, drive, scatter, gen, wander, verb, loopify, peak } from '../dsp.js';
import { knockWood, sub } from '../kit.js';
import { felt, guitar, brush, shaker } from '../instruments.js';
// What the air brings: thunder from near and far, rain on whatever it falls on, a window that shakes, the inside of a tunnel. When which of them is heard is decided in ../scene.ts and ../rain.ts.

// A strike beside you: first the air tears, dry and bright, then it falls into your chest.
def('thunder.strike', { bus: 'low', db: 2, v: 3, r: 0, cap: 'thunder' }, (r) => {
  const d = 5.2, o = buf(d); add(o, drive(hp(env(white(0.05, r), dec(0.014)), 900), 5), 0, 2.4);
  for (let i = 0, t = 0; i < 26; i++) { add(o, hp(env(white(0.05, r), dec(r.g(0.002, 0.011))), r.g(700, 3200)), t, r.r(1.4, 2.8) * Math.exp(-t / 0.26)); t += r.g(0.003, 0.03); } // the tearing: many small cracks, thinning out
  add(o, bp(env(white(0.7, r), (t) => Math.exp(-t / 0.12)), (t) => 4200 * Math.exp(-t / 0.16) + 500, 0.6), 0.004, 3.2);
  add(o, sub(2.6, 95, 27, 0.5, 2.2), 0.045, 0.95); const w = wander(r, 8, d + 1); add(o, lp(env(brown(d, r), (t) => (1 - Math.exp(-t / 0.05)) * Math.exp(-t / 1.1) * (0.65 + 0.5 * w(t))), (t) => 130 + 700 * Math.exp(-t / 0.3), 0.8), 0.05, 2.1);
  for (let i = 0; i < 4; i++) add(o, lp(env(white(0.9, r), ad(0.01, r.r(0.08, 0.2))), r.g(300, 1100)), 0.25 + i * r.r(0.18, 0.34), 0.35 / (1 + i * 0.4)); return o;
});
// Thunder over the hills: no crack is left of it, only swells that come and go, felt more than heard.
def('thunder.roll', { bus: 'low', db: 1, v: 3, r: 0, raw: true, cap: 'thunder' }, (r) => {
  const d = 11, n = 4 + r.i(3), S = Array.from({ length: n }, (_, i) => [0.5 + (i * 7.6) / (n - 1) + r.r(-0.3, 0.4), r.r(0.7, 1.4), i === 0 ? 0.8 : r.r(0.45, 1), r.g(26, 52)]), swell = (t) => S.reduce((a, [at, w, g]) => a + g * Math.exp(-(((t - at) / (t < at ? w * 0.45 : w)) ** 2)), 0) * Math.min(1, t / 0.3) * Math.min(1, (d - t) / 1.6);
  const w = wander(r, 6, d + 1), low = lp(lp(brown(d, r), 60), 80), o = gen(d, (t, i) => low[i] * swell(t) * (0.7 + 0.4 * w(t)) * 3); for (const [at, len, g, f] of S) add(o, env(osc(len * 2.4, (t) => f * (1 - 0.12 * t)), bell(len * 2.4, 0.35, 1.4)), Math.max(0, at - len * 0.8), g * 0.5);
  let most = 0; for (const v of o) most = Math.max(most, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] /= most; const soft = drive(o.slice(), 2.6); for (let i = 0; i < o.length; i++) o[i] = o[i] * 0.4 + soft[i] * 0.6; lp(o, 210, 0.6); let top = 0; for (const v of o) top = Math.max(top, Math.abs(v)); for (let i = 0; i < o.length; i++) o[i] *= 0.92 / top; return o; // what the drive adds, small speakers can play
});

/** drops on something that rings: make(r) is one of them, bed the hiss under all */
const drops = (r, d, rate, make, bed, vol) => { const side = () => { const o = bed(); add(o, scatter(d, r, rate, make, { wrap: true, vol }), 0, 1); return loopify(o, 0.7); }; return [side(), side()]; };
// Tin: every drop is a small bright tick with the ring of the sheet, and now and then one hits an edge.
def('rain.tin', { bus: 'amb', v: 1, db: -9, r: 0, loop: true, cap: 'rain' }, (r) => {
  const sheet = [r.r(640, 700), r.r(1040, 1160), r.r(1720, 1880), r.r(2600, 2900)], d = 7, one = (r) => { const f = r.pick(sheet) * r.r(0.97, 1.03), o = env(osc(0.09, f), dec(r.g(0.008, 0.028))); add(o, click(r, { f: r.g(2600, 6000), tau: 0.0012, q: 1, dur: 0.01 }), 0, 1.4); return o; };
  return drops(r, d, 95, one, () => bp(pink(d, r), 1500, 0.5).map((v) => v * 0.16), () => Math.pow(r.f(), 2) * 0.55 + 0.05);
});
// Glass: soft taps, higher and shorter, with water running down between them.
def('rain.glass', { bus: 'amb', v: 1, db: -13, r: 0, loop: true, cap: 'rain' }, (r) => {
  const d = 7, one = (r) => add(env(osc(0.03, r.g(1900, 3600)), dec(r.g(0.002, 0.006))), thump(0.03, r.g(420, 620), 300, { tau: 0.005 }), 0, 0.7);
  return drops(r, d, 34, one, () => { const w = wander(r, 1.4, d + 1), x = bp(pink(d, r), 3400, 0.8); return gen(d, (t, i) => x[i] * (0.09 + 0.05 * w(t))); }, () => Math.pow(r.f(), 1.6) * 0.7 + 0.08);
});
// Open water: a wide soft hiss, and drops that leave a bubble behind and sing.
def('rain.water', { bus: 'amb', v: 1, db: -11, r: 0, loop: true, cap: 'rain' }, (r) => {
  const d = 8, one = (r) => { const f = r.g(700, 2600), l = 0.012 + 16 / f; return env(osc(l * 3, (t) => f * (1 + (0.35 * t) / l)), ad(0.0015, l * 0.6)); };
  return drops(r, d, 60, one, () => hp(lp(pink(d, r), 5200), 900).map((v) => v * 0.6), () => Math.pow(r.f(), 2) * 0.35 + 0.03);
});
// A pane in its frame, shaken by thunder or a blast.
def('rattle.window', { bus: 'sfx', db: -9, v: 4, r: 16, cap: '' }, (r) => {
  const d = 1.3, o = buf(d), f = r.r(21, 29); for (let i = 0, t = 0; t < d - 0.2; i++) { const g = Math.exp(-t / 0.32) * r.r(0.5, 1); add(o, modal(0.12, r.r(1500, 1900), RATIO.glass, r, { decay: 0.02, tilt: 0.5 }), t, g * 0.5); add(o, knockWood(r, r.r(190, 260), 0.018, 0.5), t + 0.004, g); t += (1 / f) * r.r(0.7, 1.4) * (1 + t); } return add(o, thump(0.5, 70, 44, { tau: 0.12 }), 0, 0.8);
});
// A big noise in a tunnel: it runs off to both ends and comes back, again and again.
def('tail.tunnel', { bus: 'low', db: -5, v: 3, r: 90, cap: '' }, (r) => {
  const d = 5.5, hit = add(lp(env(white(0.14, r), dec(0.03)), 2400), thump(0.14, 90, 50, { tau: 0.05 }), 0, 1.3), v = verb(hit, { size: 2, decay: 4.4, damp: 0.5, wet: 0.95, dry: 0, tail: d - 0.14, pre: 0.012, low: 40 }), gap = r.r(0.21, 0.27);
  return v.map((x, s) => { for (let i = 1; i < 9; i++) add(x, lp(env(white(0.16, r), ad(0.012, 0.035)), 1900 * Math.pow(0.8, i)), gap * i + (s ? 0.013 : 0), 0.75 * Math.pow(0.68, i)); const b = env(add(osc(d, 43), osc(d, 64), 0, 0.6), dec(0.7)); return add(x, b, 0, 0.3); });
});
// A small song out of a small speaker, for a radio in some room. A loop; how far off and behind which doors it is, the mixer does.
def('radio.song', { bus: 'sfx', v: 1, db: -3, r: 44, loop: true, cap: 'music on a radio' }, (r) => {
  const beat = 0.42, bars = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], tune = [76, 0, 74, 72, 0, 69, 72, 0, 77, 0, 76, 72, 0, 69, 67, 0, 76, 0, 79, 76, 0, 74, 72, 0, 74, 0, 71, 67, 0, 71, 74, 0], d = beat * 16, n = Math.round(d * SR), o = new Float32Array(n), put = (x, at, g) => { const s = Math.round(at * SR); for (let i = 0; i < x.length; i++) o[(s + i) % n] += x[i] * g; };
  for (let b = 0; b < 16; b++) { const C = bars[b >> 2], t = b * beat; put(guitar(r, b & 1 ? C[0] + 7 : C[0], 0.8, { vel: 0.8 }), t, 0.9); if (b & 1) for (const m of C.slice(1)) put(guitar(r, m, 0.5, { vel: 0.5 }), t + r.r(0, 0.012), 0.42); put(shaker(r), t + beat / 2, 0.22); if (b & 1) put(brush(r), t, 0.5); }
  tune.forEach((m, i) => { if (m) put(felt(r, m, 1.1, { vel: 0.75 }), (i * beat) / 2 + (i & 1 ? 0.03 : 0), 0.95); });
  const two = new Float32Array(n * 2); two.set(o); two.set(o, n); return drive(peak(hp(lp(two, 4200, 0.7), 240, 0.8), 1300, 1.2, 0.8), 1.4).slice(n); // twice round, so that the filters have no seam
});
