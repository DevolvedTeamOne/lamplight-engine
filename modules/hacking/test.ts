// The rules of hacking, without a browser. Run: npm test -- hacking
import { Rng } from '../../src/util';
import { content as demo } from '../../game/hacks';
import { breach, CAUGHT, checkHacks, FADE, Hacks, KINDS, SHUT, solvable, walk, watchersNear } from './rules';
import type { Content } from './types';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const base: Content = { nets: [{ id: 'a', name: 'A', level: 2, camp: 'a' }, { id: 'b', name: 'B', open: true }], devices: [{ id: 'cam', kind: 'camera', net: 'a', x: 0, y: 0 }, { id: 'lamp', kind: 'lamp', net: 'b', x: 0, y: 0 }, { id: 'term', kind: 'terminal', net: 'a', x: 0, y: 0, gives: { flag: 'x' } }] };
const but = (f: (c: Content) => void) => { const c: Content = structuredClone(base); f(c); return checkHacks(c).join('; '); };

// the way in
for (const level of [1, 2, 3]) for (let i = 0; i < 300; i++) {
  const b = breach(level, i % 4, new Rng(i * 7 + level)); if (!solvable(b)) { ok(false, `level ${level}, ${i}: no way through`); break; } if (b.watch[b.y * b.w + b.x] || b.watch[b.goal * b.w + b.w - 1]) { ok(false, 'a watcher sits on the start or the end'); break; }
}
const many = (level: number, skill: number) => breach(level, skill, new Rng(3)).watch.filter(Boolean).length; ok(many(1, 0) < many(2, 0) && many(2, 0) < many(3, 0), 'higher levels have more watchers'); ok(many(3, 4) === many(3, 0) - 4 && many(1, 99) === 1, 'skill takes watchers out, never the last one');
{
  const b = { w: 3, h: 2, watch: [false, true, false, false, false, false], seen: [true, false, false, false, false, false], x: 0, y: 0, goal: 0 };
  ok(watchersNear(b) === 1, 'the number counts the watchers next to you'); ok(walk(b, -1, 0) === 'wall', 'the edge is an edge'); ok(walk(b, 1, 0) === 'caught' && b.x === 0 && b.seen[1], 'a watcher keeps you where you are, and is marked'); ok(walk(b, 1, 0) === 'wall', 'nobody walks into the same one twice');
  ok(walk(b, 0, 1) === 'step' && walk(b, 1, 0) === 'step' && walk(b, 1, 0) === 'step' && walk(b, 0, -1) === 'in', 'and the end is the end');
}

// networks
{
  const H = new Hacks(base); ok(!H.inside('a') && H.inside('b'), 'an open network needs no breaking in'); H.net('a').in = true; ok(H.inside('a'), 'and then you are in');
  let k = 0; while (!H.add('a', CAUGHT, 100)) k++; ok(k === 3, 'the fourth watcher finds you ' + k); ok(!H.inside('a') && H.isShut('a', 100 + SHUT - 1) && !H.isShut('a', 100 + SHUT), 'you are out, and it stays shut for a minute');
  H.add('a', 0.5, 0); H.tick(10, 100, 4); ok(Math.abs(H.net('a').trace - 0.5 + FADE * 10) < 1e-6, 'a trace is forgotten slowly'); H.S.charge = 95; H.tick(10, 100, 4); ok(H.S.charge === 100, 'charge comes back, and no further than it fits');
  const lamp = H.devices.get('lamp')!, ids = () => H.acts(null, lamp).map((a) => a.id).join(); ok(ids() === 'off', 'a light that is on can be switched off ' + ids()); H.dev('lamp').off = true; ok(ids() === 'on', 'and on again ' + ids()); const term = H.devices.get('term')!; H.dev('term').done = ['copy']; ok(!H.acts(null, term).length, 'data is copied once');
  // saves
  H.S.nets.gone = { trace: 1 }; const S = JSON.parse(JSON.stringify(H.save())), N = new Hacks(base); N.load(S); ok(N.dev('lamp').off && N.S.charge === 100 && !N.S.nets.gone, 'a save brings the state back, without networks that are gone'); for (const d of [undefined, null, {}, { charge: 'x', nets: [], devices: 3 }, { nets: { a: null } }]) { N.load(d); ok(N.S.charge === 100 && N.net('a').trace === 0 && !N.dev('lamp').off, 'an old or odd save gives a fresh start ' + JSON.stringify(d)); }
}

// content
ok(!checkHacks(demo).length, 'the demo is in order: ' + checkHacks(demo).join('; ')); ok(!but(() => {}), 'so is the example ' + but(() => {}));
ok(/does not exist/.test(but((c) => { c.devices[0].net = 'zz'; })), 'a missing network is found'); ok(/nobody has described/.test(but((c) => { c.devices[0].kind = 'toaster'; })), 'and an unknown kind'); ok(/no edges/.test(but((c) => { c.devices[0].kind = 'door'; })), 'a door without edges');
ok(/needs a network with a camp/.test(but((c) => { c.devices[1].kind = 'bell'; })), 'an alarm without a camp'); ok(/two devices/.test(but((c) => { c.devices[1].id = 'cam'; })), 'two of a name'); ok(/needs run/.test(but((c) => { c.kinds = { toaster: { name: 'Toaster', acts: [{ id: 'pop', label: 'Pop', about: '', cost: 1, secs: 1, trace: 0 }] } }; })), 'an act that does nothing');
for (const k in KINDS) for (const a of KINDS[k].acts) if (!(a.cost > 0 && a.cost <= 100 && a.trace < 0.5 && a.about)) ok(false, `${k}.${a.id} is out of range`);
console.log(`hacking: ${n} checks, ${bad} failed`); if (bad) process.exit(1);
