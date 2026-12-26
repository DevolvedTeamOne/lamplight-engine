// Reads a whole story without playing it and lists what is wrong: names that lead nowhere, dead ends, things nothing sets.
import { compile, Cond } from './expr';
import { CORE } from './engine';
import { EFFECTS } from './effects';
import { parse, parseBarks } from './script';
import type { Content } from './types';

/** engine: the names in values.ts, so that a game without this module's index.ts can check with its own */
export function check(content: Content, engine: string[] = []): string[] {
  const bad: string[] = [], no = (ok: unknown, m: string) => { if (!ok && !bad.includes(m)) bad.push(m); }, has = (o: object | undefined, k: string) => !!o && Object.hasOwn(o, k);
  const { people, places, jobs } = content, nodes = parse(content.script), ids = new Set(nodes.map((n) => n.id)), sets = new Set<string>(), reads: [string, string][] = [], led = new Set<string>(), moved = new Set<string>(), begun = new Set<string>();
  const lead = (id: string, at: string) => { no(id === 'end' || ids.has(id), `${at}: no node ${id}`); led.add(id); };
  const cond = (c: string | undefined, at: string) => {
    if (!c) return; let q: Cond; try { q = compile(c); } catch (e) { bad.push(`${at}: ${(e as Error).message}`); return; } for (const n of q.names) reads.push([n, at]);
    for (const [f, [a, b]] of q.calls) {
      if (f === 'alive' || f === 'here' || f === 'met') no(has(people, a), `${at}: nobody called ${a}`); if (f === 'seen') no(ids.has(a), `${at}: no node ${a}`);
      if (['unheard', 'heard', 'active', 'at', 'done', 'out'].includes(f)) { no(has(jobs, a), `${at}: no job ${a}`); if (f === 'at') no(has(jobs[a]?.stages, b), `${at}: ${a} has no stage ${b}`); if (f === 'out') no(b === 'other' || has(jobs[a]?.outcomes, b), `${at}: ${a} has no outcome ${b}`); }
    }
  };
  const effect = (src: string, at: string) => {
    const [op, a, b] = src.trim().split(/\s+/), words = src.trim().split(/\s+/).length - 1, def = content.effects && has(content.effects, op) ? content.effects[op] : has(EFFECTS, op) ? EFFECTS[op] : null, need = has(CORE, op) ? CORE[op] : def?.words;
    if (need === undefined) { bad.push(`${at}: no effect ${op}`); return; } if (words < need) { bad.push(`${at}: ${op} needs ${need} words`); return; }
    if (op === 'set' || op === 'add') sets.add(a); if (op === 'refuse') sets.add('refused.' + a); if (['trust', 'place', 'leave', 'dead'].includes(op)) no(has(people, a), `${at}: nobody called ${a}`); if (op === 'trust') sets.add('trust.' + a);
    if (op === 'place') no(has(places, b), `${at}: no place ${b}`); if (op === 'run') lead(a, at); if (op === 'later') { no(+a >= 0, `${at}: later needs hours first`); lead(b, at); }
    if (['hear', 'refuse', 'start', 'go', 'end'].includes(op)) { no(has(jobs, a), `${at}: no job ${a}`); if (op === 'start') begun.add(a); if (op === 'go' || op === 'end') moved.add(a); if (op === 'go') no(has(jobs[a]?.stages, b), `${at}: ${a} has no stage ${b}`); if (op === 'end') no(has(jobs[a]?.outcomes, b), `${at}: ${a} has no outcome ${b}`); }
  };
  const trigger = (on: string, at: string) => { const [k, a] = on.split(' '); if (k === 'when') cond(on.slice(5), at); else if (k === 'after') no(+a > 0, `${at}: after needs hours`); else if (k === 'reach') no(has(places, a), `${at}: no place ${a}`); else if (k === 'died') no(has(people, a), `${at}: nobody called ${a}`); };

  for (const n of nodes) {
    cond(n.if, n.id); if (n.who) no(has(people, n.who), `${n.id}: nobody called ${n.who}`); if (n.call) no(has(people, n.call), `${n.id}: nobody called ${n.call}`); no(n.steps.length, `${n.id}: empty`); let said = false;
    for (const s of n.steps) {
      cond(s.if, n.id); if (s.t === 'do') effect(s.fx, n.id); if (s.t === 'say') { said = true; no(s.who === '*' || has(people, s.who), `${n.id}: nobody called ${s.who}`); no(s.text.length <= 400, `${n.id}: a line that is too long for the screen`); }
      if (s.t === 'go' || s.t === 'pick') lead(s.to, n.id); if (s.t === 'pick') no(said, `${n.id}: choices before anybody has said something`);
    }
    // without an answer that is always there the player could be left with none
    const picks = n.steps.filter((s) => s.t === 'pick'); no(!picks.length || picks.some((s) => !s.if) || n.steps[n.steps.length - 1].t !== 'pick', `${n.id}: every choice has a condition and nothing follows`);
  }
  for (const b of parseBarks(content.barks || '')) { cond(b.if, 'bark of ' + b.who); no(has(people, b.who), `bark: nobody called ${b.who}`); }
  for (const e of content.begin || []) effect(e, 'begin');
  for (const [id, j] of Object.entries(jobs)) {
    const to = (t: string, at: string) => no(t.startsWith('end:') ? has(j.outcomes, t.slice(4)) : has(j.stages, t), `${at}: leads to ${t}, which is not there`);
    no(has(j.stages, j.first), `${id}: no stage ${j.first}`); no(Object.keys(j.outcomes).length, `${id}: cannot end`); (j.setup || []).forEach((e) => effect(e, id)); if (j.other) lead(j.other.run, id);
    for (const d of j.doors || []) { trigger(d.on, id); cond(d.if, id); if (d.run) lead(d.run, id); }
    for (const [k, st] of Object.entries(j.stages)) {
      const at = `${id}.${k}`; (st.enter || []).forEach((e) => effect(e, at)); if (st.at) no(has(places, st.at), `${at}: no place ${st.at}`); for (const w in st.gone) { no(has(people, w), `${at}: nobody called ${w}`); to(st.gone[w], at); }
      for (const e of st.exits || []) { trigger(e.on, at); cond(e.if, at); (e.do || []).forEach((f) => effect(f, at)); to(e.to, at); }
    }
  }
  for (const [id, j] of Object.entries(jobs)) { no(begun.has(id), `${id}: nothing starts it`); for (const [k, st] of Object.entries(j.stages)) no(st.exits?.length || moved.has(id), `${id}.${k}: no way out`); }
  for (const w in people) if (people[w].at) no(has(places, people[w].at!), `${w}: no place ${people[w].at}`);
  for (const [n, at] of reads) no(sets.has(n) || engine.includes(n) || has(content.values, n) || (n.startsWith('trust.') && has(people, n.slice(6))), `${at}: reads ${n}, which nothing sets`);
  for (const id of content.code || []) lead(id, 'code');
  for (const n of nodes) no(n.who || n.call || led.has(n.id) || (n.id.startsWith('after.') && has(people, n.id.slice(6))), `${n.id}: nothing leads here`);
  return bad;
}
