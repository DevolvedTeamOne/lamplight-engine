// The editor's document without a browser: undo, brushes, moving things with what belongs to them, whole towns set into a map, houses along a road.
import { landOf } from '../towns/index';
import type { MapDoc } from '../towns/types';
import { LOOKS, building, copy, lots, merge, place, reach, town, turned, turnedWith } from './make';
import { dig, isInside, rooms, takeApart } from './rooms';
import { Draft, Store, Stroke, blank, boxOf, changes, family, mend, moved, patchOf, type Box } from './state';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), cells = (d: MapDoc) => { const m = landOf(d); let s = ''; for (const [i, j] of [[7, 7], [8, 8], [8, 7], [3, 3]]) s += JSON.stringify(m.land.genCell(i, j)); return s; };

// ---------- edits and undo ----------
{
  const s = new Store(blank()), seen: (Box[] | null)[] = []; s.onChange = (w) => seen.push(w); const start = JSON.stringify(s.doc), empty = cells(s.doc);
  s.edit('Tree', (d) => d.add('trees', { x: 510, y: 510, k: 'oak', s: 1 })); const one = JSON.stringify(s.doc); ok(s.doc.trees.length === 1 && s.sel.length === 1 && s.canUndo === 'Tree', 'an edit adds a tree and selects it'); ok(same(seen.at(-1), [[509.5, 509.5, 510.5, 510.5]]), 'and says where the map changed');
  s.edit('House', (d) => d.add('buildings', building(d.nextId('buildings'), 'house', 520, 520, 10, 8, 's', 'suburb', 3))); ok(cells(s.doc) !== empty, 'the world has a house now');
  s.begin('Move'); for (let i = 1; i < 6; i++) s.show((d) => { const r = d.list('trees')[0]; d.sel = [d.swap({ list: 'trees', it: r }, moved('trees', r, i, 0))]; }); s.end(); ok(s.doc.trees[0].x === 515, 'a drag starts from where the thing was, however often it is shown');
  s.undo(); ok(s.doc.trees[0].x === 510 && s.doc.buildings.length === 1, 'the whole drag is one step of undo'); s.undo(); ok(JSON.stringify(s.doc) === one, 'the house is gone again'); s.undo(); ok(JSON.stringify(s.doc) === start && s.canUndo === null && cells(s.doc) === empty, 'and the tree, down to the same world as before');
  s.redo(); s.redo(); s.redo(); ok(s.doc.trees[0].x === 515 && s.canRedo === null, 'redo brings all of it back'); s.undo(); s.edit('Other', (d) => d.add('props', { x: 1, y: 1, k: 'bench', rot: 0, s: 1 })); ok(s.canRedo === null, 'a new edit ends the redo');
  s.begin('Drag'); s.show((d) => d.list('trees').pop()); s.cancel(); ok(s.doc.trees.length === 1 && s.canUndo === 'Other', 'a cancelled drag leaves nothing behind'); const n = s.rev; s.undo(); ok(s.rev > n, 'an undo counts as a change, so it is saved');
}
// ---------- brushes ----------
{
  const s = new Stroke(); s.line(10, 10, 20, 10, 3); const r = s.rows(); ok(r.length === 3 && r[1][0] <= 9 && r[1][2] >= 12, 'a stroke of a round brush is one band without gaps'); const p = patchOf('sand', r); ok(p.h === 3 && p.w >= 12 && p.mat === 'sand', 'the patch fits around it');
  const e = new Stroke(); e.dab(0, 0, 5); ok(e.rows(1024).every(([x, y]) => x >= 0 && y >= 0), 'nothing is painted outside of the map'); const m = moved('patches', p, 5, 2); ok(m.x === p.x + 5 && m.rows![0][1] === p.rows![0][1] + 2 && p.rows![0][0] === r[0][0], 'a painted patch moves with its rows, and the old one stays as it was');
}
// ---------- houses and what belongs to them ----------
{
  const doc = town(blank(), 512, 512, 110, 'suburb', 'Test', 4), b = doc.buildings.find((q) => family(doc, { list: 'buildings', it: q }).length > 1)!; ok(b, 'houses of a town have gardens and fences of their own');
  const d = new Draft(doc), fam = family(doc, { list: 'buildings', it: b }), made = copy(d, fam, 200, 0), nb = made.find((r) => r.list === 'buildings')!.it as typeof b; ok(made.length === 1 && nb.id !== b.id && family(d.doc, made[0]).length === fam.length, 'a copy of a house has its own number, and its garden belongs to the copy'); ok(doc.buildings.every((q) => q.id !== nb.id), 'the document it came from is untouched');
  let t = b; for (let i = 0; i < 4; i++) t = turned(t); ok(t.facing === b.facing && t.w === b.w && Math.abs(t.x - b.x) <= 1, 'four turns bring a house back to where it was');
}
// ---------- rooms, floors and cellars ----------
{
  const inside = rooms(), faces = ['s', 'e', 'n', 'w'] as const, sorted = (l: any[]) => l.map((v) => JSON.stringify(v, Object.keys(v).sort())).sort().join(), show = (d: MapDoc) => { const L = landOf(d, { inside }).land; let s = ''; for (let j = 7; j < 9; j++) for (let i = 7; i < 9; i++) { const c = L.genCell(i, j); for (const lv of [0, ...Object.keys(c.floors || {}).map(Number).sort((a, b) => a - b)]) { const f = lv ? c.floors![lv] : c; s += lv + [f.mat, f.wn, f.ww].join('|') + f.fl.join() + sorted(f.props.map((p) => ({ ...p, x: Math.round(p.x * 100), y: Math.round(p.y * 100) }))); } s += sorted((c.stairs || []).map((q) => ({ x: q.x, y: q.y, lv: q.lv, up: q.up }))); } return s; };
  let same_ = 0, n = 0, turnedSame = 0; const odd: string[] = []; for (const [i, kind] of ['house', 'villa', 'flats', 'office', 'shop', 'bar', 'garage', 'clinic', 'church', 'tower'].entries()) for (const f of [faces[i % 4], faces[(i + 1) % 4]]) {
    const b = { ...building(1, kind, 506, 508, i % 2 ? 14 : 16, 14, f, 'midtown', i + 3), cellars: i % 3 === 0 ? 1 : 0 }, doc = { ...blank(), buildings: [b] }, all = takeApart(doc, b, inside), open: MapDoc = { ...doc, buildings: [{ ...b, bare: 'all' }], patches: all.patches, walls: all.walls, props: all.props, stairs: all.stairs }; n++;
    if (show(open) === show(doc)) same_++; else odd.push(kind + f); if (![...all.patches.map((p) => ['patches', p]), ...all.walls.map((p) => ['walls', p]), ...all.props.map((p) => ['props', p]), ...all.stairs.map((p) => ['stairs', p])].every(([l, p]: any) => isInside(b, l, p))) odd.push(kind + ' leaves something behind');
    // four turns of the open house bring all of it back
    let d = new Draft(open), h: any = d.doc.buildings[0]; const from = show(open); for (let k = 0; k < 4; k++) { const t = turned(h); for (const r of family(d.doc, { list: 'buildings', it: h })) if (r.it !== h) d.swap(r, turnedWith(r.list, r.it as any, h, t)); d.swap({ list: 'buildings', it: h }, t); h = t; if (k === 0) { const m = landOf(d.doc, { inside }), q = m.building(1)!, c = m.land.genCell(Math.floor(q.hall.x / 64), Math.floor(q.hall.y / 64)); if (!(c.fl[(Math.floor(q.hall.y) % 64) * 64 + (Math.floor(q.hall.x) % 64)] & 1)) odd.push(kind + ' has its door in the air'); } }
    if (h.x === b.x && h.y === b.y ? show(d.doc) === from : true) turnedSame++; else odd.push(kind + ' turned');
  }
  ok(same_ === n, `a house that is taken apart is the same house (${same_} of ${n}) ${odd.join(', ')}`); ok(turnedSame === n && !odd.length, 'four turns bring every wall and chair back'); const f = new Store({ ...town(blank(), 512, 512, 60, 'suburb', 'T', 2) }); f.edit('Stairs', (d) => d.add('stairs', { x: 3, y: 3, lv: -1, up: 'e' })); ok(landOf(f.doc).land.genCell(0, 0).stairs?.length === 1 && same(boxOf('stairs', f.doc.stairs![0]), [3, 3, 7, 4]), 'stairs can stand anywhere'); f.undo(); ok(!landOf(f.doc).land.genCell(0, 0).stairs?.length, 'and be undone');
  // digging
  { const s = new Store(blank()), hole = (rows: [number, number, number][]) => { const was = landOf(s.doc).land; s.edit('Dig', (d) => { d.list('patches').push({ ...patchOf('concrete', rows), lv: -1, floor: true, tint: 8 }); d.list('walls').push(...dig(was, rows, -1)); }); }, box = (x: number, y: number, w: number, h: number) => Array.from({ length: h }, (_, i): [number, number, number] => [x, y + i, w]), tight = () => { const c = landOf(s.doc).land, four = [0, 1, 2, 3].map((i) => c.genCell(i & 1, i >> 1)), g = (x: number, y: number) => { const k = four[+(x > 63) + +(y > 63) * 2].floors?.[-1]; return { on: !!k && k.mat[(y % 64) * 64 + (x % 64)] !== 255, n: k ? k.wn[(y % 64) * 64 + (x % 64)] : 0, w: k ? k.ww[(y % 64) * 64 + (x % 64)] : 0 }; }; let leak = 0, inner = 0; for (let y = 50; y < 80; y++) for (let x = 50; x < 80; x++) { const a = g(x, y), n = g(x, y - 1), w = g(x - 1, y); if (a.on !== n.on && !a.n) leak++; if (a.on !== w.on && !a.w) leak++; if (a.on && n.on && a.n) inner++; if (a.on && w.on && a.w) inner++; } return [leak, inner].join(); };
    hole(box(58, 58, 8, 8)); ok(tight() === '0,0', 'a dug room has walls all around, also across the edge of a cell'); hole(box(63, 60, 10, 3)); ok(tight() === '0,0', 'digging on opens the wall between'); hole(box(60, 60, 3, 3)); ok(tight() === '0,0', 'painting an old floor changes no wall'); s.undo(); s.undo(); ok(tight() === '0,0' && s.doc.patches.length === 1, 'and undo closes it'); }
  const p = landOf({ ...blank(), patches: [{ mat: 'tile', x: 0, y: 0, w: 4, h: 4, lv: -1, floor: true, tint: 0 }] }).land.genCell(0, 0).floors![-1]; ok(p.fl[0] === 1 && p.mat[5] !== p.mat[0], 'a floor under the ground is a room, and the rest stays rock');
}
// ---------- whole towns ----------
{
  const s = new Store(town(blank({ cells: 24 }), 500, 500, 120, 'midtown', 'One', 1)), n = s.doc.buildings.length, l = s.doc.streets.length; s.edit('Town', (d) => merge(d, town(d.doc, 1000, 1000, 120, 'village', 'Two', 2))); const D = s.doc;
  ok(D.buildings.length > n && new Set(D.buildings.map((b) => b.id)).size === D.buildings.length && new Set(D.streets.map((q) => q.id)).size === D.streets.length, 'a second town gets new numbers'); ok(D.towns.length === 2 && new Set(D.towns.map((t) => t.id)).size === 2, 'and its own id');
  const ids = new Set(D.streets.slice(l).map((q) => q.id)); ok(D.buildings.slice(n).every((b) => b.street === undefined || ids.has(b.street)), 'its houses stand on its own streets'); const own = new Set(D.buildings.map((b) => 'b' + b.id)); ok([...D.props, ...D.patches, ...D.walls].every((p) => !/^b\d+$/.test(p.of || '') || own.has(p.of!)), 'its gardens belong to its own houses');
  s.edit('Park', (d) => merge(d, place(d.doc, 700, 1100, 'park', 'Park', 3))); ok(s.doc.sites.length > D.sites.length, 'a park can be set down by itself'); s.undo(); s.undo(); ok(s.doc.buildings.length === n, 'one undo takes back a town');
}
// ---------- houses along a road ----------
for (const [i, style] of ['suburb', 'midtown', 'village', 'works'].entries()) {
  const d = new Draft(blank()), k = Object.keys(LOOKS)[i % 2 ? 3 : 4], pts: [number, number][] = [[400, 400], [480, 420], [560, 500]], s = { id: 1, name: '', cls: LOOKS[k].cls, look: LOOKS[k].look, pts, quarter: '' } as any; d.add('streets', s); d.add('streets', { ...s, id: 2, pts: [[480, 340], [480, 520]] }); const n = lots(d, s, style, 7), B = d.doc.buildings;
  const cross = B.some((a) => B.some((b) => a !== b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)), on = B.some((b) => d.doc.streets.some((q) => { for (let y = 0; y <= b.h; y++) for (let x = 0; x <= b.w; x++) for (let j = 1; j < q.pts.length; j++) { const [ax, ay] = q.pts[j - 1], [bx, by] = q.pts[j], L = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, ((b.x + x - ax) * (bx - ax) + (b.y + y - ay) * (by - ay)) / L)); if (Math.hypot(b.x + x - ax - t * (bx - ax), b.y + y - ay - t * (by - ay)) < reach(q)) return true; } return false; }));
  ok(n > 5 && n === B.length && !cross && !on, `${style}: ${n} houses along a road, none in another or on a road`); const again = lots(d, s, style, 8); ok(again <= n / 4, `and hardly any room is left after that (${again})`);
}
// ---------- files ----------
ok('error' in mend(null) && 'error' in mend({}) && 'error' in mend({ v: 2, cells: 4 }) && 'error' in mend({ v: 1 }) && 'error' in mend({ v: 1, cells: 8, props: {} }), 'a file that is no map is turned away with a reason');
{ const m = mend({ v: 1, seed: 3, cells: 8, land: 'green', country: { name: 'A', region: 'home' }, start: [9, 9], home: [9, 9], props: [{ x: 5, y: 5, k: 'from another game', rot: 0, s: 1 }] }); ok('doc' in m && landOf(m.doc).land.genCell(0, 0).props.every((p) => p.k !== 'from another game'), 'a file with a prop nobody knows still opens'); }
{ const a = town(blank(), 512, 512, 100, 'neon', 'A', 2), b = JSON.parse(JSON.stringify(a)); ok(cells(a) === cells(b), 'a map that was saved and opened is the same world'); ok(changes(a, a)!.length === 0 && changes(a, { ...a, seed: 9 }) === null && boxOf('walls', { x: 1, y: 2, side: 'w', len: 3, code: 1 } as any)[3] === 5, 'changes are found'); }
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
