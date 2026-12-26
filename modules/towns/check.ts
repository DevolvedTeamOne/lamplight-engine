// Walks a whole map the way a player would and says in plain words what is wrong with it. Works for any Land, not only for maps made here.
import { CELL, type Cell, type Land } from '../../src/api';
import { PROPS } from '../../src/props';
import { SOLID } from '../../src/flora/trees';
import { T, TEX } from '../../src/tex';
import { MOVE } from '../../src/world';

/** doors, garage doors and gates can be opened */
const OPENS = new Set([4, 5, 11, 14]);
export interface Walk { /** can the player get from the start to this point, within a step */ to(x: number, y: number): boolean; /** share of all open ground that can be reached */ share: number }
/** Floods the ground level from the start. Memory is one byte for every square metre of the map. */
export function walkMap(land: Land, cells: (ci: number, cj: number) => Cell = land.genCell): Walk {
  const N = land.N, W = N * CELL, bad = new Uint8Array(W * W), wn = new Uint8Array(W * W), ww = new Uint8Array(W * W), stop = (c: number) => (MOVE[c] && !OPENS.has(c) ? 1 : 0);
  for (let cj = 0; cj < N; cj++) for (let ci = 0; ci < N; ci++) {
    const c = cells(ci, cj), at = (x: number, y: number) => (cj * CELL + y) * W + ci * CELL + x; for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const i = y * CELL + x, k = at(x, y); if (c.mat[i] === T.water) bad[k] = 1; wn[k] = stop(c.wn[i]); ww[k] = stop(c.ww[i]); }
    const block = (x: number, y: number, hx: number, hy: number) => { for (let j = Math.floor(y - hy - 0.25); j <= y + hy + 0.25; j++) for (let i = Math.floor(x - hx - 0.25); i <= x + hx + 0.25; i++) if (i + 0.5 > x - hx - 0.25 && i + 0.5 < x + hx + 0.25 && j + 0.5 > y - hy - 0.25 && j + 0.5 < y + hy + 0.25) { const X = ci * CELL + i, Y = cj * CELL + j; if (X >= 0 && Y >= 0 && X < W && Y < W) bad[Y * W + X] = 1; } };
    for (const p of c.props) { const d = PROPS[p.k]; if (!d || d.soft || !d.hw) continue; const s = p.s || 1; block(p.x, p.y, (p.rot & 1 ? d.hd : d.hw) * s, (p.rot & 1 ? d.hw : d.hd) * s); } for (const t of c.trees) if (SOLID.has(t.k)) block(t.x, t.y, 0.2, 0.2);
  }
  const seen = new Uint8Array(W * W), todo: number[] = []; const from = (x: number, y: number) => { for (let r = 0; r < 4; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = Math.floor(x) + i, Y = Math.floor(y) + j; if (X >= 0 && Y >= 0 && X < W && Y < W && !bad[Y * W + X]) return Y * W + X; } return -1; }, s = from(land.start.x, land.start.y); if (s >= 0) { seen[s] = 1; todo.push(s); } let n = 0;
  while (todo.length) { const k = todo.pop()!, x = k % W, y = (k / W) | 0, go = (q: number, wall: number) => { if (!wall && !seen[q] && !bad[q]) { seen[q] = 1; todo.push(q); } }; n++; if (x) go(k - 1, ww[k]); if (x < W - 1) go(k + 1, ww[k + 1]); if (y) go(k - W, wn[k]); if (y < W - 1) go(k + W, wn[k + W]); }
  let open = 0; for (let i = 0; i < bad.length; i++) if (!bad[i]) open++;
  return { share: n / open, to: (x, y) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = Math.floor(x + i * 0.6), Y = Math.floor(y + j * 0.6); if (X >= 0 && Y >= 0 && X < W && Y < W && seen[Y * W + X]) return true; } return false; } };
}
/** Everything that is wrong with a map: names nobody knows, numbers used twice, buildings in the way of each other, places nobody can walk to. An empty list is a good map. */
export function checkMap(land: Land): string[] {
  const out: string[] = [], once = new Set<string>(), say = (s: string) => { if (!once.has(s)) { once.add(s); out.push(s); } }, kept = new Map<string, Cell>(), cell = (ci: number, cj: number) => { const k = ci + ',' + cj; let c = kept.get(k); if (!c) kept.set(k, (c = land.genCell(ci, cj))); return c; }, all = new Map<number, Cell['buildings'][number]>(), doors: { x: number; y: number; id: number }[] = [];
  for (let cj = 0; cj < land.N; cj++) for (let ci = 0; ci < land.N; ci++) {
    const c = cell(ci, cj); for (const p of [c.props, ...Object.values(c.floors || {}).map((f) => f.props)].flat()) if (!PROPS[p.k]) say(`There is no prop called ${p.k}`); if (c.mat.some((m) => m >= TEX.length)) say(`Cell ${ci},${cj} has ground of a surface that does not exist`);
    for (const b of c.buildings) { const o = all.get(b.id); if (o && (o.x !== b.x || o.y !== b.y)) say(`Two buildings have the number ${b.id}: ${b.name || b.type} at ${b.x},${b.y} and ${o.name || o.type} at ${o.x},${o.y}`); all.set(b.id, b); if (b.id >= 16e6 || (b.id > 8e6 && b.id & 1)) say(`The building number ${b.id} is too big for the graphics card`); if (T[b.ext] === undefined) say(`There is no surface called ${b.ext}`); }
    // the outer doors of this cell
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) { const i = y * CELL + x; for (const [code, dx, dy] of [[c.wn[i], 0, -1], [c.ww[i], -1, 0]]) if (code === 4 || code === 11) { const a = c.fl[i] & 1, nx = x + dx, ny = y + dy, n = nx < 0 || ny < 0 ? null : c.fl[ny * CELL + nx] & 1; if (n === null || a !== n) doors.push({ x: ci * CELL + x + 0.5, y: cj * CELL + y + 0.5, id: c.bid[i] ? c.buildings[c.bid[i] - 1]?.id : 0 }, { x: ci * CELL + nx + 0.5, y: cj * CELL + ny + 0.5, id: 0 }); } }
  }
  const list = [...all.values()].sort((a, b) => a.x - b.x); list.forEach((a, i) => { for (let j = i + 1; j < list.length && list[j].x < a.x + a.w; j++) { const b = list[j]; if (b.y < a.y + a.h && a.y < b.y + b.h) say(`${a.name || a.type} at ${a.x},${a.y} and ${b.name || b.type} at ${b.x},${b.y} stand in each other`); } });
  const walk = walkMap(land, cell); if (!walk.to(land.home.x, land.home.y)) say('The player cannot walk from the start to home'); for (const l of land.landmarks) if (!walk.to(l.x, l.y)) say(`Nobody can walk to ${l.name} at ${Math.round(l.x)},${Math.round(l.y)}`);
  let shut = 0, first = ''; for (let i = 0; i < doors.length; i += 2) if (!walk.to(doors[i].x, doors[i].y) || !walk.to(doors[i + 1].x, doors[i + 1].y)) { shut++; first ||= `${Math.round(doors[i].x)},${Math.round(doors[i].y)}`; } if (shut) say(`${shut} of ${doors.length / 2} outer doors cannot be reached or are blocked, the first at ${first}`);
  return out;
}
