// The menus of the ready-made looks (src/styles): each is made of something else. A look names its set in `sounds`; ui.move, ui.ok and the like in world.js are the house set.
import { def } from '../registry.js';
import { buf, add, layers, env, dec, bell, lp, bp, white, pink, osc, RATIO, thump, click, crush, verb } from '../dsp.js';
import { clang, knockWood, creak, cloth, chain, flame, sub } from '../kit.js';
import { felt } from '../instruments.js';
import { paper } from './cards.js';
const U = { bus: 'ui', v: 3, r: 0 };
/** a short tone that starts at f0 and ends at f1 */ const blip = (f0, f1, dur, tau, type = 'sine') => env(osc(dur, (t) => f0 + (f1 - f0) * Math.min(1, t / dur), type), dec(tau));

def('ui.lift', { ...U, db: -15 }, (r) => add(cloth(r, 0.12, 1700), click(r, { f: 1500, tau: 0.003 }), 0.02, 0.7));
def('ui.drop', { ...U, db: -12 }, (r) => layers(0.24, [[thump(0.14, 170, 80, { tau: 0.03 }), 0, 1.2], [cloth(r, 0.12, 1200), 0, 0.6], [clang(r, r.g(1300, 2000), 0.015, RATIO.bar, 0.3), 0.01, 0.25]]));

// neon city: glass and electricity
def('ui.neon.move', { ...U, db: -21, v: 5 }, (r) => add(blip(r.r(2500, 2700), 2300, 0.05, 0.010, 'square'), click(r, { f: 5200, tau: 0.001 }), 0, 0.5));
def('ui.neon.ok', { ...U, db: -13 }, () => verb(layers(0.26, [[blip(880, 880, 0.07, 0.03, 'square'), 0, 0.45], [blip(1318, 1318, 0.16, 0.05, 'square'), 0.05, 0.45], [thump(0.1, 130, 60, { tau: 0.03 }), 0, 1]]), { decay: 0.35, wet: 0.16 }));
def('ui.neon.back', { ...U, db: -15 }, () => layers(0.2, [[blip(990, 620, 0.12, 0.04, 'square'), 0, 0.45], [thump(0.09, 110, 60, { tau: 0.02 }), 0, 0.8]]));
def('ui.neon.open', { ...U, db: -13 }, (r) => verb(layers(0.42, [[bp(env(white(0.34, r), bell(0.34, 0.6)), (t) => 700 + 9000 * t, 1.6), 0, 0.8], [blip(330, 660, 0.24, 0.1, 'saw'), 0.04, 0.22], [blip(1760, 1760, 0.12, 0.04), 0.22, 0.4]]), { decay: 0.5, wet: 0.2 }));
def('ui.neon.lift', { ...U, db: -15 }, () => blip(620, 1500, 0.11, 0.05, 'square'));
def('ui.neon.drop', { ...U, db: -12 }, () => layers(0.2, [[blip(1500, 500, 0.1, 0.04, 'square'), 0, 0.5], [thump(0.14, 150, 60, { tau: 0.04 }), 0.03, 1.2]]));

// haunted: old wood, iron and a candle
def('ui.haunt.move', { ...U, db: -20, v: 5 }, (r) => add(knockWood(r, r.r(300, 380), 0.012, 0.25), paper(r, 0.05, 2600), 0, 0.5));
def('ui.haunt.ok', { ...U, db: -10 }, (r) => verb(layers(0.5, [[knockWood(r, 150, 0.05, 0.5), 0, 1.1], [clang(r, 540, 0.12, RATIO.bell, 0.3), 0.02, 0.35], [flame(r, 0.3, 900), 0.02, 0.3]]), { decay: 0.9, wet: 0.24 }));
def('ui.haunt.back', { ...U, db: -13 }, (r) => verb(layers(0.4, [[knockWood(r, 120, 0.04, 0.3), 0, 1], [env(pink(0.3, r), bell(0.3, 0.2)), 0, 0.25]]), { decay: 0.7, wet: 0.2 }));
def('ui.haunt.open', { ...U, db: -10 }, (r) => verb(layers(0.9, [[creak(r, 0.5, 55, 150), 0, 0.9], [paper(r, 0.3, 1700), 0.18, 0.8], [sub(0.5, 70, 45, 0.15), 0, 0.7]]), { decay: 1, wet: 0.24 }));
def('ui.haunt.lift', { ...U, db: -14 }, (r) => chain(r, 0.2, 34, { lo: 900, hi: 2400 }));
def('ui.haunt.drop', { ...U, db: -11 }, (r) => layers(0.4, [[knockWood(r, 110, 0.07, 0.5), 0, 1.2], [chain(r, 0.16, 26, { lo: 800, hi: 1900 }), 0.03, 0.5]]));

// cozy: a kalimba on a kitchen table
def('ui.cozy.move', { ...U, db: -20, v: 5 }, (r) => add(knockWood(r, r.r(760, 900), 0.012, 0.2), click(r, { f: 1300, tau: 0.002 }), 0, 0.3));
def('ui.cozy.ok', { ...U, db: -11 }, (r) => layers(0.6, [[felt(r, 76, 0.5, { vel: 0.5 }), 0, 0.8], [felt(r, 83, 0.5, { vel: 0.45 }), 0.07, 0.7], [knockWood(r, 420, 0.02, 0.2), 0, 0.6]]));
def('ui.cozy.back', { ...U, db: -13 }, (r) => layers(0.5, [[felt(r, 76, 0.4, { vel: 0.4 }), 0, 0.7], [felt(r, 71, 0.4, { vel: 0.4 }), 0.07, 0.7], [knockWood(r, 340, 0.02, 0.2), 0, 0.5]]));
def('ui.cozy.open', { ...U, db: -11 }, (r) => { const o = buf(0.8); [71, 76, 80, 83].forEach((m, i) => add(o, felt(r, m, 0.6, { vel: 0.42 }), i * 0.045, 0.6)); return add(o, paper(r, 0.2, 2600), 0, 0.6); });
def('ui.cozy.lift', { ...U, db: -13 }, (r) => add(blip(420, 900, 0.09, 0.05), knockWood(r, 620, 0.015, 0.2), 0, 0.6));
def('ui.cozy.drop', { ...U, db: -12 }, (r) => layers(0.3, [[knockWood(r, 260, 0.03, 0.3), 0, 1], [felt(r, 71, 0.25, { vel: 0.4 }), 0.01, 0.6]]));

// field-worn: buckles, webbing and a stamp
def('ui.field.move', { ...U, db: -20, v: 5 }, (r) => add(clang(r, r.r(2100, 2700), 0.006, RATIO.bar, 0.8), cloth(r, 0.04, 2200), 0, 0.5));
def('ui.field.ok', { ...U, db: -10 }, (r) => layers(0.24, [[thump(0.12, 140, 70, { tau: 0.03 }), 0, 1.4], [clang(r, 1500, 0.012, RATIO.bar, 0.8), 0, 0.6], [clang(r, 2100, 0.01, RATIO.bar, 0.8), 0.05, 0.5]]));
def('ui.field.back', { ...U, db: -12 }, (r) => layers(0.24, [[clang(r, 1200, 0.012, RATIO.bar, 0.7), 0, 0.6], [cloth(r, 0.18, 1000), 0.02, 0.9]]));
def('ui.field.open', { ...U, db: -10 }, (r) => { const o = buf(0.55); for (let i = 0; i < 9; i++) add(o, click(r, { f: 2600 + i * 180, tau: 0.002 }), i * 0.018, 0.6); add(o, cloth(r, 0.35, 900), 0.05, 1); return add(o, thump(0.1, 120, 70, { tau: 0.02 }), 0.3, 0.7); });
def('ui.field.lift', { ...U, db: -13 }, (r) => add(clang(r, 1900, 0.01, RATIO.bar, 0.8), cloth(r, 0.16, 1500), 0.01, 0.9));
def('ui.field.drop', { ...U, db: -11 }, (r) => layers(0.26, [[thump(0.16, 120, 60, { tau: 0.04 }), 0, 1.3], [cloth(r, 0.16, 800), 0, 0.8], [clang(r, 1500, 0.012, RATIO.bar, 0.6), 0.03, 0.4]]));

// terminal: relays, keys and a small speaker
const tin = (x) => bp(crush(x, 9000, 5), 1500, 0.5);
def('ui.term.move', { ...U, db: -20, v: 6 }, (r) => add(clang(r, r.r(1700, 2300), 0.006, RATIO.bar, 1), thump(0.04, 260, 170, { tau: 0.008 }), 0, 0.7));
def('ui.term.ok', { ...U, db: -13 }, (r) => add(tin(blip(1046, 1046, 0.09, 0.2, 'square')), click(r, { f: 1100, tau: 0.004 }), 0, 1.2));
def('ui.term.back', { ...U, db: -14 }, (r) => add(tin(blip(523, 523, 0.09, 0.2, 'square')), click(r, { f: 900, tau: 0.004 }), 0, 1.2));
def('ui.term.open', { ...U, db: -14 }, (r) => { const o = buf(0.4); for (let i = 0; i < 7; i++) add(o, tin(blip(r.pick([784, 1046, 1318, 1568]), 1046, 0.035, 0.1, 'square')), i * 0.045, 0.6); return add(o, lp(env(white(0.3, r), dec(0.12)), 3000), 0, 0.3); });
def('ui.term.lift', { ...U, db: -15 }, () => tin(blip(784, 1568, 0.08, 0.2, 'square')));
def('ui.term.drop', { ...U, db: -13 }, (r) => add(tin(blip(1568, 392, 0.1, 0.2, 'square')), thump(0.08, 150, 80, { tau: 0.02 }), 0, 1));
