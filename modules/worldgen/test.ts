// The rules of the world generator, without a browser: the same number gives the same country, water runs downhill, everything can be reached, and making a map again keeps what was changed by hand.
import { LH } from '../../src/api';
import { PROPS } from '../../src/props';
import { T } from '../../src/tex';
import { length } from '../towns/geo';
import { Ways, pieces } from '../towns/roads';
import { checkMap, currents, landOf, lieOf, pack, unpack, waterLook, type MapDoc } from '../towns/index';
import { caveFloor } from './caves';
import { groups } from './grid';
import { KINDS, generate, picture, plot, recipe, regrow, sumOf, type Kind, type Recipe } from './index';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; }, J = JSON.stringify;

{ const a = Uint8Array.from({ length: 5000 }, (_, i) => (i < 700 ? 9 : (i * 7) % 251)); ok(J([...unpack(pack(a), a.length)]) === J([...a]), 'a grid survives being written as text'); }
for (const [i, kind] of (Object.keys(KINDS) as Kind[]).entries()) {
  const r = recipe({ kind, seed: i + 5, cells: 20 }), notes: string[] = [], p = plot(r), doc = generate(r, notes), m = landOf(doc), wrong = checkMap(m.land), say = (s: string) => `${kind}: ${s}`;
  ok(J(generate(r)) === J(doc) && sumOf(doc) === doc.gen!.sum, say('the same recipe gives the same map')); ok(J(generate({ ...r, seed: 99 })) !== J(doc), say('another number gives another one'));
  ok(p.towns.length >= 2 && !wrong.length, say(`${p.towns.length} towns, ${p.places.length} places, ${doc.buildings.length} buildings, everything in reach ${[...wrong, ...notes].join('; ')}`)); ok(pieces({ nodes: m.nodes, links: m.links }).every((v) => v === 0), say('one network of roads'));
  ok(p.rivers.every((v) => v.z.every((z, k) => !k || z <= v.z[k - 1] + 1e-3)), say(`none of ${p.rivers.length} rivers rises`)); const S = r.cells * 64;
  ok(p.rivers.every((v) => { const [x, y] = v.pts[v.pts.length - 1]; if (v.into === 'edge') return x < 40 || y < 40 || x > S - 40 || y > S - 40; if (typeof v.into === 'number') { const o = p.rivers[v.into].pts[0]; return Math.hypot(o[0] - x, o[1] - y) < 1 && p.rivers[v.into].w >= v.w; } return lieOf(doc)!.shore(x, y) > -4; }), say('each ends in the sea, a lake, a river that is no smaller, or at the edge'));
  // roads: dry but for bridges
  const ways = new Ways(doc.streets, doc.water, lieOf(doc)); let most = 0, sea = 0; for (const w of p.ways) { let run = 0; for (let t = 1; t < w.pts.length; t++) { const [a, b] = w.pts[t - 1], [c, d] = w.pts[t], n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b))); for (let k = 0; k < n; k++) { const x = a + ((c - a) * k) / n, y = b + ((d - b) * k) / n, wet = ways.isWet(x, y); run = wet ? run + Math.hypot(c - a, d - b) / n : 0; most = Math.max(most, run); if (wet && !w.bridges.some(([e, f]) => { const l = length([e, f]); return Math.hypot(e[0] - x, e[1] - y) + Math.hypot(f[0] - x, f[1] - y) < l + 3; })) sea++; } } } ok(most <= 64 && sea < 3, say(`the longest bridge is ${Math.round(most)} m, ${sea} m of road stand in water`));
  // fields
  const lie = lieOf(doc)!, crop = T.crop; let fields = 0, off = 0; for (let cj = 0; cj < 20; cj += 2) for (let ci = 0; ci < 20; ci++) { const c = m.land.genCell(ci, cj); for (let q = 0; q < 4096; q += 37) if (c.mat[q] === crop) { fields++; const x = ci * 64 + (q & 63), y = cj * 64 + (q >> 6); let near = false; for (let v = -48; v < 49 && !near; v += 16) for (let u = -64; u < 65; u += 16) if (lie.name(x + u, y + v) === 'farmland') { near = true; break; } if (!near) off++; } } ok(!off && (r.farms ? fields > 20 : !fields), say(`fields only on farmland (${fields} looked at)`));
  ok(p.towns.every((t) => p.ground.sea.length && lie.shore(t.x, t.y) < -t.r), say('towns stand on dry ground')); const pic = picture(p, 90); ok(pic.length === 90 * 90 * 4 && new Set(pic).size > 20, say('the plan can be drawn'));
  ok(currents(doc).length === p.rivers.length && (kind !== 'islands' || waterLook(doc)(8, 8) === 'sea'), say('modules/water is told about rivers and sea')); const L = m.land as any; if (L.land) ok(typeof L.land(500, 500).clime === 'string' && L.land(500, 500).high >= 0, say('and the weather about the country'));
}
// stages keep out of each other's way
{ const r = recipe({ seed: 3, cells: 32, towns: 5 }), a = plot(r), b = plot({ ...r, towns: 6 }), c = plot({ ...r, farms: 0, marks: 0 }); ok(J(b.towns.slice(0, 5)) === J(a.towns) && J(b.rivers) === J(a.rivers), 'a sixth town leaves the other five and the rivers alone'); ok(J(c.towns) === J(a.towns), 'farms and landmarks do not move a town'); }
{ const under = generate(recipe({ seed: 7, cells: 20 })).props.filter((q) => q.lv === -1), tall = under.filter((q) => (PROPS[q.k]?.h || 0) * (q.s || 1) >= LH); ok(under.length > 50 && !tall.length, `nothing in a cave is higher than the cave: ${under.length} things, ${tall.length} come out of the ground`); }
for (const s of [3, 77, 4242]) { const f = caveFloor(s), g = groups(44, (k) => f[k] === 1); ok(g.size.length === 2 && g.size[1] > 300 && [-1, 0, 1, 2, 3].every((i) => f[18 * 44 + 22 + i - 1]), `cave ${s} is one room of ${g.size[1]} m² with its stairs in it`); }
// weird recipes
for (const o of [{ sea: 0 }, { sea: 0.85, towns: 6 }, { wet: 0 }, { wet: 1, hills: 1 }, { towns: 0, farms: 3 }, { cells: 12, towns: 9 }, { hills: 0 }] as Partial<Recipe>[]) { let e = ''; try { const d = generate(recipe({ seed: 8, cells: 16, ...o })); landOf(d).land.genCell(3, 3); } catch (x: any) { e = x.message; } ok(!e, `${J(o)} gives a map ${e}`); }
// a country without a town has no roads: the player still begins on dry land, with every place on the same side of the water
for (const [kind, seed] of [['jungle', 101], ['mixed', 505], ['snow', 3], ['snow', 8], ['temperate', 2], ['temperate', 4], ['islands', 5], ['mixed', 3]] as [Kind, number][]) { const m = landOf(generate(recipe({ kind, seed, cells: 16, towns: 0 }))), w = checkMap(m.land); ok(!w.length && m.sites.length > 1, `${kind} ${seed}, no town: ${m.sites.length} places, everything in reach ${w.join('; ')}`); }
// the smallest size the dialog offers, every kind: a town smaller than one of its blocks had no streets and broke the map
for (const kind of Object.keys(KINDS) as Kind[]) for (const seed of [1002, 1006]) { let e = ''; try { const w = checkMap(landOf(generate(recipe({ kind, seed, cells: 16 }))).land); e = w.join('; '); } catch (x: any) { e = x.message; } ok(!e, `${kind} ${seed}, one kilometre: everything in reach ${e}`); }

// ---------- by hand, and then again ----------
for (const seed of [2, 11, 30]) {
  const r = recipe({ seed, cells: 20, kind: seed === 11 ? 'jungle' : 'temperate' }), made = generate(r), doc: MapDoc = JSON.parse(J(made)) as MapDoc, say = (s: string) => `again, ${seed}: ${s}`; ok(J((regrow(doc, r) as any).doc) === J(doc), say('the same recipe changes nothing'));
  // a house 3 m further, a tree less, sand on the sea, a person, a name, a barrel in the wild
  const t = plot(r).towns[1] || plot(r).towns[0], houses = doc.buildings.filter((b) => b.town === t.id && !b.site), h = houses.find((b) => houses.every((o) => o === b || b.x + 3 >= o.x + o.w + 2 || b.x + b.w + 5 <= o.x || b.y >= o.y + o.h + 2 || b.y + b.h + 2 <= o.y)) || houses[0], fam = 'b' + h.id, tree = doc.trees.find((q) => !q.of || !/^b/.test(q.of))!, shift = (o: any) => { o.x += 3; if (o.rows) o.rows = o.rows.map((q: number[]) => [q[0] + 3, q[1], q[2]]); };
  shift(h); for (const l of ['patches', 'walls', 'props', 'trees', 'paint', 'spots'] as const) for (const o of doc[l] as any[]) if (o.of === fam) shift(o); doc.trees.splice(doc.trees.indexOf(tree), 1); const lie = lieOf(doc)!; let wet: [number, number] = [0, 0]; for (let y = 60; y < 1200 && !wet[0]; y += 16) for (let x = 60; x < 1200; x += 16) if (lie.shore(x, y) > 20) { wet = [x, y]; break; }
  const sand = { mat: 'sand', x: wet[0] - 5, y: wet[1] - 5, w: 10, h: 10 }, person = { tag: 'person', x: doc.start[0] + 4, y: doc.start[1] + 3, data: { name: 'Ann' } }; doc.patches.push(sand); doc.spots.push(person); doc.quarters[0].name = 'Our Town'; (doc as any).title = 'Mine'; const barrel = { k: 'barrel', x: 700.5, y: 640.5, rot: 0 }; doc.props.push(barrel);
  const cell = landOf(doc).land.genCell(wet[0] >> 6, wet[1] >> 6); ok(cell.mat[(wet[1] & 63) * 64 + (wet[0] & 63)] === T.sand, say('ground painted by hand lies over the sea'));
  for (const [what, n] of [['more rain', { ...r, wet: 0.9 }], ['fewer farms', { ...r, farms: 1, marks: 1 }], ['another number', { ...r, seed: seed + 100 }]] as [string, Recipe][]) {
    const g = regrow(doc, n); if ('error' in g) { ok(false, say(what + ': ' + g.error)); continue; } const d = g.doc, has = (l: any[], o: any) => l.some((q) => J(q) === J(o)), all = (l: 'props' | 'walls' | 'patches') => doc[l].filter((o) => o.of === fam).every((o) => has(d[l], o));
    ok(has(d.buildings, h) && all('props') && all('walls') && all('patches') && has(d.patches, sand) && has(d.spots, person) && has(d.props, barrel) && d.quarters.some((q) => q.name === 'Our Town') && (d as any).title === 'Mine', say(`${what}: every change is still there (${g.kept} kept, ${g.dropped} made room)`));
    ok(!d.trees.some((q) => q.k === tree.k && Math.hypot(q.x - tree.x, q.y - tree.y) < 1.5), say(what + ': the tree is not back')); ok(new Set(d.buildings.map((b) => b.id)).size === d.buildings.length && new Set(d.streets.map((s) => s.id)).size === d.streets.length, say(what + ': no number twice'));
    const w = checkMap(landOf(d).land); ok(!w.length, say(`${what}: nothing to fix ${w.join('; ')}`)); const back = regrow(d, { ...n, hills: 0.3 }); ok('doc' in back && has(back.doc.buildings, h) && has(back.doc.spots, person), say(what + ': and once more'));
  }
  ok('error' in regrow({ ...doc, gen: { ...doc.gen!, sum: 'x' } }, { ...r, wet: 0 }) && 'error' in regrow({ ...doc, gen: undefined }, r), say('a map from another generator is left alone'));
}
console.log(bad ? `${bad} failed` : 'worldgen: all good'); process.exit(bad ? 1 : 0);
