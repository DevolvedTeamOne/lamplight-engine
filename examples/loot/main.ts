// A room to try loot in: chests that fill up again, a workbench, and a bell that brings foes to test it all on.
//   npm run build -- examples/loot     makes dist/loot.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { items } from '../../modules/items/index';
import { reveal } from '../../modules/items/reveal';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { addLang } from '../../src/lang';
import languages from '../../src/lang/all';
import words from '../../game/lang/all';
import { ident } from '../../src/util';
import { goods as things } from './goods';
import { BELL, land } from './map';

const goods = items(things);
let wave = 0;
/** the bell, and what everybody starts with */
const room: Module = {
  id: 'room',
  init(g) {
    g.hour = 20.6; g.ui.goal('Open the chests, then ring the bell'); if (g.flags.room) return; g.flags.room = true;
    Object.assign((g as any).items, { scrap: 400, cloth: 40, rounds: 160, shells: 40, bolts: 30, bandage: 8 }); for (const base of ['cap', 'vest', 'boots']) { const q = goods.goods.roll((window as any).rng, { base, rarity: 'steel' }); goods.goods.take(q); goods.goods.wear(q); } goods.changed();
  },
  interact(g) { return Math.hypot(g.player.x - BELL.x, g.player.y - BELL.y) < 1.8 ? [{ x: BELL.x, y: BELL.y, r: 1.8, label: g.foes.some((d) => !d.dead) ? 'Ring for more' : 'Ring for foes', go: () => ring(g) }] : []; },
  draw(g) { const P = g.fx.parts, F = ident(); F[9] = BELL.x; F[10] = BELL.y; F[11] = 0; const swing = Math.sin(g.t * 14) * Math.max(0, 1 - (g.t - rang)) * 0.12; P.box(F, -0.34, 0, 0.9, 0.12, 0.12, 1.8, '#5a4636'); P.box(F, 0.34, 0, 0.9, 0.12, 0.12, 1.8, '#5a4636'); P.box(F, 0, 0, 1.82, 0.9, 0.16, 0.12, '#6f5644'); P.cone(F, swing, 0, 1.45, 0.46, 0.5, '#d8a840', 0.1); P.cyl(F, swing, 0, 1.24, 0.5, 0.08, '#b8862c', 0.1); P.ball(F, swing * 1.6, 0, 1.16, 0.12, 0.12, 0.12, '#5a4636'); },
};
let rang = -9;
function ring(g: any) {
  rang = g.t; wave++; g.sound.play('rarity.bronze', BELL); g.heal(200); if (!g.stage) g.setStage(1); const kinds = ['burning', 'frozen', 'quick', 'shielded', 'toxic', 'heavy'];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, x = BELL.x - 11 + Math.cos(a) * 9, y = BELL.y + 11 + Math.sin(a) * 5; g.spawnFoe(x, y, { rank: i === 0 ? (wave % 3 === 0 ? 'named' : 'grim') : i < 3 ? 'marked' : 'common', affix: i < 3 ? [kinds[(wave + i) % kinds.length]] : [], keep: true }); }
}
addLang(...languages, ...words);
boot({
  land, sound, skills: web, atmosphere: atmos, mods: [skills, goods, room, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  prepare: () => { wave = 0; rang = -9; }, backdrop: { x: land.start.x, y: land.start.y + 1, hour: 20.6 },
});
Object.assign(window as any, { goods, BELL, reveal });
