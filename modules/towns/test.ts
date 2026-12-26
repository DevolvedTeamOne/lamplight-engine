// The rules of the town tools, without a browser: every style and pattern gives a map that can be walked, the same spec gives the same map, and the document survives JSON.
import { Edge, type Cell } from '../../src/api';
import { PROPS } from '../../src/props';
import { map } from '../../examples/towns/map';
import { STYLES, LANDS, KINDS, GROUNDS, checkMap, furniture, landOf, layMap, townMap } from './index';
import { pieces } from './roads';
import type { BuildingDoc, MapDoc, MapSpec, TownMap } from './types';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const throws = (f: () => unknown) => { try { f(); return ''; } catch (e: any) { return String(e.message); } };
const hashOf = (c: Cell) => JSON.stringify(c), sample = (m: TownMap, n = 6) => { let s = ''; const N = m.land.N; for (let i = 0; i < n; i++) s += hashOf(m.land.genCell((i * 3 + 1) % N, (i * 5 + 2) % N)); return s; };

// ---------- one small town in every style ----------
const small = (style: string, seed: number): MapSpec => ({ seed, cells: 8, region: 'home', start: 'sq', home: 'home', land: Object.keys(LANDS)[seed % 5], towns: [{ id: 'a', name: 'A', style, x: 256, y: 256, r: 130, landmarks: [{ id: 'sq', name: 'Square', ground: Object.keys(GROUNDS)[seed % 4] }, { id: 'home', name: 'Home', kind: 'cottage' }] }] });
for (const [i, style] of Object.keys(STYLES).entries()) for (const seed of [i + 1, i + 40]) {
  const m = townMap(small(style, seed)), wrong = checkMap(m.land), n = m.buildings.length; ok(!wrong.length && !m.notes.length && n >= 12, `${style} ${seed}: ${n} buildings, all doors in reach ${[...wrong, ...m.notes].join('; ')}`);
  ok(pieces({ nodes: m.nodes, links: m.links }).every((p) => p === 0), `${style} ${seed}: the streets hang together`);
}
// a hamlet smaller than one block of its style, with a road to it
for (const style of Object.keys(STYLES)) for (const seed of [2, 9]) { const say = (s: string) => `hamlet, ${style} ${seed}: ${s}`; let e = '', n = 0; try { const m = townMap({ seed, cells: 8, region: 'home', start: 'h', home: 'h', towns: [{ id: 'a', name: 'A', style, x: 256, y: 256, r: 45, landmarks: [{ id: 'h', name: 'Home', kind: 'cottage' }] }], roads: [{ from: 'a', to: [500, 256] }] }); n = m.streets.length; e = checkMap(m.land).join('; '); } catch (x: any) { e = x.message; } ok(!e && n > 1, say(`${n} streets, everything in reach ${e}`)); }

{ const m = townMap({ ...small('works', 4), start: 'a', home: 'a', towns: [{ ...small('works', 4).towns[0], r: 60, landmarks: [{ id: 'sq', name: 'Square', ground: 'square' }] }] }); ok(!checkMap(m.land).length && m.land.start.x, 'a town that is nearly too small still works, also when the start is only the town'); }

// ---------- always the same ----------
const spec = small('oldtown', 7), a = layMap(spec), text = JSON.stringify(a), m = landOf(a); ok(text === JSON.stringify(layMap(spec)), 'the same spec gives the same document'); ok(JSON.stringify(layMap({ ...spec, seed: 8 })) !== text, 'another seed gives another one');
ok(sample(m) === sample(landOf(JSON.parse(text))), 'a document that went through JSON gives the same cells'); ok(sample(m) === sample(m), 'and a cell that is asked for twice is the same');
{ const t = performance.now(); for (let i = 0; i < 5; i++) landOf(map.doc); const ms = (performance.now() - t) / 5; ok(ms < 150, `a map of ${map.buildings.length} buildings is ready again in ${ms.toFixed(0)} ms, so an editor can call landOf after every change`); }

// ---------- what a game asks ----------
const ash = map.doc.towns[0], far = map.doc.towns[4], way = map.route(ash.x, ash.y, far.x, far.y)!; ok(way && way.length > 10, 'there is a way by road from the first town to the fifth'); ok(way.every((p) => map.streetAt(p.x, p.y, 12)), 'and it stays on the roads');
{ const wide = new Map(map.streets.map((s) => [s.id, s])), solid = map.doc.props.filter((p) => PROPS[p.k] && !PROPS[p.k].soft && PROPS[p.k].hw), grid = new Map<string, typeof solid>(); for (const p of solid) { const k = `${p.x >> 4},${p.y >> 4}`; (grid.get(k) || grid.set(k, []).get(k)!).push(p); } let n = 0, hit = 0, off = 0, where = '';
  for (const l of map.links) for (const from of [l.a, l.b]) { const L = map.lane(l.id, from), half = wide.get(l.street)!.look.half, start = map.nodes[from]; if (L.length < 2 || Math.hypot(L[0][0] - start.x, L[0][1] - start.y) > l.len * 0.5 + half + 2) off++; for (const [x, y] of L) { n++; if (map.streetAt(x, y, half) === null) off++; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of grid.get(`${(x >> 4) + i},${(y >> 4) + j}`) || []) { const D = PROPS[p.k], hx = p.rot & 1 ? D.hd : D.hw, hy = p.rot & 1 ? D.hw : D.hd; if (Math.abs(p.x - x) < hx + 0.7 && Math.abs(p.y - y) < hy + 0.7) { hit++; where += ` ${p.k} ${p.of} ${Math.round(p.x)},${Math.round(p.y)}`; } } } }
  ok(!off && !hit, `every stretch of road has a lane each way, on the road and clear of parked cars and lamps (${n} points, ${hit} blocked, ${off} off the road)${where}`); const l = map.links.find((q) => q.pts.length === 2 && q.pts[0][1] === q.pts[1][1] && q.pts[0][0] < q.pts[1][0])!, y = l.pts[0][1]; ok(map.lane(l.id, l.a)[0][1] > y && map.lane(l.id, l.b)[0][1] < y && map.lane(l.id, l.a, true)[0][1] < y, 'driving is on the right, or on the left if asked'); }
const food = map.near(ash.x, ash.y, 150, 'food'); ok(food.length > 1 && food.every((b) => b.use === 'food') && Math.hypot(food[0].x - ash.x, food[0].y - ash.y) <= Math.hypot(food[food.length - 1].x - ash.x, food[food.length - 1].y - ash.y) + 20, 'near() finds places to eat, the closest first');
ok(map.sites.every((s) => map.site(s.id) === s) && new Set(map.buildings.map((b) => b.id)).size === map.buildings.length, 'sites and buildings are found by id'); ok(map.buildings.every((b) => map.land.districtAt(b.hall.x, b.hall.y)), 'every building is in a quarter');

// ---------- changed by hand ----------
const at = (t: TownMap, x: number, y: number) => { const c = t.land.genCell(x >> 6, y >> 6), i = (y & 63) * 64 + (x & 63); return { c, mat: c.mat[i], in: c.fl[i] & 1, wn: c.wn[i], ww: c.ww[i] }; };
const doc: MapDoc = { v: 1, seed: 1, cells: 4, land: 'green', country: { name: 'Fields', region: 'wild' }, start: [40, 40], home: [40, 40], towns: [], quarters: [], water: [], streets: [], patches: [], buildings: [], walls: [], props: [], trees: [], paint: [], spots: [], sites: [] };
const b: BuildingDoc = { id: 5, kind: 'house', x: 60, y: 60, w: 12, h: 10, facing: 's', door: 6, storeys: 2, H: 6, roof: 'gable', ext: 'siding', extCol: '#9aa6a0', roofCol: '#4a4a58', inCol: '#c2b8a2', name: '', quarter: '' };
const inHouse = (t: TownMap) => [0, 1].flatMap((i) => [0, 1].flatMap((j) => t.land.genCell(i, j).props.map((p) => ({ ...p, x: p.x, y: p.y })))).filter((p) => p.x > 60 && p.x < 72 && p.y > 60 && p.y < 70);
const one = landOf({ ...doc, buildings: [b] }); ok(!checkMap(one.land).length && at(one, 66, 70).wn === Edge.Door && at(one, 61, 61).in, 'a document written by hand works, also with a house on the corner of four cells');
const items = furniture(one.building(5)!, KINDS.house), bare = landOf({ ...doc, buildings: [{ ...b, bare: true }], props: items }); ok(items.length > 4 && items.every((p) => p.of === 'b5') && !inHouse(landOf({ ...doc, buildings: [{ ...b, bare: true }] })).length, 'a bare house is empty, and its furniture can be had as a list');
ok(JSON.stringify(inHouse(one).map((p) => p.k).sort()) === JSON.stringify(inHouse(bare).map((p) => p.k).sort()), 'which put back gives the same rooms');
const up = landOf({ ...doc, buildings: [b], props: [{ k: 'crate', x: 63, y: 63, rot: 0, lv: 1 }], spots: [{ tag: 'x', x: 63, y: 63, lv: 1 }] }).land.genCell(0, 0).floors![1]; ok(up.props.some((p) => p.k === 'crate') && up.spots.some((s) => s.tag === 'x'), 'things can be put upstairs');
ok(!throws(() => sample(landOf({ ...doc, buildings: [{ ...b, kind: 'nope' }, { ...b, id: 6, x: 90, ext: 'nope' }], props: [{ k: 'nope', x: 40, y: 40, rot: 0 }], patches: [{ mat: 'nope', x: 1, y: 1, w: 9, h: 9 }], trees: [{ k: 'nope', x: 50, y: 50, s: 1 }] }))), 'names nobody knows are skipped, so a file from a newer version still opens');
ok(at(landOf({ ...doc, patches: [{ mat: 'cobble', x: 10, y: 10, w: 200, h: 3 }] }), 150, 11).mat === at(landOf({ ...doc, patches: [{ mat: 'cobble', x: 10, y: 10, w: 200, h: 3 }] }), 12, 11).mat, 'ground runs on across cells');

// ---------- your own ----------
const mine = townMap({ ...small('midtown', 3), styles: { midtown: { ...STYLES.midtown, mix: { main: { kiosk: 1 }, centre: { kiosk: 1 }, edge: { kiosk: 1 } } } }, kinds: { kiosk: { ...KINDS.shop, w: [6, 7], d: [5, 6], storeys: [1, 1] } } }, { inside: (p, q) => { p.prop('crate', q.x + 2, q.y + 2); } });
ok(mine.buildings.filter((q) => q.kind === 'kiosk').length > 20 && !checkMap(mine.land).length, 'own kinds and changed styles are used'); ok(Array.from({ length: 64 }, (_, i) => mine.land.genCell(i & 7, i >> 3)).flatMap((c) => c.props).filter((p) => p.k === 'crate').length >= mine.buildings.length * 0.9, 'inside() furnishes them');

// ---------- mistakes ----------
ok(/No style called gird.*midtown/.test(throws(() => layMap(small('gird', 1)))), 'a wrong style name is told, with the right ones'); ok(/No building kind called hut/.test(throws(() => layMap({ ...spec, towns: [{ ...spec.towns[0], landmarks: [{ id: 'q', name: 'Q', kind: 'hut' }] }] }))), 'so is a wrong building'); ok(/start is nowhere/.test(throws(() => layMap({ ...spec, start: 'nowhere' }))), 'and a start that does not exist'); ok(/Two things are called/.test(throws(() => layMap({ ...spec, towns: [spec.towns[0], { ...spec.towns[0], x: 100 }] }))), 'and an id used twice');
const w = landOf({ ...doc, walls: [{ x: 30, y: 30, side: 'n', len: 20, code: Edge.HighWall }, { x: 30, y: 50, side: 'n', len: 20, code: Edge.HighWall }, { x: 30, y: 30, side: 'w', len: 20, code: Edge.HighWall }, { x: 50, y: 30, side: 'w', len: 20, code: Edge.HighWall }], sites: [{ id: 's', name: 'Outpost', kind: 'camp', x: 90, y: 90, w: 9, h: 9, at: { x: 95, y: 95 }, gate: 's', quarter: '', seed: 1 }] }); ok(checkMap(w.land).some((s) => s.includes('Outpost')), 'checkMap says when a place cannot be reached');
ok(!checkMap(map.land).length && map.notes.length === 0, 'the example map has nothing to fix');
console.log(bad ? `${bad} failed` : 'towns: all good'); process.exit(bad ? 1 : 0);
