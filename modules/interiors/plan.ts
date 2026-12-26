// Turns a building record into rooms, doors, windows, stairs and furniture. The same record gives the same building every time, and nothing here draws or stores anything.
import type { Prop, Stair } from '../../src/api';
import { PROPS } from '../../src/props';
import { Rng, hash } from '../../src/util';
import { PROGRAMS, Program, ROOMS, RoomKind, Storey } from './rooms';
export type Side = 'n' | 'e' | 's' | 'w';
export interface Spec {
  id: number; /** world tiles */ x: number; y: number; w: number; h: number; /** which program, by its name in PROGRAMS */ use: string;
  /** the side with the front door, and how far along it from the north or west corner (the middle when left out) */ facing: Side; door?: number;
  /** storeys above the ground floor included, and below it. Fewer are built when the house is too small for stairs */ storeys?: number; cellars?: number; /** a roof to walk on */ deck?: boolean;
  /** a gate of three tiles in place of the front door */ gate?: boolean; /** a second way out at the back: true, false, or left out for some of the time */ back?: boolean; /** sides without windows, because a neighbour stands there */ blind?: Side[];
  seed?: number; /** drawn by hand */ print?: Print;
}
/** A floor plan as text. One letter is one tile, north is up, the same letter is the same room. A space is no floor. */
export interface Print { levels: Record<number, string[]>; rooms: Record<string, string>; stairs?: Stair[]; /** pairs of letters without a wall between them */ open?: string[]; /** further things, in tiles from the corner */ put?: (Prop & { lv: number })[]; /** rooms that stay as they are */ bare?: string }
/** cells of a room are y * w + x */
export interface Room { id: number; lv: number; kind: string; /** which home it belongs to, -1 for none */ unit: number; tiles: number[] }
export interface Edge { x: number; y: number; lv: number; side: 'n' | 'w'; code: number }
export interface Unit { id: number; lv: number; rooms: number[]; beds: number; /** just inside its door */ x: number; y: number }
export interface Plan { spec: Spec; /** the levels it has: from <= lv <= to. The deck is not one of them */ from: number; to: number; rooms: Room[]; /** room id + 1 for every tile, 0 for none */ grid: Map<number, Uint8Array>; edges: Edge[]; doors: { a: number; b: number; x: number; y: number; lv: number; side: 'n' | 'w' }[]; /** building tiles, from its corner */ stairs: Stair[]; props: (Prop & { lv: number })[]; units: Unit[]; /** a step outside the front door */ out: { x: number; y: number } }
export interface Book { rooms: Record<string, RoomKind>; programs: Record<string, Program> }
export const BOOK: Book = { rooms: ROOMS, programs: PROGRAMS };

const WALL = 1, WINDOW = 2, DOOR = 4, RAIL = 9, GARAGE = 11, ARCH = 12, DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // n e s w
interface Box { u0: number; v0: number; u1: number; v1: number }
/** the smallest house with stairs, along the street and in depth */ const MINU = 8, MINV = 9;

export function planBuilding(s: Spec, book: Book = BOOK): Plan {
  const r = new Rng(hash(s.seed ?? s.id, s.id, 31)), W = s.w, H = s.h, along = s.facing === 'n' || s.facing === 's', U = along ? W : H, V = along ? H : W, program = book.programs[s.use] || book.programs.house; if (!s.print && !book.programs[s.use]) throw new Error('interiors: no program ' + s.use);
  const stairs = !s.print && U >= MINU && V >= MINV && ((s.storeys || 1) > 1 || !!s.cellars || !!s.deck), lvs = s.print ? Object.keys(s.print.levels).map(Number) : [], from = s.print ? Math.min(...lvs) : stairs ? -(s.cellars || 0) : 0, to = s.print ? Math.max(...lvs) : stairs ? (s.storeys || 1) - 1 : 0;
  const p: Plan = { spec: s, from, to, rooms: [], grid: new Map(), edges: [], doors: [], stairs: [], props: [], units: [], out: { x: 0, y: 0 } }, G = (lv: number) => p.grid.get(lv), kind = (R: Room) => { const k = book.rooms[R.kind]; if (!k) throw new Error('interiors: no room ' + R.kind); return k; };
  // ---------- u runs along the street, v from the front door to the back ----------
  const doorAt = Math.max(1, Math.min(U - 2 - (s.gate ? 2 : 0), s.door ?? (s.gate ? (U >> 1) - 1 : U >> 1))), flip = doorAt < U * .4 || doorAt < U * .6 && r.ch(.5) ? true : false; // the stairs go to the corner away from the door
  const xy = (u: number, v: number): [number, number] => { if (flip) u = U - 1 - u; return s.facing === 's' ? [u, H - 1 - v] : s.facing === 'n' ? [u, v] : s.facing === 'e' ? [W - 1 - v, u] : [v, u]; };
  const room = (lv: number, k: string, unit = -1) => { const R: Room = { id: p.rooms.length, lv, kind: k, unit, tiles: [] }; p.rooms.push(R); return R; };
  /** gives the free tiles of a box to a room */
  const fill = (R: Room, b: Box) => { const g = G(R.lv)!; for (let v = Math.max(0, b.v0); v < Math.min(V, b.v1); v++) for (let u = Math.max(0, b.u0); u < Math.min(U, b.u1); u++) { const [x, y] = xy(u, v), i = y * W + x; if (!g[i]) { g[i] = R.id + 1; R.tiles.push(i); } } };
  /** cuts a stretch in n pieces of at least min */
  const cut = (a: number, b: number, n: number, min: number) => { const o = [a]; for (let i = 1; i < n; i++) o.push(Math.max(o[i - 1] + min, Math.min(b - min * (n - i), Math.round(a + (b - a) * i / n + r.r(-1, 1))))); o.push(b); return o; };
  const strip = (lv: number, kinds: string[], b: Box, unit = -1) => { const w = b.u1 - b.u0, h = b.v1 - b.v0; if (w < 2 || h < 2 || !kinds.length) return; const wide = w >= h, l = wide ? w : h, n = Math.max(1, Math.min(kinds.length, Math.floor(l / 3))), c = cut(wide ? b.u0 : b.v0, wide ? b.u1 : b.v1, n, 2); for (let i = 0; i < n; i++) fill(room(lv, kinds[i], unit), wide ? { ...b, u0: c[i], u1: c[i + 1] } : { ...b, v0: c[i], v1: c[i + 1] }); };
  const open = new Set<string>(), joined = (a: Room, b: Room) => open.add(Math.min(a.id, b.id) + ',' + Math.max(a.id, b.id));
  let front: Room | null = null;

  function home(lv: number, b: Box, unit: number) { // one flat. Its door is at the far side, v1, where the corridor is
    const w = b.u1 - b.u0, h = b.v1 - b.v0, side = r.ch(.5); if (w * h < 24 || h < 5) { if (w >= 5 && h >= 4) fill(room(lv, 'bath', unit), side ? { u0: b.u0, u1: b.u0 + 2, v0: b.v1 - 2, v1: b.v1 } : { u0: b.u1 - 2, u1: b.u1, v0: b.v1 - 2, v1: b.v1 }); fill(room(lv, 'studio', unit), b); return; }
    if (w >= 6) { const a = Math.max(3, Math.min(w - 3, Math.round(w * r.r(.4, .5)))), u0 = side ? b.u0 : b.u1 - a, u1 = u0 + a, d = r.i(2, 3); fill(room(lv, 'bath', unit), { u0: side ? u0 : u1 - Math.min(a, 3), u1: side ? u0 + Math.min(a, 3) : u1, v0: b.v1 - d, v1: b.v1 }); const rest = h - d; if (rest >= 7) { const m = b.v0 + Math.round(rest * r.r(.42, .55)); fill(room(lv, 'bedroom', unit), { u0, u1, v0: b.v0, v1: m }); fill(room(lv, r.ch(.6) ? 'kids' : 'study', unit), { u0, u1, v0: m, v1: b.v1 - d }); } else fill(room(lv, 'bedroom', unit), { u0, u1, v0: b.v0, v1: b.v1 - d }); }
    else { const m = b.v0 + Math.round(h * r.r(.4, .5)); fill(room(lv, 'bath', unit), side ? { u0: b.u0, u1: b.u0 + 2, v0: b.v1 - 2, v1: b.v1 } : { u0: b.u1 - 2, u1: b.u1, v0: b.v1 - 2, v1: b.v1 }); fill(room(lv, 'bedroom', unit), { ...b, v1: m }); }
    fill(room(lv, 'flat', unit), b);
  }
  function storey(lv: number, f: Storey) {
    const core: Box = { u0: 0, u1: 6, v0: V - 3, v1: V }, all: Box = { u0: 0, u1: U, v0: 0, v1: V }, high = lv !== 0;
    if ('homes' in f || high && lv > 0) { // a corridor in front of the stairs
      const hall = room(lv, 'homes' in f ? 'corridor' : 'hall'); if (stairs) fill(hall, core); fill(hall, { ...all, v0: V - 5, v1: V - 3 }); const d = V - 5;
      if ('homes' in f) { strip(lv, r.ch(.5) ? ['store', 'wc'] : ['store'], { ...core, u0: 6, u1: U }); const n = Math.max(1, Math.round(U / 7.5)), c = cut(0, U, n, 4); for (let i = 0; i < n; i++) home(lv, { u0: c[i], u1: c[i + 1], v0: 0, v1: d }, lv * 32 + i); }
      else { const [main, ...rest] = f.rooms; strip(lv, rest, { ...core, u0: 6, u1: U }); const n = main === 'bedroom' || main === 'kids' ? Math.max(1, Math.min(3, Math.floor(U / 4))) : 1; if (n > 1) { const c = cut(0, U, n, 3); for (let i = 0; i < n; i++) fill(room(lv, i ? r.pick(['kids', 'study', 'bedroom']) : main), { u0: c[i], u1: c[i + 1], v0: 0, v1: d }); } else { const o = f.open && U >= 12 ? room(lv, f.open) : null; if (o) fill(o, { u0: U - Math.round(U * r.r(.28, .38)), u1: U, v0: 0, v1: d }); fill(room(lv, main), all); } } fill(hall, all); return;
    }
    const [k, ...rest] = f.rooms, main = room(lv, k), dl = flip ? U - 1 - doorAt : doorAt, tiny = V < 7 || U < 6; if (!lv) front = main; if (stairs) fill(room(lv, 'hall'), core);
    if (tiny) { if (U * V > 40 && rest.length) fill(room(lv, rest[0]), { ...all, v0: V - 2, u1: Math.min(U, 4) }); fill(main, all); return; }
    const sw = stairs ? 6 : r.i(3, 4), side = U >= sw + 7 && V >= 10 && dl > sw && r.ch(.45);
    if (side) strip(lv, rest, { u0: 0, u1: sw, v0: 0, v1: V - (stairs ? 3 : 0) }); else { const d = Math.max(3, Math.min(Math.max(5, V - 9), Math.round(V * r.r(.28, .4)))); strip(lv, rest, { u0: stairs ? 6 : 0, u1: U, v0: V - d, v1: V }); }
    if (f.open && U - (side ? sw : 0) >= 10) { const n = Math.round((U - (side ? sw : 0)) * r.r(.32, .42)), left = !side && dl > U / 2, o = room(lv, f.open); if (left ? dl > n : dl < U - n - (s.gate ? 2 : 0)) { fill(o, left ? { ...all, u1: n } : { ...all, u0: U - n }); joined(main, o); } }
    fill(main, all);
  }
  if (s.print) for (const lv of lvs) { const g = new Uint8Array(W * H), by: Record<string, Room> = {}, P = s.print; p.grid.set(lv, g); P.levels[lv].forEach((row, y) => { for (let x = 0; x < W && y < H; x++) { const c = row[x] || ' '; if (c === ' ') continue; const R = (by[c] ||= room(lv, P.rooms[c] || 'store')); g[y * W + x] = R.id + 1; R.tiles.push(y * W + x); } }); for (const q of P.open || []) if (by[q[0]] && by[q[1]]) joined(by[q[0]], by[q[1]]); }
  else for (let lv = from; lv <= to; lv++) { p.grid.set(lv, new Uint8Array(W * H)); storey(lv, lv < 0 ? program.cellar || { rooms: ['cellar', 'store'] } : lv ? r.pick(program.up || [{ rooms: ['store'] }]) : program.ground); }
  p.rooms.filter((R) => !R.tiles.length).forEach((R) => (R.kind = '')); // boxes that were already full
  // ---------- stairs: two flights beside each other, taking turns ----------
  if (s.print) p.stairs = s.print.stairs || []; else if (stairs) for (let lv = from; lv < to + (s.deck ? 1 : 0); lv++) { const even = (lv & 1) === 0, v = even ? V - 1 : V - 3, a = xy(1, v), b = xy(4, v), up = even ? [b[0] - a[0], b[1] - a[1]] : [a[0] - b[0], a[1] - b[1]]; p.stairs.push({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), lv, up: up[0] > 0 ? 'e' : up[0] < 0 ? 'w' : up[1] > 0 ? 's' : 'n' }); }
  /** tiles under or above a flight, and those that stay free: in front of doors and at the ends of stairs */
  const shut = new Map<number, Set<number>>(), keep = new Map<number, Set<number>>(); for (let lv = from; lv <= to + 1; lv++) { shut.set(lv, new Set()); keep.set(lv, new Set()); }
  for (const f of p.stairs) { const D = DIR['nesw'.indexOf(f.up)], len = f.len || 4, wd = f.w || 1, ns = !D[0], back = D[0] + D[1] < 0; for (let i = 0; i < len; i++) for (let j = 0; j < wd; j++) for (const lv of [f.lv, f.lv + 1]) shut.get(lv)?.add((f.y + (ns ? i : j)) * W + f.x + (ns ? j : i)); for (let j = 0; j < wd; j++) { const x = f.x + (ns ? j : 0), y = f.y + (ns ? 0 : j), a = [x + D[0] * (back ? 1 : len), y + D[1] * (back ? 1 : len)], b = [x - D[0] * (back ? len : 1), y - D[1] * (back ? len : 1)]; keep.get(f.lv + 1)?.add(a[1] * W + a[0]); keep.get(f.lv)?.add(b[1] * W + b[0]); } }
  // ---------- doors: every room gets a way to the entrance, through halls and main rooms where it can ----------
  const codes = new Map<string, Edge>(), edge = (x: number, y: number, d: number, lv: number, code: number) => { const e: Edge = { x: x + (d === 1 ? 1 : 0), y: y + (d === 2 ? 1 : 0), lv, side: d & 1 ? 'w' : 'n', code }; codes.set(e.x + ',' + e.y + e.side + lv, e); return e; };
  const codeOf = (x: number, y: number, d: number, lv: number) => codes.get((x + (d === 1 ? 1 : 0)) + ',' + (y + (d === 2 ? 1 : 0)) + (d & 1 ? 'w' : 'n') + lv)?.code || 0, id = (lv: number, x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : G(lv)![y * W + x]);
  for (let lv = from; lv <= to; lv++) {
    const rooms = p.rooms.filter((R) => R.lv === lv && R.kind), links = new Map<string, { x: number; y: number; d: number }[]>();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = id(lv, x, y); if (!a) { continue; } for (let d = 0; d < 4; d++) { const nx = x + DIR[d][0], ny = y + DIR[d][1], b = id(lv, nx, ny); if (a === b || b && d !== 1 && d !== 2) continue; edge(x, y, d, lv, WALL); if (!b || shut.get(lv)!.has(y * W + x) || shut.get(lv)!.has(ny * W + nx)) continue; const k = Math.min(a, b) - 1 + ',' + (Math.max(a, b) - 1); links.get(k)?.push({ x, y, d }) || links.set(k, [{ x, y, d }]); } }
    if (!rooms.length) continue; const start = lv === 0 && front ? front : rooms.find((R) => kind(R).hub) || rooms[0], got = new Set([(start as Room).id]);
    const put = (k: string, wide: boolean) => { const L = links.get(k)!, [a, b] = k.split(',').map(Number); const runs = L.filter((q) => L.some((o) => o !== q && o.d === q.d && Math.abs(o.x - q.x) + Math.abs(o.y - q.y) === 1)), from_ = runs.length > 2 ? runs.slice(1, -1) : L, q = from_[Math.floor(from_.length * r.r(.2, .8))]; const n = wide ? L.filter((o) => o.d === q.d && Math.abs(o.x - q.x) + Math.abs(o.y - q.y) <= 1) : [q]; for (const o of n) { edge(o.x, o.y, o.d, lv, wide ? ARCH : DOOR); keep.get(lv)!.add(o.y * W + o.x).add((o.y + DIR[o.d][1]) * W + o.x + DIR[o.d][0]); } p.doors.push({ a, b, x: q.x + (q.d === 1 ? 1 : 0), y: q.y + (q.d === 2 ? 1 : 0), lv, side: q.d & 1 ? 'w' : 'n' }); };
    for (;;) { let best = '', cost = 1e9, next = -1; for (const k of links.keys()) { const [a, b] = k.split(',').map(Number); if (got.has(a) === got.has(b)) continue; const A = p.rooms[got.has(a) ? a : b], B = p.rooms[got.has(a) ? b : a]; let c = kind(A).hub ? 0 : A === start ? 1 : /^(living|flat|studio|office|shop)$/.test(A.kind) ? 2 : 6; if (A.unit !== B.unit) c += (A.unit < 0 && /^(flat|studio)$/.test(B.kind) ? 0 : 200); else if (open.has(k)) c -= 3; c += (A.id * 7 + B.id) % 5 * .1; if (c < cost) { cost = c; best = k; next = B.id; } } if (next < 0) break; put(best, open.has(best)); got.add(next); }
    for (const k of open) if (links.has(k) && !p.doors.some((d) => d.lv === lv && d.a + ',' + d.b === k)) put(k, true);
    // homes
    for (const u of new Set(rooms.map((R) => R.unit))) if (u >= 0) { const d = p.doors.find((q) => q.lv === lv && (p.rooms[q.a].unit === u) !== (p.rooms[q.b].unit === u))!, inn = [[d.x, d.y], d.side === 'n' ? [d.x, d.y - 1] : [d.x - 1, d.y]].find(([x, y]) => p.rooms[id(lv, x, y) - 1]?.unit === u)!; p.units.push({ id: u, lv, rooms: rooms.filter((R) => R.unit === u).map((R) => R.id), beds: 0, x: s.x + inn[0] + .5, y: s.y + inn[1] + .5 }); }
  }
  // ways in from the street
  const F = 'nesw'.indexOf(s.facing), way = (x: number, y: number, d: number, code: number) => { edge(x, y, d, 0, code); keep.get(0)!.add(y * W + x); };
  { const at = (i: number): [number, number] => (s.facing === 's' ? [i, H - 1] : s.facing === 'n' ? [i, 0] : s.facing === 'e' ? [W - 1, i] : [0, i]); for (let i = 0; i < (s.gate ? 3 : 1); i++) { const [x, y] = at(doorAt + i); way(x, y, F, s.gate ? GARAGE : DOOR); if (!i) p.out = { x: s.x + x + DIR[F][0] + .5, y: s.y + y + DIR[F][1] + .5 }; }
    if (s.back ?? r.ch(.4)) { const B = (F + 2) % 4, L: [number, number][] = []; for (const R of p.rooms) if (R.lv === 0 && R.kind && !/^(bath|wc|bedroom|kids)$/.test(R.kind)) for (const t of R.tiles) { const x = t % W, y = Math.floor(t / W); if (!id(0, x + DIR[B][0], y + DIR[B][1]) && !shut.get(0)!.has(t)) L.push([x, y]); } if (L.length) { const [x, y] = r.pick(L); way(x, y, B, DOOR); } } }
  // ---------- furniture ----------
  const tall = new Set<string>();
  for (const R of p.rooms) { if (!R.kind || s.print?.bare && Object.entries(s.print.rooms).some(([c, k]) => k === R.kind && s.print!.bare!.includes(c))) continue; furnish(R); }
  for (const q of s.print?.put || []) p.props.push(q);
  function furnish(R: Room) {
    const K = kind(R), lv = R.lv, mine = new Set(R.tiles), no = new Set<number>(R.tiles.filter((t) => shut.get(lv)!.has(t))), must = R.tiles.filter((t) => keep.get(lv)!.has(t) && !no.has(t)), beds = p.units.find((u) => u.id === R.unit);
    /** the tiles nobody can stand on with this piece here; null when it does not fit */
    const foot = (k: string, x: number, y: number, rot: number): number[] | null => { const d = PROPS[k]; if (!d) throw new Error('interiors: no prop ' + k); const hw = rot & 1 ? d.hd : d.hw, hd = rot & 1 ? d.hw : d.hd, o: number[] = []; if (p.props.some((q) => { const e = PROPS[q.k]; return q.lv === lv && e.hw && Math.abs(q.x - x) < hw + (q.rot & 1 ? e.hd : e.hw) && Math.abs(q.y - y) < hd + (q.rot & 1 ? e.hw : e.hd); })) return null; for (let j = Math.floor(y - hd + .02); j <= Math.floor(y + hd - .02); j++) for (let i = Math.floor(x - hw + .02); i <= Math.floor(x + hw - .02); i++) if (!mine.has(j * W + i) || i < 0 || i >= W) return null; if (d.soft) return o; for (let j = Math.floor(y - hd - .5); j <= y + hd + .5; j++) for (let i = Math.floor(x - hw - .5); i <= x + hw + .5; i++) if (i + .5 > x - hw - .3 && i + .5 < x + hw + .3 && j + .5 > y - hd - .3 && j + .5 < y + hd + .3) { const t = j * W + i; if (i < 0 || i >= W || !mine.has(t)) continue; if (no.has(t) || keep.get(lv)!.has(t)) return null; o.push(t); } return o; };
    /** can everybody still get everywhere? */
    const free = (add: number[], face: number) => { const b = new Set([...no, ...add]); if (face >= 0 && (b.has(face) || !mine.has(face))) return false; const a = must[0] ?? R.tiles.find((t) => !b.has(t)); if (a === undefined) return false; const seen = new Set([a]), todo = [a]; while (todo.length) { const t = todo.pop()!, x = t % W; for (const [q, fine] of [[t + 1, x < W - 1], [t - 1, x > 0], [t + W, true], [t - W, true]] as [number, boolean][]) if (fine && mine.has(q) && !b.has(q) && !seen.has(q)) { seen.add(q); todo.push(q); } } return seen.size === R.tiles.length - R.tiles.filter((t) => b.has(t)).length; };
    const put = (k: string, x: number, y: number, rot: number, seat: string): boolean => {
      const a = foot(k, x, y, rot); if (!a) return false; const d = PROPS[k], c = [[0, 1], [-1, 0], [0, -1], [1, 0]][rot], past = (q: number, w: number) => (w > 0 ? Math.ceil(q + d.hd - .2) : w < 0 ? Math.floor(q - d.hd - .8) : Math.floor(q)), f = past(y, c[1]) * W + past(x, c[0]); if (!free(a, f)) return false;
      if (seat) { const sx = x + c[0] * (d.hd + .45), sy = y + c[1] * (d.hd + .45), b = foot(seat, sx, sy, (rot + 2) & 3); if (!b || !free([...a, ...b], -1)) return false; p.props.push({ k: seat, x: sx, y: sy, rot: (rot + 2) & 3, lv }); for (const t of b) no.add(t); }
      for (const t of a) no.add(t); p.props.push({ k, x, y, rot, lv }); if (d.cont === 'bedroom' && /bed/.test(k) && beds) beds.beds += k === 'dbed' ? 2 : 1; return true;
    };
    for (const word of K.things.split(' ')) {
      const m = /^([+#]?)(\w+)(?:&(\w+))?(?:\*(\d))?(\?)?$/.exec(word); if (!m) throw new Error('interiors: cannot read "' + word + '" in room ' + R.kind); const [, how, k, seat = '', n, maybe] = m, d = PROPS[k]; if (!d) throw new Error('interiors: no prop ' + k); if (maybe && r.ch(.5)) continue; const xs = R.tiles.map((t) => t % W), ys = R.tiles.map((t) => Math.floor(t / W)), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
      if (how === '#') { const sx = Math.max(1.6, d.hw * 2 + 1.1), sy = d.hd * 2 + (seat ? 2.1 : 1.5); let c = 0; for (let y = y0 + 1.6 + d.hd; y < y1 - 1.2 - d.hd - (seat ? .8 : 0) && c < 18; y += sy) for (let x = x0 + 1.4 + d.hw; x < x1 - 1.2 - d.hw && c < 18; x += sx) if (put(k, x, y, 0, seat)) c++; continue; }
      if (how === '+') { const L = [...R.tiles].filter((t) => [1, -1, W, -W].every((q) => mine.has(t + q))); for (let i = 0; i < 12 && L.length; i++) { const t = L.splice(Math.floor(r.f() * L.length), 1)[0]; if (put(k, t % W + .5, Math.floor(t / W) + .5, r.i(0, 1) * 2, seat)) break; } continue; }
      const spots: { x: number; y: number; rot: number; d: number; t: number[] }[] = [], len = Math.max(1, Math.ceil(d.hw * 2 - .15)); // along the walls
      for (const t of R.tiles) for (let q = 0; q < 4; q++) { const x = t % W, y = Math.floor(t / W), a = q & 1 ? [0, 1] : [1, 0], T: number[] = []; for (let i = 0; i < len; i++) { const X = x + a[0] * i, Y = y + a[1] * i; if (X >= W || !mine.has(Y * W + X) || codeOf(X, Y, q, lv) !== WALL) break; T.push(Y * W + X); } if (T.length < len) continue; const g = d.hd + .06; spots.push({ x: q & 1 ? (q === 1 ? x + 1 - g : x + g) : x + len / 2, y: q & 1 ? y + len / 2 : q === 0 ? y + g : y + 1 - g, rot: [0, 1, 2, 3][q], d: q, t: T }); }
      let left = +(n || 1); while (left > 0 && spots.length) { const q = spots.splice(Math.floor(r.f() * spots.length), 1)[0]; if (!put(k, q.x, q.y, q.rot, seat)) continue; left--; if (d.h > 1.15) for (const t of q.t) tall.add(lv + ',' + t + ',' + q.d); }
    }
    const lamp = K.lamp || 'ceil', n = Math.max(1, Math.round(R.tiles.length / 42)), order = [...R.tiles].sort((a, b) => (a % W - b % W) * (W >= H ? 1 : 0) + (Math.floor(a / W) - Math.floor(b / W)) * (W >= H ? 0 : 1)); for (let i = 0; i < n; i++) { const L = order.slice(Math.floor(order.length * i / n), Math.floor(order.length * (i + 1) / n)); p.props.push({ k: lamp, x: L.reduce((a, t) => a + t % W, 0) / L.length + .5, y: L.reduce((a, t) => a + Math.floor(t / W), 0) / L.length + .5, rot: 0, lv }); }
  }
  // ---------- windows, where nothing tall stands ----------
  const dark = new Set((s.blind || []).map((q) => 'nesw'.indexOf(q))); for (const R of p.rooms) if (R.kind && R.lv >= 0 && !kind(R).blind) for (const t of R.tiles) { const x = t % W, y = Math.floor(t / W); for (let d = 0; d < 4; d++) { if (dark.has(d) || id(R.lv, x + DIR[d][0], y + DIR[d][1]) || codeOf(x, y, d, R.lv) !== WALL || tall.has(R.lv + ',' + t + ',' + d)) continue; const i = d & 1 ? y : x, n = d & 1 ? H : W, glass = program.glass && R === front && d === F && !s.print; if (i > 0 && i < n - 1 && (glass || i % 3 === 1 || R.tiles.length < 14 && i % 3 === 2 && r.ch(.4))) edge(x, y, d, R.lv, WINDOW); } }
  if (s.deck && (stairs || s.print)) { const lv = to + 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let d = 0; d < 4; d++) if (x + DIR[d][0] < 0 || y + DIR[d][1] < 0 || x + DIR[d][0] >= W || y + DIR[d][1] >= H) edge(x, y, d, lv, RAIL); }
  p.edges = [...codes.values()]; return p;
}
