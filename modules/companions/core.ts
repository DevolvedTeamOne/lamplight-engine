// What happened, who knows about it, and what they make of it. No drawing and no engine, so it runs under node.
//
// Three things are kept apart on purpose:
//   Fact     something that happened once: what, who did it, to whom, where, when and why
//   Known    how one person knows a fact: saw it, was told, or heard it on the news, and how blurred it is by now
//   Opinion  a number that is worked out from what a person knows, with its reasons. It is never stored
// So nobody can be angry about something they have not heard of, and a story that went through three people has lost its excuse.

export interface Fact { id: number; what: string; who: string; about?: string; where?: string; day: number; cause?: string; weight: number; n: number }
export interface Known { fact: number; how: 'saw' | 'told' | 'news'; by?: string; day: number; /** 0 is exact, 1 is hardly a rumour */ blur: number }
export interface Reason { text: string; feel: number; fact: Fact; known: Known }
export interface Deed {
  /** how it feels to somebody with no special views, -50 to 50 */ feel: number;
  /** what they say about it. {who}, {about}, {where} and {n} are filled in */ text: string;
  /** feelings when the reason is known. A blurred story loses the reason */ causes?: Record<string, number>;
  /** days until it counts half. Left out: never fades */ half?: number;
}
export interface PersonDef {
  id: string; name: string;
  /** one or two lines for their card */ about?: string;
  /** people with the same circle talk to each other every day */ circle?: string;
  /** their own view of a deed, in place of Deed.feel */ values?: Record<string, number>;
  /** what they think of each other: over 0 friends, under 0 enemies. A deed against a friend weighs double, against an enemy it turns around */ ties?: Record<string, number>;
  /** what they give while they travel with you: stats from game/stats.ts */ perk?: Record<string, number>;
  /** trust needed before they come along. Left out: they never do */ joinAt?: number;
  /** what they bring in every morning while they live at your home */ work?: Record<string, number>;
}
/** Where trust lives, from -100 to 100. A story module can bring its own, so that there is one number and not two. */
export interface Trust { get(pid: string): number; add(pid: string, n: number): void }
export type Where = 'world' | 'with' | 'wait' | 'home' | 'gone' | 'dead';
export interface PersonState { at: Where; met: boolean; trust: number; know: Known[]; how?: string; day?: number; x?: number; y?: number; /** the level they wait on */ lv?: number; weapon?: any; hp?: number; /** items they were given today */ given?: { day: number; items: string[] } }
export interface State { v: 1; next: number; facts: Fact[]; people: Record<string, PersonState> }

/** Deeds the engine notices by itself. Add your own, or change these, with the deeds option. */
export const DEEDS: Record<string, Deed> = {
  hurt: { feel: -9, text: '{who} hurt {about}', half: 3, causes: { defence: -1 } },
  murder: { feel: -45, text: '{who} killed {about}', causes: { defence: -8, ordered: -30 } },
  executed: { feel: -30, text: '{who} killed {about} after they gave up' },
  spared: { feel: 10, text: '{who} let {about} live', half: 12 },
  saved: { feel: 12, text: '{who} kept {about} alive', half: 15 },
  gift: { feel: 5, text: '{who} gave {about} something they needed', half: 8 },
  healed: { feel: 9, text: '{who} patched {about} up', half: 10 },
  cleared: { feel: 8, text: '{who} took {where}', half: 20 },
  stole: { feel: -14, text: '{who} stole from {about}', half: 14, causes: { hungry: -5 } },
  abandoned: { feel: -12, text: '{who} left {about} behind', half: 10 },
};
const HOW = { saw: 1, told: 0.6, news: 0.4 }, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** a dead companion still counts for this share of what they gave */
export const MEMORIAL = 0.25;

export class People {
  S: State; deeds: Record<string, Deed>; byId: Record<string, PersonDef> = {}; day = 0;
  /** how many may travel with the player at once */ party = 2;
  /** answers for names that are not in the list, such as camps and passers-by */ nameOf: (id: string) => string = (id) => id;
  trust: Trust = { get: (p) => this.S.people[p]?.trust || 0, add: (p, n) => { const s = this.S.people[p]; if (s) s.trust = clamp(s.trust + n, -100, 100); } };
  constructor(public defs: PersonDef[], deeds: Record<string, Deed> = {}) { this.deeds = { ...DEEDS, ...deeds }; for (const d of defs) this.byId[d.id] = d; this.S = this.fresh(); }
  fresh(): State { const people: State['people'] = {}; for (const d of this.defs) people[d.id] = { at: 'world', met: false, trust: 0, know: [] }; return { v: 1, next: 1, facts: [], people }; }
  /** Takes a save, also one made before somebody was added to the list. */
  load(d: any) { const b = this.fresh(); this.S = { ...b, ...d, people: { ...b.people, ...(d?.people || {}) } }; }
  alive(pid: string) { const s = this.S.people[pid]; return !!s && s.at !== 'dead' && s.at !== 'gone'; }
  with(): string[] { return this.defs.filter((d) => this.S.people[d.id].at === 'with' || this.S.people[d.id].at === 'wait').map((d) => d.id); }
  at(where: Where): string[] { return this.defs.filter((d) => this.S.people[d.id].at === where).map((d) => d.id); }
  name(id: string) { return id === 'player' ? 'you' : this.byId[id]?.name || this.nameOf(id); }

  // ---------- what happened ----------
  /** Writes down a fact and who saw it. The same thing again on the same day makes the old fact count for more. */
  happened(o: { what: string; who?: string; about?: string; where?: string; cause?: string; weight?: number }, seenBy: string[]): Fact | null {
    if (!this.deeds[o.what]) throw new Error('unknown deed ' + o.what); const who = o.who || 'player', see = seenBy.filter((p) => this.alive(p) && p !== who); if (!see.length) return null;
    let f = this.S.facts.find((q) => q.what === o.what && q.who === who && q.about === o.about && q.cause === o.cause && q.day === this.day);
    if (f) { f.n++; f.weight = Math.max(f.weight, o.weight ?? 1); } else { f = { id: this.S.next++, what: o.what, who, about: o.about, where: o.where, cause: o.cause, day: this.day, weight: o.weight ?? 1, n: 1 }; this.S.facts.push(f); }
    for (const p of see) this.learn(p, f.id, 'saw', 0); return f;
  }
  /** Somebody gets to know a fact. A clearer account replaces a blurred one. */
  learn(pid: string, fact: number, how: Known['how'], blur: number, by?: string): boolean {
    const s = this.S.people[pid]; if (!s || !this.alive(pid) || blur >= 1) return false; const old = s.know.find((k) => k.fact === fact);
    if (old) { if (HOW[how] <= HOW[old.how] && blur >= old.blur) return false; Object.assign(old, { how, blur, by }); return true; }
    s.know.push({ fact, how, blur, by, day: this.day }); return true;
  }
  /** Puts a fact on the news: everybody hears it, less clearly than somebody who was there. */
  broadcast(fact: number, blur = 0.3) { for (const d of this.defs) this.learn(d.id, fact, 'news', blur); }
  knows(pid: string, what: string, about?: string): boolean { return this.S.people[pid]?.know.some((k) => { const f = this.fact(k.fact); return !!f && f.what === what && (!about || f.about === about); }) || false; }
  fact(id: number) { return this.S.facts.find((f) => f.id === id) || null; }

  // ---------- what they make of it ----------
  feel(pid: string, k: Known): number {
    const f = this.fact(k.fact), def = this.byId[pid]; if (!f || !def || f.who !== 'player') return 0; const d = this.deeds[f.what]; if (!d) return 0;
    let v = def.values?.[f.what] ?? d.feel; if (f.cause && k.blur < 0.5 && d.causes?.[f.cause] !== undefined) v = Math.sign(v) === Math.sign(d.causes[f.cause]) || !def.values ? d.causes[f.cause] : v;
    const tie = f.about ? def.ties?.[f.about] || 0 : 0; if (f.about === pid || tie > 0) v *= 2; else if (tie < 0) v *= -0.4;
    const age = Math.max(0, this.day - f.day); return v * f.weight * Math.sqrt(f.n) * HOW[k.how] * (1 - k.blur * 0.5) * (d.half ? Math.pow(0.5, age / d.half) : 1);
  }
  /** -100 to 100, and why, the strongest reason first. */
  opinion(pid: string): { n: number; why: Reason[] } {
    const why: Reason[] = []; for (const k of this.S.people[pid]?.know || []) { const feel = this.feel(pid, k), fact = this.fact(k.fact); if (fact && Math.abs(feel) >= 0.5) why.push({ feel, fact, known: k, text: this.tell(pid, k) }); }
    why.sort((a, b) => Math.abs(b.feel) - Math.abs(a.feel)); return { n: Math.round(clamp(why.reduce((s, r) => s + r.feel, 0), -100, 100)), why };
  }
  stance(pid: string): 'hates' | 'cold' | 'neutral' | 'warm' | 'close' { const n = this.opinion(pid).n + this.trust.get(pid) * 0.5; return n < -40 ? 'hates' : n < -12 ? 'cold' : n < 14 ? 'neutral' : n < 40 ? 'warm' : 'close'; }
  /** The way this person would put it. */
  tell(pid: string, k: Known): string {
    const f = this.fact(k.fact); if (!f) return ''; const who = (id?: string) => (!id ? 'somebody' : id === pid ? 'me' : k.blur >= 0.5 && id !== 'player' ? 'somebody' : this.name(id));
    let s = this.deeds[f.what].text.replace('{who}', who(f.who)).replace('{about}', who(f.about)).replace('{where}', f.where || 'the place').replace('{n}', String(f.n)); s = s[0].toUpperCase() + s.slice(1);
    return k.how === 'saw' ? s : k.how === 'told' ? `${k.by ? this.name(k.by) : 'Somebody'} says ${s[0].toLowerCase()}${s.slice(1)}` : `I heard ${s[0].toLowerCase()}${s.slice(1)}`;
  }

  // ---------- travelling together ----------
  /** null when they would come along now, else the reason in words */
  refuses(pid: string): string | null {
    const d = this.byId[pid], s = this.S.people[pid]; if (!d || !this.alive(pid)) return 'They are not here any more'; if (s.at === 'with' || s.at === 'wait') return 'Already with you'; if (d.joinAt === undefined) return `${d.name} is staying here`;
    if (this.opinion(pid).n < -12) return `${d.name} does not want to be near you`; if (this.trust.get(pid) < d.joinAt) return `${d.name} does not know you well enough`; if (this.with().length >= this.party) return 'No room for one more'; return null;
  }
  join(pid: string): boolean { if (this.refuses(pid)) return false; this.S.people[pid].at = 'with'; return true; }
  send(pid: string, to: 'with' | 'wait' | 'home' | 'world' | 'gone', x?: number, y?: number) { const s = this.S.people[pid]; if (!this.alive(pid)) return; s.at = to; s.x = x; s.y = y; }
  /** There is no way back from this one. */
  die(pid: string, how: string) { const s = this.S.people[pid]; if (!s || s.at === 'dead') return; s.at = 'dead'; s.how = how; s.day = this.day; s.know = []; }
  /** Somebody who trusted you enough to come along, died, and not by your hand. */
  remembered(pid: string): boolean { const s = this.S.people[pid]; return s?.at === 'dead' && s.met && s.how !== 'player' && this.trust.get(pid) >= (this.byId[pid].joinAt ?? 1e9); }
  /** Everything the people around you add to one stat. The dead you travelled with still give a little. */
  stat(key: string): number { let v = 0; for (const d of this.defs) { const p = d.perk?.[key]; if (!p) continue; const s = this.S.people[d.id]; if (s.at === 'with') v += p; else if (this.remembered(d.id)) v += p * MEMORIAL; } return v; }

  // ---------- a day goes by ----------
  /** People talk to their circle, old stories are forgotten, and those at your home bring something in. */
  newDay(day: number): Record<string, number> {
    this.day = day; const circles = new Map<string, string[]>(), out: Record<string, number> = {};
    for (const d of this.defs) if (this.alive(d.id)) { const at = this.S.people[d.id].at, c = at === 'with' || at === 'wait' ? '#party' : at === 'home' ? '#home' : d.circle || ''; if (c) circles.set(c, [...(circles.get(c) || []), d.id]); if (at === 'home') for (const i in d.work) out[i] = (out[i] || 0) + d.work![i]; }
    // collect first and hand out afterwards, so a story moves one person a day
    const told: [string, Known, string][] = []; for (const l of circles.values()) for (const a of l) { const best = [...this.S.people[a].know].filter((k) => this.fact(k.fact)?.who === 'player').sort((x, y) => Math.abs(this.feel(a, y)) - Math.abs(this.feel(a, x))).slice(0, 2); for (const b of l) if (b !== a) for (const k of best) told.push([b, k, a]); }
    for (const [b, k, a] of told) this.learn(b, k.fact, 'told', Math.round((k.blur + 0.25) * 100) / 100, a);
    for (const d of this.defs) { const s = this.S.people[d.id]; s.know = s.know.filter((k) => { const f = this.fact(k.fact); return !!f && (Math.abs(this.feel(d.id, k)) >= 0.4 || f.day > day - 3); }); if (s.know.length > 40) s.know = s.know.sort((x, y) => Math.abs(this.feel(d.id, y)) - Math.abs(this.feel(d.id, x))).slice(0, 40); }
    const live = new Set(this.defs.flatMap((d) => this.S.people[d.id].know.map((k) => k.fact))); this.S.facts = this.S.facts.filter((f) => live.has(f.id)); return out;
  }
}
