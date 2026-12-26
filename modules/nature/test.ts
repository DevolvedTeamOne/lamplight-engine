// The sums of the year, of falling and of what grows back, without a game around them.
import assert from 'node:assert';
import { across, lean, sink, start } from './fall';
import { Grove, keyOf, pack, unpack } from './grove';
import { Tread } from './tread';
import { FLOWERS, dress, dryness, flowerAt, grassHeight, grassTint, litterAt } from './year';

// a year without a jump anywhere, also over new year
for (const f of [(s: number) => dress(s).leaf, (s: number) => dress(s).turn, (s: number) => dress(s).bloom, (s: number) => grassTint(s)[1], (s: number) => litterAt(s) / 4, (s: number) => dryness(s), (s: number) => grassHeight(s)]) for (let i = 0; i < 1000; i++) { const a = f(i / 1000), b = f(((i + 1) % 1000) / 1000); assert(a >= 0 && a <= 1.2 && Math.abs(a - b) < 0.05, `smooth at ${i / 1000}: ${a} ${b} ${f}`); }
assert(dress(0).leaf === 0 && dress(0.5).leaf === 1 && dress(0.74).turn > 0.8 && dress(0.95).leaf === 0 && dress(0.23).bloom > 0.8); assert(dress(null).leaf === 1 && litterAt(null) === 1 && grassHeight(null) === 1);
assert(dryness(0.52) > 0.9 && dryness(0.02) < 0.3); { let summer = 0, winter = 0; for (let x = 0; x < 120; x++) for (let y = 0; y < 120; y++) { summer += flowerAt(x, y, 0.5) ? 1 : 0; winter += flowerAt(x, y, 0.02) ? 1 : 0; } assert(summer > 300 && summer < 5000 && winter === 0, `${summer} flowers`); assert(FLOWERS.every((f) => f[1] < f[2])); }

// a tree takes its time, big ones more, and comes to rest
const secs = (len: number, rest?: number) => { const f = start(len, rest), hits: number[] = []; let t = 0; for (; t < 20 && !f.done; t += 1 / 60) { const h = sink(f, 1 / 60); if (h) hits.push(h); } return { t, hits, th: f.th }; };
{ const big = secs(7), small = secs(2); assert(big.t > small.t && big.t > 1.6 && big.t < 6, `${big.t}`); assert(big.hits[0] > small.hits[0] && big.hits.length <= 4 && Math.abs(big.th - Math.PI / 2) < 1e-6, JSON.stringify(big)); const slow = start(6); for (let i = 0; i < 12 && !slow.done; i++) sink(slow, 0.5); assert(slow.done, 'also with a slow frame'); }
assert(lean(5, 9, 3) === Math.PI / 2, 'nothing in reach'); { const a = lean(5, 2, 3), b = lean(5, 4, 3); assert(a > 0.1 && b > a && b < Math.PI / 2, `${a} ${b}`); } { const c = across(0, 0, Math.PI / 2, 0.3, 4); assert(Math.abs(c.u - 4) < 1e-9 && Math.abs(c.v - 0.3) < 1e-9); }

// what happened stays, and grows back
{ const g = new Grove(); g.regrow = 10; const r = { k: 'oak', x: 3.2, y: -7.6, s: 1, st: 'stump' as const, d: 5 }; g.recs.set(keyOf(r.x, r.y), r); assert(g.back(r, 6) === 0 && g.back(r, 9) > 0.1 && g.back(r, 15) >= 1);
  for (let i = -40; i < 40; i++) for (let j = -3; j < 3; j++) g.burn(i, j, 5); assert(g.green(-40, -3, 5) === 0 && g.green(39, 2, 8)! > 0.4 && g.green(41, 2, 8) === null); g.sown.set(keyOf(1, 1), { k: 'tomato', x: 1, y: 1, d: 5 }); g.picked.set('9_9', 5.25);
  const s = JSON.stringify(g.save()), h = new Grove(); h.regrow = 10; h.load(JSON.parse(s)); assert(JSON.stringify(h.save()) === s && s.length < 700, s); assert(h.green(-1, -1, 5) === 0, 'negative tiles too');
  assert(!g.age(6, null)); assert(g.age(16, null) && !g.recs.size && !g.burnt.size); g.regrow = 0; g.recs.set('a', r); g.age(999, null); assert(g.recs.size === 1, 'regrow 0 is for good'); assert(g.age(999, 0.01) && !g.sown.size, 'winter takes the fields'); g.load(undefined); g.load({}); assert(!g.recs.size); }
{ const m = new Map<number, number>(); for (let i = 0; i < 1024; i += 1 + (i % 3)) m.set(i, (i % 2) + 1); assert(JSON.stringify([...unpack(pack(m))].sort((a, b) => a[0] - b[0])) === JSON.stringify([...m])); }

// grass under feet
{ const t = new Tread(); t.follow(100, 100); assert(t.take()!.every((v) => v === 128) && t.take() === null); for (let i = 0; i < 60; i++) t.press(100, 100, 0.4, 0, 0, 0); assert(t.bent(100.4, 100) > 0.2); for (let i = 0; i < 180; i++) t.rise(1 / 60); assert(t.bent(100.4, 100) < 0.05, 'brushed grass stands again');
  for (let i = 0; i < 60; i++) t.press(100, 100, 0.4, 3, 0, 0.3); t.follow(120, 100); for (let i = 0; i < 180; i++) t.rise(1 / 60); assert(t.bent(100.3, 100) > 0.4, `a path stays, also when the map moves on: ${t.bent(100.3, 100)}`); for (let i = 0; i < 120; i++) t.rise(1); assert(t.bent(100.3, 100) === 0); t.follow(1000, 0); assert(t.bent(100, 100) === 0); }
console.log('nature ok');
