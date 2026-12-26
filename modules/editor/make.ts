// New entries for a map: a house with fitting walls that turns to its street, a road in a known look, a copy of something.
import { GROUND } from '../../src/tex';
import { Rng, col } from '../../src/util';
import { GTINT } from '../../src/world';
import { along, length, nearest } from '../towns/geo';
import { KINDS, NAMES } from '../towns/kinds';
import { layMap } from '../towns/plan';
import { ROADS, STYLES } from '../towns/styles';
import type { BuildingDoc, Kind, MapDoc, RoadLook, Side, Street } from '../towns/types';
import { Stroke, boxOf, family, listOf, moved, patchOf, type Draft, type Entry, type List, type Ref } from './state';

export type XY = [number, number];
/** The floor tint that comes closest to what a surface looks like outside. Rooms take their colour from the tint alone. */
export function tintOf(mat: string): number { const c = col(GROUND[mat] || '#777777'); let b = 0, bd = 9; GTINT.forEach((t, i) => { const d = Math.hypot(t[0] - c[0], t[1] - c[1], t[2] - c[2]); if (d < bd) { bd = d; b = i; } }); return b; }
export const SIDES: Side[] = ['n', 'e', 's', 'w'];
/** the kinds this page knows; a game's own can be added */ export const kinds: Record<string, Kind> = KINDS;
export const reach = (s: { look: RoadLook }) => s.look.half + s.look.walk;
/** The street nearest to a point, with the place on it. */
export function streetNear(doc: MapDoc, x: number, y: number, max = 40) { let b: { s: Street; d: number; x: number; y: number } | null = null; for (const s of doc.streets) { if (s.pts.length < 2) continue; const n = nearest(s.pts, x, y), d = n.d - reach(s); if (d < max && (!b || d < b.d)) b = { s, d, x: n.x, y: n.y }; } return b; }
/** Which way a house should look: at its street, or at the viewer when there is none. */
export function facingAt(doc: MapDoc, x: number, y: number): Side { const n = streetNear(doc, x, y); if (!n) return 's'; const dx = n.x - x, dy = n.y - y; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : dy > 0 ? 's' : 'n'; }
/** Width along x and depth along y of an ordinary building of a kind that looks to one side. */
export function sizeOf(kind: string, facing: Side, seed: number): XY { const k = kinds[kind] || KINDS.house, r = new Rng((seed % 997) / 997), a = r.i(k.w[0], k.w[1]), b = r.i(k.d[0], k.d[1]); return facing === 'n' || facing === 's' ? [a, b] : [b, a]; }
const wide = (b: { w: number; h: number; facing: Side }) => (b.facing === 'n' || b.facing === 's' ? b.w : b.h);
export const doorMid = (b: { w: number; h: number; facing: Side }) => Math.max(1, Math.floor(wide(b) / 2));
export function building(id: number, kind: string, x: number, y: number, w: number, h: number, facing: Side, style: string, seed: number): BuildingDoc {
  const k = kinds[kind] || KINDS.house, S = STYLES[style] || STYLES.midtown, r = new Rng((seed * 7 % 991) / 991), W = k.own ? undefined : S.walls, one = (a?: string[], b?: string[], c = '#a09a8c') => { const l = a?.length ? a : b?.length ? b : [c]; return l[r.i(0, l.length - 1)]; };
  const storeys = k.storeys ? r.i(k.storeys[0], k.storeys[1]) : 1, word = k.words ? `${r.pick(NAMES)} ${r.pick(k.words)}` : k.names ? r.pick(k.names) : '', [col, back] = k.signCols || ['#f4e4b8', '#2c3440'];
  const b: BuildingDoc = { id, kind, x: Math.round(x), y: Math.round(y), w, h, facing, door: 0, storeys, H: Math.round((storeys > 1 ? storeys * 3 : k.storey || 3) * 10) / 10, roof: (k.own ? k.roof : S.walls?.roof && k.use === 'home' && !k.roof ? S.walls.roof : k.roof) || 'gable', ext: one(k.ext, W?.ext, 'siding'), extCol: one(k.cols, W?.cols), roofCol: one(k.roofs, W?.roofs, '#4a4a5c'), inCol: one(k.inCol, undefined, '#c2b8a2'), name: word || k.type[0].toUpperCase() + k.type.slice(1), quarter: '' };
  b.door = doorMid(b); if (word) b.sign = { text: word.toUpperCase().slice(0, 18), col, back, lit: !!k.lit }; return b;
}
/** The quarter turn after this one, for a building: the plot turns with it. */
export function turned(b: BuildingDoc): BuildingDoc { const ns = b.facing === 'n' || b.facing === 's'; const f = SIDES[(SIDES.indexOf(b.facing) + 1) % 4], cx = b.x + b.w / 2, cy = b.y + b.h / 2; const o = { ...b, facing: f, w: b.h, h: b.w, x: Math.round(cx - b.h / 2), y: Math.round(cy - b.w / 2) }; return { ...o, door: Math.max(0, Math.min(ns ? b.door : wide(b) - 1 - b.door, wide(o) - 2)) }; }
/** The same quarter turn for whatever belongs to the building b, inside and in the garden. n is turned(b). */
export function turnedWith<L extends List>(l: L, it: Entry[L], b: BuildingDoc, n: BuildingDoc): Entry[L] {
  const o: any = { ...it }, r = (v: number) => Math.round(v * 100) / 100, p = (x: number, y: number): XY => [r(n.x + b.h - (y - b.y)), r(n.y + (x - b.x))], box = (x: number, y: number, w: number, h: number) => { const [a, c] = p(x, y + h); return { x: a, y: c, w: h, h: w }; };
  if (o.pts) return { ...o, pts: o.pts.map((q: XY) => p(q[0], q[1])) }; if (l === 'walls') { const [x, y] = p(o.x, o.y); return o.side === 'n' ? { ...o, x, y, side: 'w' } : { ...o, x: x - o.len, y, side: 'n' }; }
  if (l === 'stairs') { const [x0, y0, x1, y1] = boxOf('stairs', o), q = box(x0, y0, x1 - x0, y1 - y0); return { ...o, x: q.x, y: q.y, up: SIDES[(SIDES.indexOf(o.up) + 1) % 4] }; }
  if (o.rows) { const s = new Stroke(); for (const [x, y, len] of o.rows) for (let i = 0; i < len; i++) { const q = box(x + i, y, 1, 1); s.addRows([[q.x, q.y, 1]]); } const t = patchOf(o.mat, s.rows()); return { ...o, ...t }; }
  if (o.w !== undefined) return { ...o, ...box(o.x, o.y, o.w, o.h) }; const [x, y] = p(o.x, o.y); return { ...o, x, y, ...(l === 'props' ? { rot: (o.rot + 1) % 4 } : {}), ...(o.data && 'a' in o.data ? { data: { ...o.data, a: (o.data.a + Math.PI / 2) % (Math.PI * 2) } } : {}) };
}
export const fitDoor = (b: BuildingDoc): BuildingDoc => ({ ...b, door: Math.max(0, Math.min(b.door, wide(b) - 2)) });

/** The looks a road can have, by name: every country road, then the main and side streets of every style. */
export const LOOKS: Record<string, { name: string; cls: Street['cls']; look: RoadLook }> = Object.fromEntries([
  ...Object.entries({ road: 'Country road', highway: 'Highway', track: 'Dirt track' }).map(([k, name]) => [k, { name, cls: k, look: ROADS[k as keyof typeof ROADS] }]),
  ...Object.entries({ midtown: 'Town', suburb: 'Suburb', neon: 'City', works: 'Works', oldtown: 'Old town', canals: 'Canal town', rings: 'Boulevard', village: 'Village', frontier: 'Frontier' }).filter(([k]) => STYLES[k]).flatMap(([k, name]) => (['main', 'side'] as const).map((c) => [k + '.' + c, { name: `${name}, ${c} street`, cls: c, look: STYLES[k][c] }])),
]);

/** Copies entries, shifted, with new numbers for buildings, and what belongs to them. Returns the copies of what was asked for. */
export function copy(d: Draft, from: Ref[], dx: number, dy: number): Ref[] {
  const out: Ref[] = [], ids = new Map<string, string>(), all = [...from].sort((a, b) => +(b.list === 'buildings') - +(a.list === 'buildings')), seen = new Set<any>();
  for (const r of all) { if (seen.has(r.it)) continue; seen.add(r.it); let it: any = moved(r.list, r.it as any, dx, dy); if (r.list === 'buildings') { const id = d.nextId('buildings'); ids.set('b' + it.id, 'b' + id); it = { ...it, id }; } if (r.list === 'streets') it = { ...it, id: d.nextId('streets') }; if (it.of) { const of = ids.get(it.of); it = { ...it, of }; if (!of) delete it.of; } d.list(r.list).push(it); out.push({ list: r.list, it }); }
  return out.filter((r) => !(r.it as any).of);
}
/** What is copied along when these are copied. */
export const withFamily = (doc: MapDoc, refs: Ref[]) => { const s = new Set<any>(), o: Ref[] = []; for (const r of refs) for (const q of family(doc, r)) if (!s.has(q.it)) { s.add(q.it); o.push(q); } return o; };

// ---------- whole places at once ----------
/** Puts everything from another map into a draft. Numbers and ids are made new, so nothing collides. */
export function merge(d: Draft, m: MapDoc) {
  const b0 = d.nextId('buildings') - 1, s0 = d.nextId('streets') - 1, of = (o: any) => (/^b\d+$/.test(o.of || '') ? { ...o, of: 'b' + (+o.of.slice(1) + b0) } : o);
  for (const s of m.streets) d.list('streets').push({ ...s, id: s.id + s0 }); for (const b of m.buildings) d.list('buildings').push({ ...b, id: b.id + b0, ...(b.street !== undefined ? { street: b.street + s0 } : {}) });
  for (const l of ['water', 'patches', 'walls', 'props', 'trees', 'paint', 'spots', 'stairs'] as const) for (const it of listOf(m, l)) (d.list(l) as any[]).push(of(it));
  const more = <T>(a: T[], b: T[]) => (b.length ? [...a, ...b] : a); d.doc.towns = more(d.doc.towns, m.towns); d.doc.quarters = more(d.doc.quarters, m.quarters); d.doc.sites = more(d.doc.sites, m.sites.map((s) => ({ ...s, ...(s.building !== undefined ? { building: s.building + b0 } : {}) })));
}
/** an id nobody uses yet */
const fresh = (doc: MapDoc, k: string) => { const S = new Set([...doc.towns, ...doc.quarters, ...doc.sites].map((v) => v.id)); let n = 1; while (S.has(k + n)) n++; return k + n; };
const base = (doc: MapDoc, x: number, y: number, seed: number) => ({ seed, cells: doc.cells, land: doc.land, region: doc.country.region, country: doc.country, start: [x, y] as XY, home: [x, y] as XY });
/** A town of a style, r metres from the middle to the edge. */
export const town = (doc: MapDoc, x: number, y: number, r: number, style: string, name: string, seed: number): MapDoc => layMap({ ...base(doc, x, y, seed), towns: [{ id: fresh(doc, 'town'), name, style, x, y, r }] });
/** A park, a market, a farm and so on, around a point. */
export const place = (doc: MapDoc, x: number, y: number, ground: string, name: string, seed: number): MapDoc => layMap({ ...base(doc, x, y, seed), towns: [], places: [{ id: fresh(doc, ground), name, x, y, ground }] });
export const TOWN_NAMES = 'Ashwick Brookend Calder Dunmere Eastfold Fernhill Greyholt Hartley Inverley Kestwick Lowmarsh Millbeck Northam Oakhurst Pinefield Ravensby Southgate Thornby Underhill Westering'.split(' ');

/** Houses on both sides of a road, wherever there is room. */
export function lots(d: Draft, s: Street, style: string, seed: number): number {
  const S = STYLES[style] || STYLES.midtown, r = new Rng((seed * 13 % 9973) / 9973), mix = s.cls === 'main' ? S.mix.main : S.mix.edge, L = length(s.pts), taken = d.doc.buildings.map((b) => ({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.h })); let n = 0;
  const free = (x: number, y: number, w: number, h: number, gap: number) => x > 2 && y > 2 && !taken.some((q) => x < q.x1 + gap && x + w > q.x0 - gap && y < q.y1 + gap && y + h > q.y0 - gap) && !d.doc.streets.some((q) => { const R = reach(q) + 0.5; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) if (nearest(q.pts, x + (w * i) / 4, y + (h * j) / 4).d < R) return true; return false; }) && !d.doc.water.some((q) => (q.rx ? Math.hypot((x + w / 2 - q.pts[0][0]) / (q.rx + w / 2), (y + h / 2 - q.pts[0][1]) / ((q.ry || q.rx) + h / 2)) < 1 : nearest(q.pts, x + w / 2, y + h / 2).d < q.w / 2 + Math.max(w, h) / 2 + 1));
  for (const hand of [1, -1]) for (let t = 6; t < L - 5;) {
    const p = along(s.pts, t), nx = -p.dy * hand, ny = p.dx * hand, facing: Side = Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 'w' : 'e') : ny > 0 ? 'n' : 's', kind = weighted(mix, r), k = kinds[kind] || KINDS.house, sd = r.i(1, 9000), [w, h] = sizeOf(kind, facing, sd), back = k.setback ?? 0; let up = 0;
    for (let e = 0; e < 7 && !up; e++) { const out = reach(s) + 1 + back + e, x = Math.round(p.x + nx * out + (Math.abs(nx) > Math.abs(ny) ? (nx > 0 ? 0 : -w) : -w / 2)), y = Math.round(p.y + ny * out + (Math.abs(nx) > Math.abs(ny) ? -h / 2 : ny > 0 ? 0 : -h)); if (!free(x, y, w, h, 1)) continue; d.add('buildings', { ...building(d.nextId('buildings'), kind, x, y, w, h, facing, style, sd), street: s.id }); taken.push({ x0: x, y0: y, x1: x + w, y1: y + h }); up = Math.abs(nx) > Math.abs(ny) ? h : w; n++; }
    t += up ? up + r.i(Math.max(1, S.gap[0]), Math.max(1, S.gap[1])) : 3;
  }
  return n;
}
const weighted = (m: Record<string, number>, r: Rng) => r.weighted(Object.entries(m));
