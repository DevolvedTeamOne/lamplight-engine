// The rules of lessons without a browser: a game that is only a few numbers.
import { check, PATIENCE, PAUSE, Teacher } from './rules'; import type { Lesson } from './types';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const g: any = { dist: 5, hurt: false, crouch: false, made: 0 }, told: string[] = [];
const lessons: Lesson[] = [
  { id: 'walk', title: 'Walk', steps: [{ text: 'Walk', meter: (q: any) => q.dist, n: 4 }, { text: 'Run', on: 'step', if: (e) => e.run, n: 2 }] },
  { id: 'heal', title: 'Heal', when: (q: any) => q.hurt, steps: [{ text: 'Heal', on: 'heal' }] },
  { id: 'hit', title: 'Hit', after: ['walk'], fight: true, steps: [{ text: 'Hit', on: 'swing', start: (q: any) => { q.made++; } }, { text: 'Hit now', on: 'swing', fresh: true }] },
  { id: 'hide', title: 'Hide', after: ['hit'], steps: [{ text: 'Crouch', test: (q: any) => q.crouch }, { text: 'Good to know', secs: 3 }] },
];
let now = 0, T = new Teacher(lessons, g, (w, l) => told.push(w + ' ' + l.id)); const go = (secs: number, busy = false) => { for (let t = 0; t < secs; t += 0.25) { T.update(0.25, busy, now); now += 0.25; } };
ok(!check(lessons).length, 'the checker finds nothing wrong: ' + check(lessons).join('; '));
go(1); ok(T.lesson?.id === 'walk' && T.progress() === 0, 'the first lesson starts, and counts from here'); g.dist += 2; ok(T.progress() === 0.5, 'a meter fills'); T.event('step', { run: true }); T.event('step', { run: false }); g.dist += 2; go(0.5); ok(T.S.step === 1 && T.progress() === 0.5, 'what was done early counts for the next step, what does not fit does not');
{ const S = JSON.parse(JSON.stringify(T.S)), Q = new Teacher(lessons, g); Q.load(S); ok(Q.lesson?.id === 'walk' && Q.S.step === 1 && Q.progress() === 0.5, 'a save brings back the step and how far it was'); Q.load({ now: 'gone', step: 4 }); ok(!Q.lesson, 'a lesson that was removed is forgotten'); }
T.event('step', { run: true }); go(0.5); ok(T.S.over.walk === 'done' && told.includes('done walk'), 'and it is learned');
go(1); T.begin(lessons[3]); go(1); ok(T.lesson?.id === 'hide', 'a quiet lesson is showing'); go(1, true); ok(T.lesson?.id === 'hit' && g.made > 0, 'one about fighting takes its place in a fight, and can prepare something'); T.event('swing', {}); go(0.5, true); ok(T.S.step === 1 && T.progress() === 0, 'a fresh step wants it done again'); T.event('swing', {}); go(0.5, true); ok(T.S.over.hit === 'done', 'and then it is over'); go(2, true); ok(!T.lesson, 'others wait for the end of the fight');
go(1); ok(T.lesson?.id === 'hide', 'then they come'); go(PATIENCE + 1); ok(!T.lesson && !T.S.over.hide, 'a lesson nobody takes is set aside'); go(PAUSE - 10); ok(!T.lesson, 'for a while'); go(12); ok(T.lesson?.id === 'hide', 'and comes back'); go(PATIENCE + 1); ok(T.S.over.hide === 'left', 'once');
T.event('heal', {}); g.hurt = true; go(1); ok(T.S.over.heal === 'known' && !T.lesson, 'nobody is taught what they already do'); T.begin(lessons[1], true); go(1); ok(T.lesson?.id === 'heal' && T.progress() === 0, 'unless they ask'); T.event('heal', {}); go(0.5); ok(!T.lesson && T.S.over.heal === 'done', 'and then it counts anew');
T.begin(lessons[3], true); g.crouch = true; go(1); ok(T.S.step === 1, 'a test of the game can end a step'); go(3.5); ok(T.S.over.hide === 'done', 'and so can time'); { const Q = new Teacher(lessons, g); Q.off = true; Q.update(1, false, 0); ok(!Q.lesson, 'hints can be off'); Q.begin(lessons[0], true); ok(!!Q.lesson, 'and lessons still be asked for'); }
const broken = check([{ id: 'a', title: 'A', after: ['b', 'x'], steps: [{ text: 'x', on: 'boo', secs: 2 }, { text: 'y'.repeat(99), secs: 1, keys: ['fly'], if: () => true }] }, { id: 'b', title: 'B', after: ['a'], steps: [] }, { id: 'b', title: 'B', steps: [{ text: 'x', secs: 1 }] }], { event: () => false, action: () => false }); for (const m of ['after x', 'waits for itself', 'needs one of', 'nothing sends boo', 'no action fly', 'too long', 'if only works', 'no steps', 'two lessons']) ok(broken.some((q) => q.includes(m)), 'the checker says: ' + m);
process.exit(bad ? 1 : 0);
