// A country made from a number, to walk through, and as many others as you like.
//   node build.cjs examples/worldgen     makes dist/worldgen.html. Try #kind=desert&seed=7&cells=32 behind its address
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { currents, waterLook } from '../../modules/towns/index';
import vehicles from '../../modules/vehicles/index';
import { water } from '../../modules/water/index';
import { townsperson } from '../../game/data';
import type { Game, Module } from '../../src/api';
import { boot } from '../../src/boot';
import { LILIES } from '../../src/flora/ground';
import { T } from '../../src/tex';
import { Rng } from '../../src/util';
import { AT, OLD, STOPS, land, map, plan, type Stop } from './map';
import { ACTIONS, panel, rows, travel } from './panel';

LILIES.share = 0; // the shore is salt water, and lilies are set for a whole map
const lake = water({ look: waterLook(map.doc), flow: { rivers: currents(map.doc) } });
let G: Game, shown = false, folk = '', walkT = 0;
/** where the walk begins: at the lighthouse if there is one, otherwise in the first town */
const first: Stop = AT ? { id: 'at', name: '', x: AT[0], y: AT[1] } : STOPS[0];
const place: Module = {
  id: 'place',
  init(g) { G = g; g.flags.noFoes = g.flags.noHorde = g.flags.safe = true; g.flags.freezeClock = true; g.hour = 16.8; folk = ''; g.menuRows.push(rows); },
  update(g, dt) {
    g.player.hp = g.player.hpMax; if (!shown) { shown = true; if (!(window as any).noPanel) panel(g); travel(g, first, 0); }
    if (!g.ui.screen) { for (const [key, f] of ACTIONS) if (g.input.hit(key)) f(g); if (g.input.pad && g.input.hit('down')) ACTIONS[0][1](g); }
    if ((walkT -= dt) > 0) return; walkT = 0.5; // a handful of people on the square of the town the player is in
    const t = plan.towns.find((t) => Math.hypot(t.x - g.player.x, t.y - g.player.y) < t.r + 40); if (!t || t.id === folk) return; folk = t.id; for (let i = 0; i < 8; i++) g.removePerson('folk' + i);
    const s = STOPS.find((s) => s.id === t.id)!, r = new Rng(plan.recipe.seed * 13 + t.x), SKIN = ['#f0c8a4', '#e8bc94', '#dcae86', '#cf9d74'], HAIR = ['#6b4a2c', '#3a2a20', '#b08a52', '#241c1a']; for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 3 + (i % 3) * 2.6, p = g.world.slide(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.7, 0.4); g.spawnPerson({ pid: 'folk' + i, x: p.x, y: p.y, a: a + Math.PI, look: { ...townsperson(r), skin: SKIN[i % 4], hair: HAIR[(i * 3) % 4] } }); }
  },
};
boot({ land, doc: map.doc, sound, skills: web, vehicles, atmosphere: atmos, saveKey: false, mods: [skills, vehicles, place, lake, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: first.x, y: first.y, hour: 17.2 }, begin: (api: any) => api.newGame() });
/** the name of the ground under a point */ const ground = (x: number, y: number) => { const m = (G.world as any).mat[(G.world as any).idx(Math.floor(x), Math.floor(y))]; return Object.keys(T).find((k) => T[k] === m); };
Object.assign(window as any, { ground, lake, map, plan, STOPS, OLD, go: (id: string) => travel(G, STOPS.find((s) => s.id === id)!), atmos });
