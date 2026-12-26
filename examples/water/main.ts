// Every kind of water in one place, with a slider for the time of day and a switch between the old and the new look:
//   node build.cjs examples/water     makes dist/water.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { water } from '../../modules/water/index';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { StillWater, spread } from '../../src/water/field';
import { kindOf } from '../../src/water/looks';
import { T } from '../../src/tex';
import { PLACES, flowAt, land, seaward, waterAt } from './map';
import { panel } from './panel';

const lake = water();
const field = new StillWater(); let seen = 0;
/** water over a street and in a cellar: what modules/flood would do, here simply said */
const flood: Module = {
  id: 'waters',
  init(g: any) { g.waterLook = (x: number, y: number) => { const k = waterAt(x, y); return k === 'canal' ? 'river' : k || undefined; }; g.waterFlow = flowAt; g.waterDepth = (x: number, y: number) => { const d = g.world.shore(x, y), k = waterAt(x, y); return k === 'pool' ? 1.5 : k === 'swamp' ? Math.min(0.9, 0.2 + d * 0.2) : k === 'canal' ? 2.4 : k === 'river' ? Math.min(1.5, 0.2 + d * 0.3) : k === 'sea' ? Math.min(4, 0.1 + Math.max(0, seaward(x, y)) * 0.2) : k === 'toxic' ? Math.min(1.6, 0.3 + d * 0.3) : Math.min(4, 0.25 + d * 0.32); }; seen = 0; },
  update(g: any) {
    const w = g.world; field.update(w, g.waterLook, w.level ? undefined : g.waterDepth, g.waterFlow); if (field.version !== seen) {
      const { n, field: F, tint: K } = field, S = PLACES.street, cx = Math.floor(S.x / 64) * 64, cy = Math.floor(S.y / 64) * 64;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = field.x0 + i, Y = field.y0 + j, k = w.idx(X, Y), o = (j * n + i) * 4; if (k < 0) continue; let d = 0, kind = 'flood';
        if (w.level < 0) { if (w.mat[k] !== 255) { d = 0.34; kind = 'cellar'; } } else if (!w.level && X >= cx && X < cx + 64 && Y >= cy + 20 && Y < cy + 48 && !(w.fl[k] & 1)) { d = 0.34 - Math.max(0, cy + 27 - Y) * 0.05 - Math.max(0, Y - cy - 37) * 0.04 - Math.max(0, 8 - Math.min(X - cx, cx + 63 - X)) * 0.05; if (w.mat[k] === T.water) d = 0; }
        if (d > 0.02) { F[o] = d; F[o + 1] = d; F[o + 2] = kind === 'flood' ? 0.35 : 0; F[o + 3] = 0; K[o] = kind === 'flood' ? 60 : 10; K[o + 1] = kindOf(kind); } }
      spread(field); field.version = ++seen; }
    g.waters = field;
  },
};
boot({
  land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: false,
  mods: [skills, vehicles, flood, lake, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running',
  prepare: (g: any) => { g.flags.noFoes = g.flags.safe = true; }, backdrop: { x: PLACES.lake.x, y: PLACES.lake.y, hour: 17.6 }, begin: (api: any) => { api.newGame(); if (!(window as any).noPanel) panel(); },
});
Object.assign(window as any, { lake, PLACES, atmos, waterAt });
