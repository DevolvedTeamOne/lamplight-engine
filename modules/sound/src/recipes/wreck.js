import { def } from '../registry.js';
import { buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, brown, osc, modal, RATIO, thump, click, drive, scatter, gen, wander, resonate } from '../dsp.js';
import { knockWood, clang, glassBit, sub, scrape, creak, patter } from '../kit.js';

// Buildings under blows: what each material says when it is hit, when a piece of it gives way, and when the whole house comes down.
// wreck.<material>.hit    a blow that it holds       wreck.<material>.shot   a bullet in it
// wreck.<material>.break  a piece gives way          wreck.creak.*, wreck.fall*, wreck.settle   the last second, the fall, and what trickles down after it
// The names are in MATTER (src/matter.ts). A broken pane is 'glass' in world.js, which is older than these.

// ---- pieces
/** one brick or stone that lands: short, dull, with a little grit. f: how small it is */
const clunk = (r, f) => layers(0.16, [[modal(0.09, f, RATIO.plate, r, { decay: 0.011, tilt: 0.5, bright: 0.6, spread: 0.06 }), 0, 0.8], [thump(0.12, f * 0.34, f * 0.16, { sweep: 0.012, tau: 0.022 }), 0, 1.1], [click(r, { f: f * 4, tau: 0.003 }), 0, 0.9]]);
/** a board that lands flat and rattles once or twice */
const plank = (r, f) => { const o = buf(0.5); let t = 0, g = 1; for (let i = 0; i < 3; i++) { add(o, knockWood(r, f * r.r(0.94, 1.08), 0.045, 0.7), t, g); t += r.r(0.05, 0.12) * (1 - i * 0.3); g *= 0.5; } return o; };
/** crushed stuff: noise in many small grains instead of one smooth rush */
const crunch = (r, dur, f, tau, grain = 90) => { const w = wander(r, grain, dur + 1), n = lp(white(dur, r), f, 0.8), e = ad(0.002, tau); return gen(dur, (t, i) => n[i] * Math.pow(Math.abs(w(t)), 1.4) * 2.2 * e(t)); };
/** sand and crumbs that run down */
const grit = (r, dur, rate, lo = 1400, hi = 6500, g = 0.35) => patter(r, dur, rate, lo, hi, { vol: () => r.r(0.05, g) });
/** what is still falling: rate in pieces a second, make() says of what kind */
const rain = (r, dur, rate, make, g = 0.8) => scatter(dur, r, rate, make, { vol: () => 0.12 + g * r.f() * r.f() });
/** the breath of dust that a big piece pushes out */
const puff = (r, dur, f = 700) => env(bp(pink(dur, r), pts([[0, f * 1.6], [dur, f * 0.5]], true), 0.6), bell(dur, 0.22, 1.3));
/** a deep, uneven rumble. What lies under 26 Hz is taken out: no speaker plays it, and it eats the room the rest needs */
const rumble = (r, dur, f, e) => { const w = wander(r, 10, dur + 1), v = wander(r, 3, dur + 1); return env(hp(lp(brown(dur, r), f, 0.9), 26), (t) => e(t) * (0.75 + 0.35 * w(t) + 0.25 * v(t))); };
/** wood that lets go under load: one hard crack with its splinters */
const crack = (r, f = 300) => { const o = buf(0.5); add(o, drive(env(white(0.05, r), dec(0.004)), 4), 0, 0.8); for (let i = 0; i < 5; i++) add(o, knockWood(r, r.g(f * 0.6, f * 5), 0.018, 1), i ? r.r(0.004, 0.09) : 0, i ? r.r(0.25, 0.7) : 1.2); return o; };

// ---- blows that hold
const H = { bus: 'sfx', db: -1, v: 5, r: 48, cap: '' };
def('wreck.wood.hit', { ...H, db: 0 }, (r) => layers(0.8, [[knockWood(r, r.r(88, 118), 0.085, 0.8), 0, 1.2], [sub(0.4, 125, 44, 0.085), 0, 1.5], [crack(r, 420), 0.004, 0.35], [grit(r, 0.4, (t) => 50 * Math.exp(-t / 0.1), 900, 3800), 0.03, 0.8], [creak(r, 0.22, 90, 190, [260, 520, 980]), 0.05, 0.25]]));
def('wreck.plaster.hit', H, (r) => layers(0.9, [[thump(0.25, r.r(150, 185), 66, { sweep: 0.02, tau: 0.05 }), 0, 1.5], [crunch(r, 0.2, 1900, 0.03), 0, 1.4], [knockWood(r, r.r(140, 190), 0.03, 0.3), 0.003, 0.6], [grit(r, 0.75, (t) => 90 * Math.exp(-t / 0.2), 1600, 6000), 0.05, 1], [puff(r, 0.4, 1200), 0.02, 0.16]]));
def('wreck.brick.hit', H, (r) => layers(0.8, [[clunk(r, r.r(560, 760)), 0, 1.4], [thump(0.24, 165, 62, { sweep: 0.016, tau: 0.045 }), 0, 1.3], [crunch(r, 0.12, 3200, 0.012), 0, 1.1], [grit(r, 0.6, (t) => 120 * Math.exp(-t / 0.12), 1200, 5200), 0.02, 1]]));
def('wreck.stone.hit', H, (r) => layers(0.8, [[modal(0.3, r.r(380, 520), RATIO.plate, r, { decay: 0.034, tilt: 0.45, bright: 0.72 }), 0, 1], [clunk(r, r.r(700, 950)), 0, 1.1], [sub(0.3, 130, 52, 0.055), 0, 1.2], [grit(r, 0.5, (t) => 80 * Math.exp(-t / 0.1), 1800, 7000), 0.015, 0.9]]));
def('wreck.concrete.hit', H, (r) => layers(0.8, [[clunk(r, r.r(300, 400)), 0, 1.5], [sub(0.45, 118, 38, 0.085, 2), 0, 1.7], [crunch(r, 0.12, 2400, 0.014), 0, 1.2], [grit(r, 0.5, (t) => 90 * Math.exp(-t / 0.11), 1000, 4600), 0.02, 0.9]]));
def('wreck.metal.hit', { ...H, r: 60 }, (r) => { const f = r.r(128, 176); return layers(1.4, [[modal(1.3, f, RATIO.plate, r, { decay: 0.19, tilt: 0.6, bright: 0.84, bend: 0.12 }), 0, 1.1], [clang(r, f * 3.6, 0.07, RATIO.plate, 0.6), 0, 0.5], [sub(0.35, 130, 54, 0.07), 0, 1.2], [scatter(0.6, r, (t) => 44 * Math.exp(-t / 0.13), (r) => clang(r, r.g(700, 2400), 0.012, RATIO.plate, 0.3), { vol: () => r.r(0.05, 0.25) }), 0.03, 1]]); });
def('wreck.glass.hit', { ...H, db: -4, r: 34 }, (r) => { const o = layers(0.7, [[thump(0.18, 210, 150, { tau: 0.035 }), 0, 0.8], [modal(0.4, r.r(760, 1050), RATIO.glass, r, { decay: 0.05, tilt: 0.4, bright: 0.8 }), 0, 1], [click(r, { f: 5200, tau: 0.0018 }), 0, 1.6]]); let t = 0.008; for (let i = 0; i < 9; i++) { add(o, glassBit(r, r.g(2600, 7800), r.g(0.006, 0.03)), t, r.r(0.12, 0.5)); t += r.g(0.005, 0.06); } return o; });
def('wreck.hedge.hit', { ...H, db: -6, r: 26 }, (r) => layers(0.8, [[env(bp(pink(0.7, r), pts([[0, 2600], [0.7, 4200]], true), 0.6), bell(0.7, 0.18, 1.2)), 0, 0.8], [patter(r, 0.6, (t) => 190 * Math.exp(-t / 0.2), 1800, 7500, { vol: () => r.r(0.1, 0.6) }), 0, 1.2], [knockWood(r, r.g(500, 900), 0.01, 0.9), 0.01, 0.6], [knockWood(r, r.g(700, 1500), 0.008, 1), r.r(0.05, 0.14), 0.4]]));

// ---- bullets
const B = { bus: 'sfx', db: -6, v: 5, r: 40, cap: '' };
def('wreck.wood.shot', B, (r) => layers(0.4, [[knockWood(r, r.r(210, 330), 0.025, 1), 0, 1.1], [thump(0.12, 260, 95, { tau: 0.022 }), 0, 0.9], [grit(r, 0.3, (t) => 90 * Math.exp(-t / 0.05), 1200, 5200, 0.5), 0.008, 0.9]]));
def('wreck.plaster.shot', B, (r) => layers(0.6, [[thump(0.12, 230, 100, { tau: 0.026 }), 0, 1.3], [crunch(r, 0.1, 3400, 0.013), 0, 1.5], [grit(r, 0.5, (t) => 80 * Math.exp(-t / 0.13), 1800, 7000), 0.03, 0.9]]));
def(['wreck.brick.shot', 'wreck.stone.shot', 'wreck.concrete.shot'], B, (r, _v, id) => layers(0.5, [[clunk(r, r.g(900, 1500) * (id.includes('concrete') ? 0.75 : id.includes('stone') ? 1.2 : 1)), 0, 1.2], [click(r, { f: 4200, tau: 0.004 }), 0, 1.5], [thump(0.1, 220, 90, { tau: 0.018 }), 0, 0.7], [grit(r, 0.4, (t) => 130 * Math.exp(-t / 0.07), 1600, 7500, 0.5), 0.01, 1]]));
def('wreck.metal.shot', { ...B, r: 55 }, (r) => layers(0.8, [[modal(0.7, r.r(260, 420), RATIO.plate, r, { decay: 0.1, tilt: 0.6, bright: 0.88 }), 0, 0.9], [clang(r, r.g(1300, 2300), 0.045, RATIO.bar, 1), 0, 0.7], [thump(0.12, 210, 100, { tau: 0.02 }), 0, 0.7]]));

// ---- a piece gives way
const K = { bus: 'low', db: 3, v: 4, r: 110, soft: 0.0003 };
def('wreck.wood.break', { ...K, db: 2, r: 80 }, (r) => { const o = layers(2.2, [[crack(r, 260), 0, 1.5], [crack(r, 380), r.r(0.05, 0.11), 0.9], [sub(1.1, 128, 34, 0.17, 2.2), 0, 2.1], [creak(r, 0.42, 160, 420, [310, 640, 1200, 2100]), 0.02, 0.7], [crunch(r, 0.4, 2600, 0.07), 0.01, 0.9], [grit(r, 1.4, (t) => 70 * Math.exp(-t / 0.35), 900, 4200), 0.1, 0.9]]); for (let i = 0, n = 3 + r.i(3); i < n; i++) add(o, plank(r, r.g(120, 420)), r.r(0.28, 1.25), r.r(0.25, 0.75)); return o; });
def('wreck.plaster.break', { ...K, db: 1, r: 70 }, (r) => { const o = layers(2.1, [[sub(0.8, 135, 40, 0.13, 2), 0, 1.8], [drive(crunch(r, 0.6, 2100, 0.1, 60), 2), 0, 1.3], [crack(r, 520), 0.01, 0.7], [crunch(r, 0.5, 1500, 0.09), r.r(0.13, 0.2), 0.8], [puff(r, 1.1, 1100), 0.08, 0.28], [grit(r, 1.8, (t) => 150 * Math.exp(-t / 0.42), 1300, 6000), 0.12, 1]]); for (let i = 0; i < 5; i++) add(o, clunk(r, r.g(300, 800)), r.r(0.2, 1.1), r.r(0.15, 0.5)); return o; });
const masonry = (r, { dur, f, lo, hi, s0, s1, tau, tail, ping = 0 }) => layers(dur, [
  [drive(env(white(0.08, r), dec(0.009)), 4), 0, 0.8], [sub(dur * 0.6, s0, s1, tau, 2.6), 0, 2.4], [drive(crunch(r, 0.9, f, 0.13, 55), 2.4), 0.002, 1.4], [rumble(r, dur * 0.8, 120, (t) => (1 - Math.exp(-t / 0.04)) * Math.exp(-t / (tail * 0.9))), 0.02, 3], [crunch(r, 0.7, f * 0.6, 0.12, 45), r.r(0.16, 0.28), 0.9],
  [rain(r, dur * 0.8, (t) => 42 * Math.exp(-t / tail), (r) => (r.f() < ping ? clang(r, r.g(380, 1500), r.g(0.03, 0.1), RATIO.bar, 0.5) : clunk(r, r.g(lo, hi)))), 0.08, 1.2], [grit(r, dur * 0.9, (t) => 120 * Math.exp(-t / (tail * 1.2)), 900, 5000), 0.1, 0.9], [puff(r, 1.4, 620), 0.06, 0.3]]);
def('wreck.brick.break', { ...K, db: 5, r: 140 }, (r) => masonry(r, { dur: 2.6, f: 2300, lo: 420, hi: 1300, s0: 125, s1: 33, tau: 0.24, tail: 0.42 }));
def('wreck.stone.break', { ...K, db: 6, r: 160 }, (r) => masonry(r, { dur: 3, f: 1800, lo: 240, hi: 900, s0: 118, s1: 29, tau: 0.32, tail: 0.5 }));
def('wreck.concrete.break', { ...K, db: 7, r: 170 }, (r) => masonry(r, { dur: 3.2, f: 1600, lo: 190, hi: 1000, s0: 130, s1: 26, tau: 0.38, tail: 0.5, ping: 0.14 }));
def('wreck.metal.break', { ...K, db: 3, r: 130 }, (r) => { const o = layers(2.6, [[sub(1, 130, 36, 0.2, 2.4), 0, 2], [modal(2.2, r.r(84, 112), RATIO.plate, r, { decay: 0.36, tilt: 0.55, bright: 0.86, bend: 0.2 }), 0, 1.3], [drive(scrape(r, r.r(0.45, 0.65), [310, 730, 1340, 2150, 3300], { q: 22, grain: 85, f: 2400, e: bell(0.55, 0.25, 0.9) }), 2.2), 0.015, 0.9], [clang(r, r.r(330, 460), 0.18, RATIO.plate, 1), 0, 0.8]]); for (let i = 0, t = 0.4; i < 6; i++) { add(o, clang(r, r.g(240, 1300), r.g(0.04, 0.16), RATIO.plate, 0.6), t, r.r(0.2, 0.7) * Math.exp(-i * 0.25)); t += r.g(0.06, 0.32); } return o; });
def('wreck.hedge.break', { ...K, bus: 'sfx', db: -3, r: 45 }, (r) => { const o = layers(1.5, [[env(bp(pink(1.3, r), pts([[0, 1700], [1.3, 3800]], true), 0.6), bell(1.3, 0.2, 1.1)), 0, 1], [patter(r, 1.3, (t) => 260 * Math.exp(-t / 0.4), 1600, 7500, { vol: () => r.r(0.1, 0.6) }), 0, 1.2], [thump(0.3, 120, 55, { tau: 0.06 }), 0, 1]]); for (let i = 0; i < 7; i++) add(o, knockWood(r, r.g(320, 1500), 0.012, 1), Math.pow(r.f(), 1.5) * 0.6, r.r(0.3, 0.9)); return o; });

// ---- the last second. Longer than it, so the creak runs into the fall
const G = { bus: 'low', db: 4, v: 3, r: 120, soft: 0.012 };
/** a load that moves: stick and slip, slower than any door, in the voice of something very big */
const groan = (r, dur, f0, f1, res, q = 11) => { const x = buf(dur), w = wander(r, 5, dur + 1), e = bell(dur, 0.6, 0.8); for (let t = 0.01; t < dur - 0.05;) { const f = (f0 + (f1 - f0) * (t / dur) ** 1.5) * (1 + 0.4 * w(t)); add(x, click(r, { f: 900, tau: 0.003, dur: 0.02 }), t, e(t) * r.r(0.55, 1)); t += 1 / Math.max(6, f); } return resonate(x, res.map((f) => r.j(f, 0.06)), q, 0.86); };
const deep = (r, dur, f0, f1) => { const w = wander(r, 6, dur + 1); return drive(env(osc(dur, (t) => f0 + (f1 - f0) * (t / dur) + 5 * w(t)), (t) => bell(dur, 0.62, 1)(t) * (0.6 + 0.4 * Math.abs(w(t + 0.4)))), 1.8); };
def('wreck.creak.wood', G, (r) => { const d = 2.4, o = layers(d, [[groan(r, d, 17, 58, [92, 148, 236, 415, 730, 1250]), 0, 7], [groan(r, d * 0.7, 34, 120, [210, 380, 690, 1500]), r.r(0.25, 0.5), 3.4], [deep(r, d, 36, 54), 0, 0.3], [rumble(r, d, 80, bell(d, 0.65, 1.2)), 0, 1.1]]); for (let i = 0; i < 7; i++) add(o, crack(r, r.g(170, 420)), 0.12 + 1.7 * Math.pow((i + r.f()) / 7.5, 0.6), 0.16 + 0.1 * i); return add(o, grit(r, d, (t) => 16 + 30 * t, 1100, 4800), 0, 0.5); });
def('wreck.creak.stone', G, (r) => { const d = 2.4, w = wander(r, 34, d + 1), v = wander(r, 3, d + 1), n = lp(brown(d, r), 520, 1.2), o = gen(d, (t, i) => n[i] * 6 * Math.pow(Math.abs(w(t)), 1.5) * (0.6 + 0.5 * v(t)) * bell(d, 0.6, 0.8)(t)); add(o, resonate(o.slice(), [96, 154, 250, 410], 7, 0.95), 0, 1.1); add(o, deep(r, d, 32, 46), 0, 0.35); add(o, rumble(r, d, 75, bell(d, 0.65, 1.2)), 0, 1.6); for (let i = 0; i < 6; i++) { const t = 0.15 + 1.75 * Math.pow((i + r.f()) / 6.5, 0.65), g = 0.4 + 0.16 * i; add(o, drive(env(white(0.04, r), dec(0.004)), 4), t, g * 0.5); add(o, clunk(r, r.g(260, 700)), t, g); add(o, thump(0.2, 130, 48, { tau: 0.04 }), t, g); } return add(o, grit(r, d, (t) => 30 + 60 * t, 1000, 5200), 0, 0.8); });

// ---- down. s: how much of it there is
const down = (r, s, dur) => {
  const o = buf(dur), long = 0.7 + s * 0.75, hit = (t, g) => { add(o, sub(Math.min(dur - t, 2.6 * long), 104 / Math.sqrt(long), 23, 0.5 * long, 2.4), t, 2.3 * g); add(o, drive(crunch(r, 0.9 * long, 1500, 0.16 * long, 45), 2.4), t, 1.2 * g); add(o, drive(env(white(0.09, r), dec(0.011)), 4), t, 0.45 * g); };
  // it does not land at once: the first part, the bulk, and what leans on it
  hit(0, 0.75); hit(0.2 + 0.12 * s, 1); if (s > 0.6) hit(0.62 + r.r(0, 0.15), 0.7);
  // the body: a roar that swells after the first impact and rolls away
  add(o, rumble(r, dur, 135, (t) => (1 - Math.exp(-t / (0.12 * long))) * Math.exp(-t / (0.95 * long))), 0, 4.4); add(o, rumble(r, dur, 62, (t) => (1 - Math.exp(-t / 0.3)) * Math.exp(-t / (1.35 * long))), 0, 4.2);
  const w = wander(r, 40, dur + 1), m = lp(white(dur, r), pts([[0, 1900], [0.5 * long, 900], [dur, 240]], true), 0.7); add(o, gen(dur, (t, i) => m[i] * (0.25 + Math.abs(w(t))) * (1 - Math.exp(-t / 0.05)) * Math.exp(-t / (0.5 * long))), 0, 0.8);
  // pieces: thick at first, then fewer and fewer, each one by itself
  add(o, rain(r, dur * 0.95, (t) => (t < 0.05 ? 0 : 70 * s * Math.exp(-t / (0.55 * long)) + 9 * Math.exp(-t / (1.7 * long))), (r) => { const k = r.f(); return k < 0.5 ? clunk(r, r.g(170, 1100)) : k < 0.86 ? plank(r, r.g(95, 480)) : k < 0.95 ? clang(r, r.g(240, 1500), r.g(0.03, 0.14), RATIO.plate, 0.5) : glassBit(r); }, 1), 0, 1.9);
  add(o, grit(r, dur * 0.95, (t) => 190 * s * Math.exp(-t / (0.9 * long)) + 16 * Math.exp(-t / (2 * long)), 800, 5200), 0.08, 1.3); add(o, puff(r, Math.min(dur, 3.4 * long), 480), 0.1, 0.5); return o;
};
def('wreck.fall', { bus: 'low', db: 12, v: 3, r: 480, soft: 0.0003, cap: 'a building comes down' }, (r) => down(r, 1, 8));
def('wreck.fall.small', { bus: 'low', db: 8, v: 3, r: 260, soft: 0.0003, cap: 'a roof comes down' }, (r) => down(r, 0.45, 4.6));
/** afterwards: a trickle here, a stone that rolls down the heap there */
def('wreck.settle', { bus: 'sfx', db: -7, v: 4, r: 55, soft: 0.004, cap: 'rubble settling' }, (r) => {
  const d = 4.2, o = buf(d); for (let i = 0; i < 3; i++) { const t = (i + r.r(0.05, 0.5)) * 1.15, l = r.r(0.5, 1.1); add(o, grit(r, l, (u) => 120 * bell(l, 0.3, 1)(u), 1100, 5600), t, 0.8); }
  for (let i = 0; i < 4; i++) { let t = r.r(0.05, 2.7), g = r.r(0.4, 1), gap = r.r(0.12, 0.24); const f = r.g(260, 900), wood = r.f() < 0.35; for (let k = 0; k < 6 && t < d - 0.3; k++) { add(o, wood ? knockWood(r, f * r.r(0.5, 0.65), 0.03, 0.5) : clunk(r, f * r.r(0.9, 1.15)), t, g); t += gap; gap *= r.r(0.7, 0.95); g *= r.r(0.55, 0.85); } }
  add(o, thump(0.4, 92, 40, { tau: 0.09 }), r.r(0.3, 1.8), 0.9); return o;
});
