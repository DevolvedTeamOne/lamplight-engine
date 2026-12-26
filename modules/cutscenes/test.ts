// The rules of cutscenes without a browser: reading them, the order of steps, and that watching, skipping and loading end the same way.
import { check } from './check'; import { Host, Run } from './run'; import { parse, Step } from './script'; import type { Content } from './types';
let bad = 0; const ok = (c: unknown, s: string) => { console.log((c ? 'ok   ' : 'FAIL ') + s); if (!c) bad++; };
const throws = (f: () => unknown) => { try { f(); return false; } catch { return true; } };

const script = `
// a comment
:: open on="clear yard" at=gate if="a > 1 && b" needs=ann,bo again
cut gate zoom 0.7
fade in 1 &
ann: Look: there.
[rich] walk ann mill run &
walk bo mill &
together
~ give gold 5
[poor] ~ give gold 1
pan mill zoom 1.5 2
time 21.5
pose ann wave
wait 0.5
put bo gate
~ set done
`;
const [s] = parse(script); ok(s.id === 'open' && s.on === 'clear yard' && s.at === 'gate' && s.if === 'a > 1 && b' && s.needs.join() === 'ann,bo' && s.again && !s.any && !s.riding && parse(':: a riding any\nwait 1')[0].riding, 'a header keeps everything');
ok(s.steps.length === 14 && s.steps[0].zoom === 0.7 && s.steps[1].and && s.steps[1].on === false && s.steps[2].text === 'Look: there.' && s.steps[3].if === 'rich' && s.steps[3].on === true && s.steps[8].n === 2 && s.steps[8].zoom === 1.5, 'and steps are read');
ok(['cut gate', ':: a\nfly gate', ':: a\npan gate', ':: a\nfade 2', ':: a\nwalk ann', ':: a b=2\nwait 1', ':: a\nwait 1\n:: a\nwait 1', ':: a\nzoom big 2'].every((q) => throws(() => parse(q))), 'a broken script is refused, with the line');

// ---------- a world that is only a few numbers ----------
interface World { at: Record<string, string>; gold: number; done: number; hour: number; cam: string; log: string[] }
const world = (): World => ({ at: { ann: 'gate', bo: 'gate' }, gold: 0, done: 0, hour: 12, cam: '', log: [] }), ends = (w: World) => JSON.stringify({ ...w, log: 0 });
const host = (w: World): Host => {
  const apply = (q: Step) => { if (q.op === 'walk' || q.op === 'put') w.at[q.who!] = q.at!; if (q.op === 'cut' || q.op === 'pan') w.cam = q.at!; if (q.op === 'time') w.hour = q.n!; if (q.op === 'do') q.text === 'set done' ? w.done++ : (w.gold += +q.text!.split(' ')[2]); };
  return { apply, test: (c) => c === 'rich', begin(q) { w.log.push(q.op); const T = q.op === 'say' ? 2 : q.op === 'walk' ? (q.on ? 1 : 3) : ['fade', 'pan', 'wait'].includes(q.op) ? q.n! : 0; if (!T) { apply(q); return null; } let t = 0; return (dt) => { if ((t += dt) < T) return false; apply(q); return true; }; } };
};
const watched = world(); { const r = new Run(s, host(watched)); let t = 0; while (!r.update(0.1) && t < 60) t += 0.1; ok(Math.abs(t - 7.5) < 0.8, 'steps with & run beside each other, the rest one after another: ' + t.toFixed(1) + ' s'); ok(watched.gold === 5 && watched.done === 1 && watched.at.bo === 'gate' && watched.at.ann === 'mill' && watched.hour === 21.5, 'a condition leaves a step out'); }
{ let same = 0, n = 0; for (let t = 0; t < 8; t += 0.3) { const w = world(), r = new Run(s, host(w)); for (let k = 0; k < t; k += 0.1) r.update(0.1); r.finish(); n++; same += +(ends(w) === ends(watched)); } ok(same === n, `skipping at any moment ends like watching: ${same} of ${n}`); }
{ // the game keeps places and gold in its save, but not where the camera was or who stood where
  let same = 0, n = 0; for (let t = 0; t < 7; t += 0.3) { const w = world(), r = new Run(s, host(w)); for (let k = 0; k < t; k += 0.1) r.update(0.1); const m = JSON.parse(JSON.stringify(r.mark())), v = { ...world(), gold: w.gold, done: w.done }, q = new Run(s, host(v), m); for (let k = 0; k < 200 && !q.update(0.1); k++); n++; same += +(ends(v) === ends(watched)); } ok(same === n, `loading a save from the middle ends the same too, and nothing is given twice: ${same} of ${n}`);
}
{ const w = world(), r = new Run(s, host(w)); for (let k = 0; k < 3; k++) r.update(0.1); ok(r.now?.op === 'say' && r.mark().i === 2, 'a line that was being said is said again after loading'); }

// ---------- the checker ----------
const C: Content = { script, places: { gate: { x: 0, y: 0 }, mill: { x: 9, y: 0 } }, people: { ann: { name: 'Ann' }, bo: { name: 'Bo' } } }; ok(!check(C).length, 'the checker finds nothing wrong: ' + check(C).join('; '));
const broken = check({ ...C, cast: { kid: { name: 'Kid', look: {} as any }, bo: { name: 'Bo', look: {} as any } }, script: ':: a on=nothing at=moon needs=joe\nwalk joe gate\ncut moon\nface ann bo\npose ann fly\nzoom 9 1\nwait 99\n~ explode\n[?] wait 1\nwalk ann bo\nwave: hi\nsound boo\nwalk kid gate\n:: b' }, { event: () => false, effect: () => false, cond: (c) => (c === '?' ? 'unreadable' : null), sound: () => false });
for (const m of ['nothing sends nothing', 'no place moon', 'nobody called joe', 'no pose fly', 'zoom goes', 'too long', 'no effect explode', 'unreadable', 'no place bo', 'nobody called wave', 'no sound boo', 'kid is not there yet', 'b: empty', 'somebody else has this name']) ok(broken.some((q) => q.includes(m)), 'the checker says: ' + m);
process.exit(bad ? 1 : 0);
