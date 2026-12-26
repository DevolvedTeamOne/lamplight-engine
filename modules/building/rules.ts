// What stands where, what it costs, what holds it up. No drawing and no engine, runs under node: npm test -- building
import type { Building, Cell, Made } from '../../src/api';
import type { Costs, Edge, Flight, Gable, Material, Piece, Saved, Thing } from './types';

export type Side = 'n' | 'w';
export type At = [number, number];
const CELL = 64;
/** ids of the player's houses start here, and only even ones are used: see README.md of the engine */ export const FIRST = 15_000_000;
/** how many metres a floor reaches past the last wall that holds it */ export const SPAN = 4;
export const TOP = 3;
/** edge codes that carry a floor */ const BEARS = new Set([1, 2, 3, 4, 5, 8, 11, 12, 13]);
const tag = (lv: number) => (lv ? '@' + lv : '');
export const tk = (x: number, y: number, lv: number) => x + ',' + y + tag(lv);
export const ek = (x: number, y: number, d: Side, lv: number) => x + ',' + y + d + tag(lv);
export const readTile = (k: string) => { const [p, l] = k.split('@'), [x, y] = p.split(','); return { x: +x, y: +y, lv: +(l || 0) }; };
export const readEdge = (k: string) => { const [p, l] = k.split('@'), [x, y] = p.slice(0, -1).split(','); return { x: +x, y: +y, d: p.slice(-1) as Side, lv: +(l || 0) }; };
export const middle = (e: { x: number; y: number; d: Side }) => ({ x: e.x + (e.d === 'n' ? 0.5 : 0), y: e.y + (e.d === 'w' ? 0.5 : 0) });

/** What the rules ask about the place. index.ts answers from the running world, the test from a sheet of squared paper. */
export interface Site {
  /** false when this place is too far away to know */ known(x: number, y: number): boolean;
  edge(x: number, y: number, d: Side, lv: number): number;
  /** something to stand on */ solid(x: number, y: number, lv: number): boolean; water(x: number, y: number): boolean;
  /** a house of the map */ house(x: number, y: number): boolean;
  /** does a vehicle stand across this side of a tile */ parked?(x: number, y: number, d: Side, lv: number): boolean;
  /** nothing in the way: walls, furniture, people */ free(x0: number, y0: number, x1: number, y1: number, lv: number): boolean;
  /** a flight of stairs crosses this tile */ stairs(x: number, y: number, lv: number): boolean;
  /** half the width and depth of a thing */ size(prop: string): [number, number];
  /** the rules of the game itself */ can(p: Piece, x: number, y: number, lv: number): boolean | string;
}
/** One thing to do. With `bad` it cannot be done, and that is the sentence for the player. `pays` can be below zero, when something better comes down for it */
export type Op = { bad?: string; pays: Costs } & (
  | { do: 'edge'; x: number; y: number; d: Side; lv: number; p: string; m: string; code: number }
  | { do: 'tile'; x: number; y: number; lv: number; m: string }
  | { do: 'gable'; x: number; y: number; w: number; h: number; lv: number; m: string }
  | { do: 'flight'; f: Flight; land: At | null }
  | { do: 'thing'; p: string; x: number; y: number; rot: number; lv: number }
  | { do: 'boards' | 'plates'; x: number; y: number; d: Side; lv: number; m: string }
);
export interface House { id: number; roof: 'gable' | 'none'; m: string; tiles: { x: number; y: number; lv: number }[]; x: number; y: number; w: number; h: number; top: number; /** ids of the roofs and houses joined to this one */ kin: number[] }

export const blank = (): Saved => ({ v: 1, n: 1, edges: {}, tiles: {}, flights: [], gables: [], things: [], wires: [] });
export const add = (a: Costs, b: Costs, k = 1): Costs => { for (const i in b) a[i] = (a[i] || 0) + b[i] * k; return a; };
/** whole numbers, rounded in the player's favour once and not for every metre */
export const whole = (c: Costs): Costs => { const o: Costs = {}; for (const i in c) { const n = c[i] > 0 ? Math.max(1, Math.round(c[i] - 0.01)) : Math.ceil(c[i] - 0.01); if (n) o[i] = n; } return o; };
/** the side of a tile a point is nearest to */
export function nearEdge(x: number, y: number): { x: number; y: number; d: Side } {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, m = Math.min(u, 1 - u, v, 1 - v);
  return m === v ? { x: i, y: j, d: 'n' } : m === u ? { x: i, y: j, d: 'w' } : m === 1 - v ? { x: i, y: j + 1, d: 'n' } : { x: i + 1, y: j, d: 'w' };
}
/** a straight row of edges from one point to another */
export function row(a: At, b: At): { x: number; y: number; d: Side }[] {
  const dx = b[0] - a[0], dy = b[1] - a[1], o: { x: number; y: number; d: Side }[] = []; if (Math.hypot(dx, dy) < 0.75) return [nearEdge(...a)];
  if (Math.abs(dx) >= Math.abs(dy)) { const y = Math.round(a[1]); for (let x = Math.floor(Math.min(a[0], b[0])); x <= Math.floor(Math.max(a[0], b[0])); x++) o.push({ x, y, d: 'n' }); }
  else { const x = Math.round(a[0]); for (let y = Math.floor(Math.min(a[1], b[1])); y <= Math.floor(Math.max(a[1], b[1])); y++) o.push({ x, y, d: 'w' }); }
  return o.slice(0, 40);
}
export function rect(a: At, b: At, most = 24) { const x = Math.floor(Math.min(a[0], b[0])), y = Math.floor(Math.min(a[1], b[1])); return { x, y, w: Math.min(most, Math.floor(Math.max(a[0], b[0])) - x + 1), h: Math.min(most, Math.floor(Math.max(a[1], b[1])) - y + 1) }; }
const inside = (g: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= g.x && y >= g.y && x < g.x + g.w && y < g.y + g.h;
const UP: Record<string, At> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export const flightAt = (x: number, y: number, rot: number): Omit<Flight, 'lv' | 'm'> => { const up = (['n', 'e', 's', 'w'] as const)[((rot % 4) + 4) % 4]; return { up, x: up === 'w' ? x - 3 : x, y: up === 'n' ? y - 3 : y }; };
/** the tile you step onto at the top */ export const landing = (f: Flight): At => (f.up === 'n' ? [f.x, f.y - 1] : f.up === 's' ? [f.x, f.y + 4] : f.up === 'w' ? [f.x - 1, f.y] : [f.x + 4, f.y]);
export const steps = (f: Omit<Flight, 'lv' | 'm'>): At[] => [0, 1, 2, 3].map((i) => (f.up === 'n' || f.up === 's' ? [f.x, f.y + i] : [f.x + i, f.y]));

export class Base {
  S = blank(); mats: Map<string, Material>; pieces: Map<string, Piece>;
  /** changes with everything that changes the floors and roofs */ private kept: House[] | null = null; private cells = new Map<string, { tiles: { x: number; y: number; lv: number; i: number }[]; houses: Set<House> }>();
  constructor(mats: Material[], public list: Piece[], public free = false) { this.mats = new Map(mats.map((m) => [m.id, m])); this.pieces = new Map(list.map((p) => [p.id, p])); }
  reset(d?: Saved | null) { const b = blank(); this.S = d?.v === 1 ? { ...b, ...d, edges: { ...d.edges }, tiles: { ...d.tiles }, flights: [...(d.flights || [])], gables: [...(d.gables || [])], things: (d.things || []).filter((t) => this.pieces.has(t.p)), wires: [...(d.wires || [])] } : b; this.kept = null; }
  dirty() { this.kept = null; }
  get size() { return Object.keys(this.S.edges).length + this.S.things.length; }
  mat(id: string) { return this.mats.get(id) || [...this.mats.values()][0]; }
  madeOf(p: Piece): Material[] { return p.of?.length === 0 ? [] : [...this.mats.values()].filter((m) => !p.of || p.of.includes(m.id)); }

  // ---------- money ----------
  price(p: Piece, m: string, n = 1): Costs { if (this.free) return {}; const c: Costs = {}; if (p.of?.length !== 0 && m) { const q = this.mat(m); c[q.item] = q.cost * (p.size ?? 1) * n; } return add(c, p.needs || {}, n); }
  worth(e: Edge): Costs { const p = this.pieces.get(e.p), c = p ? this.price(p, e.m) : {}; const b = this.pieces.get('boards'), q = this.pieces.get('plates'); if (e.boards && b) add(c, this.price(b, this.madeOf(b)[0]?.id || ''), e.boards); if (e.plates && q) add(c, this.price(q, this.madeOf(q)[0]?.id || '')); return c; }

  // ---------- houses ----------
  gableAt(x: number, y: number, lv: number) { return this.S.gables.find((g) => g.lv === lv && inside(g, x, y)); }
  roofed(x: number, y: number, lv: number) { return !!this.S.tiles[tk(x, y, lv + 1)] || !!this.gableAt(x, y, lv); }
  /** Everything that hangs together is one house, with a pitched roof as a part of its own, because a roof belongs to one rectangle. */
  get houses(): House[] {
    if (this.kept) return this.kept; const S = this.S, of = new Map<string, number>(), n = new Map<string, { x: number; y: number; lv: number; n: number; m: string }>(), H: House[] = [];
    for (const k in S.tiles) { const t = readTile(k), q = S.tiles[k]; if (t.lv || this.roofed(t.x, t.y, 0)) n.set(k, { ...t, n: q.n, m: q.m }); if (t.lv === 1) { const g = tk(t.x, t.y, 0); if (!S.tiles[g]) n.set(g, { x: t.x, y: t.y, lv: 0, n: q.n, m: q.m }); } }
    const make = (id: number, tiles: { x: number; y: number; lv: number }[], roof: House['roof'], m: string): House => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, top = 0; for (const t of tiles) { x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); top = Math.max(top, t.lv); } const h = { id: FIRST + id * 2, roof, m, tiles, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, top, kin: [] }; H.push(h); return h; };
    for (const g of S.gables) { const tiles: { x: number; y: number; lv: number }[] = []; for (let y = g.y; y < g.y + g.h; y++) for (let x = g.x; x < g.x + g.w; x++) { tiles.push({ x, y, lv: g.lv }); const k = tk(x, y, g.lv); n.delete(k); of.set(k, H.length); } make(g.n, tiles, 'gable', g.m); }
    for (const [k, t] of n) { if (of.has(k)) continue; const i = H.length, L = [t], todo = [t]; of.set(k, i); while (todo.length) { const q = todo.pop()!; for (const [x, y, l] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const r = tk(q.x + x, q.y + y, q.lv + l), o = n.get(r); if (o && !of.has(r)) { of.set(r, i); L.push(o); todo.push(o); } } } make(Math.min(...L.map((q) => q.n)), L, 'none', L[0].m); }
    // which of them belong together, so that all their roofs lift at once
    const join = new Map<number, Set<number>>(); for (const [k, i] of of) { const t = readTile(k); for (const [x, y, l] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { const j = of.get(tk(t.x + x, t.y + y, t.lv + l)); if (j !== undefined && j !== i) { (join.get(i) || join.set(i, new Set()).get(i)!).add(j); (join.get(j) || join.set(j, new Set()).get(j)!).add(i); } } }
    H.forEach((h, i) => { const seen = new Set([i]), todo = [i]; while (todo.length) for (const j of join.get(todo.pop()!) || []) if (!seen.has(j)) { seen.add(j); todo.push(j); } h.kin = [...seen].map((j) => H[j].id); });
    this.cells.clear(); const cell = (x: number, y: number) => { const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL); return this.cells.get(k) || this.cells.set(k, { tiles: [], houses: new Set() }).get(k)!; };
    for (const h of H) for (const t of h.tiles) { const c = cell(t.x, t.y); c.houses.add(h); c.tiles.push({ ...t, i: h.id }); } for (const k in S.tiles) if (!of.has(k)) { const t = readTile(k); cell(t.x, t.y).tiles.push({ ...t, i: 0 }); }
    for (const f of S.flights) cell(f.x, f.y);
    return (this.kept = H);
  }
  houseOf(id: number) { return this.houses.find((h) => h.id === id); }

  /** Writes the floors, rooms and stairs into a cell of the map: world.patches calls it for every cell it makes. `T` are the surfaces by name */
  patch(c: Cell, T: Record<string, number>, newFloor: () => any, LH: number) {
    void this.houses; const q = this.cells.get(c.ci + ',' + c.cj); if (!q) return; const bx = c.ci * CELL, by = c.cj * CELL, at = new Map<number, number>();
    for (const h of q.houses) { const m = this.mat(h.m); c.buildings.push({ id: h.id, type: 'base', name: 'Your base', x: h.x, y: h.y, w: h.w, h: h.h, H: LH * (h.top + 1), roof: h.roof, ext: m.wall, extCol: m.col, roofCol: m.matter === 'wood' ? '#7a4c3a' : '#4a4e60', inCol: m.col, region: 'home', district: c.district } as Building); at.set(h.id, c.buildings.length); }
    const bare = new Set<number>();
    for (const t of q.tiles) {
      const i = (t.y - by) * CELL + t.x - bx, f: any = t.lv ? ((c.floors ||= {})[t.lv] ||= newFloor()) : c, own = this.S.tiles[tk(t.x, t.y, t.lv)], roof = this.roofed(t.x, t.y, t.lv); if (!own && t.lv && f.mat[i] === 255) continue;
      const m = own && this.mat(own.m); if (m) f.mat[i] = T[m.floor] ?? T.concrete; else if (roof && f.mat[i] === T.grass) f.mat[i] = T.dirt; f.fl[i] = roof ? 1 | ((m ? m.tint : 11) << 1) : 0; f.bid[i] = at.get(t.i) || 0; if (!t.lv) bare.add(i);
    }
    // what grew or stood there makes room
    if (bare.size) { const gone = (o: { x: number; y: number }) => bare.has(Math.floor(o.y) * CELL + Math.floor(o.x)); c.trees = c.trees.filter((o) => !gone(o)); c.props = c.props.filter((o) => !gone(o)); }
    for (const f of this.S.flights) if (Math.floor(f.x / CELL) === c.ci && Math.floor(f.y / CELL) === c.cj) (c.stairs ||= []).push({ x: f.x - bx, y: f.y - by, lv: f.lv, up: f.up });
  }

  // ---------- walls ----------
  /** what the engine has to know about a wall we built: see Made in src/api.ts */
  made(e: Edge): Made {
    const p = this.pieces.get(e.p), m = p && this.mat(e.m), look: Made = m ? { ext: m.wall, col: m.col, front: m.matter === 'wood' ? 'doorbarn' : 'doorsteel' } : {};
    if (e.boards) return { ...look, matter: 'wood', tough: 60 * e.boards, boards: e.boards, door: e.under === 4 || e.under === 5 };
    const code = e.code, size = code === 4 || code === 5 ? 0.9 : code === 6 ? 0.4 : code === 7 ? 0.5 : code === 9 ? 0.4 : 1, matter = m ? (code === 4 || code === 5 ? (m.matter === 'wood' ? 'wood' : 'metal') : m.matter) : undefined;
    if (e.plates) return { ...look, matter: 'metal', tough: 320 + (m ? m.tough * size : 100), plates: true };
    return { ...look, matter, tough: code === 2 || !m ? undefined : Math.round(m.tough * size) };
  }
  /** floors that nothing holds up any more */
  falling(site: Site, more: string[] = [], less?: string): string[] {
    const T = this.S.tiles, all = new Map<string, { x: number; y: number; lv: number }>(), far = new Map<string, number>(), todo: string[] = []; for (const k in T) { const t = readTile(k); if (t.lv) all.set(k, t); } for (const k of more) all.set(k, readTile(k));
    const bears = (x: number, y: number, d: Side, lv: number) => ek(x, y, d, lv) !== less && BEARS.has(site.edge(x, y, d, lv)), lands = new Set(this.S.flights.map((f) => tk(...landing(f), f.lv + 1)));
    for (const [k, t] of all) if (!site.known(t.x, t.y) || lands.has(k) || bears(t.x, t.y, 'n', t.lv - 1) || bears(t.x, t.y, 'w', t.lv - 1) || bears(t.x, t.y + 1, 'n', t.lv - 1) || bears(t.x + 1, t.y, 'w', t.lv - 1)) { far.set(k, 0); todo.push(k); }
    for (let i = 0; i < todo.length; i++) { const k = todo[i], t = all.get(k)!, d = far.get(k)!; if (d >= SPAN - 1) continue; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = tk(t.x + x, t.y + y, t.lv); if (all.has(q) && !far.has(q)) { far.set(q, d + 1); todo.push(q); } } }
    return [...all.keys()].filter((k) => !far.has(k));
  }
  /** pitched roofs with walls on fewer than two of their sides */
  loose(site: Site, more: Gable[] = [], less?: string): Gable[] {
    return [...this.S.gables, ...more].filter((g) => { if (!site.known(g.x, g.y) || !site.known(g.x + g.w, g.y + g.h)) return false; const held = (x: number, y: number, d: Side) => ek(x, y, d, g.lv) !== less && BEARS.has(site.edge(x, y, d, g.lv)); let n = 0;
      for (const s of [0, g.h]) { let k = 0; for (let i = 0; i < g.w; i++) k += +held(g.x + i, g.y + s, 'n'); n += +(k * 3 >= g.w); } for (const s of [0, g.w]) { let k = 0; for (let i = 0; i < g.h; i++) k += +held(g.x + s, g.y + i, 'w'); n += +(k * 3 >= g.h); } return n < 2; });
  }

  // ---------- plans ----------
  /** What a drag from a to b would build, with what is wrong about it. */
  plan(p: Piece, m: string, a: At, b: At, rot: number, lv: number, site: Site): Op[] {
    const O: Op[] = [], S = this.S, may = (q: Piece, x: number, y: number, l: number) => { const c = site.can(q, x, y, l); return c === true ? undefined : c || 'You cannot build here'; };
    const edge = (q: Piece, x: number, y: number, d: Side, fill = false) => {
      const own = S.edges[ek(x, y, d, lv)], now = site.edge(x, y, d, lv), o: Op = { do: 'edge', x, y, d, lv, p: q.id, m, code: q.code!, pays: this.price(q, m) }, bx = x - (d === 'w' ? 1 : 0), by = y - (d === 'n' ? 1 : 0); if (fill && now && !own?.down) return;
      if (own && !own.down && own.p === q.id && own.m === m) return; const here = site.solid(x, y, lv), there = site.solid(bx, by, lv);
      if (own && !own.down) { if (own.p) add(o.pays, this.worth({ ...own, boards: 0, plates: 0 }), -1); if (own.boards) o.bad = 'Take the boards off first'; } else if (now && now !== 12 && !own) o.bad = 'Something stands there already';
      if (!here && !there) o.bad = lv ? 'There is no floor to stand on' : 'Not on water'; if (site.stairs(x, y, lv) && site.stairs(bx, by, lv)) o.bad = 'The stairs are in the way'; if (site.parked?.(x, y, d, lv)) o.bad ||= 'Something is in the way'; o.bad ||= may(q, x, y, lv); O.push(o);
    };
    const tile = (q: Piece, x: number, y: number, l: number, fill = false) => {
      const own = S.tiles[tk(x, y, l)]; if (own && (fill || own.m === m)) return; const o: Op = { do: 'tile', x, y, lv: l, m, pays: this.price(q, m) }; if (own) add(o.pays, this.price(q, own.m), -1);
      if (site.house(x, y)) o.bad = 'That belongs to a house already'; else if (!l && site.water(x, y)) o.bad = 'Not on water'; else if (l > TOP) o.bad = 'That is as high as it goes'; else if (l && this.gableAt(x, y, l - 1)) o.bad = 'There is a pitched roof'; o.bad ||= may(q, x, y, l); O.push(o);
    };
    /** upper floors have to hold: asked for all of them together, with the walls that would come with them */
    const holds = (walls: Set<string>) => { const up = O.filter((o): o is Extract<Op, { do: 'tile' }> => o.do === 'tile' && o.lv > 0); if (!up.length) return; const bad = new Set(this.falling(walls.size ? { ...site, known: site.known, edge: (x, y, d, l) => (walls.has(ek(x, y, d, l)) ? 1 : site.edge(x, y, d, l)) } : site, up.map((o) => tk(o.x, o.y, o.lv)))); for (const o of up) if (bad.has(tk(o.x, o.y, o.lv))) o.bad ||= 'Nothing holds it up. Put a wall under it'; };
    const R = rect(a, b);
    switch (p.how) {
      case 'edge': for (const e of row(a, b)) edge(p, e.x, e.y, e.d); break;
      case 'floor': for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) tile(p, x, y, lv); holds(new Set()); break;
      case 'roof': for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) tile(p, x, y, lv + 1); holds(new Set()); break;
      case 'room': {
        const q = (id: string, how: string) => this.pieces.get(id) || this.list.find((o) => o.how === how)!, wall = q('wall', 'edge'), door = q('door', 'edge'), glass = q('window', 'edge'), W = Math.max(2, R.w), H = Math.max(2, R.h), walls = new Set<string>(), mid = W >> 1;
        const pick = (i: number, n: number) => (n > 3 && i % 3 === 1 && i < n - 1 ? glass : wall); let open = false; for (const [x, y, d, n] of [[R.x, R.y, 'n', W], [R.x, R.y + H, 'n', W], [R.x, R.y, 'w', H], [R.x + W, R.y, 'w', H]] as [number, number, Side, number][]) for (let i = 0; i < n; i++) { const c = site.edge(x + (d === 'n' ? i : 0), y + (d === 'w' ? i : 0), d, lv); if (c === 4 || c === 5 || c === 12) open = true; }
        for (let i = 0; i < W; i++) { edge(pick(i, W), R.x + i, R.y, 'n', true); edge(i === mid && !open ? door : pick(i, W), R.x + i, R.y + H, 'n', true); } for (let i = 0; i < H; i++) { edge(pick(i, H), R.x, R.y + i, 'w', true); edge(pick(i, H), R.x + W, R.y + i, 'w', true); }
        for (const o of O) if (o.do === 'edge') walls.add(ek(o.x, o.y, o.d, o.lv)); for (let y = R.y; y < R.y + H; y++) for (let x = R.x; x < R.x + W; x++) { tile(q('floor', 'floor'), x, y, lv, true); tile(q('roof', 'roof'), x, y, lv + 1, true); } holds(walls); break;
      }
      case 'gable': {
        const o: Op = { do: 'gable', ...R, lv, m, pays: this.price(p, m, R.w * R.h) }; if (R.w < 2 || R.h < 2) o.bad = 'Drag it over a room'; for (let y = R.y; y < R.y + R.h; y++) for (let x = R.x; x < R.x + R.w; x++) { if (site.house(x, y)) o.bad ||= 'That belongs to a house already'; if (this.roofed(x, y, lv)) o.bad ||= 'There is a roof already'; if (lv && !site.solid(x, y, lv)) o.bad ||= 'There is no floor to stand on'; o.bad ||= may(p, x, y, lv); }
        if (!o.bad && this.loose(site, [{ ...R, lv, m, n: 0 }]).some((g) => !g.n)) o.bad = 'It needs walls on two sides at least'; O.push(o); break;
      }
      case 'stairs': {
        const f: Flight = { ...flightAt(Math.floor(b[0]), Math.floor(b[1]), rot), lv, m }, L = steps(f), top = landing(f), o: Op = { do: 'flight', f, land: null, pays: this.price(p, m) }; const [dx, dy] = UP[f.up];
        for (const [x, y] of L) { if (!site.solid(x, y, lv)) o.bad ||= lv ? 'There is no floor to stand on' : 'Not on water'; if (site.house(x, y)) o.bad ||= 'That belongs to a house already'; if (site.stairs(x, y, lv) || site.stairs(x, y, lv + 1)) o.bad ||= 'The stairs are in the way'; if (this.gableAt(x, y, lv)) o.bad ||= 'There is a pitched roof'; o.bad ||= may(p, x, y, lv); }
        const xs = L.map((t) => t[0]), ys = L.map((t) => t[1]); if (!site.free(Math.min(...xs) + 0.15, Math.min(...ys) + 0.15, Math.max(...xs) + 0.85, Math.max(...ys) + 0.85, lv)) o.bad ||= 'Something is in the way'; if (lv + 1 > TOP) o.bad ||= 'That is as high as it goes';
        if (!S.tiles[tk(...top, lv + 1)]) { if (site.house(...top) || this.gableAt(...top, lv)) o.bad ||= 'There is no room to step off at the top'; o.land = top; const q = this.list.find((r) => r.how === 'roof'); if (q) add(o.pays, this.price(q, m)); } void dx; void dy; O.push(o); break;
      }
      case 'thing': {
        const [w, d] = site.size(p.prop!), hx = rot & 1 ? d : w, hy = rot & 1 ? w : d, snap = (v: number, h: number) => (h > 0.4 && h <= 0.55 ? Math.floor(v) + 0.5 : Math.round(v * 2) / 2), x = snap(b[0], hx), y = snap(b[1], hy), o: Op = { do: 'thing', p: p.id, x, y, rot: ((rot % 4) + 4) % 4, lv, pays: this.price(p, '') };
        for (const [i, j] of [[x - hx, y - hy], [x + hx - 0.01, y - hy], [x - hx, y + hy - 0.01], [x + hx - 0.01, y + hy - 0.01], [x, y]]) { if (!site.solid(Math.floor(i), Math.floor(j), lv)) o.bad ||= lv ? 'There is no floor to stand on' : 'Not on water'; if (site.stairs(Math.floor(i), Math.floor(j), lv)) o.bad ||= 'The stairs are in the way'; }
        if (!site.free(x - hx, y - hy, x + hx, y + hy, lv)) o.bad ||= 'Something is in the way'; o.bad ||= may(p, Math.floor(x), Math.floor(y), lv); O.push(o); break;
      }
      case 'boards': case 'plates': for (const e of row(a, b)) {
        const c = site.edge(e.x, e.y, e.d, lv), own = S.edges[ek(e.x, e.y, e.d, lv)], o: Op = { do: p.how, ...e, lv, m, pays: this.price(p, m) }; if (!c && O.length) continue;
        if (p.how === 'boards') { if (c === 8 && own?.boards) { if (own.boards >= 3) o.bad = 'Three boards is all that fits'; } else if (c === 8) o.bad = 'It is boarded up already'; else if (![2, 3, 4, 5].includes(c)) o.bad = 'Boards go over a door or a window'; } else if (own?.plates) o.bad = 'It has plates already'; else if (own?.boards) o.bad = 'Take the boards off first'; else if (![1, 4, 5].includes(c)) o.bad = 'Plates go onto a wall or a door';
        if (o.bad && row(a, b).length > 1) continue; o.bad ||= may(p, e.x, e.y, lv); O.push(o);
      } break;
    }
    return O;
  }
  bill(O: Op[]): Costs { const c: Costs = {}; for (const o of O) if (!o.bad) add(c, o.pays); return whole(c); }
}
export type { Thing };
