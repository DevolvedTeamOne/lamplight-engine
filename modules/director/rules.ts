// The director's judgement: which phase it is, which event fits, and why. Needs no browser and touches nothing in the world, so a game with a renderer and a world of its own can use this file alone: see "Only the rules" in README.md.
import { Rng, clamp, lerp } from '../../src/util';
import type { Content, DramaEvent, Facts, Past, Phase, State, Tone, When } from './types';

export const MOODS = { kind: 0, fair: 0.5, cruel: 1 } as const, KEEP = 80;
export const moodOf = (m: number | keyof typeof MOODS | undefined) => (typeof m === 'string' ? MOODS[m] ?? 0.5 : clamp(m ?? 0.5));

/** How a phase goes, in seconds of play, for kind and for cruel. In between is in between. */
const PACE = { calm: [240, 70], build: [420, 300], peak: [35, 150], breathe: [170, 45], gap: [150, 65], full: [0.5, 0.85], take: [0.45, 1] } as const;
export const pace = (k: keyof typeof PACE, mood: number) => lerp(PACE[k][0], PACE[k][1], mood);

/** which tones belong into which phase. 0 means never */
export const FIT: Record<Phase, Record<Tone, number>> = {
  calm: { danger: 0.35, plea: 1, gift: 0.6, wonder: 1.1, grief: 0.9, hush: 0.5 },
  build: { danger: 1.3, plea: 0.9, gift: 0.25, wonder: 0.5, grief: 0.5, hush: 0.35 },
  peak: { danger: 1, plea: 0, gift: 0, wonder: 0, grief: 0, hush: 0 },
  breathe: { danger: 0, plea: 0.25, gift: 1.2, wonder: 1, grief: 0.8, hush: 1.2 },
};

/** Compares what an event asks for with how things are. Gives back the first thing that does not fit, or nothing. */
export function misfit(w: When | undefined, f: Facts): string | null {
  for (const k in w || {}) {
    const want = w![k], is = f[k]; if (Array.isArray(want)) { if (typeof want[0] === 'number') { const [a, b] = want as [number, number], v = Number(is); if (k === 'hour' && a > b ? v < a && v >= b : v < a || v > b) return `${k} is ${Math.round(v * 100) / 100}`; } else if (!(want as string[]).includes(String(is))) return `${k} is ${is || 'none'}`; }
    else if (typeof want === 'boolean' ? !!is !== want : typeof want === 'number' ? Number(is ?? 0) < want : is !== want) return typeof want === 'boolean' ? (want ? 'not ' : '') + k : `${k} is ${is ?? 'none'}`;
  } return null;
}

export interface Verdict { id: string; /** 0 when it cannot be now */ score: number; /** why not, or what made the score */ why: string; from?: Past }

export class Judge {
  by = new Map<string, DramaEvent>(); S: State; /** chance of its own, saved with the rest: it never disturbs what else in a game is drawn by lot */ R = new Rng(Math.random());
  constructor(public C: Pick<Content, 'events'>, public mood: number, public speed = 1, first = 3) { for (const e of C.events) this.by.set(e.id, e); this.S = this.fresh(first * 60); }
  fresh(gap = 180): State { return { v: 1, phase: 'calm', t: 0, gap, past: [], traces: [], on: [], next: 1, count: {}, seed: Math.floor(Math.random() * 2 ** 32) }; }
  /** Takes a save, also one of an older version or of a game that has other events now. */
  load(d: any, gap?: number) { const b = this.fresh(gap); this.S = { ...b, ...(d || {}), count: { ...(d?.count || {}) } }; const S = this.S; for (const k of ['past', 'traces', 'on'] as const) if (!Array.isArray(S[k])) (S as any)[k] = []; if (!FIT[S.phase]) S.phase = 'calm'; this.R.s = Number(S.seed) >>> 0 || 1; S.on = S.on.filter((r) => this.by.has(r.id) && r.cast && r.due); }

  /** The mood of the moment moves on. Gives back the phase it was, when it has changed. */
  step(dt: number, f: { danger: number; tension: number; quiet: number }, held = false): Phase | null {
    const S = this.S, m = this.mood, was = S.phase, full = pace('full', m); S.t += dt; if (!held) S.gap = this.busy(f.danger) ? Math.max(Math.min(S.gap, 8), S.gap - (dt * this.speed) / 2) : S.gap - dt * this.speed; // slower during a fight, and never up before some seconds after it
    let to: Phase = was;
    // each phase gets a moment of its own, also when the world is so full that the tension never sinks
    if (was === 'calm') { if (f.tension > 0.35 && S.t * this.speed > 30 || S.t * this.speed > pace('calm', m)) to = 'build'; }
    else if (was === 'build') { if (f.tension > full && S.t * this.speed > 20) to = 'peak'; else if (S.t * this.speed > pace('build', m) && f.danger < 0.2) to = f.tension > 0.15 ? 'breathe' : 'calm'; }
    // a peak lasts until it is over, or until the player has had enough: then nothing new comes and what is left has to be dealt with
    else if (was === 'peak') { if (f.quiet > 6 && f.danger < 0.12 || S.t > pace('peak', m) && f.danger < 0.3 || S.t > pace('peak', m) * 3) to = 'breathe'; }
    // whoever had to fight in it gets a longer breather, but it does end: some foes in the streets must not keep the director asleep
    else if (S.t * this.speed > pace('breathe', m) * (f.tension < 0.3 ? 1 : 2)) to = 'calm';
    if (to === was) return null; S.phase = to; S.t = 0; if (to === 'breathe') S.gap = Math.max(S.gap, 25); if (to === 'build') S.gap = Math.min(S.gap, 40); return was;
  }

  /** How hard the next event may be: less for somebody who is badly off, unless the director is cruel. */
  bearable(f: Facts) { return clamp(pace('take', this.mood) * (1 - f.need * lerp(0.9, 0.15, this.mood)) + (this.S.phase === 'peak' ? 0.1 : 0)); }
  /** the last time an event was */ last(id: string) { for (let i = this.S.past.length; i--; ) if (this.S.past[i].id === id) return this.S.past[i]; return null; }
  /** What an event is a consequence of, if that has happened. */
  cause(e: DramaEvent, now: number): Past | null { const a = e.after; if (!a) return null; const ends = a.end === undefined ? null : [a.end].flat(), [from, to] = a.hours || [6, 120]; return this.S.past.find((p) => p.id === a.id && p.end && !p.used && (!ends || ends.includes(p.end)) && now - p.t >= from && now - p.t <= to) || null; }

  /** What speaks for an event now, and what against it. */
  weigh(e: DramaEvent, f: Facts, g?: any): Verdict {
    const S = this.S, no = (why: string): Verdict => ({ id: e.id, score: 0, why }), last = this.last(e.id), heat = e.heat ?? (e.tone === 'danger' ? 0.5 : 0); let from: Past | null = null;
    if (S.on.some((r) => r.id === e.id)) return no('is happening'); if (e.after) { from = this.cause(e, f.now); if (!from) return no(`waits for "${this.by.get(e.after.id)?.name || e.after.id}"`); }
    if (last && e.once) return no('was once'); if (last && f.now - last.t < (e.rest ?? 48)) return no(`rests ${Math.ceil((e.rest ?? 48) - f.now + last.t)} h`); const bad = misfit(e.when, f); if (bad) return no(bad); if (e.if && !e.if(f, g)) return no('its own condition');
    const fit = FIT[S.phase][e.tone]; if (!fit) return no(`not while it is ${S.phase}`); const can = this.bearable(f); if (heat > can) return no(`too hard now (${heat.toFixed(2)} of ${can.toFixed(2)})`);
    let n = (e.weight ?? 1) * fit; const why = [`${S.phase} ${fit}`]; const by = (k: number, s: string) => { if (Math.abs(k - 1) < 0.02) return; n *= k; why.push(`${s} ${k.toFixed(2)}`); };
    const done = S.count[e.id] || 0; by(done ? 1 / (1 + done * 0.4) : 1.5, done ? 'seen before' : 'new'); if (from) by(2.5, 'a consequence');
    // two of a kind in a row wear out, and so does the same corner of the map
    const row = S.past.slice(-2).reverse(); if (row[0]?.tone === e.tone) by(row[1]?.tone === e.tone ? 0.12 : 0.4, 'same tone again');
    if (e.tone === 'gift') by(0.4 + 2 * f.need * lerp(1.2, 0.5, this.mood), 'need'); if (e.tone === 'danger') { by(lerp(0.75, 1.3, this.mood), 'mood'); if (S.phase === 'build') by(0.6 + heat, 'heat'); } return { id: e.id, score: n, why: why.join(', '), from: from || undefined };
  }
  /** Everything it could do, the best first. */
  table(f: Facts, g?: any): Verdict[] { return this.C.events.map((e) => this.weigh(e, f, g)).sort((a, b) => b.score - a.score); }
  /** One of the best, by chance, so nobody can learn what comes next. r is 0 to 1. */
  choose(L: Verdict[], r: number, not: Set<string> = new Set()): Verdict | null { const T = L.filter((v) => v.score > 0 && !not.has(v.id)), top = T.filter((v) => v.score >= T[0].score * 0.4); let k = r * top.reduce((s, v) => s + v.score, 0); for (const v of top) if ((k -= v.score) <= 0) return v; return top[top.length - 1] || null; }
  /** Too much of a fight for something new to begin. A cruel director hardly cares while it is at its peak. */
  busy(danger: number) { return danger > (this.S.phase === 'peak' ? lerp(0.35, 0.9, this.mood) : 0.35); }
  /** All of the above in one go, for a game that stages its events itself: time goes by, and it gives back the event to begin now, or null. can says no with a reason: no place, no such thing in this game. */
  tick(dt: number, m: { danger: number; tension: number; quiet: number }, f: () => Facts, o: { held?: boolean; can?(e: DramaEvent): string | null; phase?(now: Phase, was: Phase): void } = {}): Verdict | null {
    const was = this.step(dt, m, o.held); if (was) o.phase?.(this.S.phase, was); if (o.held || this.S.gap > 0) return null; const F = f(), v = this.choose(this.table(F).map((q) => (q.score && o.can?.(this.by.get(q.id)!) ? { ...q, score: 0 } : q)), this.R.f()); if (!v) { this.S.gap = 12; return null; } this.began(v.id, F.now, F.x ?? 0, F.y ?? 0); if (v.from) v.from.used = true; return v;
  }
  /** It ended this way. cast is who later events may bring back. */
  ended(id: string, end: string, cast?: Past['cast']) { const p = this.last(id); if (p) { p.end = end; if (cast) p.cast = cast; } return p; }
  /** An event begins: it goes into the book, and the next one waits. */
  began(id: string, now: number, x: number, y: number): Past { const S = this.S, e = this.by.get(id)!, p: Past = { id, tone: e.tone, t: now, x: Math.round(x), y: Math.round(y) }; S.past.push(p); while (S.past.length > KEEP) { const i = S.past.findIndex((q) => !this.by.get(q.id)?.once); S.past.splice(Math.max(0, i), 1); } S.count[id] = (S.count[id] || 0) + 1; S.gap = pace('gap', this.mood) * (e.tone === 'hush' ? 0.8 : 1); return p; }
}

const DO = ['foes', 'horde', 'stir', 'animals', 'stalk', 'person', 'gang', 'raid', 'vehicle', 'props', 'mark', 'drop', 'fire', 'sound', 'noise', 'weather', 'power', 'say', 'toast', 'give', 'deed', 'hush', 'send', 'run'];
/** Finds mistakes in the events of a game: names that do not exist, ends nobody can reach. Used by its tests. */
export function checkEvents(C: Content, known: { animal?(k: string): boolean; item?(k: string): boolean; prop?(k: string): boolean; mark?(k: string): boolean; sound?(k: string): boolean; model?(k: string): boolean } = {}): string[] {
  const L: string[] = [], ids = new Set<string>(), all = new Map(C.events.map((e) => [e.id, e]));
  for (const e of C.events) {
    const say = (s: string) => L.push(`${e.id}: ${s}`), pieces = [...(e.omen || []), ...e.stage, ...Object.values(e.ends || {}).flatMap((x) => x.then || [])], names = new Set(pieces.map((p) => p.as).filter(Boolean)); if (ids.has(e.id)) say('two events have this id'); ids.add(e.id); if (!e.name) say('needs a name'); if (!(e.tone in FIT.calm)) say(`there is no tone "${e.tone}"`); if (e.heat !== undefined && (e.heat < 0 || e.heat > 1)) say('heat goes from 0 to 1');
    if (e.after) { const b = all.get(e.after.id); if (!b) say(`comes after "${e.after.id}", which does not exist`); else for (const x of e.after.end === undefined ? [] : [e.after.end].flat()) if (!(b.ends?.[x] || x === 'over' || [...(b.omen || []), ...b.stage].some((p) => p.ask?.answers?.some((a: any) => a.end === x)))) say(`"${b.id}" never ends with "${x}"`); for (const p of pieces) if (p.same && b && ![...b.stage, ...(b.omen || [])].some((q) => q.as === p.same)) say(`nobody is called "${p.same}" in "${b.id}"`); }
    for (const p of pieces) {
      if (!DO.includes(p.do) && !C.pieces?.[p.do]) say(`there is no piece "${p.do}"`); if (p.do === 'animals' && p.kind && known.animal) for (const k of [p.kind].flat()) if (!known.animal(k)) say(`there is no animal "${k}"`); if (p.do === 'props' && known.prop) for (const q of p.list || []) if (!known.prop(q[0])) say(`there is no prop "${q[0]}"`); if (p.do === 'mark' && known.mark && !known.mark(p.k)) say(`there is no mark "${p.k}"`);
      const items = [p.item, ...Object.keys(p.items || {}), ...(p.ask?.answers || []).flatMap((a: any) => Object.keys(a.cost || {}))].filter(Boolean); if (known.item) for (const i of items) if (!known.item(i)) say(`there is no item "${i}"`); if (p.do === 'sound' && known.sound && !known.sound(p.name)) say(`there is no sound "${p.name}"`); if (p.do === 'vehicle' && known.model) for (const m of [p.model].flat()) if (!known.model(m)) say(`there is no vehicle "${m}"`);
      if (!e.at && !p.from && ['foes', 'person', 'gang', 'animals', 'vehicle', 'props', 'mark', 'drop', 'fire'].includes(p.do) && !p.living) say(`"${p.do}" needs a place: give the event an "at"`); if (p.ask) for (const a of p.ask.answers) if (!e.ends?.[a.end]) say(`the answer "${a.label}" leads to "${a.end}", which is not in ends`);
      for (const k of ['to', 'who']) if (typeof p[k] === 'string' && /^\$/.test(p[k]) && !names.has(p[k].slice(1))) say(`nobody here is called "${p[k].slice(1)}"`);
    }
    for (const k in e.ends || {}) { const x = e.ends![k]; if (x.of) for (const o of [x.of].flat()) if (!names.has(o)) say(`the end "${k}" speaks of "${o}", and nobody is called that`); if (!x.if && !pieces.some((p) => p.ask?.answers?.some((a: any) => a.end === k))) say(`nothing leads to the end "${k}"`); if (x.if === 'late' && !x.secs) say(`the end "${k}" needs secs`); }
  } return L;
}
