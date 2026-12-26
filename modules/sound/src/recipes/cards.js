import { def } from '../registry.js';
import { buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, brown, osc, modal, RATIO, thump, click, drive, scatter, gen, wander, verb, mono, stage, mtof, crush, pluck, loopify } from '../dsp.js';
import { voice, mouth, breathe, VOWEL } from '../voice.js';
import { clang, knockWood, scrape, cloth, whoosh, sub, squish, glassBit, crackle, iceSnap, bubbles, flame, shatter, bone, flesh, chain } from '../kit.js';
import { cello, felt, harmonium, choir } from '../instruments.js';
const U = { bus: 'ui', db: -8, v: 3, r: 0 };
export const paper = (r, d = 0.12, f = 3200) => { const o = bp(env(white(d, r), bell(d, 0.3, 1.4)), pts([[0, f * 0.7], [d * 0.4, f * 1.4], [d, f * 0.8]]), 0.8); add(o, scatter(d, r, 120, (r) => click(r, { f: r.g(1800, 6500), tau: 0.001 }), { vol: () => r.r(0.1, 0.5) })); return o; };
const slap = (r, f = 1400) => layers(0.14, [[click(r, { f, tau: 0.004 }), 0, 1.6], [thump(0.1, 210, 110, { tau: 0.018 }), 0, 0.8], [paper(r, 0.06), 0, 0.4]]);

// Cards: a shutter, a motor, stiff paper.
const shutter = (r) => layers(0.3, [[clang(r, 2300, 0.01, RATIO.bar, 1.4), 0, 1], [clang(r, 1500, 0.014, RATIO.bar, 1), 0.045, 1], [thump(0.08, 240, 120, { tau: 0.015 }), 0.045, 1]]);
const eject = (r, d = 0.85) => { const w = wander(r, 14, 2), x = osc(d, (t) => 118 + 26 * Math.min(1, t * 8) + 3 * w(t), 'saw'); return add(bp(env(x, bell(d, 0.5, 0.4)), 900, 0.6), env(bp(white(d, r), 2600, 0.8), bell(d, 0.6)), 0, 0.22); };
def('card.shutter', { ...U, db: -5 }, shutter);
def('card.found', { ...U, db: -3, v: 4 }, (r) => layers(1.6, [[shutter(r), 0, 1.3], [eject(r), 0.13, 0.7], [paper(r, 0.16), 0.98, 1], [sub(0.8, 80, 42, 0.2), 0, 0.8]]));
def('card.flip', { ...U, v: 5 }, (r) => add(paper(r, 0.14, 3800), slap(r), 0.1, 0.9));
def('card.play', { ...U, db: -4, v: 4 }, (r) => layers(0.6, [[whoosh(r, 0.16, 900, 3600, { p: 0.8 }), 0, 0.7], [slap(r, 1000), 0.13, 1.4], [sub(0.4, 130, 48, 0.09), 0.13, 1.4]]));
def('card.ready', { ...U, db: -12 }, (r) => layers(0.7, [[paper(r, 0.1, 4200), 0, 0.8], [felt(r, 74, 0.6), 0.06, 0.35]]));
def('card.hover', { ...U, db: -18, v: 5 }, (r) => paper(r, 0.06, 4200));
def('card.pin', { ...U, db: -4 }, (r) => layers(1.6, [[paper(r, 0.12), 0, 0.8], [knockWood(r, 420, 0.03, 0.9), 0.14, 1.2], [sub(0.7, 95, 44, 0.16), 0.14, 1.2], [cello(r, 50, 1.4, { vel: 0.5 }), 0.18, 0.5]]));
def('card.fuse', { ...U, db: -3, v: 2 }, (r) => layers(2, [[paper(r, 0.2), 0, 0.7], [paper(r, 0.2), 0.16, 0.8], [paper(r, 0.2), 0.32, 0.9], [flame(r, 0.9, 400), 0.4, 0.7], [crackle(r, 0.9, 120), 0.4, 0.8], [shutter(r), 1.25, 1.4], [sub(0.6, 100, 40, 0.15), 1.25, 1.3]]));
// Rarity: the same object in better metal. A cursed one is out of tune.
def('rarity.steel', { ...U, db: -10 }, (r) => clang(r, 1250, 0.1, RATIO.bar, 0.6));
def('rarity.bronze', { ...U, db: -8 }, (r) => add(clang(r, 780, 0.35, RATIO.bell, 0.4), felt(r, 57, 1), 0.02, 0.6));
def('rarity.silver', { ...U, db: -6 }, (r) => stage(2.2, [[clang(r, 1180, 0.6, RATIO.bell, 0.3), 0, 0.8, -0.3], [felt(r, 62, 1.8), 0.02, 0.8], [felt(r, 69, 1.8), 0.09, 0.8, 0.3], [cello(r, 50, 1.8, { vel: 0.4 }), 0, 0.4]]));
def('rarity.gold', { ...U, db: -3, v: 2 }, (r) => verb(layers(3.2, [[sub(1.6, 82, 37, 0.45), 0, 1.6], [clang(r, 1480, 1.1, RATIO.bell, 0.3), 0, 0.5], [felt(r, 50, 2.6), 0, 0.8], [felt(r, 62, 2.6), 0.09, 0.8], [felt(r, 69, 2.6), 0.18, 0.8], [felt(r, 78, 2.6), 0.3, 0.8], [cello(r, 38, 2.8, { vel: 0.7 }), 0, 0.8], [cello(r, 57, 2.6, { vel: 0.6 }), 0.1, 0.5]]), { size: 1.8, decay: 2.4, wet: 0.35 }));
def('rarity.cursed', { ...U, db: -3, v: 3 }, (r) => { const o = layers(3, [[shutter(r), 0, 1], [scrape(r, 1.2, [900, 1430, 2210, 3500], { q: 40, grain: 26 }), 0.1, 0.9], [cello(r, 38, 2.4, { vel: 0.8 }), 0.05, 0.8], [cello(r, 39.3, 2.4, { vel: 0.8 }), 0.05, 0.8], [sub(1.8, 58, 31, 0.7), 0, 1.5]]); add(o, breathe(1.2, r, { amp: (t) => Math.pow(t / 1.2, 3), tract: mouth([[0, 'a'], [1.2, 'i']]) }), 0.6, 0.9); return verb(o, { size: 1.6, decay: 2, wet: 0.3 }); });

// One of a kind: gold, and a choir behind it that opens up.
def('rarity.holo', { ...U, db: -2, v: 2 }, (r) => verb(layers(4.4, [[sub(2, 74, 34, 0.6), 0, 1.7], [clang(r, 1480, 1.3, RATIO.bell, 0.3), 0, 0.45], [clang(r, 2220, 1.5, RATIO.bell, 0.2), 0.36, 0.3], [cello(r, 38, 3.4, { vel: 0.7 }), 0, 0.6], ...[50, 57, 62, 66, 69, 74, 81].map((n, i) => [felt(r, n, 3.2), i * 0.085, 0.75]), ...[62, 66, 69, 74].map((n) => [choir(r, n, 3.6), 0.25, 0.22])]), { size: 2.2, decay: 2.4, wet: 0.4 }));
/** Something good lands: a coin on wood, and air that rings after it. */
def('loot.fall', { bus: 'world', db: -5, v: 4, r: 24 }, (r) => layers(1.1, [[whoosh(r, 0.45, 2600, 700, { p: 0.7 }), 0, 0.5], [knockWood(r, 300, 0.03, 0.7), 0.44, 1], [clang(r, 1900, 0.16, RATIO.bell, 0.3), 0.45, 0.4], [sub(0.4, 110, 50, 0.1), 0.44, 1.1]]));

/** Somebody talking on a bad line: no words, only cadence. */
export function babble(r, { f0 = 120, scale = 1, dur = 2 } = {}) {
  const o = buf(dur + 0.4); let t = 0.06, k = 0; const V = Object.keys(VOWEL).filter((v) => v !== 'm');
  while (t < dur - 0.2) {
    const d = r.r(0.11, 0.24), f = f0 * (1.18 - 0.36 * (t / dur)) * r.r(0.88, 1.18), a = r.pick(V), b = r.pick(V);
    add(o, voice(d + 0.05, r, { f0: pts([[0, f], [d * 0.4, f * r.r(1, 1.14)], [d, f * 0.9]]), amp: bell(d + 0.05, 0.35, 1), tract: mouth([[0, a], [d, b]], scale), jitter: 0.015, shimmer: 0.08, breath: 0.2, open: 0.62 }), t, r.r(0.6, 1));
    if (r.f() < 0.6) add(o, bp(env(white(0.07, r), bell(0.07, 0.4)), r.g(2600, 6000), 1.4), t - 0.05, r.r(0.1, 0.35));
    t += d + (r.f() < 0.18 ? r.r(0.12, 0.3) : r.r(-0.02, 0.05)); k++;
  }
  // one small speaker in a big room
  const w = wander(r, 5, dur + 2), n = pink(o.length / 44100, r), x = hp(lp(o, 3000), 320); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 2.2) * 0.8 + n[i] * 0.05 * (1 + 0.5 * w(i / 44100));
  return mono(verb(crush(x, 13000, 10), { size: 2.1, decay: 2.2, wet: 0.45, dry: 0.75, low: 250 }));
}

// Weapon cards: a tag on a string.
def('weapon.found', { ...U, db: -5, v: 4 }, (r) => layers(0.9, [[slap(r, 900), 0, 1], [paper(r, 0.12, 2400), 0.05, 0.8], [clang(r, 640, 0.14, RATIO.bar, 0.6), 0.02, 0.5], [clang(r, 2300, 0.18, RATIO.bell, 0.1), 0.14, 0.18]]));
def('tag.tear', { ...U, db: -6, v: 4 }, (r) => { const d = r.r(0.22, 0.3), o = scatter(d, r, (t) => 260 + 700 * (t / d), (r) => click(r, { f: r.g(1500, 7500), tau: 0.0012 }), { vol: (t) => 0.3 + 0.7 * (t / d) }); return add(o, bp(env(white(d, r), bell(d, 0.8)), 2800, 0.7), 0, 0.5); });
def('tag.clip', { ...U, db: -7 }, (r) => add(clang(r, 2900, 0.03, RATIO.bar, 0.8), clang(r, 2100, 0.05, RATIO.bar, 0.8), 0.06, 1));
def('reroll', { ...U, db: -4, v: 4 }, (r) => { const d = 0.26, o = buf(1.1), tear = scatter(d, r, (t) => 260 + 700 * (t / d), (r) => click(r, { f: r.g(1500, 7500), tau: 0.0012 }), { vol: (t) => 0.3 + 0.7 * (t / d) }); add(o, tear); for (let i = 0; i < 3; i++) add(o, slap(r, 1200 + i * 250), 0.36 + i * 0.09, 0.8); add(o, clang(r, 2100, 0.07, RATIO.bar, 0.8), 0.68, 0.9); return o; });
def('weapon.upgrade', { ...U, db: -1, v: 2 }, (r) => verb(layers(2.4, [[clang(r, 520, 0.5, RATIO.bar, 1.4), 0, 1], [sub(0.6, 110, 45, 0.13), 0, 1.3], [clang(r, 520, 0.5, RATIO.bar, 1.4), 0.34, 1], [sub(0.6, 110, 45, 0.13), 0.34, 1.3], [clang(r, 700, 0.9, RATIO.bar, 1.4), 0.68, 1.2], [sub(1, 120, 40, 0.24), 0.68, 1.8], [hp(env(white(0.8, r), ad(0.02, 0.2)), 2500), 0.95, 0.5]]), { size: 1.3, decay: 1.3, wet: 0.25 }));
def('weapon.break', { ...U, db: -3 }, (r) => layers(1.2, [[clang(r, 430, 0.12, RATIO.plate, 1.2)], [bone(r, 1.8), 0.02, 0.8], [scatter(0.9, r, (t) => 60 * Math.exp(-t / 0.2), (r) => clang(r, r.g(900, 3500), 0.04), { vol: () => r.r(0.2, 0.7) }), 0.05, 1], [shutter(r), 0.75, 0.8]]));
// People cards.
def('person.card', { ...U, db: -5, v: 2 }, (r) => verb(layers(3.4, [[bubbles(r, 2, 16, { lo: 300, hi: 1400 }), 0, 0.3], [lp(env(pink(2.4, r), bell(2.4, 0.4)), 900), 0, 0.4], [felt(r, 57, 2.4), 0.5, 0.8], [felt(r, 64, 2.4), 0.95, 0.8], [felt(r, 69, 2.4), 1.4, 0.8], [cello(r, 45, 2.6, { vel: 0.4 }), 0.5, 0.5]]), { size: 1.6, decay: 2, wet: 0.35 }));
def('person.met', { ...U, db: -6, v: 2 }, (r) => layers(1.8, [[shutter(r), 0, 1.1], [eject(r, 0.6), 0.12, 0.5], [felt(r, 62, 1.2), 0.75, 0.8]]));
// Vehicle cards: glovebox, registration, stickers.
def('vehicle.card', { ...U, db: -5, v: 2 }, (r) => layers(1.2, [[clang(r, 900, 0.03, RATIO.bar, 0.8), 0, 0.8], [knockWood(r, 220, 0.03, 0.3), 0.08, 1], [paper(r, 0.25, 2400), 0.25, 0.8], [clang(r, 2400, 0.12, RATIO.tube, 0.3), 0.6, 0.6], [clang(r, 2900, 0.1, RATIO.tube, 0.3), 0.7, 0.5]]));
def('track.point', { ...U, db: -10, v: 3 }, (r) => add(clang(r, 1650, 0.06, RATIO.bar, 0.5), click(r, { f: 3000 }), 0, 1));
def('track.full', { ...U, db: -3, v: 2 }, (r) => layers(1.8, [[scatter(0.4, r, 26, (r) => clang(r, 1900, 0.012, RATIO.bar, 1), {}), 0, 0.8], [clang(r, 440, 0.4, RATIO.bar, 1), 0.42, 1], [clang(r, 660, 0.5, RATIO.bar, 0.8), 0.54, 0.9], [sub(0.9, 100, 38, 0.22), 0.42, 1.6]]));
def('part.fit', { ...U, db: -4, v: 3 }, (r) => layers(1.3, [[scatter(0.5, r, 1, () => buf(0.01)), 0], [clang(r, 700, 0.06, RATIO.bar, 1), 0, 1], ...Array.from({ length: 7 }, (_, i) => [clang(r, 2600, 0.01, RATIO.bar, 1), 0.18 + i * 0.055, 0.6]), [clang(r, 520, 0.18, RATIO.plate, 1), 0.68, 1.1], [sub(0.4, 110, 50, 0.1), 0.68, 1.2]]));

// ---- the skill web: one low cello note for each school. Add a line here when you add a school.
export const SCHOOL_NOTE = { power: 36, home: 38, toxin: 40, fire: 41, gun: 43, frost: 45, blade: 47, stealth: 48, wild: 50 };
// Open question, then answer: a chord that leans on the school's note, and the one it wants to become.
const RESOLVE = { power: [[36, 43, 50, 53], [36, 43, 52, 60]], home: [[38, 45, 52, 55], [38, 45, 54, 62]], toxin: [[40, 47, 53, 57], [40, 47, 55, 64]], fire: [[41, 48, 55, 58], [41, 48, 57, 65]], gun: [[43, 50, 57, 60], [43, 50, 59, 62]], frost: [[45, 52, 58, 62], [45, 52, 60, 64]], blade: [[47, 50, 57, 64], [43, 50, 59, 67]], stealth: [[48, 55, 62, 65], [48, 55, 64, 67]], wild: [[50, 57, 60, 67], [50, 57, 66, 69]] };
const TEXTURE = {
  fire: (r) => crackle(r, 1.4, (t) => 90 * Math.exp(-t / 0.5)), frost: (r) => scatter(1.2, r, (t) => 60 * Math.exp(-t / 0.4), (r) => iceSnap(r, r.g(2500, 7000), 0.02), { vol: () => r.r(0.1, 0.5) }), toxin: (r) => bubbles(r, 1.2, 30, { lo: 200, hi: 900 }),
  power: (r) => layers(0.7, [[bone(r, 2.2), 0, 1], [sub(0.6, 100, 40, 0.16), 0, 1.5]]), blade: (r) => add(whoosh(r, 0.2, 2000, 6000, { q: 3 }), clang(r, 3500, 0.12, RATIO.bar, 0.2), 0.08, 0.4), gun: (r) => add(click(r, { f: 1200, tau: 0.01 }), lp(env(white(0.6, r), dec(0.08)), 700), 0, 1.4),
  stealth: (r) => lp(env(pink(1.2, r), bell(1.2, 0.5)), 600), home: (r) => add(cloth(r, 0.4, 1200), scrape(r, 0.5, [2100, 3300], { q: 4, grain: 24 }), 0.1, 0.5), wild: (r) => scatter(0.8, r, 11, (r) => add(thump(0.1, 140, 70, { tau: 0.02 }), click(r, { f: 900, tau: 0.006 }), 0, 1), {}),
};
for (const [reg, n] of Object.entries(SCHOOL_NOTE)) {
  def('node.' + reg, { ...U, db: -4, v: 3, cap: '' }, (r) => stage(2.8, [[cello(r, n, 2.5, { vel: 0.75 }), 0.1, 1], [cello(r, n + 12, 2.2, { vel: 0.35 }), 0.14, 0.35, 0.3], [TEXTURE[reg](r), 0, 0.42, -0.2], [thread(r), 0, 0.5, 0.2], [sub(0.9, 78, mtof(n) > 60 ? mtof(n) / 2 : 35, 0.22), 0.1, 0.9]]));
  def('island.' + reg, { ...U, db: 2, v: 1 }, (r) => { const [a, b] = RESOLVE[reg], L = []; a.forEach((m, i) => L.push([cello(r, m, 2.5, { vel: 0.7 }), i * 0.05, 0.6, (i - 1.5) * 0.4])); b.forEach((m, i) => { L.push([cello(r, m, 4.6, { vel: 0.9 }), 2.1 + i * 0.03, 0.75, (i - 1.5) * 0.45]); L.push([felt(r, m + 12, 3.5), 2.12 + i * 0.07, 0.5, (1.5 - i) * 0.3]); }); L.push([sub(3.2, 92, mtof(b[0]) / 2 < 33 ? 33 : mtof(b[0]) / 2, 1, 2), 2.1, 1.8], [TEXTURE[reg](r), 2.1, 0.5], [thread(r, 1.8), 0.25, 0.7], [choir(r, b[0] + 24, 4), 2.15, 0.28]); return verb2(stage(6.8, L)); });
}
function thread(r, d = 0.7) { return scatter(d, r, (t) => 45 + 160 * (t / d), (r) => click(r, { f: r.g(900, 3600), tau: 0.0014, q: 2 }), { vol: (t) => 0.15 + 0.5 * (t / d) }); }
function verb2([L, R]) { const a = verb(L, { size: 2, decay: 2.8, wet: 0.3 }), b = verb(R, { size: 2.13, decay: 2.8, wet: 0.3 }); return [a[0], b[1]]; }
def('node.buy', { ...U, db: -5, v: 3 }, (r) => stage(2.4, [[cello(r, 45, 2.2, { vel: 0.7 }), 0.1, 1], [thread(r), 0, 0.7], [sub(0.7, 80, 40, 0.18), 0.1, 0.8]]));
def('node.hover', { ...U, db: -20, v: 6 }, (r) => add(click(r, { f: r.g(1500, 2300), tau: 0.002 }), pluck(0.25, r.pick([293.7, 329.6, 440, 493.9]), r, { bright: 0.2, sustain: 0.95 }), 0, 0.25));
def('node.no', { ...U, db: -12, v: 3 }, (r) => add(cello(r, 37, 0.35, { vel: 0.4 }), knockWood(r, 300, 0.02, 0.3), 0, 0.8));
def('node.refund', { ...U, db: -8, v: 2 }, (r) => { const o = thread(r, 0.7); o.reverse(); return add(add(buf(1.6), o, 0, 0.8), cello(r, 40, 1.1, { vel: 0.4 }), 0.1, 0.7); });
def('node.notable', { ...U, db: -1, v: 2 }, (r) => verb(layers(3.2, [[cello(r, 38, 3, { vel: 0.9 }), 0.05, 0.9], [cello(r, 50, 3, { vel: 0.7 }), 0.1, 0.6], [cello(r, 57, 2.8, { vel: 0.6 }), 0.2, 0.5], [felt(r, 74, 2), 0.25, 0.4], [sub(1.5, 85, 37, 0.4), 0.05, 1.7], [thread(r, 0.9), 0, 0.7]]), { size: 1.8, decay: 2.2, wet: 0.3 }));
def('node.keystone', { ...U, db: 3, v: 1 }, (r) => verb(layers(5, [[breathe(1.3, r, { amp: (t) => Math.pow(t / 1.3, 3), tract: mouth([[0, 'u'], [1.3, 'a']]) }), 0, 1], [sub(3, 95, 29, 0.9, 2.4), 1.3, 2.6], [bone(r, 2.4), 1.3, 1.4], [bone(r, 2.8), 1.42, 1], [cello(r, 31, 3.6, { vel: 1 }), 1.3, 1], [cello(r, 38, 3.6, { vel: 1 }), 1.32, 0.8], [cello(r, 43, 3.4, { vel: 0.9 }), 1.34, 0.6], [choir(r, 55, 3.2), 1.5, 0.3], [heart(r), 2.6, 0.8]]), { size: 2.2, decay: 3, wet: 0.35 }));
const heart = () => add(thump(0.6, 80, 44, { tau: 0.09 }), thump(0.3, 90, 50, { tau: 0.05 }), 0.26, 0.6);
def('web.open', { ...U, db: -6, v: 2 }, (r) => stage(2.6, [[paper(r, 0.5, 2000), 0, 1, -0.2], [cloth(r, 0.4, 900), 0.05, 0.8, 0.2], [cello(r, 38, 2.2, { vel: 0.45 }), 0.15, 0.7], [heart(), 0.3, 0.9]]));
def('web.close', { ...U, db: -9, v: 2 }, (r) => add(paper(r, 0.35, 2200), slap(r, 900), 0.28, 1));
