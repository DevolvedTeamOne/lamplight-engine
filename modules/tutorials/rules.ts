// Which lesson comes when, and when a step is done. No drawing, so it runs under node.
import type { Game } from '../../src/api';
import type { Lesson, State, Step } from './types';

export const PATIENCE = 75, PAUSE = 240, TRIES = 2;
export const fresh = (): State => ({ v: 1, over: {}, count: {}, now: null, step: 0, aside: {} });
const key = (l: Lesson, i: number) => l.id + '.' + i;

export class Teacher {
  S: State = fresh(); /** the player wants no hints */ off = false; /** seconds on this step */ t = 0; /** the player asked for this one: do it all again */ asked = false; private base = 0;
  constructor(public lessons: Lesson[], private g: Game, private tell: (what: 'start' | 'step' | 'done', l: Lesson) => void = () => {}) {}
  load(d: any) { this.S = { ...fresh(), ...(d ? JSON.parse(JSON.stringify(d)) : {}) }; const l = this.find(this.S.now); if (!l || this.S.step >= l.steps.length) { this.S.now = null; this.S.step = 0; } this.t = 0; this.asked = false; const s = this.step; this.base = s?.meter ? s.meter(this.g) : 0; }
  find(id: string | null) { return this.lessons.find((l) => l.id === id) || null; }
  get lesson(): Lesson | null { return this.find(this.S.now); }
  get step(): Step | null { return this.lesson?.steps[this.S.step] || null; }
  /** events that some step waits for */ get events() { return [...new Set(this.lessons.flatMap((l) => l.steps.map((s) => s.on).filter(Boolean) as string[]))]; }
  /** Every event counts, also for lessons that have not come up yet, so nobody is taught what they already do. */
  event(name: string, e: any) {
    for (const l of this.lessons) if (!this.S.over[l.id] || this.S.now === l.id) l.steps.forEach((s, i) => { if (s.on !== name || (s.fresh || this.asked) && !(this.S.now === l.id && this.S.step === i) || s.if && !s.if(e, this.g)) return; const k = key(l, i); this.S.count[k] = Math.min(s.n || 1, (this.S.count[k] || 0) + 1); });
  }
  /** 0 to 1 */
  progress(): number { const l = this.lesson, s = this.step; if (!l || !s) return 0; if (s.meter) return Math.min(1, Math.max(0, s.meter(this.g) - this.base) / (s.n || 1)); if (s.on) return (this.S.count[key(l, this.S.step)] || 0) / (s.n || 1); if (s.secs) return Math.min(1, this.t / s.secs); return +!!s.test?.(this.g); }
  private able(l: Lesson, i: number) { const s = l.steps[i]; return !!s.on && !s.fresh && (this.S.count[key(l, i)] || 0) >= (s.n || 1); }
  private enter(i: number) { const l = this.lesson!; while (i < l.steps.length && !this.asked && this.able(l, i)) i++; if (i >= l.steps.length) return this.over('done'); this.S.step = i; this.t = 0; const s = l.steps[i]; if (s.fresh || this.asked) delete this.S.count[key(l, i)]; this.base = s.meter ? s.meter(this.g) : 0; s.start?.(this.g); this.tell('step', l); }
  private over(how: 'done' | 'known' | 'left') { const l = this.lesson!; this.S.over[l.id] = how; this.S.now = null; this.S.step = 0; this.asked = false; for (let i = 0; i < l.steps.length; i++) delete this.S.count[key(l, i)]; if (how === 'done') this.tell('done', l); }
  begin(l: Lesson, asked = false) { this.asked = asked; if (asked) for (let i = 0; i < l.steps.length; i++) delete this.S.count[key(l, i)]; this.S.now = l.id; this.tell('start', l); this.enter(0); }
  /** A few times a second while the player is free to act. busy: in a fight. now: seconds, from a clock that is saved. */
  update(dt: number, busy: boolean, now: number) {
    const l = this.lesson, able = (q: Lesson) => !(this.S.over[q.id] || busy && !q.fight || (this.S.aside[q.id]?.[1] || 0) > now || q.after?.some((a) => !this.S.over[a])) && (!q.when || q.when(this.g)), done = (q: Lesson) => q.steps.every((s, i) => this.able(q, i) || !!s.secs) && q.steps.some((s) => s.on);
    if (l && !this.asked && !this.off) { const q = this.lessons.find((o) => o !== l && (o.first && !l.first || busy && o.fight && !l.fight) && able(o) && !done(o)); if (q) { this.S.now = null; this.S.step = 0; this.begin(q); return; } } // the other one comes back later, and what was done of it still counts
    if (l) { if (busy && !l.fight) return; this.t += dt; if (this.progress() >= 1) { this.enter(this.S.step + 1); return; } if (this.t > PATIENCE && !this.step!.secs) { const n = (this.S.aside[l.id]?.[0] || 0) + 1; if (n >= TRIES) this.over('left'); else { this.S.aside[l.id] = [n, now + PAUSE]; this.S.now = null; this.S.step = 0; this.asked = false; } } return; }
    if (this.off) return;
    for (const q of this.lessons) { if (!able(q)) continue; if (done(q)) { this.S.over[q.id] = 'known'; continue; } this.begin(q); return; }
  }
}

/** Reads the lessons and lists what is wrong with them. event: does the bus send this? action: is it in KEYS? */
export function check(lessons: Lesson[], names: { event?(n: string): boolean; action?(n: string): boolean } = {}): string[] {
  const bad: string[] = [], ids = lessons.map((l) => l.id);
  lessons.forEach((l, k) => {
    const no = (ok: unknown, m: string) => { if (!ok) bad.push(l.id + ': ' + m); }; no(ids.indexOf(l.id) === k, 'two lessons with this name'); no(l.steps.length, 'no steps'); for (const a of l.after || []) no(ids.includes(a), `comes after ${a}, which is not there`);
    const seen = new Set<string>(), loops = (id: string): boolean => { if (seen.has(id)) return false; seen.add(id); const q = lessons.find((o) => o.id === id); return !!q?.after?.some((a) => a === l.id || loops(a)); }; no(!loops(l.id), 'waits for itself');
    l.steps.forEach((s, i) => { const at = `step ${i + 1}: `; no([s.on, s.test, s.meter, s.secs].filter(Boolean).length === 1, at + 'needs one of on, test, meter or secs'); if (s.on && names.event) no(names.event(s.on), at + `nothing sends ${s.on}`); for (const a of s.keys || []) if (names.action) no(names.action(a), at + `no action ${a}`); no(s.text.length <= 90, at + 'too long to read while playing'); no(!s.if || s.on, at + 'if only works with on'); });
  });
  return bad;
}
