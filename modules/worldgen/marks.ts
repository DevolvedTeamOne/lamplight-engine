// Pieces of ground that stand alone in the country, as Grounds for modules/towns: hand them to layMap or townMap as `grounds`.
import { hash } from '../../src/util';

import { caveOf } from './caves';
import type { Tree } from '../towns/pen';
import type { Ground } from '../towns/types';
import './props';

export const MARKED: Record<string, Ground> = {
  /** two rings of tall stones, some of them fallen */
  stones: { size: [30, 30], kind: 'stones', foes: 0, draw(p, s) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2, d = (x: number, y: number) => Math.hypot(x - cx, y - cy) + p.rnd(x, y, 3) * 1.4; p.shape(s.x, s.y, s.w, s.h, 'grass', (x, y) => d(x, y) < 14.5); p.shape(s.x, s.y, s.w, s.h, 'moss', (x, y) => d(x, y) < 10.5); p.shape(s.x, s.y, s.w, s.h, 'dirt', (x, y) => d(x, y) < 4.2);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.26, r = hash(s.seed, i, 5), x = cx + Math.cos(a) * 9.6, y = cy + Math.sin(a) * 9.6; p.prop(r < 0.16 ? 'menhirdown' : r < 0.5 ? 'menhir' : 'menhir2', x, y, Math.abs(Math.cos(a)) > 0.7 ? 1 : 0, { s: 0.9 + r * 0.25 }); }
    for (const [x, y, t] of [[-3.6, 0, 1], [3.6, 0, 1], [0, -3.8, 0]]) p.prop('trilithon', cx + x, cy + y, t); p.prop('altar', cx, cy + 0.4); p.spot('stones', cx, cy + 2.4, { site: s.id }); } },
  /** a striped tower whose lamp burns all night, and the keeper's hut */
  lighthouse: { size: [28, 26], kind: 'lighthouse', foes: 0, lay(s, build) { build('cottage', s.gate === 'w' ? 15 : 3, s.gate === 'n' ? 13 : 4, 9, 8, s.gate === 'n' ? 'n' : 's', { name: 'The keeper’s cottage', sign: false }); },
    draw(p, s) { const x = s.gate === 'w' ? s.x + 7 : s.x + s.w - 7, y = s.y + (s.gate === 'n' ? s.h - 8 : 8); p.shape(s.x, s.y, s.w, s.h, 'grass', (a, b) => Math.hypot((a - s.x - s.w / 2) / s.w, (b - s.y - s.h / 2) / s.h) < 0.52 + p.rnd(a, b, 2) * 0.05); p.shape(s.x, s.y, s.w, s.h, 'cobble', (a, b) => Math.hypot(a - x, b - y) < 4.6); p.prop('lighthouse', x, y); p.prop('crate', x - 3.4, y + 3.4); p.prop('barrel', x - 2.3, y + 3.8); p.prop('logs', s.x + s.w / 2, s.y + s.h - 5); p.prop('bench', x, y + 5.2, 2); } },
  /** an old abbey: broken walls, columns, trees that grew in */
  ruin: { size: [32, 28], kind: 'ruin', foes: 5, draw(p, s) {
    const x0 = s.x + 6, y0 = s.y + 6, w = s.w - 12, h = s.h - 12, cx = s.x + s.w / 2, cy = s.y + s.h / 2; p.shape(s.x, s.y, s.w, s.h, 'grass', (x, y) => Math.hypot((x - cx) / s.w, (y - cy) / s.h) < 0.5 + p.rnd(x, y, 2) * 0.05); p.shape(x0, y0, w, h, 'cobble', (x, y) => hash(Math.floor(x / 2), Math.floor(y / 2), s.seed) < 0.72); p.shape(x0, y0, w, h, 'moss', (x, y) => hash(Math.floor(x / 2), Math.floor(y / 2), s.seed) >= 0.72);
    for (let i = 0; i < w; i += 2) { if (hash(i, 1, s.seed) < 0.62 && Math.abs(x0 + i - cx) > 2.5) p.prop(hash(i, 2, s.seed) < 0.5 ? 'ruinwall' : 'ruinlow', x0 + i + 1, y0, 0); if (hash(i, 3, s.seed) < 0.5 && Math.abs(x0 + i - cx) > 2.5) p.prop('ruinlow', x0 + i + 1, y0 + h, 0); } for (let j = 2; j < h - 1; j += 2) { if (hash(j, 4, s.seed) < 0.66 && Math.abs(y0 + j - cy) > 2.5) p.prop(hash(j, 5, s.seed) < 0.5 ? 'ruinwall' : 'ruinlow', x0, y0 + j + 1, 1); if (hash(j, 6, s.seed) < 0.55 && Math.abs(y0 + j - cy) > 2.5) p.prop('ruinlow', x0 + w, y0 + j + 1, 1); }
    p.prop('abbeyarch', cx, y0 + 0.1); for (const [i, r] of [[0, 0], [1, 1], [2, 0]]) for (const e of [-1, 1]) p.prop(hash(i, e, s.seed) < 0.55 ? 'column' : 'columnlow', cx + e * 4.2, y0 + 4 + i * 4 + r * 0.1); p.prop('altar', cx, y0 + 3.4); for (let i = 0; i < 6; i++) { const e = i < 3 ? s.x + 2 : s.x + s.w - 2; p.tree((['oak', 'bush', 'birch', 'bush', 'dead', 'bush'] as Tree[])[i], e + p.rnd(i, s.seed) * 1.6, s.y + 4 + (i % 3) * 8, 0.9); } p.spot('ruin', cx, cy + 4, { site: s.id }); } },
  /** a pool in the sand under palms */
  pool: { size: [38, 34], kind: 'oasis', foes: 0, draw(p, s) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2, d = (x: number, y: number) => Math.hypot((x - cx) / (s.w / 2), (y - cy) / (s.h / 2)) + (p.rnd(Math.floor(x / 2), Math.floor(y / 2), 4) - 0.5) * 0.1; p.shape(s.x, s.y, s.w, s.h, 'grass', (x, y) => d(x, y) < 0.86); p.shape(s.x, s.y, s.w, s.h, 'moss', (x, y) => d(x, y) < 0.62); p.shape(s.x, s.y, s.w, s.h, 'water', (x, y) => d(x, y) < 0.46);
    for (let i = 0; i < 22; i++) { const a = i * 2.39996, r = 0.6 + hash(s.seed, i, 7) * 0.32, x = cx + Math.cos(a) * r * s.w * 0.5, y = cy + Math.sin(a) * r * s.h * 0.5; if (Math.abs(x - cx) < 3 || Math.abs(y - cy) < 3) continue; p.tree(i % 3 ? (i % 3 === 1 ? 'palm' : 'bush') : 'reed', x, y, 0.8 + hash(s.seed, i, 8) * 0.4); } p.prop('tent', cx + s.w * 0.36, cy - s.h * 0.3); p.prop('campfire', cx + s.w * 0.36, cy + 2.5); } },
  /** boulders around stairs that lead down */
  cave: { size: [44, 36], kind: 'cave', foes: 0, draw(p, s) { caveOf(p, s); } },
};
