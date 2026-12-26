// Build a base and have it attacked. A small one stands there already, so there is something to add to.
//   node build.cjs examples/base     makes dist/base.html
import { makeWeapon } from '../../game/data';
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { building } from '../../modules/building/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import type { Game, Module } from '../../src/api';
import { boot } from '../../src/boot';
import { Rng } from '../../src/util';
import { YARD, land } from './map';

const base = building({ free: true }), rng = new Rng(7);
type P = [number, number];
/** builds through the same door as the player, only without looking at the price */
function put(piece: string, stuff: string, a: P, b: P = a, rot = 0) { const at = (p: P): P => [YARD.x + p[0], YARD.y + p[1]]; return base.build(base.plan(piece, stuff, at(a), at(b), rot), true); }
function starter() {
  put('room', 'wood', [-4.5, -4.5], [2.5, 1.5]); put('wall', 'wood', [-0.02, -4.5], [-0.02, -2.6]); put('wall', 'wood', [-0.02, -0.9], [-0.02, 1.5]);
  put('bed', '', [-3.5, -3.2]); put('store', '', [1.2, -4.4]); put('bench', '', [1.6, 1.2], [1.6, 1.2], 2); put('lamp', '', [-1.6, -4.3]); put('lamp', '', [2.6, -1.4]); put('fire', '', [-0.5, 5.5]);
  put('generator', '', [6, -3.5]); put('generator', '', [6, -5.5]); put('battery', '', [6, -1.9]); put('switch', '', [4.3, -1.5]); put('flood', '', [4.5, 4.5]); put('sentry', '', [1, 4]); put('flood', '', [-5, 4.5]); put('barrel', '', [-7, -3]); put('planter', '', [-7.4, -1.2]); put('planter', '', [-7.4, 0.3]); put('alarm', '', [4.4, 2.6]); put('post', '', [-3.5, 3.5]);
  put('fence', 'wood', [-10, 7.02], [-2.6, 7.02]); put('fence', 'wood', [1.6, 7.02], [9, 7.02]); put('spikes', '', [-1.6, 9]); put('spikes', '', [1, 9]); put('shock', '', [-0.5, 7.5]);
  for (const t of base.base.S.things) { if (t.p === 'generator') t.fuel = 24; if (t.p === 'sentry') t.rounds = 60; if (t.p === 'planter') { t.grown = t.y < YARD.y ? 1 : 0.6; base.show(t); } }
}
let wave = 0;
const play: Module = {
  id: 'play',
  init(g) {
    g.flags.noFoes = 1; g.flags.noHorde = 1; if (!g.stage) g.setStage(1); const p = g.player as any;
    if (!g.flags['play.set']) { g.flags['play.set'] = 1; g.hour = 20.6; g.weather.rain = 0; g.weather.fog = 0.08; g.flags.weather = { rain: 0, fog: 0.08 }; g.flags.homeAt = { x: YARD.x - 2.4, y: YARD.y - 3.2, lv: 0 }; for (const [k, n] of [['rounds', 180], ['bandage', 9], ['fuel', 4], ['scrap', 60]] as const) (g as any).items[k] = n; p.weps[0] = makeWeapon(rng as any, { base: 'machete' }); p.weps[1] = makeWeapon(rng as any, { base: 'pistol' }); p.weapon = p.weps[p.slot]; }
    g.ui.goal('Press B to build, N to be attacked');
    if (!g.person('friend')) g.spawnPerson({ pid: 'friend', name: 'Robin', x: YARD.x + 2, y: YARD.y + 8, mode: 'follow', weapon: makeWeapon(rng as any, { base: 'bat' }), look: { skin: '#c98f6b', hair: '#3a2418', hairStyle: 'pony', top: '#a8432f', topKind: 'jacket', legs: '#3d4a63', shoes: '#2b2320', pack: '#5d5a3a' } } as any);
  },
  update(g) {
    if (!g.flags['play.built']) { g.flags['play.built'] = 1; starter(); }
    const i = g.input; if (g.ui.screen && !g.ui.screen.live) return; if (i.hit('KeyN') || i.hit('ls')) { wave++; const n = 6 + wave * 4; base.raid({ n, far: 26 }); g.ui.toast(`${n} of them are coming`, 'skull'); g.sound.play('foe.scream', { x: g.player.x + 9, y: g.player.y, vol: 0.6 }); }
    if (i.hit('KeyT')) { g.hour = g.night > 0.5 ? 11 : 21; g.ui.toast(g.night > 0.5 ? 'Day' : 'Night', 'star'); }
  },
};
boot({ land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-base', mods: [skills, vehicles, base, play, atmosphere, soundModule], prepare: (g: Game) => { g.breaking = {}; }, soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: YARD.x, y: YARD.y + 4, hour: 20.6 } });
Object.assign(window as any, { base, YARD, starter, put });
