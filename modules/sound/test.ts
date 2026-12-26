// What is heard where: walls and open doors, echoes by the size of a place, birds by the hour. Run: npm test -- sound
import { Edge } from '../../src/api';
import { FLOOR, INDOOR, LIFE } from '../../game/sounds';
import { chorus, COUNTRY, FARM, HOUSE, TOWN, type Here } from './src/life';
import { Mixer, SPACES } from './src/mixer';
import { hp, loudness } from './src/dsp.js';
import { SOUNDS, render } from './src/registry.js';
import { WORKER } from './src/worker.gen.js';
import { KINDS, STUFFS } from '../loose/kinds';
import { Scene, place0 } from './src/scene';
import { MOTORS } from './src/engines';
import { LOOPS, mix, sound } from './index';
import { late } from '../../src/earshot';
import { pane, roofOf, wetOn } from './src/rain';
import { captions } from '../captions/index';

let n = 0, bad = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('FAIL ' + what); } };
// a room of 8 by 8 with its door in the east side, the ear in the middle, and a radio outside
const door = { code: Edge.Door as number }, edge = (x: number, y: number, d: 'n' | 'w') => (d === 'w' && x === 8 && y === 4 ? door.code : (d === 'w' && (x === 0 || x === 8) && y >= 0 && y < 8) || (d === 'n' && (y === 0 || y === 8) && x >= 0 && x < 8) ? Edge.Wall : Edge.None);
const indoor = (x: number, y: number) => x >= 0 && y >= 0 && x < 8 && y < 8, world = { edge, indoor };
const m = new Mixer(); m.g = { world }; m.lx = 4.5; m.ly = 4.5; m.inside = true; let now = 0; Object.defineProperty(m, 'now', { get: () => now });
ok(m.walls(4.5, 4.5, 6, 6) === 0 && m.walls(4.5, 1.5, 12, 1.5) === 1 && Math.abs(m.walls(4.5, 4.5, 12, 4.5) - 0.6) < 1e-9, 'one wall counts as one, a closed door as less');
const inside = m.place(7, 6, 60), shut = m.place(14, 7, 60), straight = m.place(14, 4.5, 60);
ok(inside.f > 15000 && shut.f < inside.f / 3 && shut.g < inside.g, 'a wall takes the treble away'); const bass = m.place(14, 7, 60, true); ok(bass.g > shut.g, 'and leaves more of the bass');
door.code = Edge.DoorOpen; now += 1; const open = m.place(14, 7, 60), seen = m.place(14, 4.5, 60); ok(open.g * open.f > shut.g * shut.f * 2, 'an open door lets it in around the corner'); ok(seen.f > straight.f * 2, 'and straight through all the more');
ok(Math.sign(open.p) === Math.sign(m.place(9, 4.5, 60).p), 'it comes from where the door is');
for (const x of [m.place(5000, 4, 60), m.place(undefined, undefined, 60)]) ok(isFinite(x.g) && isFinite(x.f), 'far away and nowhere are fine');

// height: level for somebody on foot, and heard over the walls by one who flies. The door is shut, or the sound would come around through it
{ const was = door.code; door.code = Edge.Door; now += 1; const at = (z?: number, x = 14, y = 7) => m.place(x, y, 60, false, 1, m.up({ x, y, z })), foot = at(); ok(at(20).g === foot.g && at(20).f === foot.f, 'on foot a height changes nothing'); m.air = true; m.lz = 0; ok(at().g === foot.g && at().f === foot.f, 'nor on the ground in something that flies');
  m.lz = 20; const below = at(), beside = at(20); ok(Math.abs(below.d - Math.hypot(9.5, 2.5, 20)) < 1e-9 && below.g < beside.g && below.g > 0, 'the ground is far below, what is as high is near'); ok(beside.f > foot.f * 1.5 && beside.g > foot.g, 'and no wall is in between'); ok(m.up({ z: 5 }) === 0, 'what is everywhere has no height');
  const near = m.place(14, 7, 60, false, 2, m.up({ x: 14, y: 7 })); ok(near.g > below.g && Math.abs(near.d - below.d) < 1e-9, 'mix.scale counts for the height as well'); m.air = false; m.lz = 0; door.code = was; now += 1; }
// a loop with a class of its own is made once, gets everything every frame, and stops
{ const log: any[] = []; class Own { constructor(_m: Mixer, public name: string) { log.push('made'); } set(o: any) { log.push(o.revs); } stop() { log.push('stop'); } } LOOPS['test.own'] = Own; mix.ctx = { currentTime: 0 } as any; for (const revs of [1, 2]) sound.loop('me', 'test.own', { x: 0, y: 0, revs }); sound.loop('me', 'test.own', null); ok(log.join() === 'made,1,2,stop' && !mix.loops.size, 'a loop of a class of its own: ' + log); delete LOOPS['test.own']; mix.ctx = null as any; }

// the scene chooses the echo
const s: any = new Scene(m), echo = (c: any, ground = 'planks', own = 'room') => { s.c = { ...place0(), ...c }; s.ground = ground; return s.echo(own, false); };
ok(echo({ indoor: true, size: 1.5 }) === 'closet' && echo({ indoor: true, size: 4 }) === 'room' && echo({ indoor: true, size: 9 }) === 'big' && echo({ indoor: true, size: 4 }, 'tile') === 'tiled' && echo({ indoor: true, size: 4 }, 'carpet') === 'soft', 'rooms echo by size and floor');
ok(echo({ indoor: true, size: 4 }, 'tile', 'stone') === 'stone' && echo({ indoor: true, level: -1, size: 4 }) === 'cellar' && echo({ indoor: true, level: -1, size: 14 }) === 'cave', 'a game may choose for itself, and cellars are cellars');
ok(echo({ wild: 1, open: 1 }) === 'open' && echo({ wild: 1, open: 0.4 }) === 'forest' && echo({ wild: 0, size: 3, open: 0.2 }) === 'alley' && echo({ wild: 0, size: 12, open: 0.5 }) === 'street', 'and so is it outside'); for (const [, , e] of INDOOR) ok(SPACES[e], 'no echo is called ' + e);
for (const c of [{}, { indoor: true, size: 3 }, { indoor: true, size: 9 }, { level: -1 }, { wild: 1, open: 1 }, { wild: 1, open: 0.3 }]) { s.c = { ...place0(), ...c }; s.space = ''; ok(SOUNDS.has('tail.' + s.tail), 'no sound is called tail.' + s.tail); }

// what lives where
const here = (o: Partial<Here>): Here => ({ indoor: false, type: '', wild: 1, water: 0, night: 0, hour: 12, power: true, rain: 0, wind: 0.3, cold: 0.2, storm: 0, snow: 0, level: 0, size: 20, open: 1, wet: 0, ...o }), rate = (p: Here, re = /^bird/) => COUNTRY.concat(TOWN, HOUSE).filter(([q]) => re.test(q)).reduce((a, [, f]) => a + f(p), 0);
ok(chorus(5.8) === 1 && chorus(5.8) > chorus(9) && chorus(9) > chorus(14) && chorus(19) > chorus(14) && chorus(1) === 0, 'birds sing most at sunrise'); ok(rate(here({ hour: 6 })) > rate(here({ hour: 14 })) * 1.5 && rate(here({ hour: 6 })) > rate(here({ hour: 6, rain: 0.9 })) * 4, 'and hardly in the rain'); ok(rate(here({ night: 1, hour: 23 }), /owl|nightingale/) > 1 && rate(here({}), /owl|nightingale|howl|bat$/) === 0, 'owls keep to the night');
ok(rate(here({ level: -1, indoor: true, wild: 0 }), /^(bird|animal\.(crow|cat)|far|dog)/) === 0 && rate(here({ level: -1, indoor: true, wild: 0 }), /^drop$/) > 5, 'no birds in the cellar, but drops'); for (const L of [COUNTRY, TOWN, HOUSE, FARM, LIFE]) for (const [q, f, a, b] of L) { ok(SOUNDS.has(q), 'nothing makes ' + q); for (const p of [here({}), here({ night: 1, hour: 0, wind: 3, water: 1, storm: 1, cold: 1 }), here({ indoor: true, wild: 0, level: -1, rain: 1, snow: 1 })]) { const v = f(p as any); ok(v >= 0 && v < 20, `${q} ${v} times a minute`); } ok(b >= a, q + ' has its distances the wrong way round'); }
{ const old = { ...here({}) } as any; for (const k of ['level', 'size', 'open', 'wet']) delete old[k]; ok(LIFE.every(([, f]) => isFinite(f(old))), 'a place without the new measures works too'); }

for (const q of new Set(Object.values(FLOOR))) ok(SOUNDS.has('step.' + q), 'no step on ' + q); for (const M of Object.values(MOTORS)) for (const q of M.l) ok(SOUNDS.has(q), 'no motor ' + q);
// every loop ends where it begins, and nothing is broken or silent
for (const q of ['engine.muscle', 'engine.wagon.high', 'engine.electric', 'frogs', 'bed.cellar', 'draft', 'step.snow', 'bird.wren', 'tail.cellar', 'blast.chest', 'drop']) { const c: Float32Array[] = render(q, 1) as any, L = c[0]; let top = 0, broken = false; for (const v of L) { if (!isFinite(v)) broken = true; top = Math.max(top, Math.abs(v)); } ok(!broken && top > 0.05 && top <= 1, `${q} is heard: ${top.toFixed(2)}`); if ((SOUNDS.get(q) as any).loop) ok(Math.abs(L[0] - L[L.length - 1]) < 0.12, q + ' has a seam'); }

// ---------- round two corners: three rooms in a row, the ear in the first, a radio in the last. Doors at (6,1) and (12,7), so no straight line goes through both
{
  const d1 = { c: Edge.DoorOpen as number }, d2 = { c: Edge.DoorOpen as number }; let outer = 'brick';
  const E = (x: number, y: number, d: 'n' | 'w') => (d === 'w' && x === 6 && y === 1 ? d1.c : d === 'w' && x === 12 && y === 7 ? d2.c : (d === 'w' && [0, 6, 12, 18].includes(x) && y >= 0 && y < 9) || (d === 'n' && (y === 0 || y === 9) && x >= 0 && x < 18) ? Edge.Wall : Edge.None);
  const house = { id: 1, x: 0, y: 0, w: 18, h: 9, H: 3, type: 'house', get ext() { return outer; } }, inn = (x: number, y: number) => x >= 0 && y >= 0 && x < 18 && y < 9, W: any = { version: 1, edge: E, indoor: inn, building: (x: number, y: number) => (inn(x, y) ? house : null) };
  const q = new Mixer(); let t = 5; Object.defineProperty(q, 'now', { get: () => t }); q.g = { world: W }; q.inside = true; q.lx = 2.5; q.ly = 6.5; const far = () => { t += 1; W.version++; return q.place(16.5, 2.5, 60); }, bright = (p: any) => p.g * Math.sqrt(p.f);
  const both = far(), way = q.ways.to(16.5, 2.5, q.lx, q.ly)!; ok(way.bends >= 2 && way.d > 16 && way.d < 24, `round two corners: ${way.bends} bends, ${way.d.toFixed(1)} m`); ok(way.x > 5 && way.x < 7.6 && way.y < 3, 'it comes from the first door'); ok(both.d > hyp2(14, 4), 'and is as late as its way is long');
  d2.c = Edge.Door; const shut2 = far(); ok(bright(both) > bright(shut2) * 2 && both.f > shut2.f * 3, 'louder and clearer than through two walls'); ok(!q.ways.to(16.5, 2.5), 'no way is left when a door is shut'); d2.c = Edge.DoorOpen;
  q.paths = false; const old = far(); q.paths = true; ok(bright(far()) > bright(old), 'before, two doors in a row did not help');
  d1.c = d2.c = Edge.Door; const inner = q.walls(2.5, 6.5, 8.5, 6.5), wall = () => q.walls(2.5, 6.5, 2.5, 12.5); ok(inner === 0.75 && wall() === 1, 'plaster holds back less than brick'); outer = 'concrete'; ok(wall() === 1.25, 'and concrete more'); q.paths = false; ok(wall() === 1 && q.walls(2.5, 6.5, 8.5, 6.5) === 1, 'without paths all walls are alike'); q.paths = true;
  // another floor
  Object.assign(W, { cur: 0, level: 0 }); d1.c = d2.c = Edge.DoorOpen; const same = q.place(4.5, 6.5, 60); W.cur = 1; const above = q.place(4.5, 6.5, 60); ok(above.g < same.g * 0.6 && above.f < same.f * 0.4, 'a sound from upstairs is dull');
}
function hyp2(a: number, b: number) { return Math.sqrt(a * a + b * b); }
// ---------- late, and the caption with it
{ let was = 0, jump = 0; for (let d = 0; d < 400; d += 0.5) { const v = late(d); jump = Math.max(jump, v - was); was = v; } ok(late(12) === 0 && jump < 0.002 && Math.abs(late(355) - 1) < 1e-9 && late(500, 0) === 0, 'sound comes later the farther it is, without a jump');
  const q: any = new Mixer(); let t = 0; const heard: [string, number][] = []; Object.defineProperty(q, 'now', { get: () => t }); q.ctx = { currentTime: 0 }; q.syn = () => new Promise(() => {}); q.duck = () => {}; const cap = captions(); cap.init!({ settings: { sounds: 2 }, player: { x: 0, y: 0 } } as any); q.onPlay = (n: string, o: any) => { heard.push([n, t]); cap.hear(n, o); };
  const sc = new Scene(q); sc.lightning(700, 700, 1000, false); for (; t < 6; t += 0.05) q.tick(); ok(heard.length === 1 && heard[0][0] === 'thunder.roll' && heard[0][1] > 2.8 && heard[0][1] < 3, `thunder is written when it is heard: ${heard}`); ok(cap.lines[0]?.text === 'Thunder', 'and has its word');
  heard.length = 0; sc.lightning(20, 0, 30, true); t += 0.1; q.tick(); ok(heard.some(([n]) => n === 'thunder.strike'), 'a strike beside you comes at once'); }
// ---------- corridor, tunnel, woods
{
  const long = (level: number, ext: string, w: number) => { const inn = (x: number, y: number) => x >= 0 && x < 40 && y >= 0 && y < w, ray = (x: number, y: number, a: number, b: number) => inn(a, b); return { level, cur: level, indoor: inn, ray, material: () => 0, edge: () => 0, trees: [], building: (x: number, y: number) => (inn(x, y) ? { x: 0, y: 0, w: 40, h: ext === 'inner' ? 30 : w, ext, type: 'hall' } : null) }; };
  const at = (w: any, c: any) => { const q = new Mixer(), x: any = new Scene(q); q.g = { world: w }; x.c = { ...place0(), ...c }; x.measure({ world: w, player: { x: 20.5, y: 1.5 } }); return x; };
  const cor = at(long(0, 'inner', 3), { indoor: true }), tun = at(long(0, 'concrete', 4), { indoor: true }), cel = at(long(-1, 'wood', 3), { indoor: true }), hall = at(long(0, 'concrete', 12), { indoor: true }); ok(cor.shape === 'corridor' && tun.shape === 'tunnel' && cel.shape === 'tunnel' && hall.shape === '', `long and narrow: ${[cor.shape, tun.shape, cel.shape, hall.shape]}`); ok(tun.echo('', false) === 'tunnel' && tun.echo('stone', false) === 'stone', 'a choice of the game still wins'); ok(SPACES.tunnel.decay > SPACES.field.decay * 2, 'a tunnel rings on');
  const wood: any = { level: 0, indoor: () => false, ray: () => true, material: () => 0, trees: Array.from({ length: 30 }, (_, i) => ({ x: 12 + (i % 6) * 3, y: -8 + Math.floor(i / 6) * 4 })) }; const w1 = at(wood, { wild: 1 }), f1 = at({ ...wood, trees: [] }, { wild: 1 }); ok(w1.echo('', false) === 'forest' && f1.echo('', false) === 'open', 'trees are heard: ' + w1.echo('', false)); ok(w1.m.carry < 0.95 && f1.m.carry > 1.1, `and swallow what open land carries: ${w1.m.carry.toFixed(2)}, ${f1.m.carry.toFixed(2)}`);
}
// ---------- what the rain falls on
{
  ok(roofOf({ ext: 'corrugated' }) === 'tin' && roofOf({ ext: 'brick' }) === 'soft' && roofOf({ ext: 'corrugated', tags: ['roof:soft'] }) === 'soft' && roofOf({ ext: 'brick', tags: ['roof:glass'] }) === 'glass' && roofOf({ ext: 'metal', roof: 'none' }) === '' && roofOf(null) === '', 'a roof is known by its tag, then by its walls');
  const shed = { x: -10, y: 0, w: 4, h: 4, H: 3, ext: 'corrugated' }, home = { x: 0, y: 0, w: 8, h: 8, H: 9, ext: 'brick' }, W: any = { level: 0, buildings: new Map([[1, shed], [2, home]]), indoor: () => true, building: (x: number) => (x >= 0 ? home : shed), edge: (x: number, y: number, d: string) => (d === 'w' && x === 0 && y === 3 ? 2 : 0) }, c = (o: any) => ({ ...place0(), ...o }), g = (x: number, y: number): any => ({ world: W, player: { x, y } });
  const low = wetOn(g(2.5, 3.5), c({ indoor: true })), top = wetOn(g(2.5, 3.5), c({ indoor: true, level: 2 })); ok(low.roof === 'rain.roof' && low.over < 0.4 && top.over === 1, 'two floors above keep the rain away'); ok(low.glass && low.glass.x === 0 && low.glass.k > 0.4, 'the window is heard from where it is'); ok(wetOn(g(-8, 2), c({ indoor: true })).roof === 'rain.tin', 'under tin it drums'); const out = wetOn(g(-3, 2), c({ water: 0.3 })); ok(out.tin && out.tin.x === -6 && out.roof === '' && out.water > 0.5, 'outside the shed stands to one side'); ok(wetOn(g(2.5, 3.5), c({ level: -1, indoor: true })).roof === '' , 'no rain in the cellar'); ok(!pane(W, 7.5, 3.5, 6), 'a window too far away is not heard');
}
// ---------- the new sounds, in numbers
{
  const e = (x: ArrayLike<number>) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return s; }, part = (x: Float32Array, f: number) => e(hp(hp(x.slice(), f), f)) / e(x);
  const crack: Float32Array = render('thunder.strike', 0)![0], roll: Float32Array = render('thunder.roll', 0)![0], head = crack.slice(0, 2646); ok(part(crack, 1000) > 0.2 && part(head, 1000) > 0.5, `a strike tears first: ${part(crack, 1000).toFixed(2)}`); ok(1 - part(roll, 120) > 0.8, 'a roll is felt'); let last = 0; for (let i = 0; i + 4410 < roll.length; i += 4410) if (e(roll.subarray(i, i + 4410)) / 4410 > 1e-3) last = i / 44100; ok(last > 8, `and lasts: ${last.toFixed(1)} s`);
  for (const id of ['rain.tin', 'rain.glass', 'rain.water']) for (const x of render(id, 0) as Float32Array[]) { let step = 0; for (let i = 1; i < x.length; i++) step = Math.max(step, Math.abs(x[i] - x[i - 1])); ok(Math.abs(x[0] - x[x.length - 1]) < step * 0.6, id + ' has no seam'); }
  for (const id of ['tail.tunnel', 'rattle.window']) { const x = [render(id, 0)].flat()[0] as Float32Array; ok(x.every((v) => isFinite(v) && Math.abs(v) < 1), id + ' is whole'); }
}

// what is loose sounds as heavy, as bright and as loud as it should, and the worker makes the same sounds as the recipes
{
  const names = [...SOUNDS.keys()] as string[];
  const made = new Map<string, Float32Array[]>(), draw = (id: string): Float32Array[] => made.get(id) || (made.set(id, render(id, 0)!), made.get(id)!);
  // the worker is asked the way the mixer asks it. All that is loose, and some of the rest, has to come out the same
  const NEW = new Set(['thunder.strike', 'thunder.roll', 'rain.tin', 'rain.glass', 'rain.water', 'rattle.window', 'tail.tunnel', 'radio.song']);
  { const W: any = globalThis; let got: any = null; W.onmessage = null; W.postMessage = (m: any) => { got = m[1]; }; (0, eval)(WORKER); const late = names.filter((s, i) => { if (!s.startsWith('loose.') && !NEW.has(s) && i % 29) return false; W.onmessage({ data: [1, s, 0] }); const a = got?.[0], b = draw(s)[0]; return !a || a.length !== b.length || b.some((q: number, k: number) => q !== a[k]); }); ok(!late.length, 'the worker is older than the recipes, run node modules/sound/tools/build-worker.mjs: ' + late.join()); }
  // everything a kind or a stuff asks for is there, and is a loop where a loop is played
  for (const [k, s] of [...Object.entries(STUFFS), ...Object.entries(KINDS)]) for (const f of ['hit', 'crash', 'roll'] as const) { const id = s[f]; if (id) ok(SOUNDS.has(id) && !!SOUNDS.get(id).loop === (f === 'roll'), `${f} of ${k}: ${id}`); }
  /** share of the energy below 120 Hz, how high the sound is (crossings of zero in a second), peak, and what is left at the end */
  const look = (id: string) => { const x: Float32Array = draw(id)[0], top = hp(hp(x.slice(), 120), 120); let all = 0, high = 0, peak = 0, step = 0, turns = 0, end = 0; for (let i = 0; i < x.length; i++) { all += x[i] ** 2; high += top[i] ** 2; peak = Math.max(peak, Math.abs(x[i])); if (i) { step = Math.max(step, Math.abs(x[i] - x[i - 1])); if (x[i] > 0 !== x[i - 1] > 0) turns++; } if (i > x.length - 900) end = Math.max(end, Math.abs(x[i])); } return { low: 1 - high / all, high: (turns / x.length) * 22050, peak, end, seam: Math.abs(x[0] - x[x.length - 1]) / step, secs: x.length / 44100, loud: loudness([x]) + SOUNDS.get(id).db }; };
  const L: Record<string, ReturnType<typeof look>> = {}; for (const id of names.filter((s) => s.startsWith('loose.'))) { const s = SOUNDS.get(id), q = (L[id] = look(id)); ok(isFinite(q.loud) && q.peak > 0.1 && q.peak < 0.98, `${id} neither empty nor cut off, peak ${q.peak}`); if (s.loop) ok(q.seam < 0.6 && q.secs > 2, `${id} runs on without a click: ${q.seam}`); else ok(q.end < 0.03, `${id} has died away at its end: ${q.end}`); if (s.v > 1) { const a = draw(id)[0], b = render(id, 1)![0]; let d = 0; for (let i = 0; i < a.length; i++) d += Math.abs((a[i] || 0) - (b[i] || 0)); ok(d > 40, id + ' is not the same twice'); } }
  for (const s of ['wood', 'metal', 'stone', 'plastic', 'rubber', 'cloth', 'card', 'drum'].map((s) => `loose.${s}.hit`)) ok(L[s].low > 0.1, `${s} has weight: ${L[s].low}`); ok(L['loose.heavy'].low > 0.8 && L['loose.pile'].low > 0.5, 'heavy things are felt'); ok(L['loose.glass.break'].low < 0.05 && L['loose.glass.break'].high > 4000, 'a bottle is bright'); ok(L['loose.drum.hit'].secs > 1.5 && L['loose.drum.hit'].high < L['loose.can.hit'].high / 2, 'a drum booms, a can does not');
  for (const s of Object.keys(STUFFS)) ok(L[`loose.${s}.break`].loud > L[`loose.${s}.hit`].loud && L[`loose.${s}.roll`].loud < L[`loose.${s}.hit`].loud, `${s}: breaking is louder than a knock, and a knock than rolling`); ok(L['loose.pile'].loud < look('blast.small').loud, 'nothing is louder than a blast');
}
console.log(`sound: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
