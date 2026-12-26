// What the playground adds to the engine: charges to throw and to plant, foes on call, weather and night by a key, and a street that builds itself up again.
import type { Game as Api, Module } from '../../src/api';
import type { Game } from '../../src/game';
import { atmos } from '../../modules/atmosphere/index';
import { makeWeapon } from '../../game/data';
import { textRuns } from '../../src/mesh';
import { KEYS, CREAM, INK, LAMP, keyFor, paper, prompt, rect, text, width, wrap } from '../../src/pix';
import { R, clamp, hyp, yawFrame } from '../../src/util';
import { BOARDS, CARS, SITE, land } from './map';

const DAY = 13, NIGHT = 22.5, DRY = { rain: 0, fog: 0.02, wind: 1 }, WET = { rain: 0.8, fog: 0.12, wind: 2 };
/** a big charge where it was put down, and the seconds until it goes up once it was set off */
interface Charge { x: number; y: number; lv: number; t: number | null }
let G: Game, planted: Charge[] = [], box = true, /** the box makes room by itself after a while */ boxT = 0, /** panes a thrown charge goes through: which throw, which pane, and when */ panes: { shot: any; p: any; k: number }[] = [], busy = false;

/** the list on the screen. On a controller each one is a button pressed while LB is held, on the keyboard it is a number */
const KEYLIST: { pad: string; key: string; label: (g: Game) => string; go: (g: Game) => void }[] = [
  { pad: 'A', key: '1', label: () => 'Throw a charge', go: toss },
  { pad: 'B', key: '2', label: () => 'Put down a big charge', go: plant },
  { pad: 'X', key: '3', label: () => (planted.length ? `Set off ${planted.length}` : 'Set it off'), go: setOff },
  { pad: 'Y', key: '4', label: () => 'Send foes', go: send },
  { pad: '↑', key: '5', label: (g) => (g.flags.weather?.rain ? 'Stop the rain' : 'Make it rain'), go: (g) => { g.flags.weather = { ...(g.flags.weather?.rain ? DRY : WET) }; } },
  { pad: '←', key: '6', label: (g) => (g.night > 0.5 ? 'Make it day' : 'Make it night'), go: (g) => { const dark = g.night > 0.5; g.ui.fade(1, 0.25, () => { g.hour = dark ? DAY : NIGHT; g.player.flash = !dark; g.ui.fade(0, 0.5); }); } },
  { pad: '→', key: '7', label: () => 'Build it all up again', go: again },
  { pad: '↓', key: '8', label: () => 'Hide this box', go: () => { box = !box; boxT = 1e9; } },
];
const PADS: Record<string, string> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };
KEYLIST.forEach((q) => { KEYS['wreck.' + q.key] = [q.pad, q.key]; });

/** The engine throws and burns the fuse: `thrown` with what: 'bomb' turns into one of `fuses` where it lands. lvl makes it stronger. */
function toss(g: Game) {
  const p = g.player; if (p.vehicle || p.down || p.throwT > 0) return;
  const d = clamp(hyp(g.aimX - p.x, g.aimY - p.y), 2.5, 12), a = Math.atan2(g.aimY - p.y, g.aimX - p.x), reach = g.world.cast(p.x, p.y, Math.cos(a), Math.sin(a), d) - 0.25, x1 = p.x + Math.cos(a) * reach, y1 = p.y + Math.sin(a) * reach;
  p.throwT = 0.6; p.a = a; p.anim = { k: 'throw', t: 0, d: 0.35 }; g.sound.play('swing.light');
  const shot = { x0: p.x, y0: p.y, x1, y1, t: 0, d: 0.3 + reach * 0.05, what: 'bomb', lvl: 16 }; g.thrown.push(shot);
  for (const q of g.wreck.across(p.x, p.y, x1, y1)) if (g.world.edge(q.x, q.y, q.d) === 2) { const m = g.wreck.middle(q); panes.push({ shot, p: q, k: hyp(m.x - p.x, m.y - p.y) / reach }); }
}
function plant(g: Game) {
  const p = g.player; if (p.vehicle || p.down) return; if (planted.length > 7) { g.ui.toast('Eight charges are out already. Set them off first'); return; }
  const a = p.a, at = g.world.slide(p.x + Math.cos(a) * 0.6, p.y + Math.sin(a) * 0.6, 0.2); planted.push({ x: at.x, y: at.y, lv: g.world.level, t: null }); g.sound.play('hit.metal', { ...at, vol: 0.5 }); if (planted.length === 1) g.ui.toast('Step back, then set it off');
}
function setOff(g: Game) { const L = planted.filter((c) => c.t === null); if (!L.length) { g.ui.toast('Put down a big charge first'); return; } g.sound.play('ui.ok'); L.sort((a, b) => a.x - b.x).forEach((c, i) => { c.t = 0.35 + i * 0.22; }); }
/** a handful from both ends of the street. They know where the player is and take any way in that is open */
function send(g: Game) {
  const p = g.player; if (g.foes.filter((d) => !d.dead).length > 40) { g.ui.toast('There are plenty on the street already'); return; }
  for (let i = 0; i < 7; i++) { const side = i % 2 ? 1 : -1, x = clamp(p.x + side * R.r(17, 22), SITE[0] + 8, SITE[2] - 8), at = g.world.slide(x, land.start.y + R.r(-2.5, 2.5), 0.4); g.spawnFoe(at.x, at.y, { lv: 0, lvl: 1, rank: i === 6 ? 'marked' : 'common', tag: 'called', st: 'chase', aware: 1 } as any); }
  g.noise(p.x, p.y, 45, 'call'); g.ui.toast('Here they come', 'skull');
}
/** Everything the street has lost comes back: walls, props, cars, clean ground. The game writes itself down, forgets what was changed on the map, and reads the rest back in. */
function again(g: Game) {
  if (busy) return; busy = true; g.ui.fade(1, 0.25, () => {
    if (g.player.vehicle) (g.veh as any).leave(); const p = g.player, d: any = g.serialize(), out = !g.world.level && !g.world.indoor(p.x, p.y);
    const kept = Object.fromEntries(['t', 'day', 'hour', 'stage', 'flags', 'weather', 'power', 'items', 'stash', 'kills', 'settings', 'p'].map((k) => [k, d[k]])); // the edits, scars and gone props are left out, and so is whatever else a map can lose
    planted = []; panes = []; g.foes = []; g.bodies = []; g.drops = []; g.thrown = []; g.fuses = []; g.fx.fires = []; g.fx.clouds = []; g.fx.decals = []; g.floors.clear();
    g.restore({ ...kept, looted: [], slain: {}, edits: {}, marks: {}, mods: {}, p: { ...d.p, lv: 0, hp: p.hpMax, ...(out ? {} : land.start) } }); g.goLevel(0); atmos.init(g);
    g.world.cells.clear(); g.world.focus(p.x, p.y, true); if (g.world.blocked(p.x, p.y, 0.3)) { p.x = land.start.x; p.y = land.start.y; } park(g); while (g.world.queue.length) g.world.pump(4);
    busy = false; g.ui.fade(0, 0.5); g.ui.toast('As good as new', 'house'); g.saveSoon();
  });
}
function park(g: Game) { const V = g.veh as any; for (const v of [...V.fleet()]) V.remove(v); for (const [m, x, y, a] of CARS) V.spawn(m, x, y, a, true); }

export const playground: Module = {
  id: 'wreck',
  init(api: Api) {
    const g = (G = api as unknown as Game), p = g.player; planted = []; panes = []; busy = false; g.flags.freezeClock = true; g.flags.weather ||= { ...DRY };
    // nobody goes down here: blows hurt, and the last bit of health stays
    p.guard = (dmg: number) => p.hp - dmg * 1.3 < 12;
    g.bus.on('newGame', () => { g.hour = DAY; p.weps = [makeWeapon(R, { base: 'sledge', pre: 'weighted' }), makeWeapon(R, { base: 'shotgun', pre: 'weighted' })]; p.bag = []; p.a = -2.2; g.weaponDirty(); park(g); });
  },
  update(_g, dt) {
    if (box && (boxT += dt) > 40 && boxT < 1e8) { box = false; boxT = 1e9; }
    const g = G, p = g.player, i = g.input, pad = i.pad && i.down('lb') && !p.vehicle;
    if (!g.ui.screen) for (const q of KEYLIST) if (i.hit('Digit' + q.key) || pad && i.hit(PADS[q.pad] || q.pad.toLowerCase())) q.go(g);
    g.items = { shells: 99 }; p.stam = p.stamMax; if (g.t - p.hurtT > 3) p.hp = Math.min(p.hpMax, p.hp + dt * 12);
    for (const v of (g.veh as any).fleet()) { const s = (g.veh as any).live(v); v.fuel = s.tankMax ?? v.fuel; if (!v.wrecked) v.hp = Math.max(v.hp, s.hpMax * 0.3); } // the cars never run dry and never quite die
    if (g.frame % 20 === 0) for (const d of g.foes) if (d.tag === 'called' && !d.blind) { d.st = 'chase'; d.aware = 1; d.lastT = g.t; d.lastX = p.x; d.lastY = p.y; } // whoever was called does not lose interest
    panes = panes.filter((q) => { if (q.shot.t < q.shot.d * q.k && g.thrown.includes(q.shot)) return true; g.wreck.hit(q.p, 20, 'thrown', p.a); return false; });
    for (const c of [...planted]) if (c.t !== null && (c.t -= dt) <= 0) { planted.splice(planted.indexOf(c), 1); g.floors.on(c.lv, () => g.blast(c.x, c.y, 5.5, 300)); }
  },
  draw(api) { // also behind the title, before init()
    const g = api as unknown as Game, P = g.fx.parts; if (g.world.level >= 0) for (const b of BOARDS) if (hyp(b.x - g.cam.x, b.y - g.cam.y) < 34) board(P, b, g.world.level * -3);
    for (const c of planted) { if (c.lv !== g.world.level) continue; const F = yawFrame(c.x, c.y, 0, 0.5), on = Math.sin(g.t * (c.t === null ? 5 : 40)) > 0; P.reset(); P.indoor = g.world.indoor(c.x, c.y) ? 1 : 0; P.box(F, 0, 0, 0.14, 0.52, 0.34, 0.28, '#c23240'); P.box(F, 0, 0, 0.15, 0.1, 0.36, 0.3, '#2c3038'); P.box(F, 0.16, 0, 0.31, 0.12, 0.16, 0.08, '#2c3038'); P.box(F, 0.16, 0, 0.37, 0.06, 0.06, 0.06, on ? '#ff5a3a' : '#5a1c18', on ? 1 : 0); P.reset(); if (on) g.fx.light({ x: c.x, y: c.y, z: 0.6, r: 2.5, c: [1, 0.25, 0.12], i: 0.9 }); }
  },
  hud(c, W, H) {
    const g = G; if (g.player.down) return; const b = g.world.level || g.player.vehicle ? null : BOARDS.filter((q) => hyp(q.x - g.player.x, q.y - g.player.y) < 4.5).sort((m, n) => hyp(m.x - g.player.x, m.y - g.player.y) - hyp(n.x - g.player.x, n.y - g.player.y))[0];
    if (b) { const L = wrap(b.tip, 210), w = Math.max(...L.map((l) => width(l))) + 16, mid = Math.round(W / 2) - (box ? 36 : 0), x = mid - (w >> 1), h = L.length * 13 + 9, y = H - 18 - h; paper(c, x, y, w, h, { seed: 4 }); L.forEach((l, n) => text(c, l, mid, y + 4 + n * 13, { c: INK, align: 'center' })); }
    if (!box) { prompt(c, 'wreck.8', W - 20 - width('Keys'), H - 22, g.input, 'Keys'); return; }
    const pad = g.input.pad, top: [string, string][] = [['attack', 'Hit, hold for a heavy blow'], ['swap', 'Hammer or shotgun']], rows = [...top, ...KEYLIST.map((q) => ['wreck.' + q.key, q.label(g)] as [string, string])], w = Math.max(...rows.map(([k, l]) => width(l) + width(keyFor(k, g.input), 'tiny'))) + 30, h = rows.length * 13 + (pad ? 27 : 14), x = W - w - 8; let y = H - h - 10; // down here, because the houses are at the top
    rect(c, x, y, w, h, 'rgba(14,16,24,.74)'); rect(c, x, y, 2, h, LAMP); y += 5;
    rows.forEach(([k, l], n) => { if (n === 2) { rect(c, x + 8, y + 1, w - 14, 1, 'rgba(240,243,246,.2)'); y += 4; if (pad) { text(c, 'Hold LB and press', x + 8, y - 1, { c: LAMP }); y += 13; } } prompt(c, k, x + 8, y + 1, g.input, l, CREAM); y += 13; });
  },
  save: () => ({ planted, box }), load(d) { planted = d?.planted || []; box = d?.box ?? true; },
};
const runs = new Map<string, ReturnType<typeof textRuns>>();
/** a board on two posts, with its word in the letters the engine uses for shop signs */
function board(P: Game['fx']['parts'], b: (typeof BOARDS)[number], z: number) {
  let t = runs.get(b.word); if (!t) runs.set(b.word, (t = textRuns(b.word))); const px = 0.075, w = t.w * px + 0.4, F = yawFrame(b.x, b.y, z, 0); P.reset();
  for (const s of [-1, 1]) P.box(F, s * (w / 2 - 0.18), -0.06, 0.8, 0.09, 0.09, 1.6, '#5d412c'); P.box(F, 0, 0, 1.55, w, 0.07, 0.86, '#f0a83c'); P.box(F, 0, 0.02, 1.55, w - 0.1, 0.07, 0.76, '#1b212b');
  for (const [a, e, r] of t.runs) P.box(F, ((a + e) / 2 - t.w / 2) * px, 0.06, 1.55 + (4.5 - r) * px, (e - a) * px, 0.02, px, '#f0f3f6', 0.25); P.reset();
}
