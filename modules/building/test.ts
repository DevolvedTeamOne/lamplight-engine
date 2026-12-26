// The rules of building, without a browser. Run: npm test -- building
import { CELL, LH, type Cell, type Floor } from '../../src/api';
import { T } from '../../src/tex';
import { solve, unwired, wire } from './power';
import { Base, FIRST, ek, tk, type Op, type Site } from './rules';
import { MATERIALS, PIECES, TABS } from './stock';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };

/** open grass, with water in the west and a house of the map in the east */
function yard(free = false) {
  const base = new Base(MATERIALS, PIECES, free), walls = new Map<string, number>();
  const site: Site = {
    known: () => true, water: (x) => x < 0, house: (x) => x > 40, solid: (x, y, lv) => (lv ? !!base.S.tiles[tk(x, y, lv)] : x >= 0), edge: (x, y, d, lv) => walls.get(ek(x, y, d, lv)) || 0, stairs: (x, y, lv) => base.S.flights.some((f) => (f.lv === lv || f.lv === lv - 1) && (f.up === 'n' || f.up === 's' ? x === f.x && y >= f.y && y < f.y + 4 : y === f.y && x >= f.x && x < f.x + 4)),
    free: (x0, y0, x1, y1, lv) => !base.S.things.some((t) => t.lv === lv && t.x > x0 - 0.3 && t.x < x1 + 0.3 && t.y > y0 - 0.3 && t.y < y1 + 0.3), size: () => [0.4, 0.4], can: () => true,
  } as Site;
  /** what index.ts does, without a world */
  const build = (ops: Op[]) => { for (const o of ops.filter((q) => !q.bad)) { if (o.do === 'tile') base.S.tiles[tk(o.x, o.y, o.lv)] = { m: o.m, n: base.S.n++ }; if (o.do === 'edge') { const k = ek(o.x, o.y, o.d, o.lv); base.S.edges[k] = { p: o.p, m: o.m, code: o.code, was: 0 }; walls.set(k, o.code); } if (o.do === 'gable') base.S.gables.push({ x: o.x, y: o.y, w: o.w, h: o.h, lv: o.lv, m: o.m, n: base.S.n++ }); if (o.do === 'flight') { base.S.flights.push(o.f); if (o.land) base.S.tiles[tk(...o.land, o.f.lv + 1)] = { m: o.f.m, n: base.S.n++ }; } if (o.do === 'thing') base.S.things.push({ id: base.S.n++, p: o.p, x: o.x, y: o.y, lv: o.lv, rot: o.rot, hp: 50 }); } base.dirty(); };
  const plan = (id: string, m: string, a: [number, number], b = a, rot = 0, lv = 0) => base.plan(base.pieces.get(id)!, m, a, b, rot, lv, site);
  return { base, walls, site, build, plan };
}

{ // the stock: every piece can be found, paid for and drawn
  const b = new Base(MATERIALS, PIECES); ok(new Set(PIECES.map((p) => p.id)).size === PIECES.length, 'no name twice'); for (const p of PIECES) { ok(TABS.some(([t]) => t === p.tab), p.id + ' is on a tab'); ok(p.name && p.info, p.id + ' says what it is'); if (!['wire', 'mend', 'remove', 'room'].includes(p.how)) ok(Object.values(b.price(p, b.madeOf(p)[0]?.id || '')).some((v) => v > 0), p.id + ' costs something'); }
  for (const m of MATERIALS) { ok(m.wall in T && m.floor in T, m.id + ' has its pictures'); }
}
{ // a room in one drag
  const y = yard(), ops = y.plan('room', 'wood', [5, 5], [10, 9]); ok(ops.every((o) => !o.bad), 'a room can stand on grass ' + ops.find((o) => o.bad)?.bad); const e = ops.filter((o) => o.do === 'edge'); ok(e.length === 2 * (6 + 5), 'walls all around: ' + e.length); ok(e.filter((o: any) => o.code === 4).length === 1, 'one door'); ok(e.some((o: any) => o.code === 2), 'and windows'); ok(ops.filter((o) => o.do === 'tile').length === 60, 'a floor and a roof'); const bill = y.base.bill(ops); ok(bill.scrap > 10 && Number.isInteger(bill.scrap), 'it has a price ' + JSON.stringify(bill));
  y.build(ops); ok(y.base.houses.length === 1 && y.base.houses[0].id >= FIRST, 'it is one house'); ok(!y.plan('room', 'wood', [5, 5], [10, 9]).length, 'the same again costs nothing, because it is there'); const more = y.plan('room', 'wood', [11, 5], [14, 9]); ok(!more.some((o: any) => o.do === 'edge' && o.x === 11 && o.d === 'w'), 'a room beside it shares the wall'); y.build(more); ok(y.base.houses.length === 1, 'and belongs to the same house');
  const c = { ci: 0, cj: 0, district: 'x', mat: new Uint8Array(CELL * CELL).fill(T.grass), fl: new Uint8Array(CELL * CELL), bid: new Uint16Array(CELL * CELL), wn: new Uint8Array(CELL * CELL), ww: new Uint8Array(CELL * CELL), buildings: [], props: [{ k: 'log', x: 6.5, y: 6.5 }, { k: 'log', x: 30, y: 30 }], trees: [{ k: 'oak', x: 8.2, y: 7.1 }] } as unknown as Cell; const blank = (): Floor => ({ mat: new Uint8Array(CELL * CELL).fill(255), fl: new Uint8Array(CELL * CELL), bid: new Uint16Array(CELL * CELL), wn: new Uint8Array(CELL * CELL), ww: new Uint8Array(CELL * CELL), props: [], decals: [], spots: [] }) as unknown as Floor;
  y.base.patch(c, T as any, blank, LH); const i = 7 * CELL + 7; ok(c.buildings.length === 1 && c.bid[i] === 1 && (c.fl[i] & 1) === 1 && c.mat[i] === T.planks, 'the map gets a building with a floor and a roof'); ok(c.props.length === 1 && !c.trees.length, 'what stood in the way is gone, the rest is not'); ok(c.mat[0] === T.grass && !c.fl[0], 'beside it nothing changes');
}
{ // where nothing can stand
  const y = yard(); ok(y.plan('floor', 'wood', [-2, 4])[0].bad, 'no floor on water'); ok(y.plan('floor', 'wood', [44, 4])[0].bad, 'none in a house of the map'); y.base.S.things = []; const roof = y.plan('roof', 'wood', [5, 5], [6, 6]); ok(roof.length && roof.every((o) => o.bad), 'no roof on nothing');
  y.build(y.plan('wall', 'wood', [5.5, 5.02], [5.5, 5.02])); ok(!y.plan('wall', 'wood', [5.5, 5.02]).length, 'no wall twice'); const up = y.plan('wall', 'brick', [5.5, 5.02]); ok(up.length === 1 && !up[0].bad && (up[0].pays.scrap || 0) < 2, 'a better material only costs the difference ' + JSON.stringify(up[0].pays)); const bed = y.plan('bed', '', [9, 9]); ok(bed.length === 1 && !bed[0].bad, 'a bed on the grass'); y.build(bed); ok(y.plan('bed', '', [9, 9])[0].bad, 'but not in another bed');
}
{ // what holds the roof up
  const y = yard(); y.build(y.plan('room', 'wood', [5, 5], [14, 14])); ok(!y.base.falling(y.site).length || y.base.falling(y.site).length < 40, 'the rim of a large room holds'); const s = yard(); s.build(s.plan('room', 'wood', [5, 5], [8, 8])); ok(!s.base.falling(s.site).length, 'a small room holds as a whole'); ok(!s.base.falling(s.site, [], ek(5, 5, 'n', 0)).length, 'one wall can go'); for (const k of [...s.walls.keys()]) s.walls.delete(k); ok(s.base.falling(s.site).length === 16, 'without walls all of it comes down');
  const g = yard(); ok(g.plan('gable', 'wood', [5, 5], [9, 8])[0].bad, 'a pitched roof needs walls'); g.build(g.plan('wall', 'wood', [5, 5.02], [10, 5.02])); g.build(g.plan('wall', 'wood', [5, 9.02], [10, 9.02])); ok(!g.plan('gable', 'wood', [5, 5], [9, 8])[0].bad, 'two are enough ' + g.plan('gable', 'wood', [5, 5], [9, 8])[0].bad); g.build(g.plan('gable', 'wood', [5, 5], [9, 8])); ok(g.base.houses.some((h) => h.roof === 'gable'), 'and it is a house with a gable'); ok(!g.base.loose(g.site).length && g.base.loose(g.site, [], '').length === 0, 'it holds'); g.walls.clear(); ok(g.base.loose(g.site).length === 1, 'until the walls are gone');
}
{ // stairs lead to a landing, and up there one can go on
  const y = yard(), o = y.plan('stairs', 'wood', [12, 12])[0] as any; ok(o && !o.bad && o.land, 'stairs in the open ' + o?.bad); y.build([o]); ok(Object.keys(y.base.S.tiles).some((k) => k.startsWith(o.land[0] + ',' + o.land[1])), 'with a place to step off'); ok(!y.base.falling(y.site).length, 'which the stairs hold'); ok(y.plan('stairs', 'wood', [12, 12])[0].bad, 'no stairs in stairs');
}
{ // power: what makes it, what stores it, what a cut wire does
  const node = (id: number, o: object) => ({ id, gives: 0, takes: 0, keeps: 0, charge: 0, ...o }), N = [node(1, { gives: 10 }), node(2, { takes: 4 }), node(3, { takes: 4 }), node(4, { takes: 4 })], W: [number, number][] = []; ok(wire(W, 1, 2) && wire(W, 2, 3) && wire(W, 3, 4), 'wires'); let r = solve(N, W, 1); ok(r.on.has(1) && [2, 3, 4].filter((i) => r.on.has(i)).length === 2, 'ten watts light two lamps of four, not three'); ok(!wire(W, 1, 2), 'the same wire again cuts it'); r = solve(N, W, 1); ok(![2, 3, 4].some((i) => r.on.has(i)), 'and everything behind it goes dark'); wire(W, 2, 1); ok(unwired(W, 2).every(([a, b]) => a !== 2 && b !== 2), 'a thing that is gone takes its wires along');
  const B = [node(1, { gives: 4 }), node(2, { keeps: 20 }), node(3, { takes: 1 })], L: [number, number][] = [[1, 2], [2, 3]]; for (let i = 0; i < 5; i++) solve(B, L, 1); ok(B[1].charge > 9, 'what is left over goes into the battery ' + B[1].charge); B[0].gives = 0; const c = B[1].charge; r = solve(B, L, 1); ok(r.on.has(3) && B[1].charge < c, 'and comes back out at night'); for (let i = 0; i < 40; i++) r = solve(B, L, 1); ok(!r.on.has(3) && B[1].charge >= 0, 'until it is empty');
}
{ // a base from an older version, or a broken one
  const b = new Base(MATERIALS, PIECES); b.reset(undefined as any); ok(b.S.n >= 1 && !b.houses.length, 'no save at all'); b.reset({ v: 1, tiles: { '1,1,0': { m: 'gone', n: 1 } } } as any); ok(b.S.things.length === 0 && b.mat('gone'), 'missing fields and materials that no longer exist');
}
console.log(bad ? `building: ${bad} of ${n} failed` : `building: ${n} checks passed`); process.exit(bad ? 1 : 0);
