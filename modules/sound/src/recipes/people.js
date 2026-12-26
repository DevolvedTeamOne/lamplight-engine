import { def } from '../registry.js';
import { buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, brown, osc, RATIO, thump, click, drive, scatter, gen, wander, loopify, stage, mtof } from '../dsp.js';
import { voice, mouth, breathe } from '../voice.js';
import { clang, cloth, whoosh, sub, flesh } from '../kit.js';
// Armed people, alarms and machines. A bark has no words, only the shape of a sentence: record real lines as man.<kind>.<voice>.<n> to replace them.
const V = { bus: 'voice', db: -8, v: 5, r: 34 };
const bark = (r, n, lo, hi, push = 1, d0 = 0.14) => { const o = buf(n * (d0 + 0.05) + 0.3), f = r.g(lo, hi), sc = r.r(0.94, 1.12); let t = 0; for (let i = 0; i < n; i++) { const d = d0 * r.r(0.75, 1.3), a = f * (1.12 - 0.24 * (i / n)) * r.r(0.92, 1.12); add(o, voice(d + 0.05, r, { f0: pts([[0, a], [d * 0.4, a * r.r(1.02, 1.2)], [d, a * 0.88]]), amp: bell(d + 0.05, 0.3), tract: mouth([[0, r.pick(['a', 'o', 'e', 'uh'])], [d, r.pick(['i', 'uh', 'u', 'ae'])]], sc), breath: 0.18, open: 0.6, jitter: 0.02 }), t, r.r(0.7, 1)); if (r.f() < 0.6) add(o, bp(env(white(0.05, r), bell(0.05)), r.g(2500, 6000), 1.4), Math.max(0, t - 0.03), 0.22); t += d + r.r(-0.01, 0.05); } return drive(o, 1 + push * 1.4, 0.02); };
for (const [k, n, lo, hi, push] of [['what', 2, 105, 140, 0.2], ['look', 5, 100, 135, 0.2], ['none', 4, 95, 130, 0.1], ['spot', 3, 150, 205, 1.4], ['bell', 4, 150, 200, 1.4], ['cut', 5, 140, 190, 1.1], ['lost', 4, 120, 160, 0.6], ['body', 4, 140, 185, 1], ['load', 2, 145, 190, 1.2], ['hurt', 1, 160, 230, 1.6], ['yield', 5, 150, 200, 0.7], ['run', 3, 160, 210, 1.4], ['beast', 2, 175, 235, 1.6], ['foe', 4, 150, 200, 1.3], ['dark', 5, 120, 160, 0.5], ['throw', 3, 150, 200, 1.4], ['fire', 4, 170, 230, 1.5], ['sick', 4, 100, 130, 0.1], ['chat', 6, 95, 135, 0.1]]) def('man.' + k, V, (r) => bark(r, n, lo, hi, push));
def('man.hit', { ...V, db: -7 }, (r) => add(bark(r, 1, 150, 215, 1.4, 0.12), flesh(r, 0.16), 0, 0.7));
def('man.die', { ...V, db: -4, r: 50 }, (r) => add(bark(r, 1, 135, 180, 1.6, 0.55), thump(0.3, 120, 50, { tau: 0.06 }), 0.6, 1.6));
def('man.drop', { ...V, bus: 'sfx', db: -12, r: 14 }, (r) => layers(0.8, [[cloth(r, 0.4, 900), 0, 0.8], [thump(0.3, 110, 48, { tau: 0.06 }), 0.18, 1.4]]));
def('cough', { ...V, db: -10, r: 16 }, (r) => { const o = buf(0.8); for (const t of [0, 0.24]) add(o, breathe(0.18, r, { amp: ad(0.008, 0.05), tract: mouth([[0, 'uh'], [0.18, 'a']]) }), t, 1.5); return o; });
def('whiz', { bus: 'sfx', db: -3, v: 5, r: 20 }, (r) => whoosh(r, r.r(0.14, 0.22), 5200, 1300, { q: 5, p: 0.3 }));
def('crossbow', { bus: 'sfx', db: -3, v: 3, r: 50 }, (r) => layers(0.5, [[thump(0.14, 240, 90, { tau: 0.03 }), 0, 1.4], [clang(r, 1100, 0.03, RATIO.bar, 1), 0, 0.6], [whoosh(r, 0.24, 1200, 4200, { q: 2 }), 0.02, 0.8]]));
def('bell.alarm', { bus: 'sfx', db: 0, v: 2, r: 160, cap: 'an alarm' }, (r) => { const o = buf(1.5); for (let i = 0; i < 12; i++) add(o, clang(r, 1580 + (i & 1) * 90, 0.12, RATIO.bell, 0.6), i * 0.1); return o; });
def('alarm.bell', { bus: 'sfx', db: -3, v: 1, r: 260, loop: true, cap: 'an alarm' }, (r) => { const d = 2.4, a = osc(d, (t) => (Math.floor(t / 0.3) & 1 ? 740 : 930), 'square'); return loopify(lp(gen(d, (t, i) => a[i] * 0.5 * (0.35 + 0.65 * Math.min(1, ((t % 0.3) / 0.02)))), 3200), 0.2); });
def('wire.cut', { bus: 'sfx', db: -6, v: 3, r: 20 }, (r) => add(clang(r, 2600, 0.03, RATIO.bar, 1.2), click(r, { f: 1800, tau: 0.01 }), 0.03, 1.4));
def('power.down', { bus: 'low', db: 0, v: 1, r: 90, cap: 'the power dies' }, (r) => add(env(osc(2.4, (t) => 118 * Math.exp(-t * 0.9), 'saw'), dec(0.8)), thump(0.5, 90, 34, { tau: 0.12 }), 0, 1.6));
def('generator', { bus: 'amb', db: -9, v: 1, r: 34, loop: true, cap: 'a generator' }, (r) => { const d = 4, a = osc(d, 47, 'saw'), b = osc(d, 94.5, 'saw'), n = lp(brown(d, r), 500); return loopify(lp(gen(d, (t, i) => (a[i] * 0.6 + b[i] * 0.3) * (0.75 + 0.25 * Math.sin(t * 6.283 * 12)) + n[i] * 0.6), 700), 0.6); });
// ---- places: quiet beds under everything else
const B = { bus: 'amb', db: -16, v: 1, r: 0, loop: true, cap: '' };
def('bed.city', B, (r) => { const d = 12, w = wander(r, 0.4, 14), v = wander(r, 0.9, 14), a = osc(d, 55), b = osc(d, 82.5); return loopify(add(hp(lp(brown(d, r), (t) => 260 + 160 * w(t)), 52), gen(d, (t, i) => (a[i] + b[i] * 0.5) * 0.05 * (0.6 + 0.4 * v(t)))), 1.5); });
def('bed.wild', B, (r) => { const d = 10, w = wander(r, 0.5, 12); return loopify(bp(pink(d, r), (t) => 700 + 380 * w(t), 0.5), 1.5); });
def('bed.room', { ...B, db: -20 }, (r) => { const d = 8, a = osc(d, 100), b = osc(d, 200); return loopify(add(hp(lp(brown(d, r), 190), 52), gen(d, (t, i) => a[i] * 0.05 + b[i] * 0.02)), 1); });
// ---- music: two plain loops that stand in until there is a real score. Pack recordings as music.calm and music.fight to replace them.
const M = { bus: 'music', db: -8, v: 1, r: 0, loop: true, cap: '' };
const pad = (d, m, r) => { const f = mtof(m), a = osc(d, f, 'saw'), b = osc(d, f * 1.006, 'saw'); return env(lp(gen(d, (t, i) => (a[i] + b[i]) * 0.3), (t) => 420 + 260 * Math.sin((t / d) * 3.14)), bell(d, 0.5)); };
def('music.calm', M, (r) => { const o = buf(16); [[45, 52, 60], [41, 48, 57], [43, 50, 59], [40, 47, 55]].forEach((c, i) => c.forEach((m) => add(o, pad(4.6, m, r), i * 4 - (i ? 0.2 : 0), 0.5))); return loopify(o, 0.5); });
def('music.fight', { ...M, db: -6 }, (r) => { const o = buf(8); for (let i = 0; i < 32; i++) { const m = [33, 33, 45, 33, 36, 33, 45, 40][i % 8] - (i >= 16 ? 2 : 0); add(o, env(lp(osc(0.22, mtof(m), 'saw'), 700), dec(0.09)), i * 0.25, 0.9); if (i % 4 === 0) add(o, thump(0.3, 130, 42, { tau: 0.07 }), i * 0.25, 1.8); if (i % 4 === 2) add(o, env(hp(white(0.1, r), 5000), dec(0.02)), i * 0.25, 0.5); } return loopify(o, 0.02); });
