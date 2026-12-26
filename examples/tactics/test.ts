// Random fights by the rules of the sample: they end, nothing is changed behind anybody's back, and nobody stands in a stone. Run: npm test -- tactics
import { STONES, act, alive, first, inside, reach, targets, you, type Action, type State } from './rules';
let bad = 0; const ok = (c: any, what: string) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; };
let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, end = { won: 0, lost: 0, '': 0 }; let changed = 0, wrong = 0;
for (let n = 0; n < 300; n++) {
  let s: State = first(); for (let i = 0; i < 200 && !s.over; i++) { const L: Action[] = [...targets(s).map((p): Action => ({ t: 'shove', who: p.id })), ...reach(s, you(s), s.steps).map((w): Action => ({ t: 'walk', to: w[w.length - 1] })), { t: 'end' }], a = targets(s).length && r() < 0.7 ? L[0] : L[Math.floor(r() * L.length)], was = JSON.stringify(s), next = act(s, a).state; if (JSON.stringify(s) !== was) changed++; s = next;
    const A = alive(s); if (new Set(A.map((p) => p.x + ',' + p.y)).size !== A.length || A.some((p) => !inside(p) || STONES.some((q) => q.x === p.x && q.y === p.y))) wrong++; }
  end[s.over]++;
}
ok(!changed, 'act never changes the state it is given'); ok(!wrong, 'everybody stands on a tile of their own'); ok(end.won > 5 && end.lost > 5 && !end[''], 'random fights end both ways ' + JSON.stringify(end));
let threw = 0; for (const a of [{ t: 'walk', to: { x: 7, y: 6 } }, { t: 'shove', who: 'red' }] as Action[]) try { act(first(), a); } catch { threw++; } ok(threw === 2, 'what the rules forbid throws'); if (bad) process.exit(1);
