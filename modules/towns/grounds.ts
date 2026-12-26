// Pieces of ground that are drawn as a whole. s.x, s.y is the north-west corner, s.w and s.h the real size, which can be a little more or less than asked for.
// s.gate is the side people come in by. A game adds its own with `grounds` in the map's spec.
import { Edge } from '../../src/api';
import { hash } from '../../src/util';
import type { Tree } from './pen';
import type { Sheet } from './sheet';
import type { Ground, Side, Site } from './types';

const many = (s: Site, n: number, f: (x: number, y: number, r: number, i: number) => void, pad = 2) => { for (let i = 0; i < n; i++) f(s.x + pad + hash(s.seed, i, 1) * (s.w - pad * 2), s.y + pad + hash(s.seed, i, 2) * (s.h - pad * 2), hash(s.seed, i, 3), i); };
/** a fence with an opening of three tiles in the middle of the gate side, and optionally a way out at the back */
export function fence(p: Sheet, s: Site, code: number, gate = Edge.Gate as number, back = false) {
  p.ring(s.x, s.y, s.w, s.h, code); const mx = s.x + (s.w >> 1), my = s.y + (s.h >> 1);
  const open = (side: Side, n: number) => { for (let i = -(n >> 1); i < n - (n >> 1); i++) { if (side === 's') p.edge(mx + i, s.y + s.h, 'n', gate); else if (side === 'n') p.edge(mx + i, s.y, 'n', gate); else if (side === 'w') p.edge(s.x, my + i, 'w', gate); else p.edge(s.x + s.w, my + i, 'w', gate); } };
  open(s.gate, 3); if (back) open(({ n: 's', s: 'n', e: 'w', w: 'e' } as const)[s.gate], 1);
}
const lamps = (p: Sheet, s: Site, k = 'streetlamp', pad = 3) => { for (const [x, y, r] of [[s.x + pad, s.y + pad, 0], [s.x + s.w - pad, s.y + pad, 0], [s.x + pad, s.y + s.h - pad, 2], [s.x + s.w - pad, s.y + s.h - pad, 2]]) p.prop(k, x, y, r); };

export const GROUNDS: Record<string, Ground> = {
  /** paved, with a fountain or a statue in the middle */
  square: { size: [40, 34], kind: 'square', draw(p, s) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2; p.floor(s.x, s.y, s.w, s.h, 'cobble'); p.shape(s.x, s.y, s.w, s.h, 'labtile', (x, y) => { const d = Math.hypot(x - cx, y - cy); return (d > 6.5 && d < 8.5) || Math.min(x - s.x, y - s.y, s.x + s.w - x, s.y + s.h - y) < 1; });
    p.prop(s.seed % 3 ? 'fountain' : 'statue', cx, cy); for (const [dx, dy, r] of [[0, -5.5, 0], [0, 5.5, 2], [-5.5, 0, 3], [5.5, 0, 1]]) p.prop('bench', cx + dx, cy + dy, r); lamps(p, s, 'streetlamp', 4);
    for (let i = 0; i < 4; i++) { const x = i & 1 ? s.x + s.w - 7 : s.x + 7, y = i & 2 ? s.y + s.h - 6 : s.y + 6; p.floor(x - 2, y - 2, 4, 4, 'grass'); p.tree('oak', x, y, 0.9); } p.prop('planter', cx - 11, s.y + 2.2); p.prop('planter', cx + 11, s.y + 2.2); p.prop('newsrack', s.x + 4.4, cy); } },
  /** stalls in rows around a well */
  marketplace: { size: [36, 30], kind: 'market', draw(p, s) {
    p.floor(s.x, s.y, s.w, s.h, 'cobble'); const cx = s.x + s.w / 2, cy = s.y + s.h / 2; p.prop('well', cx, cy);
    for (let y = s.y + 4, j = 0; y < s.y + s.h - 3; y += 6, j++) for (let x = s.x + 4, i = 0; x < s.x + s.w - 3; x += 4.6, i++) { if (Math.abs(x - cx) < 4 && Math.abs(y - cy) < 4) continue; const r = hash(s.seed + i, j, 4); if (r < 0.62) p.prop(['stall', 'stall2', 'stall3'][Math.floor(r * 100) % 3], x, y); else if (r < 0.72) p.prop('cart', x, y, 1); else if (r < 0.8) { p.prop('crate', x, y); p.prop('barrel', x + 1.1, y + 0.2); } }
    lamps(p, s, 'lantern', 2); } },
  /** lawn, paths, trees and a pond */
  park: { size: [60, 48], kind: 'park', draw(p, s) {
    p.floor(s.x, s.y, s.w, s.h, 'grass'); const cx = s.x + s.w / 2, cy = s.y + s.h / 2, px = s.x + s.w * 0.24, py = s.y + s.h * 0.7, pond = (x: number, y: number) => Math.hypot((x - px) / (s.w * 0.15), (y - py) / (s.h * 0.17)) + 0.12 * Math.sin(Math.atan2(y - py, x - px) * 3), path = (x: number, y: number) => Math.abs(x - cx) < 1.5 || Math.abs(y - cy) < 1.5 || (Math.hypot(x - cx, y - cy) > 6 && Math.hypot(x - cx, y - cy) < 8.5) || Math.hypot(x - cx, y - cy) < 2;
    p.shape(s.x, s.y, s.w, s.h, 'gravel', path); p.shape(s.x, s.y, s.w, s.h, 'dirt', (x, y) => pond(x, y) < 1.2 && !path(x, y)); p.shape(s.x, s.y, s.w, s.h, 'water', (x, y) => pond(x, y) < 1 && !path(x, y));
    many(s, Math.round(s.w * s.h / 70), (x, y, r) => { if (pond(x, y) < 1.4 || path(x, y) || path(x + 1, y) || path(x - 1, y) || path(x, y + 1) || path(x, y - 1)) return; p.tree((['oak', 'birch', 'bush', 'maple', 'bush', 'cherry', 'berry', 'willow', 'scots', 'bush'] as Tree[])[Math.floor(r * 10)], x, y, 0.85 + r * 0.4); });
    for (const [x, y, r] of [[cx - 4, cy - 2.6, 0], [cx + 4, cy + 2.6, 2], [s.x + s.w * 0.75, cy - 2.4, 0], [cx + 2.4, s.y + s.h * 0.2, 1]]) p.prop('bench', x, y, r); p.prop('streetlamp', cx - 2.2, cy - 9, 3); p.prop('streetlamp', cx + 2.2, cy + 9, 1); p.prop('streetlamp', s.x + s.w * 0.2, cy - 2.2, 0); p.prop('streetlamp', s.x + s.w * 0.8, cy + 2.2, 2); } },
  /** a fenced depot with a hall, a gate and a way out at the back: somewhere to guard, rob or take over */
  yard: { size: [46, 40], kind: 'yard', foes: 0, lay(s, build) { const away = s.gate === 'n' ? s.h - 13 : 3; build('warehouse', 4, away, Math.min(24, s.w - 18), 10, s.gate === 'n' ? 'n' : 's', { name: s.name, sign: false }); },
    draw(p, s) {
      p.floor(s.x, s.y, s.w, s.h, 'gravel'); fence(p, s, Edge.Chain, Edge.Gate, true); const f = s.gate === 'n' ? -1 : 1, cy = s.y + s.h / 2, y = (d: number) => cy + f * d; lamps(p, s, 'floodlight', 2);
      p.prop('alarmbell', s.x + s.w - 12, y(1)); p.prop('genset', s.x + s.w - 6, y(-10)); p.prop('firebarrel', s.x + s.w - 14, y(8)); p.prop('tent', s.x + s.w - 7, y(6)); p.prop('sandbags', s.x + 9, y(12)); p.prop('spool', s.x + 5, y(7)); many(s, 9, (x, _y, r, i) => { if (Math.abs(x - s.x - s.w / 2) > 4) p.prop(['crate', 'barrel', 'pallet', 'milcrate'][i % 4], Math.min(x, s.x + s.w - 18), y(3 + r * 11)); }, 4); p.spot('yard', s.x + s.w / 2, y(4), { site: s.id }); } },
  /** rows of stones under old trees */
  graves: { size: [34, 30], kind: 'graves', draw(p, s) {
    p.floor(s.x, s.y, s.w, s.h, 'grass'); fence(p, s, Edge.Rail, Edge.None); const cx = s.x + (s.w >> 1) + 0.5; p.floor(cx - 1.5, s.y + 1, 3, s.h - 2, 'gravel'); if (s.gate === 'e' || s.gate === 'w') p.floor(s.gate === 'w' ? s.x : cx, s.y + (s.h >> 1) - 1, s.w / 2, 3, 'gravel');
    for (let y = s.y + 4; y < s.y + s.h - 3; y += 3.4) for (let x = s.x + 3; x < s.x + s.w - 2; x += 2.3) if (Math.abs(x - cx) > 2.4 && Math.abs(y - s.y - s.h / 2) > 1.6 && p.rnd(x, y) < 0.75) p.prop('grave', x, y); many(s, 7, (x, y, r) => { if (Math.abs(x - cx) > 3) p.tree(r < 0.5 ? 'dead' : 'oak', x, y, 1.1); }); } },
  parking: { size: [40, 30], kind: 'parking', draw(p, s) {
    p.floor(s.x, s.y, s.w, s.h, 'asphalt'); for (let y = s.y + 3; y + 6 < s.y + s.h; y += 12) for (let x = s.x + 3, i = 0; x < s.x + s.w - 4; x += 3, i++) { p.paint(x, y, 0.12, 5, '#c8ccd4'); const r = p.rnd(x, y, 1); if (r < 0.5) p.prop(['parked', 'parked2', 'parked3', 'parked4', 'parked5'][Math.floor(r * 10)], x + 1.5, y + 2.5); } lamps(p, s); } },
  /** tents around a fire */
  camp: { size: [34, 30], kind: 'camp', foes: 0, draw(p, s) {
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2; p.shape(s.x, s.y, s.w, s.h, 'dirt', (x, y) => Math.hypot((x - cx) / s.w, (y - cy) / s.h) < 0.44 + 0.06 * Math.sin(Math.atan2(y - cy, x - cx) * 5 + s.seed)); p.prop('campfire', cx, cy); for (const [dx, dy, r] of [[0, -2.4, 0], [-2.4, 0, 3], [2.4, 0, 1]]) p.prop(r ? 'logs' : 'bench', cx + dx * 1.2, cy + dy, r); for (const [dx, dy, r] of [[-9, -6, 0], [0, -9, 0], [9, -5, 0], [-9, 7, 2]]) p.prop('tent', cx + dx, cy + dy, r);
    p.prop('crate', cx + 7, cy + 4); p.prop('barrel', cx + 8.2, cy + 4.4); p.prop('cart', cx + 9, cy + 8, 1); p.spot('camp', cx, cy + 3, { site: s.id }); } },
  /** a house, a barn and a silo between fields */
  farm: { size: [58, 46], kind: 'farm', lay(s, build) { const n = s.gate === 'n'; build('house', 5, n ? s.h - 16 : 6, 12, 10, n ? 'n' : 's'); build('barn', s.w - 21, n ? s.h - 21 : 5, 14, 16, n ? 'n' : 's'); },
    draw(p, s) { p.floor(s.x, s.y, s.w, s.h, 'grass'); fence(p, s, Edge.Fence); const f = s.gate === 'n' ? -1 : 1, cy = s.y + s.h / 2, cx = s.x + s.w / 2, y = (d: number) => cy + f * d; p.shape(s.x + 1, s.y + 1, s.w - 2, s.h - 2, 'dirt', (x, q) => Math.abs(x - cx) < 4 + p.rnd(x, q) || Math.abs(q - y(3)) < 3); if (s.gate === 'e' || s.gate === 'w') p.floor(s.gate === 'w' ? s.x : cx, cy - 1.5, s.w / 2, 3, 'dirt'); p.prop('silo', cx + 1, y(-14)); for (const d of [9, 11.5, 14]) p.prop('hay', s.x + s.w - 12, y(d)); p.prop('trough', s.x + s.w - 20, y(8)); p.prop('well', s.x + 10, y(10)); p.prop('logs', s.x + 6, y(6)); p.prop('cart', cx - 8, y(12)); p.tree('oak', s.x + 5, y(17), 1.2); p.tree('oak', s.x + s.w - 6, y(18), 1); } },
};
