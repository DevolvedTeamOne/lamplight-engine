// A yard full of things to shove, carry, throw, stack and blow up, and houses that break. Nothing hunts you here.
//   node build.cjs examples/smash     makes dist/smash.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { loose } from '../../modules/loose/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { YARD, land } from './map';

const things = loose();
/** what the yard is set up with: towers to knock over, bottles in a row, drums that go up. R sets it up again */
const yard: Module = {
  id: 'yard',
  init(g) { g.flags.noFoes = 1; g.flags.noHorde = 1; g.flags.freezeClock = true; g.hour = 14; g.weather.rain = g.weather.fog = g.weather.wet = 0; g.flags.weather = { rain: 0, fog: 0 }; if (!g.flags['yard.set']) { g.flags['yard.set'] = 1; fill(); } g.ui.goal('Smash things. R puts the yard back, T brings foes'); },
  update(g) {
    if (g.input.hit('KeyR') || g.input.hit('ls')) { for (const t of [...things.things.values()]) things.remove(t); g.foes = []; (g.fx as any).fires = []; fill(); g.ui.toast('Everything is back'); }
    if (g.input.hit('KeyT') || g.input.hit('rs')) for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, f: any = g.spawnFoe(YARD.x - 8 + Math.cos(a) * 3, YARD.y + 15 + Math.sin(a), { keep: true, affix: [] } as any); f.aware = 0; }
    g.player.hp = g.player.hpMax;
  },
};
function fill() {
  const { x, y } = YARD, put = (k: string, dx: number, dy: number, z = 0, a = 0) => things.spawn(k, x + dx, y + dy, { z, a, lv: 0 });
  // a pyramid of crates and a tower
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) put('crate', 5, -3 + i * 0.96 + r * 0.48, r * 0.885);
  for (let i = 0; i < 4; i++) put('crate', 8.4, 3 + (i % 2) * 0.05, i * 0.885, i * 0.04);
  // bottles, cans and vases on two benches
  for (let i = 0; i < 8; i++) put(['bottle', 'can', 'vase'][i % 3], -4.7 + i * 0.27, -5.02, 0.47);
  for (let i = 0; i < 6; i++) put('bottle', -0.6 + i * 0.24, -5.02, 0.47);
  // drums
  for (const [dx, dy] of [[0, 7], [0.7, 7.1], [0.3, 7.7], [10.5, -1.5]]) put('redbarrel', dx, dy); put('redbarrel', 0.35, 7.25, 0.9);
  for (let i = 0; i < 4; i++) put('keg', -7 + i * 0.5, 2, 0); for (let i = 0; i < 3; i++) put('keg', -6.75 + i * 0.5, 2, 0.61); put('spool', -8, 5);
  // shelves to pull over, a desk and a table for cover, and a leaning tower of boxes
  for (let i = 0; i < 3; i++) put('bookshelf', -10.5, -6 + i * 1.15, 0, Math.PI / 2 * 3); for (let i = 0; i < 2; i++) put('shelf', -11.9, -1.4 + i * 2, 0, Math.PI / 2 * 3); put('desk', -8.4, -3.2, 0, 1.57); put('table', -8.2, -0.8, 0, 1.5); put('pallet', -9.8, 8);
  // odds and ends
  const odd = ['bin', 'cone', 'cone', 'tyre', 'tyre', 'tyre', 'box', 'box', 'box', 'pot', 'pot', 'ball', 'ball', 'brick', 'brick', 'brick', 'chair', 'chair', 'stool', 'barrel', 'bottle', 'bottle', 'bottle', 'tv', 'radio'];
  odd.forEach((k, i) => put(k, -6 + (i % 7) * 1.15, 4 + Math.floor(i / 7) * 1.05 - (i > 13 ? 8.2 : 0), 0, i * 0.7)); for (let i = 0; i < 5; i++) put('tyre', 3, 5, i * 0.225); for (let i = 0; i < 3; i++) put('box', 1.6, 2.6, i * 0.41, i * 0.2);
}
boot({ land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-smash', mods: [skills, things, vehicles, yard, atmosphere, soundModule], prepare: (g) => { g.breaking = {}; }, soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: YARD.x, y: YARD.y, hour: 14 } });
Object.assign(window as any, { things, YARD, fill });
