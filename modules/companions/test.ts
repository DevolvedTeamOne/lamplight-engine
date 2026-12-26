// The rules of memory, opinion and travelling together, without a browser. Run: npm test -- companions
import { MEMORIAL, People, PersonDef } from './core';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const defs: PersonDef[] = [
  { id: 'ann', name: 'Ann', circle: 'mill', joinAt: 20, perk: { loot: 10 }, work: { scrap: 2 }, ties: { bob: 1, cat: -1 } }, { id: 'bob', name: 'Bob', circle: 'mill', joinAt: 0, perk: { loot: 4, armor: 8 } },
  { id: 'cat', name: 'Cat', circle: 'port' }, { id: 'dan', name: 'Dan', circle: 'mill', values: { murder: 20 }, joinAt: 0 }, { id: 'eve', name: 'Eve' },
];
const make = () => new People(defs);

// nobody judges what they do not know
{ const p = make(); p.happened({ what: 'murder', about: 'bob' }, ['ann']); ok(p.opinion('ann').n < -40 && p.stance('ann') === 'hates', 'a witness is horrified'); ok(p.opinion('cat').n === 0 && !p.knows('cat', 'murder'), 'somebody who was not there knows nothing'); ok(p.happened({ what: 'gift', about: 'ann' }, []) === null && p.S.facts.length === 1, 'a deed nobody saw leaves no trace'); }
// stories travel, one person a day, and lose their detail
{ const p = make(); p.happened({ what: 'murder', about: 'eve', cause: 'defence' }, ['ann']); const first = p.opinion('ann').n; p.newDay(1); const k = p.S.people.bob.know[0]; ok(k?.how === 'told' && k.by === 'ann' && k.blur === 0.25, 'the next day a friend has heard of it'); ok(p.S.people.cat.know.length === 0, 'another circle has not'); ok(Math.abs(first) < 12, 'a reason softens it: ' + first);
  const q = make(); q.happened({ what: 'murder', about: 'eve', cause: 'defence' }, ['ann']); q.learn('cat', 1, 'told', 0.5, 'ann'); ok(q.opinion('cat').n < q.opinion('ann').n * 2, 'a blurred story has lost its excuse: ' + q.opinion('cat').n); ok(q.opinion('cat').why[0].text === 'Ann says you killed somebody', 'and its names: ' + q.opinion('cat').why[0].text);
  ok(q.learn('cat', 1, 'saw', 0) && !q.learn('cat', 1, 'told', 0.2), 'seeing beats hearing, never the other way round'); }
// ties, values and time
{ const p = make(); const f = p.happened({ what: 'gift', about: 'bob' }, ['ann', 'eve'])!; ok(p.opinion('ann').n === p.opinion('eve').n * 2, 'a kindness to a friend counts double'); p.happened({ what: 'hurt', about: 'cat' }, ['ann']); ok(p.feel('ann', p.S.people.ann.know[1]) > 0, 'an enemy in trouble is good news'); p.happened({ what: 'murder', about: 'cat' }, ['dan']); ok(p.opinion('dan').n > 0, 'somebody may see it their own way');
  const was = p.feel('eve', p.S.people.eve.know[0]); p.day = p.deeds.gift.half!; ok(Math.abs(p.feel('eve', p.S.people.eve.know[0]) - was / 2) < 0.01, 'small things fade'); ok(f.n === 1, 'counted once'); }
{ const p = make(); for (let i = 0; i < 4; i++) p.happened({ what: 'gift', about: 'ann' }, ['ann']); ok(p.S.facts.length === 1 && p.S.facts[0].n === 4 && p.opinion('ann').n === 20, 'four gifts in a day are one memory that weighs twice as much'); }
// travelling
{ const p = make(); ok(!p.join('ann') && /know you/.test(p.refuses('ann')!), 'trust comes first'); p.trust.add('ann', 25); ok(p.join('ann') && p.stat('loot') === 10, 'then they come along and help'); ok(p.join('bob') && p.stat('loot') === 14 && !p.join('dan'), 'two is the limit'); ok(p.refuses('eve') !== null && /staying/.test(p.refuses('eve')!), 'some never leave');
  p.S.people.ann.met = true; p.die('ann', 'foe'); ok(p.stat('loot') === 4 + 10 * MEMORIAL && !p.alive('ann') && !p.join('ann'), 'the dead stay dead, and leave something behind'); ok(p.remembered('ann'), 'and are remembered'); p.send('ann', 'home'); ok(p.S.people.ann.at === 'dead', 'whatever happens'); p.send('bob', 'home'); ok(p.stat('armor') === 0, 'no help from afar'); }
{ const p = make(); p.trust.add('ann', 25); p.send('ann', 'home'); ok(p.newDay(1).scrap === 2, 'somebody at your home brings something in'); }
// saving, and a list that changed since
{ const p = make(); p.happened({ what: 'saved', about: 'ann' }, ['ann']); const d = JSON.parse(JSON.stringify(p.S)); const q = new People([...defs, { id: 'new', name: 'New' }]); q.load(d); ok(q.opinion('ann').n === p.opinion('ann').n && q.alive('new'), 'a save remembers, and takes somebody new'); }
// it never grows without end
{ const p = make(); const all = Object.keys(p.deeds); for (let d = 1; d <= 200; d++) { for (let i = 0; i < 6; i++) p.happened({ what: all[(d + i) % all.length], about: defs[(d * 7 + i) % 5].id }, [defs[i % 5].id]); p.newDay(d); } ok(p.S.people.ann.know.length <= 40 && p.S.facts.length <= 200 && JSON.stringify(p.S).length < 60000, 'two hundred busy days stay small: ' + JSON.stringify(p.S).length); for (const d of defs) ok(Math.abs(p.opinion(d.id).n) <= 100 && p.opinion(d.id).why.every((r) => r.text && !/undefined|\{/.test(r.text)), 'opinions of ' + d.id); }
let threw = false; try { make().happened({ what: 'nonsense' }, ['ann']); } catch { threw = true; } ok(threw, 'a misspelled deed is an error, not silence');
console.log(bad ? `${bad} of ${n} checks failed` : `${n} checks passed`); process.exit(bad ? 1 : 0);
