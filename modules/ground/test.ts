// Rules of the ground, without a browser: npm test -- ground
import { FLAT, PM, PN, TILE, Earth } from '../../src/press';
import { Rng } from '../../src/util';
import { lead, scent } from './follow';
import { Brush, piece, way } from './prints';
import { ROOM, SOILS, Trails } from './trails';
let bad = 0; const ok = (c: any, what: string) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; };
const soil = (n: string) => SOILS.indexOf(n as any), MUD = soil('mud'), GRASS = soil('grass'), HARD = 0;
/** walks a straight way and gives the last node back */
const walk = (t: Trails, c: number, x: number, y: number, a: number, n: number, s = MUD, k = 1, link = -1, smells = c === 0) => { for (let i = 0; i < n; i++) link = t.lay(c, x + Math.cos(a) * i * .7, y + Math.sin(a) * i * .7, 0, 0, s, k, 7, 1, link, a, smells); return link; };
/** everything that has to be drawn, drawn */
const paint = (t: Trails, e: Earth, b: Brush) => { const M = e.tt - 1, mx = e.cx / TILE - e.tt / 2, my = e.cy / TILE - e.tt / 2; for (let i = 0; i < e.due.length; i++) if (e.due[i]) piece(t, b, (mx + (((i % e.tt) - mx) & M)) * TILE, (my + (((i / e.tt | 0) - my) & M)) * TILE); };
const at = (e: Earth, x: number, y: number) => e.d[((Math.floor(y * PM) & (PN - 1)) * PN + (Math.floor(x * PM) & (PN - 1))) * 2] - FLAT;

{ // the picture comes from the records
  const t = new Trails(), e = new Earth(), b = new Brush(e); e.follow(1000, 1000); paint(t, e, b); let link = -1;
  for (let i = 0; i < 20; i++) { link = t.lay(0, 1000 + i * .7, 1003 + Math.sin(i / 3), 0, 0, MUD, 1, 0, 1, link, 0, true); way(t, link, b.whole()); } for (let i = 0; i < 12; i++) { const a = i / 5, n = t.lay(4, 990 + i * 1.6, 1008 + a * a, 0, 4, GRASS, .6, 1, .75, i ? link : -1, .2); way(t, n, b.whole()); link = n; } t.bowl(995, 992, 1.6); t.tread(1004.2, 1003.1, 60); e.due.fill(1); paint(t, e, b);
  const copy = () => e.d.slice(), one = copy(); let pressed = 0, rim = 0; for (let i = 0; i < one.length; i += 2) { if (one[i] > FLAT + 40) pressed++; if (one[i] < FLAT) rim++; }
  ok(pressed > 400 && rim > 300, `feet, wheels and a blast press the ground, with a rim: ${pressed} and ${rim} points`); ok(at(e, 995, 992) > 90 && at(e, 995, 995.4) <= 0, 'a bowl is deep in the middle and not beside it');
  for (const x of [1060, 1200, 1060, 1000]) { e.follow(x, 1000); paint(t, e, b); } ok(Buffer.compare(Buffer.from(one), Buffer.from(copy())) === 0, 'walking away 200 m and back gives the same ground to the last byte');
  const s = JSON.parse(JSON.stringify(t.save())), u = new Trails(), f = new Earth(), c = new Brush(f); u.load(s); f.follow(1000, 1000); paint(u, f, c); ok(Buffer.compare(Buffer.from(one), Buffer.from(f.d)) === 0, 'so does saving and loading');
  t.tick(200); e.due.fill(1); paint(t, e, b); ok(at(e, 995, 992) > 60 && ![...Array(200)].some((_, i) => at(e, 1000 + i / 16, 1003) > 0), 'after some days the prints are gone and the bowl is still there');
}
{ // live stamps and pieces drawn anew are the same
  const t = new Trails(), e = new Earth(), b = new Brush(e); e.follow(500, 500); paint(t, e, b); let link = -1; for (let i = 0; i < 30; i++) { link = t.lay(1, 490 + i * .66, 500 + i * .2, 0, 0, MUD, .9, 3, 1, link); way(t, link, b.whole()); } const live = e.d.slice(); e.due.fill(1); paint(t, e, b); ok(Buffer.compare(Buffer.from(live), Buffer.from(e.d)) === 0, 'a print looks the same when it is made and when it is drawn from memory');
}
{ // time
  const t = new Trails(), g = walk(t, 0, 0, 0, 0, 3, GRASS, .5), m = walk(t, 0, 0, 5, 0, 3, MUD, 1), l = t.lay(0, 50, 50, 0, 0, soil('lying'), .62); t.tick(3, 1, 0); ok(t.left(g) === 0 && t.left(m) > .5, 'three hours of rain clear the grass and leave the mud ' + t.left(m).toFixed(2)); ok(t.left(l) > .6, 'prints in snow do not mind'); t.tick(1, 0, .5); ok(t.left(l) > 0 && t.left(l) < .2, 'new snow covers them'); t.thaw(); ok(t.left(l) === 0, 'and they melt with it');
}
{ // places below 0, and tracks that a story laid
  const t = new Trails(), u = new Trails(); walk(t, 0, -812.5, -40000, .7, 12); t.bowl(-30, -7, 2); for (let i = 0; i < 20; i++) t.tread(-9000.5, -3.5, 9); u.load(JSON.parse(JSON.stringify(t.save()))); let same = 0; u.each(-820, -40010, -790, -39990, 0, () => same++); ok(same === 12 && u.bowls[0]?.x === -30 && u.worn(-9000.5, -3.5) > .3, 'places below 0 are saved like any other: ' + same);
  const own = walk(t, 0, 0, 0, 0, 1, GRASS, .5), told = walk(t, 5, 0, 3, 0, 1, GRASS, .5); t.tick(20); ok(t.left(own) === 0 && t.left(told) > .15, 'tracks of a story last four times as long ' + t.left(told).toFixed(2)); ok(t.age(walk(t, 0, 0, 9, 0, 1)) >= 0, 'nothing is younger than new');
}
{ // rings
  const t = new Trails(), r = new Rng(5), last = walk(t, 0, 100, 100, .3, 40), n = t.n[last]; for (let i = 0; i < 9000; i++) t.lay(3, 100 + r.f() * 40, 100 + r.f() * 40, 0, 1, MUD, .8, i % 90); ok(t.n[last] === n && t.left(last) === 1, 'a horde of thousands of steps never pushes out the trail of the player'); let foes = 0; t.each(0, 0, 200, 200, 0, (i) => { if (t.crowd(i) === 3) foes++; }); ok(foes === ROOM.foes, 'and keeps to its own room: ' + foes);
  const full = new Trails(); for (let c = 0; c < 6; c++) for (let q = 0; q < 40; q++) walk(full, c, r.f() * 3000, r.f() * 3000, r.f() * 6, 60); const size = JSON.stringify(full.save()).length; ok(size < 60000, 'with everything full a save is ' + Math.round(size / 1000) + ' KB'); const back = new Trails(); back.load(JSON.parse(JSON.stringify(full.save()))); ok(JSON.stringify(back.save()).length === size, 'and the same after loading');
}
{ // following
  const t = new Trails(); let link = walk(t, 0, 10, 10, 0, 20); const o: any = { x: 11, y: 10.8 }; ok(lead(t, o, 0, 100) && o.hx > 13.5 && Math.abs(o.hy - 10) < .2, 'somebody who finds prints goes the way they were walked'); let now = 100; for (let i = 0; i < 9 && lead(t, o, 0, now); i++) { o.x = o.hx; o.y = o.hy; now += 1.5; } ok(Math.abs(o.x - (10 + 19 * .7)) < .2, 'to the end, and stops there');
  link = walk(t, 0, 24, 10, 0, 3, HARD, 0, link); link = walk(t, 0, 26.1, 10, 0, 9, MUD, 1, link); o.x = 22; o.y = 10; o.trailT = undefined; ok(lead(t, o, 0, 300) && o.hx > 25, 'three steps over stone do not stop them'); const far = new Trails(); let l = walk(far, 0, 0, 0, 0, 8); l = walk(far, 0, 5.6, 0, 0, 7, HARD, 0, l); walk(far, 0, 10.5, 0, 0, 9, MUD, 1, l); const q: any = { x: 4.9, y: 0 }; ok(!lead(far, q, 0, 10), 'seven do'); ok(lead(far, q, 0, 10, 'nose') && q.hx > 6, 'but not a nose');
  const long: any = { x: 0, y: 0 }, L = new Trails(); walk(L, 0, 0, 0, 0, 900); let T = 0; for (; T < 200 && lead(L, long, 0, T); T += 1.4) { long.x = long.hx; long.y = long.hy; } ok(T > 55 && T < 66, 'nobody follows for longer than a minute: ' + T.toFixed(0) + ' s');
  const w = new Trails(); walk(w, 0, 0, 0, 0, 12); walk(w, 0, 16, 0, 0, 12); const p = { x: 24, y: 0 }; ok(scent(w, 3, 1, 0, p) > .9 && scent(w, 7.7, 0, 0, p) === 0 && scent(w, 23, 1, 0, p) > .9, 'the scent ends at the water, and goes on on the other side'); w.tick(1, .6); ok(scent(w, 3, 1, 0, p) === 0, 'rain washes it away');
}
{ // paths
  { const t = new Trails(); t.bowl(20, 20, 2); ok(t.bald(20, 20) === 2 && t.bald(24, 20) === 0, 'nothing grows in a bowl'); for (let n = 0; n < 60; n++) t.tread(8.5, 8.5, 4); ok(t.bald(8, 8) === 2 && t.bald(12, 8) === 0, 'or on a bare path'); t.tick(700); ok(t.bald(20, 20) === 0 && t.bald(8, 8) === 0, 'and then it comes back'); }
  const t = new Trails(); for (let n = 0; n < 40; n++) for (let i = 0; i < 20; i++) t.tread(5 + i * .7, 8.5 + (n % 3 - 1) * .2, 3.4); ok(t.worn(10, 8.5) > .3 && t.worn(10, 12) === 0, 'where many walk the green goes: ' + t.worn(10, 8.5).toFixed(2)); const u = new Trails(); u.load(JSON.parse(JSON.stringify(t.save()))); ok(Math.abs(u.worn(10, 8.5) - t.worn(10, 8.5)) < .02, 'it is saved'); t.tick(700); t.tread(5, 8, 1); ok(t.worn(10, 8.5) === 0, 'and grows over in some weeks');
}
{ // stairs, long steps and several who walk at once: saving what was loaded writes the same again, or a game that is only opened changes
  const r = new Rng(12); let off = 0, up = 0, torn = 0; for (let n = 0; n < 60; n++) { const t = new Trails(), who = Array.from({ length: 5 }, (_, i) => ({ c: i % 6, x: r.f() * 50, y: r.f() * 50, lv: 0, last: -1, who: i + 1 })); for (let i = 0; i < 300; i++) { const w = who[Math.floor(r.f() * 5)], a = r.f() * 6.28, l = .5 + r.f() * 3; if (r.f() < .04) w.lv = 1 - w.lv; w.x += Math.cos(a) * l; w.y += Math.sin(a) * l; w.last = t.lay(w.c, w.x, w.y, w.lv, 0, Math.floor(r.f() * 7), .5 + r.f() * .5, w.who, 1, w.last, a, w.c === 0); t.tick(r.f() * .002, r.f(), r.f() * (n & 1 ? 12 : .02)); /* in every other round snow falls deeper than a save counts */ }
    const a = JSON.stringify(t.save()), u = new Trails(); u.load(JSON.parse(a)); if (JSON.stringify(u.save()) !== a) off++; const on = (q: Trails, lv: number) => { let k = 0; q.each(-999, -999, 999, 999, lv, () => k++); return k; }, ends = (q: Trails) => { let k = 0; for (const lv of [0, 1]) q.each(-999, -999, 999, 999, lv, (i) => { if (q.before(i) < 0) k++; }); return k; }; if (on(t, 1) !== on(u, 1)) up++; if (ends(t) !== ends(u)) torn++; }
  ok(!up, 'a trail over stairs is loaded on the floor it was made on: ' + up); ok(!torn, 'and goes on where it went on: ' + torn); ok(!off, 'loading and saving again changes nothing: ' + off); }
{ // anything can be in a save
  const t = new Trails(), good: any = walk(t, 0, 5, 5, 1, 30) && t.save(); let threw = 0; for (const d of [null, 5, {}, { trails: 7 }, { trails: { player: 9 } }, { trails: { player: good.trails.player.slice(0, 31) } }, { trails: { player: '日本 ü"\\' + good.trails.player } }, { wear: 'x', fall: -2, trails: {}, bowls: [[1], 'a', [1, 2, NaN, 4]], paths: 'ab' }, { bowls: 3, paths: 7 }]) try { const u = new Trails(); u.load(d); u.save(); } catch { threw++; } ok(!threw, 'a cut, empty or foreign save is read as far as it goes'); const u = new Trails(); u.load({ v: 1, wear: 0, fall: 0, trails: { player: good.trails.player.slice(0, 60) } }); let n = 0; u.each(-99, -99, 99, 99, 0, () => n++); ok(n > 5 && n < 30, 'and what is whole in it is kept: ' + n);
}
process.exit(bad ? 1 : 0);
