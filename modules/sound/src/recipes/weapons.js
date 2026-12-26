import { def } from '../registry.js';
import { buf, add, layers, env, dec, ad, bell, pts, lp, hp, bp, white, pink, osc, modal, RATIO, thump, click, drive, scatter, gen, peak, room, clamp } from '../dsp.js';
import { whoosh, flesh, bone, squish, knockWood, clang, shatter, glassBit, gunshot, sub, chain, scrape, crackle, iceSnap, cloth, blast } from '../kit.js';

// ---- swings, by what is moving
const S = (r) => ({ bus: 'sfx', db: -9, v: 5, r: 14 });
def('swing.light', S(), (r) => whoosh(r, r.r(0.2, 0.26), 500, 2100));
def('swing.heavy', { ...S(), db: -6 }, (r) => add(whoosh(r, r.r(0.42, 0.5), 170, 780, { sub: 1.2, p: 0.62 }), whoosh(r, 0.4, 420, 1300), 0.05, 0.35));
def('swing.blade', S(), (r) => add(whoosh(r, 0.22, 1300, 4600, { q: 2.4 }), env(bp(white(0.22, r), pts([[0, 3200], [0.1, 6800], [0.22, 3000]], true), 14), bell(0.22, 0.5)), 0, 0.8));
def('swing.bat', S(), (r) => whoosh(r, 0.28, 320, 1250, { sub: 0.7 }));
def('swing.axe', S(), (r) => add(whoosh(r, 0.36, 240, 1050, { sub: 0.9, p: 0.6 }), whoosh(r, 0.2, 1500, 3800, { q: 2 }), 0.1, 0.25));
def('swing.pipe', S(), (r) => add(whoosh(r, 0.27, 450, 1700, { q: 2.6 }), env(osc(0.27, (t) => 380 + 200 * Math.sin(t * 12)), bell(0.27)), 0, 0.05));
def('swing.spear', S(), (r) => whoosh(r, 0.19, 900, 2900, { p: 0.35 }));
def('swing.fists', S(), (r) => add(whoosh(r, 0.17, 380, 1000), cloth(r, 0.15), 0, 0.8));
// ---- what the trait adds to the swing
def('add.swing.nailed', { ...S(), db: -15 }, (r) => bp(whoosh(r, 0.25, 2200, 4200, { flutter: 70 }), 3300, 5));
def('add.swing.chained', { ...S(), db: -12 }, (r) => chain(r, 0.4, (t) => 90 * bell(0.4, 0.5)(t)));
def('add.swing.sawtooth', { ...S(), db: -14 }, (r) => whoosh(r, 0.25, 1700, 3600, { q: 3, flutter: 120 }));
def('add.swing.weighted', { ...S(), db: -9 }, (r) => whoosh(r, 0.45, 110, 330, { q: 0.9, sub: 2 }));
def('add.swing.frosted', { ...S(), db: -14 }, (r) => scatter(0.4, r, 70, (r) => glassBit(r, r.g(4000, 9500), 0.03), { vol: () => r.r(0.1, 0.5) }));
def('add.swing.charred', { ...S(), db: -13 }, (r) => add(crackle(r, 0.4, 160), whoosh(r, 0.35, 260, 700), 0, 1));
def('add.swing.wired', { ...S(), db: -14 }, (r) => modal(0.5, r.r(700, 900), [1, 2.01, 3.03, 4.08, 5.2], r, { decay: 0.09, bright: 0.9 }));
def('add.swing.spiked', { ...S(), db: -15 }, (r) => whoosh(r, 0.22, 1100, 2400, { q: 4, flutter: 45 }));
// charms: the small hanging object of the suffix
def('charm.heat', { ...S(), db: -19 }, (r) => add(clang(r, 1850, 0.12, RATIO.plate, 0.2), clang(r, 2100, 0.08, RATIO.plate, 0.2), 0.07, 0.6));
def('charm.night', { ...S(), db: -21 }, (r) => add(click(r, { f: 2600, tau: 0.004 }), click(r, { f: 1900, tau: 0.005 }), 0.02, 0.8));
def('charm.mending', { ...S(), db: -20 }, (r) => scatter(0.25, r, 55, (r) => modal(0.04, r.g(1900, 3200), RATIO.wood, r, { decay: 0.007 }), { vol: () => r.r(0.2, 0.7) }));
def('charm.beasts', { ...S(), db: -17 }, (r) => add(clang(r, r.r(2300, 2450), 0.3, RATIO.bell, 0.1), clang(r, 2380, 0.25, RATIO.bell, 0.1), 0.09, 0.5));

def('charm.cold', { ...S(), db: -20 }, (r) => add(glassBit(r, 5200, 0.05), glassBit(r, 6900, 0.04), 0.05, 0.7));
def('charm.breaking', { ...S(), db: -19 }, (r) => add(clang(r, 980, 0.05, RATIO.bar, 0.3), knockWood(r, 700, 0.01), 0.06, 0.6));
def('charm.blood', { ...S(), db: -19 }, (r) => add(clang(r, 1400, 0.16, RATIO.bar, 0.3), clang(r, 1520, 0.12, RATIO.bar, 0.2), 0.05, 0.7));
def('charm.guarding', { ...S(), db: -19 }, (r) => add(clang(r, 3100, 0.05, RATIO.plate, 0.2), clang(r, 3500, 0.05, RATIO.plate, 0.2), 0.045, 0.8));
def('charm.road', { ...S(), db: -19 }, (r) => scatter(0.25, r, 40, (r) => clang(r, r.g(3300, 5200), 0.03, RATIO.bar, 0.2), { vol: () => r.r(0.2, 0.7) }));
def('charm.crowds', { ...S(), db: -21 }, (r) => add(cloth(r, 0.25, 3200), hp(env(pink(0.25, r), bell(0.25)), 4000), 0.05, 0.6));
def('add.swing.fouled', { ...S(), db: -15 }, (r) => add(squish(r, 0.06), squish(r, 0.09), 0.09, 0.8));
def('add.swing.taped', { ...S(), db: -17 }, (r) => cloth(r, 0.22, 900));
def('add.hit.fouled', { bus: 'sfx', db: -8, v: 5, r: 20 }, (r) => { const o = buf(0.7); for (let i = 0; i < 12; i++) add(o, squish(r, r.g(0.02, 0.1)), r.r(0, 0.35), r.r(0.3, 1)); return o; });
def('add.hit.taped', { bus: 'sfx', db: -10, v: 4, r: 18 }, (r) => add(thump(0.2, 180, 80, { tau: 0.04 }), cloth(r, 0.12, 800), 0, 1));

// ---- hits
const H = { bus: 'sfx', db: -2, v: 6, r: 24 };
def('hit.blunt', H, (r) => { const o = layers(0.5, [[flesh(r, 0.65, 0.35)], [knockWood(r, r.r(210, 260), 0.03, 0.4), 0, 0.55]]); add(o, sub(0.3, 130, 48, 0.06), 0, 0.9); if (r.f() < 0.45) add(o, bone(r, 1.2), 0.008, 0.6); return o; });
def('hit.blade', H, (r) => { const o = layers(0.55, [[bp(env(white(0.14, r), ad(0.004, 0.035)), pts([[0, 5200], [0.12, 1500]], true), 1.4), 0, 1.2], [flesh(r, 0.3, 1), 0.012, 0.8], [clang(r, r.g(1700, 2400), 0.06, RATIO.bar, 0.3), 0, 0.12]]); for (let i = 0; i < 6; i++) add(o, squish(r, 0.035), r.r(0.04, 0.3), 0.35); return o; });
def('hit.heavy', { ...H, db: 1, v: 5, r: 34 }, (r) => layers(0.8, [[sub(0.7, 150, 36, 0.14, 2.2), 0, 1.9], [flesh(r, 1, 0.7), 0, 1.2], [bone(r, 1.6), 0.01, 0.9], [bone(r, 1.3), 0.05, 0.5], [lp(env(white(0.3, r), dec(0.05)), 500), 0, 0.8]]));
def('hit.metal', { ...H, r: 38 }, (r) => add(clang(r, r.g(380, 700), 0.28, RATIO.plate, 0.8), thump(0.2, 220, 80, { tau: 0.05 }), 0, 0.6));
def('hit.shield', { ...H, r: 34 }, (r) => layers(0.9, [[modal(0.8, r.r(150, 185), RATIO.plate, r, { decay: 0.13, bright: 0.8 }), 0, 1], [click(r, { f: 2600, tau: 0.004 }), 0, 1.6], [sub(0.3, 120, 60, 0.07), 0, 0.8]]));
def('hit.wood', { ...H, r: 30 }, (r) => add(knockWood(r, r.r(170, 260), 0.05, 0.8), scatter(0.3, r, 40, (r) => click(r, { f: r.g(900, 3800), tau: 0.002 }), { vol: () => 0.2 }), 0.02, 1));
def('hit.stone', { ...H, r: 30 }, (r) => layers(0.5, [[modal(0.2, r.g(900, 1300), RATIO.plate, r, { decay: 0.02, bright: 0.9 })], [thump(0.2, 190, 90, { tau: 0.03 })], [scatter(0.4, r, 60, (r) => click(r, { f: r.g(1200, 6000), tau: 0.002 }), { vol: () => 0.25 }), 0.03]]));
def('hit.ice', H, (r) => layers(0.8, [[iceSnap(r), 0, 0.9], [shatter(r, 0.7, 22, 2600, 9000), 0.004, 0.6], [thump(0.2, 200, 80), 0, 0.8]]));
def('hit.gunflesh', H, (r) => layers(0.45, [[flesh(r, 0.45, 0.9)], [click(r, { f: 2200, tau: 0.005 }), 0, 1.4]]));
def('crit', { ...H, db: 2, v: 4, r: 34 }, (r) => { const o = layers(1.1, [[sub(0.9, 190, 32, 0.2, 2.6), 0, 1.8], [bone(r, 0.9), 0, 1.4], [bone(r, 1.5), 0.045, 1], [flesh(r, 0.9, 0.9), 0.004, 1]]); add(o, hp(env(white(0.5, r), dec(0.06)), 3200), 0, 0.35); return o; });
def('kill', { ...H, db: 0, v: 4 }, (r) => layers(1, [[flesh(r, 0.9, 1), 0, 1], [bone(r, 1.5), 0.02, 0.9], [sub(0.6, 110, 30, 0.16), 0, 1.3], [lp(env(pink(0.5, r), ad(0.05, 0.12)), 700), 0.12, 0.5]]));
def('add.hit.nailed', { ...H, db: -11 }, (r) => scatter(0.12, r, 60, (r) => squish(r, 0.012), { vol: () => 0.8 }));
def('add.hit.chained', { ...H, db: -8 }, (r) => chain(r, 0.55, (t) => 150 * Math.exp(-t / 0.13)));
def('add.hit.sawtooth', { ...H, db: -9 }, (r) => { const f = r.r(70, 95); const x = scatter(0.22, r, 1, () => buf(0.01)); for (let t = 0; t < 0.2; t += 1 / f) add(x, squish(r, 0.01), t, 1 - t * 3); return x; });
def('add.hit.weighted', { ...H, db: -4 }, (r) => sub(0.7, 105, 30, 0.17, 2));
def('add.hit.frosted', { ...H, db: -10 }, (r) => add(iceSnap(r), scatter(0.5, r, (t) => 70 * Math.exp(-t / 0.15), (r) => glassBit(r, r.g(3800, 9000), 0.04), { vol: () => 0.4 }), 0.01, 1));
def('add.hit.charred', { ...H, db: -9 }, (r) => add(crackle(r, 0.6, (t) => 260 * Math.exp(-t / 0.14)), lp(env(white(0.4, r), ad(0.01, 0.09)), 800), 0, 0.7));
def('add.hit.wired', { ...H, db: -11 }, (r) => modal(0.9, r.r(420, 560), [1, 2.01, 3.02, 4.06, 5.15, 6.3], r, { decay: 0.17, bright: 0.93 }));
def('add.hit.spiked', { ...H, db: -10 }, (r) => add(click(r, { f: 3400, tau: 0.003 }), squish(r, 0.05), 0.01, 1.4));
def('add.hit.fourth', { ...H, db: -6 }, (r) => add(sub(0.4, 180, 60, 0.09), click(r, { f: 5000 }), 0, 1));

// ---- moves
def('shove', { bus: 'sfx', db: -5, v: 4, r: 14 }, (r) => layers(0.4, [[cloth(r, 0.22, 1300), 0, 1], [thump(0.3, 150, 60, { tau: 0.07 }), 0.05, 1.3], [whoosh(r, 0.25, 260, 700), 0, 0.7]]));
def('dodge', { bus: 'sfx', db: -9, v: 4, r: 9 }, (r) => layers(0.5, [[whoosh(r, 0.3, 300, 1100), 0, 0.8], [cloth(r, 0.25, 1500), 0.03, 0.9], [lp(env(white(0.1, r), dec(0.02)), 700), 0.28, 0.7]]));
def('block', { bus: 'sfx', db: -4, v: 3, r: 22 }, (r) => add(knockWood(r, 320, 0.04, 0.9), clang(r, 900, 0.08), 0, 0.3));
def('ready', { bus: 'sfx', db: -18, v: 3, r: 5 }, (r) => add(cloth(r, 0.16, 2000), click(r, { f: 1500, tau: 0.004 }), 0.06, 0.6));
def('swap', { bus: 'sfx', db: -14, v: 3, r: 8 }, (r) => layers(0.35, [[cloth(r, 0.2, 1700)], [clang(r, 1500, 0.04, RATIO.bar, 0.4), 0.12, 0.3], [knockWood(r, 420, 0.02), 0.13, 0.5]]));
def('throw', { bus: 'sfx', db: -9, v: 3, r: 10 }, (r) => add(whoosh(r, 0.3, 350, 1500, { p: 0.35 }), cloth(r, 0.15), 0, 1));

// ---- guns
const G = { bus: 'low', v: 4, soft: 0.0002 };
def('pistol', { ...G, db: 5, r: 160 }, (r) => gunshot(r, { body: 0.9, crack: 1, tail: 0.45 }));
def('shotgun', { ...G, db: 9, r: 220 }, (r) => add(gunshot(r, { body: 2, crack: 0.8, tail: 0.75, dur: 2.2, f: 72 }), sub(0.9, 120, 27, 0.22, 2.6), 0, 1.5));
def('rifle', { ...G, db: 8, r: 320 }, (r) => gunshot(r, { body: 1.3, crack: 1.5, tail: 1, dur: 2.6, f: 84 }));
def('gun.far', { ...G, bus: 'sfx', db: -8, r: 900, v: 4 }, (r) => { const o = buf(2.4); let t = 0; for (let i = 0, n = 1 + r.i(4); i < n; i++) { add(o, lp(gunshot(r, { tail: 1, dur: 1.4 }), 650, 0.7), t, r.r(0.7, 1)); t += r.g(0.13, 0.5); } return o; });
def('gun.burst.far', { ...G, bus: 'sfx', db: -9, r: 900, v: 3 }, (r) => { const o = buf(2.6), n = 5 + r.i(9); for (let i = 0; i < n; i++) add(o, lp(gunshot(r, { tail: 0.7, dur: 0.9 }), 800, 0.7), i * 0.092, r.r(0.7, 1)); return o; });
def('empty', { bus: 'sfx', db: -9, v: 3, r: 9 }, (r) => add(clang(r, 2600, 0.012, RATIO.bar, 1), clang(r, 1700, 0.012, RATIO.bar, 0.6), 0.035, 0.5));
const metalClick = (r, f, g = 1) => add(clang(r, f, 0.018, RATIO.bar, 0.8), thump(0.06, 260, 140, { tau: 0.012 }), 0, 0.5 * g);
def('reload', { bus: 'sfx', db: -9, v: 3, r: 10 }, (r) => layers(1.05, [[metalClick(r, 1900), 0.02], [scrape(r, 0.12, [2100, 3300], { q: 9 }), 0.08, 0.5], [cloth(r, 0.2), 0.2, 0.4], [scrape(r, 0.1, [1600, 2900], { q: 9 }), 0.44, 0.5], [metalClick(r, 1200, 2), 0.55, 1.2], [metalClick(r, 2300), 0.8, 0.8], [metalClick(r, 1500, 1.5), 0.89, 1.1]]));
def('reload.shell', { bus: 'sfx', db: -10, v: 5, r: 9 }, (r) => layers(0.35, [[scrape(r, 0.09, [900, 1700], { q: 6 }), 0, 0.7], [metalClick(r, 1050, 2), 0.09]]));
def('pump', { bus: 'sfx', db: -5, v: 4, r: 16 }, (r) => layers(0.5, [[scrape(r, 0.09, [800, 1500, 2600], { q: 7 }), 0, 0.9], [metalClick(r, 900, 3), 0.085, 1.3], [scrape(r, 0.09, [900, 1700, 2900], { q: 7 }), 0.19, 0.9], [metalClick(r, 1250, 3), 0.28, 1.5]]));
def('casing', { bus: 'sfx', db: -17, v: 6, r: 8 }, (r) => { const o = buf(0.9), f = r.g(2800, 4300); let t = 0, g = 1, gap = r.r(0.13, 0.2); while (t < 0.8 && g > 0.03) { add(o, clang(r, f, 0.05, RATIO.tube, 0.2), t, g); t += gap; gap *= 0.62; g *= 0.6; if (gap < 0.012) break; } return o; });
def('casing.shell', { bus: 'sfx', db: -17, v: 4, r: 8 }, (r) => { const o = buf(0.6); let t = 0, g = 1; for (let i = 0; i < 4; i++) { add(o, knockWood(r, r.r(650, 800), 0.012, 0.3), t, g); t += 0.16 * Math.pow(0.6, i); g *= 0.55; } return o; });
def('ricochet', { bus: 'sfx', db: -9, v: 4, r: 40 }, (r) => { const f = r.g(1800, 3400); return add(env(osc(0.7, (t) => f * Math.exp(-t * r.r(1.2, 1.3)) + 60 * Math.sin(t * 160)), ad(0.004, 0.16)), click(r, { f: 4500 }), 0, 1.4); });
// ---- traps and blasts: the chest bass lives here
def('blast', { bus: 'low', db: 11, v: 4, r: 420, soft: 0.0002 }, (r) => blast(r, { size: 1.25, dur: 4.4, metal: 0.2 }));
def('blast.small', { bus: 'low', db: 7, v: 4, r: 260, soft: 0.0002 }, (r) => blast(r, { size: 0.65, dur: 2.4, debris: 0.7 }));
def('blast.huge', { bus: 'low', db: 16, v: 2, r: 900, soft: 0.0002 }, (r) => { const o = blast(r, { size: 2.1, dur: 7, debris: 1.6, metal: 0.35 }); add(o, sub(3.4, 62, 21, 1.1, 2.2), 0.09, 1.8); return o; });
def('blast.far', { bus: 'low', db: -3, v: 4, r: 2500, soft: 0.02 }, (r) => { const o = lp(blast(r, { size: 1.9, dur: 6, debris: 0 }), 210, 0.7); add(o, lp(blast(r, { size: 1.6, dur: 4, debris: 0 }), 120), r.r(0.4, 0.8), 0.45); return o; });
def('blast.car', { bus: 'low', db: 10, v: 3, r: 420, soft: 0.0002 }, (r) => add(blast(r, { size: 1.35, dur: 4.6, debris: 1.7, metal: 0.8 }), shatter(r, 1.2, 50), 0.08, 0.3));
def('trap.arm', { bus: 'sfx', db: -10, v: 3, r: 9 }, (r) => layers(0.6, [[creak(r), 0, 0.5], [metalClick(r, 1100, 3), 0.33, 1.2]]));
const creak = (r) => scrape(r, 0.3, [600, 1100, 1900], { q: 20, grain: 30 });
def('trap.snap', { bus: 'sfx', db: 0, v: 3, r: 26 }, (r) => layers(0.8, [[clang(r, 620, 0.16, RATIO.plate, 1.4)], [clang(r, 910, 0.1, RATIO.bar, 1), 0.012, 0.8], [bone(r, 1.4), 0.01, 1], [thump(0.2, 200, 60), 0, 1]]));
def('fuse', { bus: 'sfx', db: -10, v: 2, r: 14 }, (r) => add(env(hp(white(1.6, r), 3500), (t) => 0.3 + 0.15 * Math.sin(t * 60)), crackle(r, 1.6, 90, { lo: 3000, hi: 9000 }), 0, 1));
def('molotov', { bus: 'sfx', db: 4, v: 3, r: 50 }, (r) => layers(2, [[shatter(r, 0.7, 40)], [bp(env(white(1.6, r), ad(0.06, 0.35)), pts([[0, 400], [0.12, 1100], [1.6, 240]], true), 0.6), 0.04, 1.3], [sub(0.9, 85, 32, 0.24), 0.03, 1.5], [crackle(r, 1.6, (t) => 130 * Math.exp(-t / 0.7)), 0.1, 0.8]]));
def('chainsaw', { bus: 'sfx', db: 0, v: 1, r: 90, loop: true }, (r) => { const n = 60, f = 92, d = n / f, o = buf(d); for (let i = 0; i < n; i++) { const e = drive(env(add(osc(0.05, 180 + r.n() * 8, 'saw'), white(0.05, r), 0, 0.8), dec(0.006)), 3), s = Math.round((i / f) * 44100); for (let k = 0; k < e.length; k++) o[(s + k) % o.length] += e[k] * r.r(0.85, 1); } return peak(o, 1400, 2, 1.2); });
