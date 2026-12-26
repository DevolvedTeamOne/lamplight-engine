// How far away a noise seems: round corners, through doors, through walls. Runs with `npm test -- earshot`.
import { Air, EARSHOT, carry, earshot, late, walls } from '../../src/earshot';
import { Edge } from '../../src/api';
import { WALL } from '../../src/stealth';
let n = 0, bad = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('FAIL ' + what); } };

// a brick house of three rooms with doors between them, the way the World keeps it: one array for north sides, one for west sides
const S = 96, wn = new Uint8Array(S * S), ww = new Uint8Array(S * S), set = (x: number, y: number, d: 'n' | 'w', c: number) => { (d === 'n' ? wn : ww)[y * S + x] = c; };
for (let x = 30; x < 48; x++) { set(x, 30, 'n', 1); set(x, 39, 'n', 1); } for (const x of [30, 36, 42, 48]) for (let y = 30; y < 39; y++) set(x, y, 'w', 1);
const house: any = { id: 1, type: 'house', ext: 'brick', x: 30, y: 30, w: 18, h: 9 }, inn = (x: number, y: number) => x >= 30 && x < 48 && y >= 30 && y < 39;
const w: any = { wx: 0, wy: 0, wn, ww, version: 1, cur: 0, trees: [], idx: (x: number, y: number) => (x < 0 || y < 0 || x >= S || y >= S ? -1 : y * S + x), edge(x: number, y: number, d: string) { const k = this.idx(x, y); return k < 0 ? 0 : (d === 'n' ? wn : ww)[k]; }, indoor: (x: number, y: number) => inn(Math.floor(x), Math.floor(y)), building: (x: number, y: number) => (inn(Math.floor(x), Math.floor(y)) ? house : null) };
const door = (x: number, y: number, d: 'n' | 'w', open: boolean) => { set(x, y, d, open ? Edge.DoorOpen : Edge.Door); w.version++; }, g: any = { world: w, t: 0, night: 0, weather: {}, hearing: {} };
door(36, 31, 'w', true); door(42, 37, 'w', true); door(48, 31, 'w', false);

const seems = (x: number, y: number, tx: number, ty: number, r = 60, src = 'step') => { const e = earshot(g, x, y, r, src), d = e.far(tx, ty); e.done(); return d; };
ok(Math.abs(seems(33.5, 41.5, 33.5, 37.5, 60) - 4 / WALL) < 1e-9, 'one brick wall gives exactly the old share');
const round = seems(32.5, 37.5, 46.5, 33.5); ok(round > Math.hypot(14, 4) && round < 24, `round two corners: ${round.toFixed(1)}`); door(42, 37, 'w', false); const shut = seems(32.5, 37.5, 46.5, 33.5); ok(shut > round * 1.2, `farther when a door shuts, at once: ${shut.toFixed(1)}`); door(42, 37, 'w', true); ok(Math.abs(seems(32.5, 37.5, 46.5, 33.5) - round) < 1e-9, 'and as before when it opens');
ok(seems(32.5, 37.5, 46.5, 33.5, 60, 'gun') <= round && seems(33.5, 41.5, 33.5, 37.5, 60, 'gun') < 4 / WALL, 'a shot gets through more easily than a step');
// never nearer than the straight way, and much the same from both ends
let far = 0, worst = 0; for (let k = 0; k < 400; k++) { const f = (q: number) => { const v = Math.sin(k * 12.9898 + q * 78.233) * 43758.5453; return v - Math.floor(v); }, a = [27 + f(1) * 24, 27 + f(2) * 15], b = [27 + f(3) * 24, 27 + f(4) * 15], d = Math.hypot(a[0] - b[0], a[1] - b[1]), p = seems(a[0], a[1], b[0], b[1]), q = seems(b[0], b[1], a[0], a[1]); if (p < d - 1e-6) far++; worst = Math.max(worst, Math.abs(p - q) / Math.max(d, 4)); }
ok(!far, 'never nearer than the straight way'); ok(worst < 0.25, `the same from both ends: ${worst.toFixed(3)}`);
// a guard who hears it shouts, and that is a noise of its own, in the middle of the first
{ const a = earshot(g, 32.5, 37.5, 40, 'step'), before = a.far(46.5, 33.5), b = earshot(g, 46.5, 33.5, 40, 'shout'); b.far(32.5, 37.5); const c = earshot(g, 10.5, 10.5, 40, 'shout'); c.far(33.5, 33.5); ok(a.far(46.5, 33.5) === before, 'a noise inside a noise spoils nothing'); c.done(); b.done(); a.done(); }
{ const e = earshot(g, 32.5, 37.5, 40, 'step'); e.far(46.5, 33.5); e.done(); const real = Air.prototype.flood; let maps = 0; Air.prototype.flood = function (...a: any[]) { maps++; return (real as any).apply(this, a); }; w.version++; const late_ = e.far(46.5, 33.5), again = e.far(46.5, 33.5); ok(!maps && late_ === again && late_ >= Math.hypot(14, 4), 'after it was given back it takes no new map, and still answers'); Air.prototype.flood = real; }
// what a wall is made of
house.ext = 'concrete'; const hard = seems(33.5, 41.5, 33.5, 37.5); house.ext = 'planks'; const thin = seems(33.5, 41.5, 33.5, 37.5); house.ext = 'brick'; ok(hard > 4 / WALL && thin < 4 / WALL, 'concrete holds back more, wood less'); g.hearing = { matter: { brick: 2 } }; ok(seems(33.5, 41.5, 33.5, 37.5) > 4 / WALL, 'a game can say what its walls hold back'); g.hearing = {};
ok(walls(w, 33.5, 33.5, 39.5, 33.5) === EARSHOT.matter.plaster && Math.abs(walls(w, 46.5, 31.5, 50.5, 31.5) - 0.6) < 1e-9, 'an inner wall is plaster, a door is a door'); ok(walls(w, 1.5, 20.5, 94.5, 60.5) >= 1, 'a house 100 m away still stands in between'); ok(walls(w, 33.5, 33.5, 33.5, 33.5) === 0 && walls(null, 0, 0, 5, 5) === 0, 'nothing in between');
// the way itself
{ const A = new Air(); A.flood(w, 32.5, 37.5, 32); const q = A.to(46.5, 33.5)!; ok(q.bends === 2 && q.via.length > 1 && q.x > 35 && q.x < 37.6 && q.y < 33, `two corners, heard from the first door: ${q.bends}, ${q.x}, ${q.y}`); ok(!A.to(90, 90) && !A.to(33.5, 36.5)!.bends, 'too far is no way, and what is seen is straight ahead'); door(48, 31, 'w', false); ok(!A.fits(w, 32.5, 37.5, 20), 'a door makes it look again'); }
{ const t0 = performance.now(); const A = new Air(); for (let k = 0; k < 200; k++) { A.flood(w, 40.5 + (k & 7), 50.5, 32); A.to(70, 66); } console.log(`a way 32 m long takes ${((performance.now() - t0) / 200).toFixed(2)} ms`); }
// land, night, snow and wind
{ const at = (o: any = {}, trees: any[] = []) => carry({ world: { indoor: () => false, trees }, t: 0, night: 0, weather: {}, ...o }, 100, 100), wood = Array.from({ length: 40 }, (_, i) => ({ x: 88 + (i % 7) * 3, y: 88 + Math.floor(i / 7) * 3 })); ok(at() > 1.1 && at({ night: 1 }) > at() && at({ night: 1 }) <= 1.3 && Math.abs(at({}, wood) - 0.8) < 0.01, 'open land carries, more so at night, woods swallow'); ok(at({ weather: { cover: 1 } }) < at() && at({ weather: { wind: 2.4 } }) < at(), 'so do snow and wind'); ok(carry(g, 33, 33) === 1, 'indoors it is as it is'); }
ok(late(12) === 0 && late(12.1) < 0.001 && late(355) === 1 && late(900, 0) === 0, 'late without a jump');
console.log(`earshot: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
