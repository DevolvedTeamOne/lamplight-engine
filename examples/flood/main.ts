// A street, a dam, a river and two cellars, with all the taps in your hand.
//   node build.cjs examples/flood     makes dist/flood.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { loose } from '../../modules/loose/index';
import vehicles from '../../modules/vehicles/index';
import { water } from '../../modules/water/index';
import type { Game, Module } from '../../src/api';
import { boot } from '../../src/boot';
import { CELLAR, GAP, JETTY, LAKE, MAIN, RIVER, START, ground, land } from './map';

const lake = water({ depth: (d, x, y) => (x >= LAKE.x && x < LAKE.x + LAKE.w && y >= LAKE.y && y < LAKE.y + LAKE.h ? 0.6 : Math.min(3.4, 0.35 + d * 0.5)), flow: { rivers: [RIVER], ground, pools: [LAKE], rain: 0.004 } }), F = lake.flow!;
let G!: Game;

// ---------- what the buttons do ----------
const on = (id: string) => F.sources.some((s) => s.id === id), broken = () => !G.world.edge(GAP.x, GAP.y, 'n'), pumping = () => F.sources.some((s) => s.id.startsWith('pump'));
/** puts the player somewhere, out of whatever they sit or swim in */
function go(x: number, y: number, lv = 0) { const p = G.player; G.bus.emit('getOut', {}); p.vehicle = null; G.goLevel(lv, x, y); p.vx = p.vy = 0; }
const LOOSE = ['crate', 'barrel', 'keg', 'ball', 'crate', 'chair', 'tyre', 'box', 'brick', 'pallet'];
const taps = {
  main() { if (on('main')) F.stop('main'); else { F.source({ id: 'main', ...MAIN, rate: 2.4, r: 0 }); G.sound.play('blast', { ...MAIN, vol: 0.4 }); G.fx.shake(0.3); } },
  dam() { if (broken()) return; for (let i = 0; i < GAP.n; i++) G.world.setEdge(GAP.x + i, GAP.y, 'n', 0); G.sound.play('blast', GAP); G.sound.play('wood.break', GAP); G.fx.shake(0.9); for (let i = 0; i < 4; i++) G.fx.burst('dust', GAP.x + 1 + i * 3, GAP.y, 1.5, 16, { sp: 5 }); },
  cellar() { if (on('cellar')) F.stop('cellar'); else F.source({ id: 'cellar', ...CELLAR, lv: -1, rate: 1.6, r: 0 }); },
  rain() { atmos.front(atmos.w.k === 'storm' ? 'clear' : 'storm', 150); },
  up() { F.raise(Math.min(1.2, F.high + 0.4), 12); }, down() { F.raise(Math.max(-0.4, F.high - 0.4), 12); },
  pump() { if (pumping()) { F.sources = F.sources.filter((s) => !s.id.startsWith('pump')); return; } F.stop('main'); F.stop('cellar'); for (let i = 0; i < 6; i++) F.source({ id: 'pump' + i, x: START.x - 26 + i * 11, y: START.y - 1, rate: -9, left: 700, r: 2 }); for (const [x, y] of [[CELLAR.x, CELLAR.y], [CELLAR.x + 22, CELLAR.y + 22]]) F.source({ id: 'pump' + x, x, y, lv: -1, rate: -3, left: 200, r: 2 }); },
  again() { F.dry(); F.raise(0, 1); F.pool(0)!.level = LAKE.level; for (let i = 0; i < GAP.n; i++) G.world.setEdge(GAP.x + i, GAP.y, 'n', 13); },
  /** something heavy or light, dropped in front of the player, or into the river beside them */
  things() { const L = (G as any).loose, p = G.player; if (L) for (let i = 0; i < 5; i++) { const a = p.a + (i - 2) * 0.4, r = 2.2 + (i % 2); L.spawn(LOOSE[Math.floor(Math.random() * LOOSE.length)], p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, { z: 2.4 + i * 0.5, a: i, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, vz: 1 }); } },
  night() { G.hour = G.hour > 12 && G.hour < 20 ? 22.5 : 15; },
  street() { go(START.x, START.y); }, river() { go(JETTY.x + 0.5, JETTY.y + 11.8); G.player.a = Math.PI / 2; }, below() { go(CELLAR.x + 0.5, CELLAR.y + 4, -1); }, dike() { go(GAP.x + GAP.n / 2, GAP.y + 9); },
};
/** a row of the menu: what it says, and what it does */
const ROWS: [string, [string | (() => string), keyof typeof taps][]][] = [
  ['Flood it', [[() => (broken() ? 'The dam is open' : 'Blow the dam'), 'dam'], [() => (on('main') ? 'Close the water main' : 'Burst a water main'), 'main'], [() => (on('cellar') ? 'Stop the cellar pipe' : 'Burst a pipe in the cellar'), 'cellar'], ['Storm on or off', 'rain'], ['River up', 'up'], ['River down', 'down']]],
  ['Dry it', [[() => (pumping() ? 'Stop the pumps' : 'Pumps on'), 'pump'], ['Start over', 'again']]],
  ['Go to', [['The street', 'street'], ['The dam', 'dike'], ['The river', 'river'], ['The cellar', 'below']]],
  ['Play', [['Drop things in', 'things'], ['Day or night', 'night']]],
];
const says = (l: string | (() => string)) => (typeof l === 'string' ? l : l());
/** buttons for the mouse; with a controller the same rows are in the pause menu */
function panel() {
  const css = document.createElement('style'); css.textContent = '#taps{position:fixed;right:10px;top:64px;width:172px;padding:8px 10px;background:#12141cd9;border:2px solid #5a6072;color:#e8dfc8;font:13px/1.3 monospace;z-index:9}#taps b{display:block;margin:7px 0 3px;color:#7fd4e8;font-weight:400}#taps button{display:block;width:100%;margin:2px 0;padding:4px 6px;text-align:left;background:#2a2f3f;color:inherit;border:1px solid #454c60;font:inherit;cursor:pointer}#taps button:hover{background:#3b4359}#taps p{margin:8px 0 0;color:#a9a594;font-size:11px}'; document.head.append(css);
  const box = document.createElement('div'), all: (() => void)[] = []; box.id = 'taps'; for (const e of ['mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (x) => x.stopPropagation());
  for (const [name, list] of ROWS) { const b = document.createElement('b'); b.textContent = name; box.append(b); for (const [l, f] of list) { if (f === 'things' && !(G as any).loose) continue; const k = document.createElement('button'); all.push(() => { const t = says(l); if (k.textContent !== t) k.textContent = t; }); k.addEventListener('click', () => { taps[f](); k.blur(); document.getElementById('c')!.focus(); }); box.append(k); } }
  const p = document.createElement('p'); p.textContent = 'H hides this. With a controller it is in the pause menu.'; box.append(p); document.body.append(box); setInterval(() => all.forEach((f) => f()), 300); all.forEach((f) => f());
  addEventListener('keydown', (e) => { if (e.code === 'KeyH' && !e.repeat) box.hidden = !box.hidden; });
}

let shown = false;
const place: Module = {
  id: 'place',
  init(g) {
    G = g; g.flags.noFoes = g.flags.noHorde = true; g.flags.freezeClock = true; g.hour = 15; lake.add('rowboat', JETTY.x - 2.6, JETTY.y + 12.5, { id: 'row', a: Math.PI / 2 }); lake.add('motorboat', JETTY.x + 4, JETTY.y + 14, { id: 'motor', a: Math.PI / 2 });
    g.menuRows.push(() => ROWS.flatMap(([, list]) => list.filter(([, f]) => f !== 'things' || (g as any).loose).map(([l, f]) => [says(l), '', () => { taps[f](); g.ui.close(); }] as [string, string, () => void])));
    if (!g.flags['place.set']) { g.flags['place.set'] = 1; g.spawnAnimal('dog', START.x - 5, START.y); for (let i = 0; i < 4; i++) g.spawnPerson({ pid: 'n' + i, x: START.x - 16 + i * 9, y: START.y + (i % 2 ? 2.5 : -2.5), look: { ...g.player.look, top: ['#8a4a3a', '#3f6a5c', '#6a5a8a', '#b08a3a'][i], hair: ['#2c1d16', '#8a6238', '#c9b089', '#4a3a30'][i] } }); }
  },
  update(g) { g.player.hp = g.player.hpMax; if (!shown) { shown = true; panel(); } },
};
boot({ land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-flood', mods: [skills, vehicles, loose(), place, lake, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: START.x, y: START.y, hour: 15 } });
Object.assign(window as any, { lake, flow: F, taps, atmos, MAP: { CELLAR, GAP, JETTY, LAKE, MAIN, START } });
