// What the test ground adds: cars that run into blocks by themselves, a ram from the side, shots, a blast, rain and rust, repairs, all by a key.
import vehicles from '../../modules/vehicles/index';

import type { Game, Module } from '../../src/api';
import { KEYS, CREAM, LAMP, keyFor, prompt, rect, text, width } from '../../src/pix';
import { angDiff, clamp, yawFrame } from '../../src/util';
import { BLOCK, LANES, ROW } from './map';

type Car = ReturnType<typeof vehicles.spawn>;
const MODELS = ['wagon', 'muscle', 'pickup', 'classic', 'camper', 'jeep', 'bus', 'cruiser', 'dirtbike', 'bicycle'] as const, DAY = 15.5, NIGHT = 22.5;
/** the cars that stay as they were before vehicles.life */ export const plain = new Set<string>();
let G: Game, pair: Car[] = [], row: Car[] = [], which = 0, /** what the two are doing */ act: { k: 'run' | 'back' | 'ram' | 'mend'; t: number; speed: number; hit: boolean } | null = null, box = true, wait = 0, intro = 0, wet = false, picks = 0;
const V = vehicles, rest = (v: Car) => BLOCK - 4.1 - V.VEHICLES[v.model].L / 2;

const LIST: { pad: string; key: string; label: () => string; go: () => void }[] = [
  { pad: 'A', key: '1', label: () => 'Into the block, slowly', go: () => run(10) },
  { pad: 'B', key: '2', label: () => 'Into the block, fast', go: () => run(18) },
  { pad: 'X', key: '3', label: () => 'Ram them from the side', go: ram },
  { pad: 'Y', key: '4', label: () => 'Shoot at them', go: shoot },
  { pad: '↑', key: '5', label: () => 'Set off a charge', go: () => blast() },
  { pad: '←', key: '6', label: () => 'Use a repair kit', go: () => mend('kit') },
  { pad: '→', key: '7', label: () => 'Workshop and new paint', go: () => mend('shop') },
  { pad: '↓', key: '8', label: () => 'The next model', go: () => { which = (which + 1) % MODELS.length; park(); } },
  { pad: 'RS', key: '9', label: () => (wet ? 'Stop the rain' : 'Three weeks of rain'), go: rain },
  { pad: 'LS', key: '0', label: () => (G.night > 0.5 ? 'Make it day' : 'Make it night'), go: () => { const dark = G.night > 0.5; G.ui.fade(1, 0.25, () => { G.hour = dark ? DAY : NIGHT; G.ui.fade(0, 0.5); }); } },
  { pad: 'RT', key: 'H', label: () => 'Hide this box', go: () => { box = !box; } },
];
const PADS: Record<string, string> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' }; LIST.forEach((q) => { KEYS['crash.' + q.key] = [q.pad, q.key]; });

function park() { for (const v of pair) V.remove(v); plain.clear(); act = null; next = null; pair = LANES.map((y, i) => { const v = V.spawn(MODELS[which], BLOCK - 14, y, 0, true); v.seed = 4242; v.col = 0; v.x = rest(v); v.lights = true; if (!i) plain.add(v.uid); return v; }); V.lifted(); }
/** a wish made while the cars still move, for as soon as they stand */ let next: (() => void) | null = null;
function ram() { if (act) { next = ram; return; } act = { k: 'ram', t: 0, speed: 13, hit: false }; }
function run(speed: number) { if (act) { next = () => run(speed); return; } for (const v of pair) { if (v === mine()) continue; v.wrecked = false; v.hp = Math.max(v.hp, V.live(v).hpMax * 0.12); V.nudge(v, BLOCK - 17, LANES[pair.indexOf(v)], 0); const s = V.live(v); s.u = speed; s.w = s.yaw = 0; s.crashT = 9; V.driven.set(v.uid, { throttle: 0.6, brake: 0, steer: 0, hand: false }); } act = { k: 'run', t: 0, speed, hit: false }; V.lifted(); }
const mine = () => pair.find((v) => v.uid === G.player.vehicle?.uid) || null;
/** the same blow for both, with everything the engine makes of it */
function both(f: (v: Car, i: number) => void) { pair.forEach((v, i) => { f(v, i); }); }
function shoot() { G.sound.play('shotgun', G.player); both((v) => { const d = V.VEHICLES[v.model]; for (const x of [d.wb / 2, d.L * 0.12, -d.L * 0.22 + picks * 0.3]) { const X = v.x + x, y1 = v.y + d.W / 2; G.bus.emit('impact', { x: X, y: y1, z: 1, a: -Math.PI / 2, dmg: 16, kind: 'gun', x0: X + 0.2, y0: y1 + 4 }); } }); if (V.scars(pair[1]) && !V.scars(pair[1])!.tire[1]) V.flat(pair[1], 1); picks = (picks + 1) % 5; }
function blast() { both((v) => { const d = V.VEHICLES[v.model]; G.blast(v.x - d.L * 0.55, v.y + d.W * 1.2, 3.4, 90, { safe: true } as any); }); }
function mend(how: 'kit' | 'shop') { both((v) => { const s = V.live(v); v.hp = how === 'kit' ? Math.min(s.hpMax, v.hp + s.hpMax / 2) : s.hpMax; v.wrecked = false; V.mend(v, how); if (how === 'shop') V.mend(v, 'paint'); G.fx.burst('spark', v.x + 1, v.y + 1, 0.8, 16, { sp: 3 }); }); G.sound.play('hit.metal', pair[0]); }
function rain() { wet = !wet; G.flags.weather = wet ? { rain: 0.6, fog: 0.05, wind: 1 } : { rain: 0, fog: 0.02, wind: 1 }; if (wet) G.ui.fade(1, 0.3, () => { G.day += 21; G.ui.fade(0, 0.6); }); }
/** every model in a row, each with a story of its own */
function fill() {
  for (const v of row) V.remove(v); row = MODELS.map((m, i) => { const v = V.spawn(m, ROW.x + i * ROW.step, ROW.y, Math.PI / 2, true); v.seed = 100 + i * 37; v.col = 0; return v; }); const at = (i: number, x: number, y: number, k: number, n = 1) => { const v = row[i], d = V.VEHICLES[v.model]; for (let j = 0; j < n; j++) V.strike(v, v.x - (y * d.W) / 2, v.y + (x * d.L) / 2, k * d.hp * 0.2); v.hp = Math.max(d.hp * 0.25, v.hp - k * n * d.hp * 0.14); };
  at(0, 1, -0.9, 0.95); at(1, 0, 1, 0.8, 2); at(2, 1, 0, 0.9, 2); V.mend(row[2], 'kit'); at(3, -1, 0.7, 0.8, 2); at(4, 1, 0.9, 0.7, 2); at(5, 1, 0, 0.95, 2); at(6, 0.9, -1, 0.9, 2); at(7, 1, 0, 0.8); at(8, 1, 0, 0.6); at(9, 1, 0, 0.6); V.flat(row[5], 0); V.flat(row[8], 0); const old = V.scars(row[3]); if (old) { old.rust = 0.9; old.n++; } V.lifted();
}
export const ground: Module = {
  id: 'crash',
  init(g) {
    G = g; act = null; intro = 0; g.flags.freezeClock = true; g.flags.noFoes = g.flags.noHorde = 1; g.flags.weather ||= { rain: 0, fog: 0.02, wind: 1 };
    g.bus.on('newGame', () => { g.hour = DAY; g.player.a = -2.4; for (const v of [...V.fleet()]) V.remove(v); park(); fill(); V.pieces().length = 0; });
  },
  update(g, dt) {
    G = g; const p = g.player, i = g.input, pad = i.pad && i.down('lb'); if (!pair.length || !V.fleet().includes(pair[0])) { pair = []; for (const v of [...V.fleet()]) if (!g.player.vehicle) V.remove(v); park(); fill(); }
    if (!g.ui.screen) for (const q of LIST) if (i.hit(q.key === 'H' ? 'KeyH' : 'Digit' + q.key) && !(q.key === 'H' && p.vehicle) || pad && i.hit(PADS[q.pad] || q.pad.toLowerCase())) q.go();
    if (intro >= 0 && (intro += dt) > 1.6) { intro = -1; run(18); } // the first crash comes by itself
    p.hp = p.hpMax; for (const k of ['repairkit', 'scrap', 'fuel']) ((q) => { q[k] = Math.max(9, q[k] || 0); })((g as any).items); for (const v of V.fleet()) v.fuel = Math.max(v.fuel, 12);
    if (!act) { const f = next; next = null; f?.(); if (!act) return; } act.t += dt;
    if (act.k === 'run') { for (const v of pair) { const s = V.live(v); if (s.crashT < act.t && v.x > BLOCK - 7 && s.crashT < 5) { V.driven.set(v.uid, { throttle: 0, brake: 0.6, steer: 0, hand: false }); wait = wait || act.t; } } if (wait && act.t > wait + 0.9 || act.t > 5) { act = { k: 'back', t: 0, speed: 0, hit: false }; wait = 0; for (const v of pair) { V.driven.delete(v.uid); if (v !== mine()) V.rails.add(v.uid); } } return; }
    if (act.k === 'back') { for (const [i, v] of pair.entries()) { if (v === mine()) continue; const s = V.live(v), was = v.x; v.x += clamp(rest(v) - v.x, -dt * 3, dt * 3); v.y += clamp(LANES[i] - v.y, -dt, dt); v.a += clamp(angDiff(v.a, 0), -dt, dt); s.u = s.w = s.yaw = 0; s.wheel += v.x - was; } if (act.t > 1.5) { for (const v of pair) V.rails.delete(v.uid); act = null; V.lifted(); } return; }
    if (act.k === 'ram' && !act.hit && act.t > 0.42) { act.hit = true; both((v) => { const d = V.VEHICLES[v.model], n = V.live(v).hpMax * 0.19, y = v.y + d.W / 2; v.hp = Math.max(1, v.hp - n); V.happened(v, [{ t: 'crash', speed: 11, x: v.x, y, dmg: n, nx: 0, ny: -1, lever: 0 }]); }); }
    if (act.k === 'ram' && act.t > 1.1) act = null;
  },
  draw(g) {
    if (!pair.length || g.world.level) return; const P = g.fx.parts, t = act?.k === 'ram' ? act.t : 9, k = t < 0.42 ? (t / 0.42) ** 2 : t < 1.1 ? 1 - (t - 0.42) / 0.68 : 0; P.reset();
    for (const [i, v] of pair.entries()) { const d = V.VEHICLES[v.model], F = yawFrame(rest(v), LANES[i] + 3.6, 0, 0), out = k * (3.6 - d.W / 2 - 0.25); for (const x of [-0.5, 0.5]) P.box(F, x, 0.35, 0.3, 0.16, 0.5, 0.6, '#3a3d47'); P.box(F, 0, 0.35, 0.62, 1.3, 0.55, 0.2, '#d8a62e'); P.box(F, 0, -out / 2, 0.62, 0.22, out + 0.3, 0.16, '#aab3b9'); P.box(F, 0, -out - 0.05, 0.62, 1.1, 0.3, 0.6, '#d8a62e'); for (let q = 0; q < 3; q++) P.box(F, -0.36 + q * 0.36, -out - 0.21, 0.62, 0.16, 0.02, 0.6, '#24252d'); } P.reset();
  },
  hud(c, W, H, g) {
    if (!pair.length) return; const ui = g.ui as any; if (ui.scr) pair.forEach((v, i) => { const [x, y] = ui.scr(v.x, v.y), l = i ? 'Now, with vehicles.life' : 'As it was before', w = width(l) + 12, yy = Math.max(4, Math.round(y - 82)); if (x < -40 || x > W + 40) return; const xx = Math.round(clamp(x - w / 2, 4, W - w - 4)); rect(c, xx, yy, w, 14, 'rgba(14,16,24,.78)'); rect(c, xx, yy, 2, 14, i ? LAMP : '#8b9096'); text(c, l, xx + 7, yy + 1, { c: i ? LAMP : CREAM }); });
    if (!box) { prompt(c, 'crash.H', W - 20 - width('Keys'), H - 22, g.input, 'Keys'); return; } if (g.player.vehicle) return;
    const pad = g.input.pad, w = Math.max(...LIST.map((q) => width(q.label()) + width(keyFor('crash.' + q.key, g.input), 'tiny'))) + 32, h = LIST.length * 13 + (pad ? 27 : 24), x = W - w - 8; let y = H - h - 8; rect(c, x, y, w, h, 'rgba(14,16,24,.74)'); rect(c, x, y, 2, h, LAMP); y += 5; text(c, pad ? 'Hold LB and press' : 'Try it on both cars', x + 8, y - 1, { c: LAMP }); y += 14; for (const q of LIST) { prompt(c, 'crash.' + q.key, x + 8, y, g.input, q.label(), CREAM); y += 13; }
  },
  save: () => ({ which, box, plain: [...plain], pair: pair.map((v) => v.uid) }), load(d) { which = d?.which || 0; box = d?.box ?? true; plain.clear(); for (const u of d?.plain || []) plain.add(u); pair = (d?.pair || []).map((u: string) => V.fleet().find((v) => v.uid === u)).filter(Boolean); if (d) intro = -1; },
};
Object.assign(window as any, { crash: { get pair() { return pair; }, get row() { return row; }, run, park, fill, plain, shoot, blast, mend, pick(m: (typeof MODELS)[number]) { which = MODELS.indexOf(m); park(); }, ram } });
