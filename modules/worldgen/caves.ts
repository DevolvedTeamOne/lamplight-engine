// Caves: one room of chambers under the ground, grown from chance by a few rounds of "stay where most neighbours are", with a flight of stairs between boulders above.
import { Edge } from '../../src/api';
import { hash } from '../../src/util';
import type { Sheet } from '../towns/sheet';
import type { Site } from '../towns/types';
import { groups } from './grid';

/** The floor of a cave on a square of m x m tiles, all of it one piece, open around the middle where the stairs are. */
export function caveFloor(seed: number, m = 44, h = 36): Uint8Array {
  let a = new Uint8Array(m * m); const stair = (i: number, j: number) => Math.abs(i - m / 2 + 0.5) < 6 && Math.abs(j - h / 2 + 0.5) < 4; for (let j = 2; j < h - 2; j++) for (let i = 2; i < m - 2; i++) a[j * m + i] = stair(i, j) || hash(i, j, seed) < 0.56 ? 1 : 0;
  for (let t = 0; t < 5; t++) { const b = new Uint8Array(m * m); for (let j = 2; j < h - 2; j++) for (let i = 2; i < m - 2; i++) { let c = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) c += a[(j + v) * m + i + u]; b[j * m + i] = stair(i, j) || c > 4 ? 1 : 0; } a = b; }
  const p = groups(m, (k) => a[k] === 1), id = p.of[(h >> 1) * m + (m >> 1)]; for (let k = 0; k < a.length; k++) a[k] = p.of[k] === id ? 1 : 0; return a;
}
/** Draws the mouth above and the chambers below, everything tied to the site. */
export function caveOf(p: Sheet, s: Site) {
  const m = 44, d = p.doc, of = p.of, a = caveFloor(s.seed, m), on = (i: number, j: number) => i >= 0 && j >= 0 && i < m && j < m && a[j * m + i] === 1, cx = s.x + (s.w >> 1), cy = s.y + (s.h >> 1), X = cx - m / 2, Y = cy - 18, tie = <V extends object>(o: V): V => (of ? { ...o, of } : o);
  // above: a ring of rocks, open towards the road
  p.shape(cx - 11, cy - 9, 22, 18, 'gravel', (x, y) => Math.hypot((x - cx) / 10, (y - cy) / 7.6) + p.rnd(x, y, 2) * 0.12 < 1); p.shape(cx - 6, cy - 4, 12, 8, 'rubble', (x, y) => Math.hypot((x - cx) / 5.4, (y - cy) / 3.4) < 1);
  const gate = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[s.gate]; for (let i = 0; i < 12; i++) { const an = (i / 12) * Math.PI * 2, ux = Math.cos(an), uy = Math.sin(an); if (ux * gate[0] + uy * gate[1] > 0.55) continue; const r = hash(s.seed, i, 3); p.prop(r < 0.62 ? 'mouthrock' : r < 0.8 ? 'cragrock2' : 'cragstone', cx + ux * 7.6, cy + uy * 5.8, i & 3, { s: 0.85 + r * 0.35 }); }
  p.prop('mouthside', cx - 1.7, cy - 1.15, 0); p.prop('mouthback', cx - 3.1, cy + 0.5, 0); p.prop('mouthslab', cx - 1.7, cy + 0.4, 0); p.prop('mouthrock', cx - 2.2, cy + 2.5, 0, { s: 0.8 });
  p.prop('lantern', cx + (gate[0] || 1) * 4.4 , cy + (gate[1] || -1) * 3.6);
  // the way down: four tiles, walking west goes down
  (d.stairs ||= []).push(tie({ x: cx - 2, y: cy, lv: -1, up: 'e' as const }));
  // below: floor, rock all around, light that grows
  const rows: [number, number, number][] = [], edge = (x: number, y: number, side: 'n' | 'w') => d.walls.push(tie({ x, y, side, len: 1, code: Edge.Wall, lv: -1 })), wall = (i: number, j: number) => !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
  for (let j = 0; j < 36; j++) { let f = -1; for (let i = 0; i <= m; i++) { if (on(i, j) && f < 0) f = i; if (!on(i, j) && f >= 0) { rows.push([X + f, Y + j, i - f]); f = -1; } } }
  d.patches.push(tie({ mat: 'dirt', x: X, y: Y, w: m, h: 36, rows, lv: -1, tint: 0 })); for (let j = 0; j <= 36; j++) for (let i = 0; i <= m; i++) { if (on(i, j) !== on(i, j - 1)) edge(X + i, Y + j, 'n'); if (on(i, j) !== on(i - 1, j)) edge(X + i, Y + j, 'w'); }
  const put = (k: string, i: number, j: number, sc = 1) => d.props.push(tie({ k, x: X + i + 0.5, y: Y + j + 0.5, rot: Math.floor(hash(i, j, 4) * 4), s: sc, lv: -1 })), used: [number, number][] = [[m / 2, 18]]; let end: [number, number] = [m / 2, 18], far = 0;
  for (let j = 2; j < 34; j++) for (let i = 2; i < m - 2; i++) { if (!on(i, j)) continue; const e = Math.abs(i - m / 2) + Math.abs(j - 18); if (e > far && on(i + 1, j) && on(i - 1, j) && on(i, j + 1) && on(i, j - 1)) { far = e; end = [i, j]; } if (e < 8 || !wall(i, j)) continue; const r = hash(i, j, s.seed + 5), apart = (q: number) => used.every(([u, v]) => Math.abs(u - i) + Math.abs(v - j) > q); if (r < 0.3 && apart(6)) { put(r < 0.22 ? 'glowcap' : 'crystal', i, j, 0.9 + r); used.push([i, j]); } else if (r > 0.86 && apart(2)) put('stalagmite', i, j, 0.7 + (r - 0.86) * 4); }
  // rock over every wall, a slab for each two metres of it, so that the chambers look grown and not built
  const face = (x: number, y: number, rot: number) => { const r = hash(x, y, s.seed + rot); d.props.push(tie({ k: r < 0.34 ? 'caverock' : r < 0.67 ? 'caverock2' : 'caverock3', x, y, rot, s: 0.97 + r * 0.06, lv: -1 })); }, runs = (n: number, len: number, edge: (a: number, b: number) => number, at: (a: number, b: number, side: number) => void) => { for (let b = 0; b <= n; b++) for (let a = 0, side = 0, from = 0; a <= len; a++) { const e = a < len ? edge(a, b) : 0; if (e === side) continue; if (side) for (let c = from; c < a; c += 2) at(Math.min(c + 1, Math.max(from + 0.6, a - 0.9)), b, side); side = e; from = a; } };
  // side 1: the floor lies beyond the wall as seen from above and left, 2: before it
  runs(36, m, (i, j) => (on(i, j) === on(i, j - 1) ? 0 : on(i, j) ? 1 : 2), (i, j, q) => face(X + i, Y + j + (q === 1 ? 0.03 : -0.03), q === 1 ? 0 : 2)); runs(m, 36, (j, i) => (on(i, j) === on(i - 1, j) ? 0 : on(i, j) ? 1 : 2), (j, i, q) => face(X + i + (q === 1 ? 0.03 : -0.03), Y + j, q === 1 ? 3 : 1));
  put('cavechest', end[0], end[1]); d.spots.push(tie({ tag: 'cave.' + s.id, x: cx + 0.5, y: cy + 2.5, lv: -1 }), tie({ tag: 'cave.' + s.id + '.end', x: X + end[0] + 0.5, y: Y + end[1] + 1.2, lv: -1 }));
}
