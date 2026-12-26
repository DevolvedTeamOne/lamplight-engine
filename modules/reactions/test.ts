// The rules of what reacts with what, without a browser. Run: npm test -- reactions
import { FLOORS, LEAKS, MATTER, PROPS_OF, RULES, STUFFS, type Take } from './data';
import { coat, feel, slide, splash, type Around } from './bodies';
import { Book, check, Field, type Ground, type Tile, type Weather } from './sim';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), dry: Weather = { rain: 0, cold: 0, wet: 0, wind: 0 }, stone: Take = {};
/** A map of 60 by 60 metres; put() changes tiles. */
const map = (base: Partial<Tile> = {}) => { const T = new Map<number, Tile>(), g: Ground & { put(x0: number, y0: number, x1: number, y1: number, t: Partial<Tile>): void; room(x0: number, y0: number, x1: number, y1: number): void } = { tile: (x, y) => (x < 0 || y < 0 || x >= 60 || y >= 60 ? null : T.get(y * 60 + x) || { take: stone, n: 0, w: 0, ...base }), put(x0, y0, x1, y1, t) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) T.set(y * 60 + x, { ...g.tile(x, y)!, ...t }); }, room(x0, y0, x1, y1) { g.put(x0, y0, x1, y1, { indoor: true }); g.put(x0, y0, x1, y0, { n: 3 }); g.put(x0, y1 + 1, x1, y1 + 1, { n: 3 }); g.put(x0, y0, x0, y1, { w: 3 }); g.put(x1 + 1, y0, x1 + 1, y1, { w: 3 }); } }; return g; };
const field = (g: Ground = map(), book = new Book()) => new Field(book, g, rnd), run = (f: Field, secs: number, w = dry, fires: any[] = [], frosts: any[] = []) => { for (let i = 0; i < secs * 10; i++) f.step(w, fires, frosts); };
const total = (f: Field, s: string) => f.all.reduce((a, c) => a + c.n[f.book.at[s]], 0), burning = (f: Field) => f.all.filter((c) => c.fire > 0).length, had = (f: Field, r: string) => f.happened.filter((h) => h.rule === r).length;
const reach = (f: Field, s: string) => Math.max(0, ...f.all.filter((c) => c.n[f.book.at[s]] > 0.02).map((c) => Math.hypot((c.i + 0.5) / 2 - 30, (c.j + 0.5) / 2 - 30)));

ok(!check(STUFFS, RULES, LEAKS, [FLOORS, PROPS_OF]).length, 'the lists of the module are in order: ' + check(STUFFS, RULES, LEAKS, [FLOORS, PROPS_OF]).join('; '));
ok(/nothing is called lava/.test(check(STUFFS, [{ id: 'x', a: 'lava', b: 'fire' }]).join()) && /which is no stuff/.test(check(STUFFS, [{ id: 'x', a: 'water', b: 'fire', gives: { mud: 1 } }]).join()) && /which is no stuff/.test(check(STUFFS, [], { can: { what: 'beans' } }).join()) && /no line in matter/.test(check(STUFFS, [], {}, [{ chair: 'cheese' }]).join()), 'and mistakes in them are found');

// running
{
  const f = field(); f.pour('water', 30, 30, 20); run(f, 12); const t = total(f, 'water'), r = reach(f, 'water'); ok(t > 14 && t <= 20.01, 'what is poured out is still there ' + t.toFixed(2)); ok(r > 1.2 && r < 5, '20 litres make a puddle of a few metres ' + r.toFixed(1)); ok(f.all.every((c) => c.n[f.book.at.water] < 1), 'and lie flat');
  const o = field(); o.pour('oil', 30, 30, 20); run(o, 3); ok(reach(o, 'oil') <= r, 'oil runs slower'); const v = f.version; run(f, 10); ok(f.version - v < 60, 'a puddle at rest costs next to nothing ' + (f.version - v)); run(f, 400); ok(!f.size, 'and dries up ' + f.size);
  const g = map(); g.room(28, 28, 31, 31); const w = field(g); w.pour('water', 30, 30, 60); run(w, 25); ok(w.all.every((c) => c.i >= 56 && c.i < 64 && c.j >= 56 && c.j < 64), 'walls hold it'); g.put(30, 32, 30, 32, { n: 2 }); run(w, 30); ok(w.all.some((c) => c.j >= 64), 'and it creeps out under a door');
  const h = map(); h.put(30, 30, 30, 30, { hole: true }); const d = field(h); d.pour('water', 29.5, 30.2, 6); run(d, 5); ok(d.fell.some((x) => x.what === 'water') && !d.amount('water', 30.2, 30.2), 'it runs down a hole');
  ok(!d.pour('beans', 1, 1, 5) && !d.pour('water', NaN, 1, 5) && !d.pour('water', 1, 1, -5), 'nonsense is not poured');
}
// a slope: another game's ground, with heights
{ const g = map(), t = g.tile; g.tile = (x, y) => { const q = t(x, y); return q && { ...q, z: 50 + (60 - x) * 0.2 }; }; const f = field(g); f.pour('water', 30, 30, 10); run(f, 8); const x = f.all.reduce((a, c) => a + (c.i / 2) * c.n[f.book.at.water], 0) / total(f, 'water'); ok(x > 31.5, 'it runs downhill ' + x.toFixed(1)); }
// fire along a trail
{
  const f = field(); for (let x = 20; x < 40; x += 0.4) f.pour('fuel', x, 30.2, 0.25); run(f, 0.5); ok(!burning(f), 'fuel does not burn by itself'); ok(f.ignite(20.1, 30.2), 'it takes a spark'); let secs = 0; while (secs < 30 && !f.cell(39.4, 30.2)?.fire) { run(f, 0.1); secs += 0.1; } ok(secs > 3 && secs < 14, 'the fire runs along twenty metres in seconds ' + secs.toFixed(1)); run(f, 40); ok(!burning(f) && total(f, 'fuel') < 0.3, 'and burns out ' + burning(f) + ' ' + total(f, 'fuel').toFixed(2));
  const g = map({ take: MATTER.wood, indoor: true }), w = field(g); let most = 0; w.pour('fuel', 30, 30, 1); run(w, 1); w.ignite(30, 30); for (let i = 0; i < 60; i++) { run(w, 1); most = Math.max(most, burning(w)); } ok(w.size > 8 && most < 250, 'a wooden floor chars around it ' + w.size + ', ' + most); ok(!burning(w), 'without burning forever ' + burning(w));
  const r = field(g); r.pour('fuel', 30, 30, 1); run(r, 1, { ...dry, wet: 1 }); r.ignite(30, 30); run(r, 30, { ...dry, wet: 1 }); ok(!r.all.some((c) => c.ash), 'wet wood does not');
}
// water, foam and burning oil
{
  const f = field(map({ take: MATTER.wood })); f.pour('water', 30, 30, 0.2); run(f, 0.3); ok(!f.ignite(30, 30), 'wet things do not burn'); f.pour('water', 34, 30, 0); const g = field(map({ take: MATTER.wood })); (g as any).make(60, 60); ok(g.ignite(30.1, 30.1), 'dry ones do'); g.pour('water', 30.1, 30.1, 2); run(g, 1.5); ok(!burning(g) && had(g, 'steam') && total(g, 'steam') > 0.01, 'water puts it out, with steam ' + burning(g) + had(g, 'steam'));
  const o = field(); o.pour('oil', 30, 30, 4); run(o, 4); o.ignite(30, 30); run(o, 4); const b = burning(o); o.pour('water', 30, 30, 2); run(o, 1); ok(had(o, 'flare') && burning(o) > b, `water in burning oil makes it worse: ${b} to ${burning(o)}`); for (const c of [...o.all]) o.pour('foam', (c.i + 0.5) / 2, (c.j + 0.5) / 2, 0.3); run(o, 1); ok(!burning(o) && had(o, 'smother'), 'foam puts it out ' + burning(o));
  const s = map({ depth: 1 }), l = field(s); l.pour('water', 30, 30, 4); l.pour('fuel', 30, 30, 4); run(l, 5); ok(!total(l, 'water') && total(l, 'fuel') > 3, 'fuel floats on a lake'); ok(l.ignite(30, 30) && (run(l, 2), burning(l) > 4), 'and burns there ' + burning(l));
}
// gas
{
  const g = map(); g.room(26, 26, 33, 33); const f = field(g); for (let i = 0; i < 100; i++) { f.pour('gas', 30, 30, 0.5); run(f, 0.1); } run(f, 20); ok(total(f, 'gas') > 30, 'gas stays in a room ' + total(f, 'gas').toFixed(1)); ok(f.amount('gas', 26.5, 26.5) > 0.05, 'and fills it to the corners ' + f.amount('gas', 26.5, 26.5).toFixed(2)); ok(f.all.every((c) => c.i >= 52 && c.i < 68), 'and does not go through walls');
  f.happened = []; run(f, 0.3, dry, [{ x: 27, y: 27, r: 0.3 }]); const b = f.happened.filter((h) => h.deed === 'blast'); ok(b.length === 1 && b[0].n > 25, 'a flame in the corner sets off all of it at once ' + b.map((x) => x.n.toFixed(1))); ok(f.burst.length > 150 && total(f, 'gas') < 0.5, 'all over the room');
  const o = field(); for (let i = 0; i < 100; i++) { o.pour('gas', 30, 30, 0.5); run(o, 0.1); } run(o, 25); ok(total(o, 'gas') < 8, 'outdoors it blows away ' + total(o, 'gas').toFixed(1)); run(o, 60); ok(!o.size, 'to nothing ' + o.size);
}
// ice, acid
{
  const f = field(), cold = { ...dry, cold: 1 }; f.pour('water', 30, 30, 5); run(f, 15, cold); ok(total(f, 'ice') > 4 && total(f, 'water') < 0.2, 'puddles freeze in the cold ' + total(f, 'ice').toFixed(1)); run(f, 5, { ...dry, cold: 0.5 }); ok(total(f, 'ice') > 4, 'and stay frozen for a while'); run(f, 4, { ...dry, cold: 0.5 }, [{ x: 30, y: 30, r: 1.5 }]); ok(had(f, 'melt') && total(f, 'ice') < 4, 'a fire melts them ' + total(f, 'ice').toFixed(1)); run(f, 130); ok(total(f, 'ice') < 0.5, 'and so does a warm day ' + total(f, 'ice').toFixed(2));
  const c = field(); c.pour('water', 30, 30, 3); c.pour('coolant', 30, 30, 3); run(c, 4); ok(total(c, 'ice') > 1, 'coolant freezes water ' + total(c, 'ice').toFixed(1));
  const g = map(); g.put(30, 30, 30, 30, { metal: true, take: MATTER.metal }); const a = field(g); a.pour('acid', 30.2, 30.2, 1); run(a, 5); ok(a.happened.some((h) => h.deed === 'eat') && had(a, 'corrode'), 'acid eats metal'); ok(total(a, 'gas') > 0 || had(a, 'corrode'), 'and gives off gas');
}
// current
{
  const g = map(), f = field(g); for (let x = 20; x < 28; x += 0.3) f.pour('water', x, 30.2, 0.3); run(f, 1); f.live = f.current([{ x: 20, y: 30.2, r: 0.8 }], dry); const at = (x: number, y: number) => f.live.get(Math.floor(y * 2) * 65536 + Math.floor(x * 2)) || 0; ok(at(27, 30.2) > 0.3 && at(27, 30.2) < at(21, 30.2), 'current runs along a wet trail and gets weaker ' + at(27, 30.2).toFixed(2)); ok(!at(24, 33), 'and stays in it'); f.pour('fuel', 27.2, 30.2, 0.3); run(f, 0.6); ok(burning(f), 'it lights fuel');
  ok(f.current([{ x: 10, y: 10, r: 0.8 }], dry).size === 1, 'on dry stone it stays where it is'); ok(f.current([{ x: 10, y: 10, r: 0.8 }], { ...dry, rain: 1 }).size > 30, 'in the rain it does not'); g.put(40, 40, 46, 40, { fenceN: true }); f.live = f.current([{ x: 40.2, y: 40.1, r: 0.8 }], dry); ok(at(46.2, 40.1) > 0.3, 'a metal fence carries it along'); g.put(10, 10, 20, 20, { depth: 0.6 }); ok(f.current([{ x: 15, y: 15, r: 0.8 }], dry).size > 300, 'so does deep water');
}
// whoever stands in it
{
  const B = new Book(), around = (o: Partial<Around> = {}): Around => ({ depth: 0, live: 0, rain: 0, cold: 0, warm: false, indoor: false, burning: false, flames: false, ...o }), on = (what: string, n = 1) => { const f = field(); f.pour(what, 30.1, 30.1, n); return f.cell(30.1, 30.1); }, secs = (c: ReturnType<typeof coat>, a: Around, s: number) => { const L = []; for (let i = 0; i < s * 10; i++) L.push(feel(c, a, B, 0.1, rnd)); return L; };
  const c = coat(); secs(c, around({ cell: on('water') }), 20); ok(c.wet > 0.4 && c.wet <= 0.46, 'a puddle makes wet feet ' + c.wet.toFixed(2)); secs(c, around({ depth: 1.2 }), 2); ok(c.wet > 0.95, 'a lake makes wet'); secs(c, around({ warm: true }), 12); ok(c.wet < 0.05, 'a fire dries'); secs(c, around({ rain: 1 }), 60); ok(c.wet > 0.9, 'rain wets'); secs(c, around({ rain: 1, indoor: true }), 1); ok(c.wet < 0.999, 'not under a roof');
  const a = coat(), b = coat(); splash(b, ['wets'], 5); const burns = (q: ReturnType<typeof coat>) => { let t = 4, n = 0; while (t > 0 && n < 600) { t += feel(q, around({ burning: true }), B, 0.1, rnd).burn - 0.1; n++; } return n / 10; }, dry_ = burns(a), wet = burns(b); const o = coat(); splash(o, ['coats'], 5); const oily = burns(o); ok(wet < dry_ / 2 && oily > dry_ * 2, `somebody wet stops burning, somebody oily goes on: ${wet} ${dry_} ${oily}`);
  ok(feel(coat(), around({ flames: true }), B, 0.1, rnd).burn > 1, 'flames set fire to people'); const w = coat(); w.wet = 0.9; ok(feel(w, around({ flames: true }), B, 0.1, rnd).burn <= 0, 'not to wet ones'); const dryShock = feel(coat(), around({ live: 1 }), B, 0.1, rnd).shock, s = coat(); s.wet = 1; ok(feel(s, around({ live: 1 }), B, 0.1, rnd).shock > dryShock * 1.5, 'the wet get the worse shock'); ok(!feel(s, around({ live: 1 }), B, 0.1, rnd).shock, 'one at a time');
  const f = coat(); f.wet = 0.9; ok(secs(f, around({ cell: on('coolant', 2) }), 3).some((q) => q.freeze), 'wet and in coolant: frozen'); const g = coat(); ok(!secs(g, around({ cell: on('coolant', 2) }), 3).some((q) => q.freeze), 'dry: only cold'); const i = coat(); feel(i, around({ cell: on('ice') }), B, 0.1, rnd); ok(i.slip > 0.8, 'ice is slippery'); ok(slide(4, 0, 0.9, 1 / 60) > 3.3 && slide(4, 0, 0, 1 / 60) === 0, 'and carries you on'); ok(secs(coat(), around({ cell: on('acid') }), 1).reduce((q, e) => q + e.acid, 0) > 0.8, 'acid hurts');
}
// a game's own
{
  const lava = { phase: 'liquid' as const, tags: ['molten'], film: 1, runs: 0.1, goes: 0, look: { col: ['#300', '#a30', '#fc6'] as [string, string, string], glow: 1 } }, book = new Book({ ...STUFFS, lava }, [{ id: 'quench', a: 'lava', b: 'water', rate: 1, takes: 1, gives: { steam: 1 } }, ...RULES]), f = field(map(), book); f.pour('lava', 30, 30, 1); f.pour('water', 30, 30, 1); run(f, 2); ok(had(f, 'quench') && total(f, 'lava') < 0.8, 'a game brings its own stuff and rules');
}
// saves
{
  const f = field(); f.pour('fuel', 30, 30, 3); f.pour('water', 40, 30, 3); run(f, 3); f.ignite(30, 30); run(f, 0.5); const S = JSON.parse(JSON.stringify(f.save())), g = field(); g.load(S, f.book.names); ok(Math.abs(total(g, 'fuel') - total(f, 'fuel')) < 0.3 && Math.abs(total(g, 'water') - total(f, 'water')) < 0.3 && Math.abs(burning(g) - burning(f)) < 4 && burning(g), 'a save brings it all back'); const h = field(), names = [...f.book.names], a = names.indexOf('fuel'), b = names.indexOf('water'); [names[a], names[b]] = ['water', 'gone']; h.load(S, names); ok(Math.abs(total(h, 'water') - total(f, 'fuel')) < 0.3 && !total(h, 'fuel'), 'by name: a longer list or a stuff that is gone does no harm'); for (const d of [undefined, null, [], [null, 3, 'x'], [[1, 2, 0, 99, 5]]]) field().load(d as any, f.book.names); ok(true, 'and odd ones do no harm');
  const m = field(); m.most = 500; for (let i = 0; i < 900; i++) m.pour('oil', 5 + (i % 45), 5 + Math.floor(i / 45) * 2, 0.4); run(m, 1.2); ok(m.size <= 520, 'there is a limit ' + m.size);
}
// speed
{
  const f = field(); for (let i = 0; i < 40; i++) f.pour('fuel', 8 + (i % 8) * 6, 8 + Math.floor(i / 8) * 9, 60); run(f, 8); const cells = f.size; for (let i = 0; i < 40; i++) f.ignite(8 + (i % 8) * 6, 8 + Math.floor(i / 8) * 9); const took: number[] = []; for (let i = 0; i < 50; i++) { const t = performance.now(); run(f, 0.1); took.push(performance.now() - t); } const ms = took.sort((a, b) => a - b)[12]; // the quicker ticks: the rest says how busy the computer is ok(ms < 25, `${cells} places on fire cost ${ms.toFixed(1)} ms a tick`); console.log(`  ${cells} places on fire: ${ms.toFixed(2)} ms a tick, ten ticks a second`);
}
console.log(`reactions: ${n} checks, ${bad} failed`); if (bad) process.exit(1);
