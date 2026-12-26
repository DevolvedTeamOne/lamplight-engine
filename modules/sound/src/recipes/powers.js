import { def } from '../registry.js';
import { buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, brown, osc, modal, RATIO, thump, click, drive, scatter, gen, wander, verb, mono, stage, loopify, peak, comb, gain, mtof } from '../dsp.js';
import { voice, mouth, breathe } from '../voice.js';
import { whoosh, flesh, bone, squish, clang, knockWood, glassBit, shatter, crackle, flame, sub, blast, bubbles, iceSnap, scrape, cloth, chain, gunshot } from '../kit.js';
// Every school is its own family of materials. Grounded first, strange second: no lasers, no sparkles.
const P = { bus: 'sfx', db: -1, v: 3, r: 45 };
/** Reversed tail that leads into a cast: a breath in. */
export const inhale = (r, d, f0, f1) => bp(env(pink(d, r), (t) => Math.pow(Math.min(1, t / d), 2.4)), pts([[0, f0], [d, f1]], true), 0.9);

def(['fire.cast', 'fire.ignite'], { ...P }, (r) => layers(1.9, [[scrape(r, 0.12, [2600, 4300], { q: 5, grain: 120 }), 0, 0.7], [bp(env(white(1.5, r), ad(0.07, 0.24)), pts([[0, 260], [0.13, 1250], [1.5, 260]], true), 0.6), 0.09, 1.6], [sub(0.8, 95, 38, 0.18), 0.08, 1.4], [crackle(r, 1.6, (t) => 110 * Math.exp(-t / 0.7)), 0.12, 1], [flame(r, 1.6), 0.15, 0.4]]));
def('fire.burst', { ...P, bus: 'low', db: 7, r: 130 }, (r) => layers(3, [[bp(env(white(2.2, r), ad(0.045, 0.4)), pts([[0, 300], [0.1, 1500], [2.2, 180]], true), 0.5), 0, 1.7], [sub(1.7, 110, 27, 0.42, 2.4), 0.01, 2.4], [lp(env(brown(2.6, r), ad(0.05, 0.6)), 160), 0, 3], [crackle(r, 2.8, (t) => 170 * Math.exp(-t / 0.8)), 0.08, 1]]));
def('fire.hit', { ...P, db: -5, v: 5 }, (r) => add(crackle(r, 0.7, (t) => 240 * Math.exp(-t / 0.15)), bp(env(white(0.5, r), ad(0.015, 0.08)), 800, 0.6), 0, 1.4));
def('fire.spread', { ...P, db: -7 }, (r) => add(whoosh(r, 0.9, 300, 1100, { sub: 1.4, p: 0.35, flutter: 14 }), crackle(r, 1, 70), 0.1, 1));
def('fire.out', { ...P, db: -9 }, (r) => add(hp(env(white(1.5, r), ad(0.02, 0.4)), 1900), bubbles(r, 1, 30, { lo: 500, hi: 1800 }), 0, 0.4));
def('fire', { bus: 'sfx', db: -8, v: 2, r: 34, loop: true, cap: 'fire' }, (r) => { const d = 7, o = flame(r, d, 300); add(o, crackle(r, d, 26, { wrap: true })); add(o, crackle(r, d, 3, { wrap: true, lo: 300, hi: 1100, size: 3 }), 0, 1.3); return loopify(o, 0.6); });
def('fire.big', { bus: 'low', db: 0, v: 1, r: 120, loop: true, cap: 'a building burning' }, (r) => { const d = 9, o = flame(r, d, 200); add(o, lp(brown(d, r), 85), 0, 2.8); add(o, crackle(r, d, 60, { wrap: true })); add(o, scatter(d, r, 0.9, (r) => layers(0.7, [[knockWood(r, r.g(90, 260), 0.06), 0, 1], [sub(0.4, 90, 40, 0.1), 0, 1]]), { wrap: true, vol: () => r.r(0.3, 1) })); return loopify(o, 0.9); });

def('frost.cast', { ...P, db: -3 }, (r) => layers(2, [[breathe(1.1, r, { amp: bell(1.1, 0.25), tract: mouth([[0, 'e'], [1.1, 'i']]), gains: [0.3, 0.6, 1, 0.9] }), 0, 1], [scatter(1.5, r, (t) => 8 + 80 * Math.min(1, t / 0.4) * Math.exp(-t / 0.7), (r) => iceSnap(r, r.g(1700, 6000), r.g(0.01, 0.05)), { vol: () => r.r(0.1, 0.5) }), 0.12, 1], [env(osc(1.8, 58), ad(0.2, 0.5)), 0.1, 0.8]]));
def('frost.freeze', { ...P, db: -3, v: 4 }, (r) => { const o = scatter(0.9, r, (t) => 20 + 260 * (t / 0.45) * (t < 0.45 ? 1 : 0), (r) => iceSnap(r, r.g(2000, 7000), 0.012), { vol: () => r.r(0.1, 0.5) }); add(o, modal(0.8, 1240, RATIO.ice, r, { decay: 0.16 }), 0.45, 0.8); add(o, thump(0.3, 160, 70, { tau: 0.06 }), 0.45, 1); return o; });
def('frost.shatter', { ...P, db: 3, r: 70, v: 4 }, (r) => layers(1.9, [[iceSnap(r, 2200, 0.16), 0, 1], [sub(0.7, 150, 40, 0.13), 0, 1.7], [shatter(r, 1.7, 90, 1500, 9000), 0.004, 1], [bone(r, 1.6), 0, 0.8]]));
def('frost.hit', { ...P, db: -7, v: 5 }, (r) => add(iceSnap(r), hp(env(pink(0.4, r), ad(0.01, 0.09)), 2500), 0, 0.7));
def('frost.ice.creak', { ...P, db: -9, v: 4, r: 80 }, (r) => mono(verb(add(iceSnap(r, r.g(500, 1100), 0.3), iceSnap(r, r.g(1500, 2600), 0.15), 0.12, 0.6), { size: 2, decay: 2.2, wet: 0.5 })));
def('frost.lock', { ...P, bus: 'low', db: 4, v: 2, r: 90 }, (r) => mono(verb(layers(3.4, [[inhale(r, 0.8, 300, 3500), 0, 0.9], [sub(2, 90, 31, 0.6), 0.78, 2.2], [shatter(r, 1.6, 40, 2500, 9000), 0.8, 0.5], [scatter(2.4, r, (t) => 90 * Math.exp(-t / 0.6), (r) => iceSnap(r), { vol: () => r.r(0.1, 0.5) }), 0.8, 1]]), { size: 1.8, decay: 2.4, wet: 0.35 })));

def('toxin.cast', { ...P, db: -3 }, (r) => { const o = buf(1.8); add(o, bubbles(r, 1.5, (t) => 65 * Math.exp(-t / 0.7), { lo: 110, hi: 620 }), 0, 1); for (let i = 0; i < 22; i++) add(o, squish(r, r.g(0.03, 0.13)), r.r(0, 0.9), r.r(0.2, 0.8)); add(o, env(osc(1.6, (t) => 62 - 14 * t), ad(0.1, 0.5)), 0, 1.1); add(o, lp(env(pink(1.6, r), bell(1.6, 0.3)), 900), 0, 0.7); return o; });
def('toxin.burst', { ...P, bus: 'low', db: 4, r: 70, v: 4 }, (r) => { const o = layers(2, [[sub(0.9, 125, 34, 0.2), 0, 2], [flesh(r, 1, 1), 0, 1.4], [bp(env(white(1.4, r), ad(0.02, 0.3)), pts([[0, 1400], [1.4, 350]], true), 0.6), 0.02, 0.8]]); for (let i = 0; i < 34; i++) add(o, squish(r, r.g(0.02, 0.12)), Math.pow(r.f(), 1.8) * 1.3, r.r(0.2, 0.8)); return o; });
def('toxin.bloom', { ...P, db: -7, v: 3 }, (r) => add(scatter(1.8, r, (t) => 20 + 50 * t, (r) => add(click(r, { f: r.g(500, 2200), tau: 0.003 }), squish(r, 0.02), 0, 0.6), { vol: () => r.r(0.1, 0.6) }), env(osc(1.8, (t) => 70 + 12 * Math.sin(t * 6)), bell(1.8, 0.7)), 0, 0.5));
def('toxin.tick', { ...P, db: -15, v: 5, r: 16 }, (r) => bubbles(r, 0.25, 26, { lo: 250, hi: 900 }));
def('toxin.cloud', { bus: 'sfx', db: -12, v: 1, r: 26, loop: true, cap: 'rot spreading' }, (r) => { const d = 6, o = bubbles(r, d, 14, { lo: 120, hi: 700, wrap: true }); add(o, lp(pink(d, r), 700), 0, 0.5); return loopify(o, 0.6); });

def(['power.cast', 'quake'], { ...P, bus: 'low', db: 8, r: 160, v: 3 }, (r) => layers(3.2, [[sub(2.6, 115, 24, 0.6, 2.6), 0, 2.6], [drive(lp(env(white(0.4, r), dec(0.05)), 900), 3), 0, 1.2], [scatter(2.2, r, (t) => 130 * Math.exp(-t / 0.4), (r) => (r.f() < 0.4 ? knockWood(r, r.g(120, 700), 0.015, 0.9) : modal(0.1, r.g(500, 2200), RATIO.plate, r, { decay: 0.012 })), { vol: () => r.r(0.08, 0.5) }), 0.03, 1], [lp(env(brown(2.8, r), ad(0.03, 0.7)), 100), 0, 3.4]]));
def('power.hit', { ...P, bus: 'low', db: 2, v: 4 }, (r) => layers(0.8, [[sub(0.7, 140, 33, 0.16, 2.4), 0, 2], [flesh(r, 1, 0.3), 0, 1], [bone(r, 1.6), 0.01, 0.7]]));
def('power.break', { ...P, db: 3, r: 90, v: 3 }, (r) => layers(1.6, [[knockWood(r, 95, 0.08, 1), 0, 1.3], [sub(0.8, 110, 34, 0.18), 0, 1.6], [scatter(1.2, r, (t) => 90 * Math.exp(-t / 0.3), (r) => knockWood(r, r.g(250, 1400), 0.014, 0.9), { vol: () => r.r(0.1, 0.6) }), 0.02, 1]]));

def('blade.cast', { ...P, db: -5, v: 4 }, (r) => add(clang(r, 3300, 0.35, [1, 1.51, 2.02, 2.74], 0.4), whoosh(r, 0.3, 1500, 5200, { q: 2.5 }), 0.05, 1.6));
def('blade.bleed', { ...P, db: -10, v: 5, r: 18 }, (r) => { const o = buf(0.5); for (let i = 0; i < 6; i++) add(o, squish(r, 0.03), r.r(0, 0.35), r.r(0.3, 1)); return o; });
def('blade.reopen', { ...P, db: -4, v: 4 }, (r) => layers(0.6, [[bp(env(white(0.2, r), ad(0.03, 0.05)), pts([[0, 1800], [0.18, 5600]], true), 2), 0, 1], [flesh(r, 0.3, 1), 0.09, 0.9]]));

def('gun.cast', { ...P, db: -6 }, (r) => layers(0.8, [[clang(r, 1300, 0.02), 0, 1], [scrape(r, 0.14, [1500, 2700], { q: 8 }), 0.06, 0.7], [clang(r, 1900, 0.03), 0.22, 1.2], [sub(0.4, 70, 40, 0.12), 0.22, 0.8]]));
def('gun.echo', { ...P, bus: 'low', db: 4, r: 160 }, (r) => { const o = buf(2.4); [0, 0.23, 0.46, 0.69].forEach((t, i) => add(o, lp(gunshot(r, { tail: 0.7, dur: 1.4 }), 5000 / (1 + i * 1.6)), t, Math.pow(0.62, i))); return o; });

def('stealth.cast', { ...P, db: -7, r: 12 }, (r) => layers(2, [[inhale(r, 0.8, 3000, 180), 0, 1.2], [env(osc(1.7, (t) => 55 - 8 * t), bell(1.7, 0.5)), 0.2, 1.3], [lp(env(pink(1.3, r), ad(0.01, 0.3)), 500), 0.8, 0.6]]));
def('stealth.end', { ...P, db: -9, r: 12 }, (r) => add(inhale(r, 0.6, 200, 3600), lp(env(white(0.2, r), dec(0.03)), 1500), 0.58, 0.8));

// Support is the only school allowed a little warmth and pitch.
const reed = (r, d, midi, att = 0.12) => { const f = mtof(midi), x = add(osc(d, f * 1.002, 'saw'), osc(d, f * 0.997, 'square'), 0, 0.5); return lp(env(x, (t) => Math.min(1, t / att) * Math.exp(-Math.max(0, t - att) / (d * 0.35))), f * 5, 0.8); };
def('home.cast', { ...P, db: -5, v: 2 }, (r) => mono(verb(layers(2.4, [[reed(r, 2.2, 50), 0, 0.5], [reed(r, 2, 57), 0.07, 0.4], [reed(r, 1.9, 66), 0.14, 0.3], [flame(r, 1.6, 200), 0, 0.5], [cloth(r, 0.4, 1200), 0, 0.7]]), { size: 1.2, decay: 1.6, wet: 0.35 })));
def('home.ward', { bus: 'amb', db: -14, v: 1, r: 22, loop: true, cap: 'a warm hum' }, (r) => { const d = 6, a = osc(d, 146.83), b = osc(d, 220.2), n = flame(r, d, 160); return loopify(gen(d, (t, i) => a[i] * 0.3 * (0.8 + 0.2 * Math.sin(t * 5)) + b[i] * 0.16 * (0.8 + 0.2 * Math.sin(t * 3.2)) + n[i] * 0.5), 0.8); });

def('wild.cast', { ...P, db: -1, r: 70, v: 3 }, (r) => { const d = 1.5, g = voice(d, r, { f0: pts([[0, 70], [0.5, 105], [d, 58]]), amp: bell(d, 0.3), tract: mouth([[0, 'u'], [0.5, 'a'], [d, 'o']], 0.75), jitter: 0.06, shimmer: 0.3, sub: 0.5, growl: [32, 0.7], breath: 0.5 }); return mono(verb(layers(1.9, [[drive(g, 3), 0, 1], [scatter(0.8, r, 16, (r) => thump(0.12, 120, 60, { tau: 0.03 })), 0.1, 0.8]]), { size: 1.6, decay: 1.6, wet: 0.3 })); });
def('wild.pack', { ...P, db: -5, r: 60 }, (r) => scatter(1.4, r, 19, (r) => add(thump(0.12, 130, 62, { tau: 0.028 }), lp(env(pink(0.1, r), dec(0.03)), 1400), 0, 0.6), { vol: () => r.r(0.4, 1) }));
def('power.empty', { bus: 'ui', db: -12, v: 2, r: 0 }, (r) => add(lp(env(white(0.1, r), dec(0.02)), 700), thump(0.15, 120, 70), 0, 0.8));

// What clothes and weapons do by themselves, see modules/items/powers.ts.
def('power.spark', { ...P, db: -3, v: 5, r: 30 }, (r) => layers(0.8, [[click(r, { f: 5200, tau: 0.004 }), 0, 1.4], [scatter(0.4, r, (t) => 420 * Math.exp(-t / 0.09), (r) => click(r, { f: r.g(1800, 9000), tau: 0.0014 }), { vol: () => r.r(0.2, 1) }), 0, 1.2], [bp(env(osc(0.3, (t) => 110 - 60 * t, 'saw'), dec(0.08)), 1600, 0.7), 0, 0.8], [sub(0.3, 140, 60, 0.06), 0, 0.9]]));
def('power.burst', { ...P, db: -1, v: 4, r: 40 }, (r) => layers(1.2, [[thump(0.4, 150, 42, { tau: 0.09 }), 0, 1.6], [lp(env(white(0.6, r), dec(0.12)), 1800), 0, 0.8], [sub(0.9, 90, 34, 0.2), 0, 1.3], [scatter(0.7, r, (t) => 60 * Math.exp(-t / 0.2), (r) => click(r, { f: r.g(900, 4000), tau: 0.002 }), {}), 0.05, 0.6]]));
def('power.shard', { ...P, db: -7, v: 5, r: 24 }, (r) => layers(0.6, [[whoosh(r, 0.22, 2400, 7000, { q: 3 }), 0, 0.8], [clang(r, 3300, 0.14, RATIO.bar, 0.2), 0.02, 0.4], [clang(r, 4100, 0.12, RATIO.bar, 0.2), 0.07, 0.3]]));
def('power.pull', { ...P, db: -3, v: 3, r: 30 }, (r) => layers(0.9, [[whoosh(r, 0.4, 500, 2600, { p: 0.9 }), 0, 1], [osc(0.4, (t) => 40 + 90 * t, 'sine'), 0, 0.7], [thump(0.3, 120, 44, { tau: 0.07 }), 0.36, 1.5]]));
