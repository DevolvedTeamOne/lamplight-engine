// The rules of jobs, conversations and consequences, from plain data. Knows nothing about drawing, the map or any particular story.
import { compile } from './expr';
import { parse, parseBarks, Node, Step } from './script';
import type { Content, Exit, Host, Job, JobState, Line, State } from './types';

/** effect: how many words it needs, at least. Everything else goes to the game. */
export const CORE: Record<string, number> = { set: 1, add: 2, trust: 2, hear: 1, refuse: 1, start: 1, go: 2, end: 2, later: 2, run: 1, place: 2, leave: 1, dead: 1 };
const fresh = (): State => ({ v: 1, begun: false, vars: {}, jobs: {}, setup: [], dead: [], left: [], met: [], place: {}, seen: {}, said: [], doors: [], kept: {}, later: [], calls: [], queue: [], talk: null });
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function createStory(content: Content, host: Host, saved?: State | null) {
  const nodes = new Map<string, Node>(parse(content.script).map((n) => [n.id, n])), barks = parseBarks(content.barks || '');
  const { people, jobs } = content, all = Object.entries(jobs), has = (o: object, k: string) => Object.hasOwn(o, k);
  const S: State = Object.assign(fresh(), saved ? copy(saved) : {});
  let talk: { node: Node; i: number; line: Line | null } | null = null, depth = 0;
  const node = (id: string) => nodes.get(id) || fail('no node ' + id), job = (id: string) => (has(jobs, id) ? jobs[id] : fail('no job ' + id));
  function fail(m: string): never { throw new Error('Story: ' + m); }

  // ---------- conditions ----------
  const here = (w: string) => has(people, w) && !S.dead.includes(w) && !S.left.includes(w);
  const env = {
    get: (k: string) => (has(S.vars, k) ? S.vars[k] : host.value(k) ?? 0),
    fn(f: string, [a, b]: string[]): number {
      const j: JobState | undefined = S.jobs[a];
      switch (f) {
        case 'alive': return +(has(people, a) && !S.dead.includes(a)); case 'here': return +here(a); case 'met': return +S.met.includes(a);
        case 'unheard': return +!j; case 'heard': return +(j?.s === 'heard'); case 'active': return +(j?.s === 'active'); case 'at': return +(j?.s === 'active' && j.stage === b);
        case 'done': return +(j?.s === 'done' || j?.s === 'other'); case 'out': return +(j?.out === b); case 'seen': return S.seen[a] || 0;
        default: return host.call(f, a);
      }
    },
  };
  const test = (c?: string) => !c || !!compile(c).run(env);

  // ---------- effects ----------
  function fx(src: string) {
    const [op, ...w] = src.trim().split(/\s+/), own = has(CORE, op), def = content.effects?.[op];
    if (w.length < (own ? CORE[op] : def?.words ?? 0)) fail('not enough words: ' + src);
    if (++depth > 60) { depth = 0; fail('effects that never end: ' + src); }
    try {
      switch (op) {
        case 'set': S.vars[w[0]] = w[1] === undefined ? 1 : +w[1]; break;
        case 'add': S.vars[w[0]] = (S.vars[w[0]] || 0) + +w[1]; break;
        case 'trust': S.vars['trust.' + w[0]] = Math.max(-10, Math.min(10, (S.vars['trust.' + w[0]] || 0) + +w[1])); break;
        case 'refuse': S.vars['refused.' + w[0]] = 1; hear(w[0]); break;
        case 'hear': hear(w[0]); break;
        case 'start': { const j = job(w[0]), s = S.jobs[w[0]]; if (s && s.s !== 'heard') break; S.jobs[w[0]] = { s: 'active', since: host.now(), log: s?.log || [] }; host.emit('story.start', { job: w[0] }); enter(w[0], j.first); break; }
        case 'go': job(w[0]); if (S.jobs[w[0]]?.s === 'active') enter(w[0], w[1]); break;
        case 'end': finish(w[0], w[1]); break;
        case 'later': S.later.push({ t: host.now() + +w[0] * 60, run: w[1] }); break;
        case 'run': run(w[0]); break;
        case 'place': if (!S.dead.includes(w[0])) { S.left = S.left.filter((q) => q !== w[0]); S.place[w[0]] = w[1]; host.run('place', w); } break;
        case 'leave': if (here(w[0])) { S.left.push(w[0]); host.run('leave', w); lost(w[0]); } break;
        case 'dead': if (has(people, w[0]) && !people[w[0]].safe && !S.dead.includes(w[0])) { host.run('dead', w); died(w[0]); } break;
        default: if (def?.keep) S.kept[op + ' ' + w[0]] = src; if (def?.clears) delete S.kept[def.clears + ' ' + w[0]]; host.run(op, w);
      }
    } finally { depth = Math.max(0, depth - 1); }
  }

  // ---------- jobs ----------
  function hear(id: string) { job(id); if (!S.jobs[id]) { S.jobs[id] = { s: 'heard', since: host.now(), log: [] }; host.emit('story.heard', { job: id }); } }
  function enter(id: string, to: string) {
    const st = job(id).stages[to] || fail(`${id} has no stage ${to}`), s = S.jobs[id]; s.stage = to; s.since = host.now();
    if (missing(id)) return;
    if (s.log[s.log.length - 1] !== st.note) s.log.push(st.note); host.emit('story.stage', { job: id, stage: to });
    for (const e of st.enter || []) { fx(e); if (S.jobs[id].stage !== to || S.jobs[id].s !== 'active') return; }
  }
  /** when somebody the stage needs is gone, take the way it has for that */
  function missing(id: string): boolean {
    const s = S.jobs[id]; if (s?.s !== 'active') return false; const g = jobs[id].stages[s.stage!]?.gone;
    for (const w in g) if (!here(w)) { move(id, g[w]); return true; } return false;
  }
  const move = (id: string, to: string) => (to.startsWith('end:') ? finish(id, to.slice(4)) : enter(id, to));
  function finish(id: string, out: string) {
    const j = job(id), s = S.jobs[id]; if (!has(j.outcomes, out)) fail(`${id} has no outcome ${out}`); if (s?.s === 'done' || s?.s === 'other') return;
    S.jobs[id] = { s: 'done', stage: s?.stage, since: host.now(), out, log: [...(s?.log || []), j.outcomes[out]] }; host.emit('story.done', { job: id, out });
  }
  function take(id: string, e: Exit) {
    const was = S.jobs[id].stage; for (const f of e.do || []) { fx(f); if (S.jobs[id].s !== 'active' || S.jobs[id].stage !== was) return; } move(id, e.to);
  }
  const lost = (w: string) => { for (const [id] of all) missing(id); if (talk?.line?.who === w) leave(); };
  /** move every job and door that waits for something which `now` says has happened */
  function advance(now: (on: string, since: number) => boolean) {
    for (const [id, j] of all) {
      const s = S.jobs[id]; if (s?.s === 'active') { const e = j.stages[s.stage!].exits?.find((q) => now(q.on, s.since) && test(q.if)); if (e) take(id, e); continue; } if (s && s.s !== 'heard') continue;
      (j.doors || []).forEach((d, n) => { const k = `${id} ${n} ${d.on}`; if (S.doors.includes(k) || !now(d.on, 0) || !test(d.if)) return; S.doors.push(k); hear(id); if (d.run) run(d.run); });
    }
  }
  function signal(what: string) { advance((on) => on === what); }
  function died(w: string) {
    if (!has(people, w) || S.dead.includes(w)) return; S.dead.push(w); S.calls = S.calls.filter((c) => nodes.get(c)?.call !== w);
    signal('died ' + w); lost(w); if (nodes.has('after.' + w)) S.later.push({ t: host.now() + 8 * 60, run: 'after.' + w });
  }

  // ---------- talking ----------
  const name = (w: string) => (w === '*' ? '' : has(people, w) ? people[w].name : w);
  const saw = (n: Node) => { S.seen[n.id] = (S.seen[n.id] || 0) + 1; };
  const ready = (n: Node) => !(n.once && S.seen[n.id]) && test(n.if);
  function ring(n: Node) { if (S.dead.includes(n.call!) || S.calls.includes(n.id)) return; S.calls.push(n.id); host.emit('story.call', { who: n.call, name: name(n.call!), node: n.id }); }
  /** A node with nobody standing there. Its effects happen and its lines are heard in passing. With something to decide it opens like a conversation, and waits when one is open. */
  function run(id: string) {
    const n = node(id); if (!ready(n)) return; if (n.call) return ring(n);
    if (n.steps.some((s) => s.t === 'pick')) { if (talk) { if (!S.queue.includes(id)) S.queue.push(id); } else open(n); return; }
    saw(n);
    for (const s of n.steps) if (test(s.if)) {
      if (s.t === 'do') fx(s.fx); else if (s.t === 'say') { if (!S.dead.includes(s.who)) host.emit('story.say', { who: s.who, name: name(s.who), text: s.text }); }
      else if (s.t === 'go') { if (s.to !== 'end') run(s.to); return; }
    }
  }
  function open(n: Node) { saw(n); talk = { node: n, i: 0, line: null }; step(); if (talk) host.emit('story.open', { node: n.id }); }
  function leave() { if (!talk) return; talk = null; host.emit('story.close', {}); while (!talk && S.queue.length) run(S.queue.shift()!); }
  const picks = (n: Node, from: number) => { const out: Line['choices'] = []; for (let i = from; n.steps[i]?.t === 'pick'; i++) { const q = n.steps[i] as Step & { t: 'pick' }; if (test(q.if)) out.push({ i, text: q.text, tag: q.tag }); } return out; };
  /** on to the next thing somebody says */
  function step() {
    for (let n = 0; talk; n++) {
      if (n > 400) fail('a conversation that never ends at ' + talk.node.id);
      const t = talk, s = t.node.steps[t.i]; if (!s) return leave(); t.i++; if (!test(s.if)) continue;
      if (s.t === 'do') { fx(s.fx); if (talk !== t) return; }
      else if (s.t === 'go') jump(s.to);
      else if (s.t === 'say') {
        if (S.dead.includes(s.who)) continue; if (has(people, s.who) && !S.met.includes(s.who)) S.met.push(s.who);
        t.line = { who: s.who, name: name(s.who), text: s.text, call: !!t.node.call, choices: picks(t.node, t.i) }; host.emit('story.line', t.line); return;
      } else { const c = picks(t.node, t.i - 1); if (c.length && t.line) { t.line = { ...t.line, choices: c }; return; } }
    }
  }
  function jump(to: string) { if (to === 'end') return leave(); const n = node(to); saw(n); talk!.node = n; talk!.i = 0; }
  const opener = (w: string) => (here(w) ? [...nodes.values()].filter((n) => n.who === w && ready(n)).sort((a, b) => b.prio - a.prio)[0] : undefined);
  const pool = (w: string) => (S.dead.includes(w) ? [] : barks.filter((b) => b.who === w && test(b.if)));

  /** new jobs also appear in older saves */
  function setup() { for (const [id, j] of all) if (!S.setup.includes(id)) { S.setup.push(id); (j.setup || []).forEach(fx); } }

  // ---------- a save from another version of the story must not break ----------
  for (const id in S.jobs) if (!has(jobs, id)) delete S.jobs[id];
  S.calls = S.calls.filter((c) => nodes.has(c)); S.later = S.later.filter((l) => nodes.has(l.run)); S.queue = S.queue.filter((q) => nodes.has(q));
  for (const w in S.place) if (!has(content.places, S.place[w]) || !has(people, w)) delete S.place[w];
  if (S.talk) {
    const t = S.talk, n = nodes.get(t.node); S.talk = null;
    if (n && n.steps.length >= t.i && t.line.choices.every((c) => { const s = n.steps[c.i]; return s?.t === 'pick' && s.text === c.text; })) talk = { node: n, i: t.i, line: t.line };
  }

  return {
    /** Once, when the game world is there. Starts a new story, or puts back what a loaded one had left in the world. */
    begin() {
      if (S.begun) { for (const k in S.kept) { const [op, ...w] = S.kept[k].trim().split(/\s+/); host.run(op, w); } } else { S.begun = true; for (const e of content.begin || []) fx(e); } setup();
      for (const [id, j] of all) { const s = S.jobs[id]; if (s?.s === 'active' && !has(j.stages, s.stage!)) enter(id, j.first); }
    },
    /** A few times a second. */
    update() {
      const now = host.now(); for (const l of S.later.filter((q) => q.t <= now)) { S.later.splice(S.later.indexOf(l), 1); run(l.run); }
      advance((on, since) => (on.startsWith('reach ') ? host.near(on.slice(6)) : on.startsWith('when ') ? test(on.slice(5)) : on.startsWith('after ') ? now - since >= +on.slice(6) * 60 : false));
      for (const [id, j] of all) { const s = S.jobs[id]; if (s?.s === 'heard' && j.other && now - s.since >= j.other.hours * 60) { Object.assign(s, { s: 'other', out: 'other', since: now }); run(j.other.run); } }
      for (const n of nodes.values()) if (n.call && n.if && !S.seen[n.id] && test(n.if)) ring(n);
    },
    /** Something happened in the game: signal('clear yard'). */ signal, died, fx, test, get: env.get,
    /** Does this person have something to say? */ ready: (who: string) => !!opener(who),
    /** Start talking to somebody. Null when they have nothing to say: use bark(). */
    talk(who: string): Line | null { if (talk) return talk.line; const n = opener(who); if (n) open(n); return this.current(); },
    /** Who is waiting on the line. */ calls: () => S.calls.map((c) => ({ node: c, name: name(nodes.get(c)!.call!) })),
    answer(id = S.calls[0]): Line | null { if (!talk && S.calls.includes(id)) { S.calls = S.calls.filter((c) => c !== id); open(node(id)); } return this.current(); },
    current: (): Line | null => talk?.line ?? null, leave,
    next(): Line | null { if (talk?.line && !talk.line.choices.length) step(); return this.current(); },
    /** i is the i of one of the choices */
    pick(i: number): Line | null { const t = talk; if (t?.line?.choices.some((c) => c.i === i)) { jump((t.node.steps[i] as Step & { t: 'pick' }).to); step(); } return this.current(); },
    /** Is there a short line for this person? */ barks: (who: string) => pool(who).length > 0,
    /** One of them. Each is said once before any comes back, and those with a condition go first. */
    bark(who: string): string | null {
      const p = pool(who); if (!p.length) return null; let l = p.filter((b) => !S.said.includes(b.id)); if (!l.length) { S.said = S.said.filter((id) => !p.some((b) => b.id === id)); l = p; }
      const b = l.find((q) => q.if) || l[0]; S.said.push(b.id); return b.text;
    },
    /** What the player knows. Running jobs come first, the newest on top. */
    journal: () => Object.entries(S.jobs).filter(([, s]) => s.log.length).map(([id, s]) => ({ job: id, title: jobs[id].title, open: s.s === 'active', since: s.since, lines: s.log.slice() })).sort((a, b) => +b.open - +a.open || b.since - a.since),
    /** The goal of the job that moved last. */
    goal(): { text: string; at?: string } | null { let best: any = null, t = -1; for (const [id, j] of all) { const s = S.jobs[id], st = s?.s === 'active' && j.stages[s.stage!]; if (st && st.goal && s.since >= t) { t = s.since; best = { text: st.goal, at: st.at }; } } return best; },
    /** Where somebody should be: moved by the story, or where they began. Null when they are gone. */ where: (who: string) => (here(who) ? S.place[who] || people[who].at || null : null),
    here, state: (id: string): JobState | null => (S.jobs[id] ? copy(S.jobs[id]) : null),
    save: (): State => copy({ ...S, talk: talk?.line ? { node: talk.node.id, i: talk.i, line: talk.line } : null }),
  };
}
export type Story = ReturnType<typeof createStory>;
