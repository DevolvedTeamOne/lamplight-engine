// Rooms for the buildings of a map: bedrooms, shops, offices, stairs and cellars, planned by modules/interiors. The editor shows them, and a game that plays the map hands the same function to landOf().
import { interiors, type Book } from '../interiors/index';
import { CELL, Edge, type Cell, type Floor, type Land } from '../../src/api';
import { TEX } from '../../src/tex';
import { VOID } from '../../src/world';
import { KINDS, frame, landOf, plain } from '../towns/index';
import type { BuildingDoc, Kind, LandHooks, MapDoc, PatchDoc, Placed, PropDoc, StairDoc, WallDoc } from '../towns/types';
import { Stroke, boxOf, patchOf, type List } from './state';

/** the program of a building, by the type the engine knows it as, then by its use. '' stays one plain hall */
const BY: Record<string, string> = { apartment: 'flats', office: 'office', police: 'office', townhall: 'office', church: '', school: '', station: '', barn: '', home: 'house', shop: 'shop', food: 'food', drink: 'drink', care: 'care', work: 'work', store: 'store', fun: 'fun' };
export const programOf = (b: Placed) => BY[b.b.type] ?? BY[b.use] ?? '';
/** can this building have stairs: the planner needs 8 tiles along the street and 9 in depth */
export const roomy = (b: { x: number; y: number; w: number; h: number; facing: 'n' | 'e' | 's' | 'w' }) => { const f = frame(b); return f.wide >= 8 && f.deep >= 9; };
/** landOf(doc, { inside: rooms() }). `book` adds rooms and programs of your own, see modules/interiors. */
export function rooms(book: Partial<Book> = {}, kinds: Record<string, Kind> = KINDS): NonNullable<LandHooks['inside']> {
  const planner = interiors(book);
  return (p, b) => {
    const k = kinds[b.kind], use = programOf(b), f = frame(b); if (b.bare || !use || (b.storeys > 1 && !roomy(b)) || f.wide < 5 || f.deep < 5) { plain(p, b, k); return; }
    planner.draw(p.cell, b.b, { use, facing: b.facing, door: b.door - (k.gate && f.wide >= 8 ? 1 : 0), gate: !!k.gate && f.wide >= 8, storeys: b.storeys, cellars: roomy(b) ? b.cellars || 0 : 0, seed: b.id * 31 + (b.plan || 0) });
  };
}

export interface Inside { patches: PatchDoc[]; walls: WallDoc[]; props: PropDoc[]; stairs: StairDoc[] }
/** Everything inside a building as entries of a map, so that every wall and chair can be moved by hand. The building itself then gets bare: 'all'. */
export function takeApart(doc: MapDoc, b: BuildingDoc, inside: LandHooks['inside']): Inside {
  const only = (q: BuildingDoc, hook?: LandHooks['inside']) => landOf({ ...doc, water: [], streets: [], patches: [], walls: [], props: [], trees: [], paint: [], spots: [], stairs: [], buildings: [q] }, { inside: hook }).land, full = only(b, inside), shell = only({ ...b, bare: 'all' }), of = 'b' + b.id, C = CELL;
  const out: Inside = { patches: [], walls: [], props: [], stairs: [] }, cells = new Map<string, [Cell, Cell]>(), at = (x: number, y: number) => { const i = Math.floor(x / C), j = Math.floor(y / C), k = i + ',' + j; let c = cells.get(k); if (!c) cells.set(k, (c = [full.genCell(i, j), shell.genCell(i, j)])); return { c, i: (y - j * C) * C + x - i * C }; };
  const layer = (c: Cell, lv: number): Cell | Floor | undefined => (lv ? c.floors?.[lv] : c), inBox = (x: number, y: number) => x > b.x && y > b.y && x < b.x + b.w && y < b.y + b.h, lvs = new Set([0]);
  for (let y = b.y; y <= b.y + b.h; y += Math.min(C, b.h)) for (let x = b.x; x <= b.x + b.w; x += Math.min(C, b.w)) for (const l in at(x, y).c[0].floors || {}) lvs.add(+l);
  for (const lv of [...lvs].sort((p, q) => p - q)) {
    const L = lv ? { lv } : {}, floors = new Map<string, Stroke>();
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const { c, i } = at(x, y), f = layer(c[0], lv), s = layer(c[1], lv); if (!f || f.mat[i] === VOID || (s && s.mat[i] === f.mat[i] && s.fl[i] === f.fl[i])) continue; const k = TEX[f.mat[i]] + ' ' + (f.fl[i] >> 1); let t = floors.get(k); if (!t) floors.set(k, (t = new Stroke())); t.addRows([[x, y, 1]]); }
    for (const [k, s] of floors) { const [mat, tint] = k.split(' '); out.patches.push({ ...patchOf(mat, s.rows()), ...L, floor: true, tint: +tint, of }); }
    const code = (n: 0 | 1, side: 'n' | 'w', x: number, y: number) => { const { c, i } = at(x, y), f = layer(c[n], lv); return f ? (side === 'n' ? f.wn : f.ww)[i] : 0; };
    const run = (side: 'n' | 'w', x: number, y: number, len: number) => { let w: WallDoc | null = null; for (let k = 0; k < len; k++) { const X = side === 'n' ? x + k : x, Y = side === 'n' ? y : y + k, a = code(0, side, X, Y); if (a === code(1, side, X, Y)) { w = null; continue; } if (w && w.code === a) w.len++; else out.walls.push((w = { x: X, y: Y, side, len: 1, code: a, ...L, of })); } };
    for (let y = b.y; y <= b.y + b.h; y++) run('n', b.x, y, b.w); for (let x = b.x; x <= b.x + b.w; x++) run('w', x, b.y, b.h);
  }
  const r = (v: number) => Math.round(v * 100) / 100; for (const [c] of cells.values()) {
    const X = c.ci * C, Y = c.cj * C; for (const lv of lvs) for (const p of layer(c, lv)?.props || []) if (inBox(p.x + X, p.y + Y)) out.props.push({ ...p, x: r(p.x + X), y: r(p.y + Y), ...(lv ? { lv } : {}), of });
    for (const s of c.stairs || []) if (inBox(s.x + X + 0.5, s.y + Y + 0.5)) out.stairs.push({ x: s.x + X, y: s.y + Y, lv: s.lv, up: s.up, of });
  }
  return out;
}
/** Does an entry that belongs to a building lie inside it? The garden and the fence do not. */
export function isInside(b: BuildingDoc, l: List, it: any): boolean { if (it.of !== 'b' + b.id) return false; if (it.lv || it.floor || l === 'stairs') return true; const [x0, y0, x1, y1] = l === 'props' || l === 'spots' || l === 'trees' ? [it.x, it.y, it.x, it.y] : boxOf(l, it); return x0 >= b.x - 0.01 && y0 >= b.y - 0.01 && x1 <= b.x + b.w + 0.01 && y1 <= b.y + b.h + 0.01; }
/** What digging does to the walls of a cellar: rock gets a wall in front of it, and where the new floor meets an old one the wall between them goes. `before` is the map as it was. */
export function dig(before: Land, rows: [number, number, number][], lv: number): WallDoc[] {
  const cells = new Map<string, Cell>(), N = before.N * CELL, at = (x: number, y: number) => { const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = i + ',' + j; if (x < 0 || y < 0 || x >= N || y >= N) return null; let c = cells.get(k); if (!c) cells.set(k, (c = before.genCell(i, j))); const f = c.floors?.[lv]; return f ? { f, i: (y - j * CELL) * CELL + x - i * CELL } : null; };
  const old = (x: number, y: number) => { const q = at(x, y); return !!q && q.f.mat[q.i] !== VOID; }, wall = (x: number, y: number, side: 'n' | 'w') => { const q = at(x, y); return q ? (side === 'n' ? q.f.wn : q.f.ww)[q.i] : 0; };
  const now = new Set<string>(); for (const [x, y, n] of rows) for (let i = 0; i < n; i++) if (!old(x + i, y)) now.add(x + i + ',' + y);
  const edges: WallDoc[] = [], put = (x: number, y: number, side: 'n' | 'w', a: string, u: number, v: number) => { if (now.has(a)) return; const open = old(u, v), is = wall(x, y, side); if (open ? is === Edge.Wall : !is) edges.push({ x, y, side, len: 1, code: open ? 0 : Edge.Wall, lv }); };
  for (const k of now) { const [x, y] = k.split(',').map(Number); put(x, y, 'n', x + ',' + (y - 1), x, y - 1); put(x, y + 1, 'n', x + ',' + (y + 1), x, y + 1); put(x, y, 'w', x - 1 + ',' + y, x - 1, y); put(x + 1, y, 'w', x + 1 + ',' + y, x + 1, y); }
  const out: WallDoc[] = []; edges.sort((a, b) => a.side.localeCompare(b.side) || (a.side === 'n' ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y)); for (const e of edges) { const w = out.at(-1); if (w && w.side === e.side && w.code === e.code && (e.side === 'n' ? w.y === e.y && w.x + w.len === e.x : w.x === e.x && w.y + w.len === e.y)) w.len++; else out.push(e); } return out;
}
