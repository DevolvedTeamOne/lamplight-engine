// The rules of squads, without a browser. Run: npm test -- squads
import { angDiff, hyp } from '../../src/util';
import { DEFAULT } from './content';
import { checkSquads } from './check';
import { LOW, NONE, arcs, around, deal, mind, morale, places, roles, screenSide, seedOf, senders, share, startMorale, turns, visited } from './rules';
import type { Content, Plan } from './types';
let bad = 0, n = 0; const ok = (c: any, what: string) => { n++; if (!c) { bad++; console.log('  FAIL ' + what); } };
const five = [{ nerve: 0.5 }, { nerve: 0.6 }, { nerve: 0.4 }, { nerve: 0.5 }, { nerve: 0.5 }], day = (v: number) => visited(DEFAULT, 'c:depot', v, five);
ok(!checkSquads(DEFAULT, (k) => k === 'scrap').length, 'what comes with the module is sound: ' + checkSquads(DEFAULT).join('; '));

// different every time, and the same for the same visit
ok(JSON.stringify(day(3)) === JSON.stringify(day(3)), 'the same visit gives the same squad');
const weeks = Array.from({ length: 40 }, (_, i) => day(i + 1)); ok(new Set(weeks.slice(0, 5).map((d) => d.plan)).size >= 3 && new Set(weeks.slice(0, 5).map((d) => d.lead)).size >= 3, 'five visits show three plans and three leaders or more: ' + weeks.slice(0, 5).map((d) => d.plan + d.lead));
ok(weeks.every((d, i) => !i || d.plan !== weeks[i - 1].plan && d.lead !== weeks[i - 1].lead), 'never the same twice in a row'); ok(new Set(weeks.map((d) => d.plan)).size === 5 && new Set(weeks.flatMap((d) => d.traits)).size === Object.keys(DEFAULT.traits).length, 'every plan and every trait comes up'); ok(weeks.every((d) => d.shift > 0 && d.shift < five.length), 'posts always move on, and never all the way round');
ok(Array.from({ length: 30 }, (_, i) => deal(DEFAULT, i * 7919, [{}, { boss: true }, {}])).every((d) => d.lead === 1), 'a boss always leads'); ok(Array.from({ length: 60 }, (_, i) => deal(DEFAULT, i * 7919, [{}, {}]).plan).every((p) => p !== 'pincer' && p !== 'bait'), 'two of them do not try what takes three'); ok(deal(DEFAULT, 5, five, 'hold').plan === 'hold', 'a camp can always have the same plan');

// who goes around
const men = (k: number, guns = k) => Array.from({ length: k }, (_, i) => ({ lead: i === 0, push: (i * 0.37) % 1, gun: i < guns, a: i * 0.2 }));
for (const plan of ['pincer', 'pin', 'hold', 'bait', 'rush'] as Plan[]) for (let k = 1; k < 9; k++) for (const guns of [0, 1, 2, k]) { const r = roles(plan, men(k, Math.min(k, guns)), 0), go = r.filter((x) => x === 'left' || x === 'right').length; ok(go <= k / 2, `${plan} with ${k}: at most half go around (${r})`); ok(k < 2 || r.length === k && go < k, 'somebody stays'); if (guns) ok(r.some((x, i) => men(k, Math.min(k, guns))[i].gun && x !== 'left' && x !== 'right'), `${plan} ${k}/${guns}: a gun stays`); }
{ const r = roles('pincer', men(5), 0); ok(r.includes('left') && r.includes('right'), 'from both sides'); ok(roles('hold', men(5), 0).every((x) => x !== 'left' && x !== 'right'), 'nobody goes when the plan is to hold'); }
{ const L = men(4); L.forEach((o, i) => { o.a = [0, 0.1, 0.9, -0.9][i]; o.push = [0, 0, 1, 1][i]; }); const r = roles('pincer', L, 0); ok(r[2] === 'left' && r[3] === 'right', 'each takes the side they are on: ' + r); }
for (const side of [1, -1]) for (const t of arcs(0.7, side, 15, 0.5)) { const d = Math.abs(angDiff(0.7, t.a)) * 57.3; ok(d > 59 && d < 134 && t.r > 5, `60 to 130 degrees round, not too near: ${Math.round(d)} at ${t.r}`); }
{ let at = { x: 10, y: 0 }, near = 99, steps = 0; const goal = { x: Math.cos(2.2) * 8, y: Math.sin(2.2) * 8 }; for (; steps < 600 && hyp(goal.x - at.x, goal.y - at.y) > 0.3; steps++) { const w = around(at, { x: 0, y: 0 }, goal, 1), d = hyp(w.x - at.x, w.y - at.y) || 1; at = { x: at.x + ((w.x - at.x) / d) * 0.1, y: at.y + ((w.y - at.y) / d) * 0.1 }; near = Math.min(near, hyp(at.x, at.y)); } ok(steps < 600 && near > 4.8, `the way around keeps its distance: ${near.toFixed(1)} m in ${steps} steps`); }
ok(screenSide({ x: 0, y: 0 }, { x: 5, y: -5 }) === 'right' && screenSide({ x: 0, y: 0 }, { x: -5, y: 5 }) === 'left' && screenSide({ x: 0, y: 0 }, { x: 5, y: 5 }) === null, 'left is what the player sees on the left');

// two shoot, and they take turns
{ let t: string[] = []; const all = ['a', 'b', 'c', 'd'], had = new Set<string>(); let most = 0; for (let i = 0; i < 12; i++) { t = turns(t, all, 2, i % 2 === 1); most = Math.max(most, t.length); t.forEach((o) => had.add(o)); } ok(most === 2 && had.size === 4, 'never more than two, and everybody gets a turn'); ok(turns(['a', 'b'], ['b'], 2, false).join() === 'b', 'whoever cannot shoot any more makes room'); ok(turns(['a'], ['a'], 2, true).join() === 'a', 'one alone keeps shooting'); }

// courage
{ let m = 0.85; m = morale(m, 'leader'); ok(mind(m, 'fight') === 'fight', 'they stand without the leader at first'); m = morale(m, 'death'); ok(m < LOW && mind(m, 'fight') === 'back', 'and fall back after a second loss'); ok(mind(LOW + 0.05, 'back') === 'back' && mind(LOW + 0.05, 'fight') === 'fight', 'who fell back needs some to spare before coming again'); m = morale(m, 'death'); m = morale(m, 'hit', 2); ok(m < NONE && mind(m, 'back') === 'broken', 'then it is over'); ok(mind(1, 'broken') === 'broken', 'and stays over'); ok(morale(0.99, 'saved') === 1 && morale(0.01, 'death') === 0, 'between 0 and 1'); ok(startMorale(DEFAULT, ['brave', 'loyal'], 0) > startMorale(DEFAULT, ['jumpy', 'lazy'], 0), 'brave ones begin with more'); }

// searching and going to look
{ const A = places(Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 1.5, y: Math.floor(i / 8) * 1.5, s: (i * 7) % 11 }))); ok(A.length === 6 && A.every((p, i) => A.every((q, j) => i === j || hyp(p.x - q.x, p.y - q.y) >= 3.5)), 'six places, none twice'); const left = A.slice(), got = share(left, [{ x: 0, y: 0 }, { x: 9, y: 9 }, { x: 0, y: 6 }]); ok(got.every(Boolean) && new Set(got).size === 3 && left.length === 3 && got.every((p) => !left.includes(p!)), 'each searcher gets one of their own'); ok(share([{ x: 1, y: 1 }], [{ x: 0, y: 0 }, { x: 1, y: 1 }]).filter(Boolean).length === 1, 'one place, one person'); }
{ const L = [5, 9, 12, 20].map((d) => ({ d, ears: 1 })); ok(senders(L, false).join() === '0', 'one goes to look, the nearest'); ok(senders(L, true).join() === '0,1', 'two for something loud'); ok(senders(L.slice(0, 2), true).length === 1, 'and never everybody'); L[0].ears = 0.4; ok(senders(L, false).join() === '1', 'a lazy one lets somebody else go'); }

// content of a game
const wrong = (f: (c: Content) => void) => { const c = structuredClone(DEFAULT); f(c); return checkSquads(c, (k) => k === 'scrap').length; };
ok(wrong((c) => { c.says.left = []; }) === 1 && wrong((c) => { c.traits.lazy.bribe = 2; }) === 1 && wrong((c) => { (c.traits.lazy.slips as string[]).push('nap'); }) === 1 && wrong((c) => { c.bribe!.pay = 'gold'; }) === 1 && wrong((c) => { for (const k in c.plans) c.plans[k as Plan] = 0; }) === 1 && wrong((c) => { c.camps = { a: { plan: 'dance' as Plan } }; }) === 1, 'mistakes in the content are found');
console.log(`${n - bad} of ${n} checks on squads`); process.exit(bad ? 1 : 0);
