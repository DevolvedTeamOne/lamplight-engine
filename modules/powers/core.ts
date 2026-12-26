// The rules of powers: who a power strikes, what it does to them, and what two afflictions on one body make of each other.
// One set of rules for a fight in real time, a fight in turns, the preview and the tests. Pure: no engine, no clock, no dice of its own.
import { angDiff, clamp, hyp } from '../../src/util';

export type Shape = 'self' | 'touch' | 'bolt' | 'ray' | 'cone' | 'ring' | 'wall' | 'chain';
export type Aim = 'foes' | 'friends' | 'all' | 'me' | 'ground';
export interface P2 { x: number; y: number }
/** One thing a power does. The names read like those of the powers on loot (Act in modules/items/types.ts). */
export interface Step {
  /** hurt n · ail for secs · cure an ail, or all · heal n · push or pull with n metres a second · burst: n to everybody within r, and away · arc: a spark that jumps from one to the next within r · fire, cloud, spill, live, blast: at a place · buff: stats for secs · call: a function of the game */
  do: 'hurt' | 'ail' | 'cure' | 'heal' | 'push' | 'pull' | 'burst' | 'arc' | 'fire' | 'cloud' | 'spill' | 'live' | 'blast' | 'buff' | 'call';
  /** whom or where. Left out: those who are struck, and for things that happen to a place the spot */ at?: 'them' | 'me' | 'spot';
  n?: number; /** metres. On hurt, ail and cure: also everybody on their side within r */ r?: number; secs?: number;
  /** arc: how many it reaches, 6 when left out */ most?: number;
  ail?: string; /** cloud: rot, frost or smoke. spill: a stuff of modules/reactions */ what?: string;
  /** conditions, all have to hold for the one it is about: see TAGS */ if?: string | string[]; /** out of 100 */ chance?: number;
  stats?: Record<string, number>; call?: string;
}
export interface PowerDef {
  name: string; /** a sentence of your own, before what is worked out */ line?: string; element: string; icon?: string;
  shape: Shape; target: Aim;
  /** metres. 0 for a ring: around whoever casts it */ reach: number;
  /** ring: how wide. cone: half of its width at the far end. ray, wall: half of how thick. bolt: a splash where it ends. chain: how far it jumps */ r?: number;
  /** bolt: how many it goes through. wall: how many metres long. chain: how many it reaches */ n?: number;
  cost?: { stam?: number; hp?: number; items?: Record<string, number> };
  time: { /** seconds before it goes off */ wind?: number; /** seconds until it can be used again */ rest: number; /** goes off so many times */ times?: number; gap?: number };
  /** what has to be true to cast it. `me.` in front asks about the caster */ if?: string | string[];
  do: Step[]; /** another power that starts where this one ended */ then?: { power: string; after?: number; if?: string | string[] }[];
  /** what its card gives while it is pinned in the skill web */ pin?: Record<string, number>;
}
/** Something somebody has for a while. */
export interface Ail {
  name: string; element: string; icon: string; /** how long when a step does not say */ secs: number; /** never longer than this */ most?: number;
  /** damage a second */ hurt?: number; /** cannot act or move */ holds?: boolean; /** runs from where it came from */ flees?: boolean; /** 0 to 1, how much slower */ slow?: number;
  /** ends at the first blow, which counts so many times */ wakes?: number; /** when it ends, this share of what they suffered comes once more */ echoes?: number;
  /** this share of what one suffers goes to everybody else who has it */ binds?: number; /** passes something on to whoever they brush against */ spreads?: { ail: string; secs: number; r: number };
  /** the engine has it already and lets it run out: burn, chill, freeze, poison, bleed, stun */ engine?: boolean;
}
/** Two things on one body that make a third. a and b: an ail, or wet, oiled, cold, hit, heavy. */
export interface Combo { id: string; name: string; a: string; b: string; /** b has to have at least so many seconds left */ least?: number; /** seconds before the same body can do it again, 1.5 when left out */ rest?: number; /** what is used up */ spends?: string[]; do: Step[] }
export interface Element { /** a school of game/theme.ts: its colour and its icon */ school: string; c?: string; /** the bright middle */ hi: string; lo: string; sound: string; burst: string; /** what the weather makes of it: factors */ weather?: { if: string; reach?: number; n?: number; secs?: number }[] }
export interface Content { powers?: Record<string, PowerDef>; ails?: Record<string, Ail>; combos?: Combo[]; elements?: Record<string, Element> }
export interface Book { powers: Record<string, PowerDef>; ails: Record<string, Ail>; combos: Combo[]; elements: Record<string, Element> }

/** Somebody in a fight, of either kind. */
export interface Unit extends P2 { id: number | string; hp: number; hpMax: number; /** half as wide as they are */ r?: number; dead?: boolean }
/** What both kinds of fight can answer. */
export interface Stage {
  units(): Unit[]; /** 'us' and 'them' fight each other, 'folk' is everybody else */ side(u: Unit): string;
  /** nothing stands between two places */ sees(a: P2, b: P2): boolean;
  /** seconds left of an ail, any number above 0 for other things that are true, 0 for no */ has(who: Unit | null, at: P2, tag: string): number;
  /** 0 to 1 */ rnd(): number;
}
/** what has() knows besides the ails */
export const TAGS = ['wet', 'oiled', 'cold', 'hit', 'heavy', 'hurt', 'strong', 'rain', 'storm', 'snow', 'frost', 'night', 'day', 'indoor', 'water', 'fire', 'live', 'metal'];
export const SHAPES: Shape[] = ['self', 'touch', 'bolt', 'ray', 'cone', 'ring', 'wall', 'chain'], AIMS: Aim[] = ['foes', 'friends', 'all', 'me', 'ground'];
export const STEPS: Step['do'][] = ['hurt', 'ail', 'cure', 'heal', 'push', 'pull', 'burst', 'arc', 'fire', 'cloud', 'spill', 'live', 'blast', 'buff', 'call'];
const DEEP = 4, CUES = 24, list = (v?: string | string[]) => (v === undefined ? [] : typeof v === 'string' ? [v] : v);

/** All conditions hold. `!` in front turns one round, `me.` asks about the caster instead of the target. */
export function holds(S: Stage, want: string | string[] | undefined, who: Unit | null, at: P2, me: Unit | null): boolean {
  if (want === undefined) return true;
  for (let t of list(want)) { const no = t[0] === '!'; if (no) t = t.slice(1); const mine = t.startsWith('me.'); if (mine) t = t.slice(3); const u = mine ? me : who; if (S.has(u, mine && me ? me : at, t) > 0 === no) return false; } return true;
}

// ---------- who is struck ----------
export interface Struck { who: Unit[]; /** where things happen that happen to a place */ spots: P2[]; /** where it ended: the next power of a chain starts here */ end: P2; /** from one to the next, for a chain */ links: P2[]; /** a ring pushes away from here and pulls to here. Everything else: from whoever cast it */ mid?: P2 }
/** how far one can see from a in a direction, at most `far` */
export function clearTo(S: Stage, a: P2, dir: number, far: number): number {
  const c = Math.cos(dir), s = Math.sin(dir); if (S.sees(a, { x: a.x + c * far, y: a.y + s * far })) return far; let lo = 0, hi = far;
  for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (S.sees(a, { x: a.x + c * m, y: a.y + s * m })) lo = m; else hi = m; } return Math.max(0, lo - 0.1);
}
export const wanted = (aim: Aim, by: Unit, u: Unit, S: Stage): boolean => {
  if (u.dead || aim === 'ground') return false; if (aim === 'me') return u === by; if (aim === 'all') return u !== by; const a = S.side(by), b = S.side(u); return aim === 'friends' ? a === b : a !== b && a !== 'folk' && b !== 'folk';
};
const near = (at: P2) => (a: Unit, b: Unit) => hyp(a.x - at.x, a.y - at.y) - hyp(b.x - at.x, b.y - at.y);

/** Whom a power reaches that `by` sends from one place towards another, as things stand now. */
export function struck(d: PowerDef, by: Unit, from: P2, to: P2, S: Stage): Struck {
  if (d.shape === 'self' || d.target === 'me' && d.reach === 0) return { who: [by], spots: [{ x: by.x, y: by.y }], end: { x: by.x, y: by.y }, links: [] };
  const a = Math.atan2(to.y - from.y, to.x - from.x), far = hyp(to.x - from.x, to.y - from.y), c = Math.cos(a), s = Math.sin(a), all = S.units().filter((u) => wanted(d.target, by, u, S)), at = (l: number): P2 => ({ x: from.x + c * l, y: from.y + s * l }), out: Struck = { who: [], spots: [], end: from, links: [] };
  switch (d.shape) {
    case 'touch': { const L = all.filter((u) => { const q = hyp(u.x - from.x, u.y - from.y); return u !== by && q < d.reach + (u.r || 0.3) && (q < 0.5 || Math.abs(angDiff(a, Math.atan2(u.y - from.y, u.x - from.x))) < 1.05) && S.sees(from, u); }).sort(near(from)); if (L[0]) out.who.push(L[0]); out.end = L[0] ? { x: L[0].x, y: L[0].y } : at(clearTo(S, from, a, d.reach * 0.7)); out.spots = [out.end]; break; }
    case 'bolt': case 'ray': {
      const l = clearTo(S, from, a, d.reach), w = d.shape === 'ray' ? d.r ?? 0.35 : 0.2, on = all.filter((u) => { const x = u.x - from.x, y = u.y - from.y, f = x * c + y * s; return u !== by && f > -0.1 && f < l + (u.r || 0.3) && Math.abs(x * s - y * c) < w + (u.r || 0.3); }).sort(near(from));
      if (d.shape === 'ray') { out.who = on; out.end = at(l); out.spots = [out.end]; break; }
      const most = d.n ?? 1; out.who = on.slice(0, most); const last = out.who[most - 1]; out.end = last ? { x: last.x, y: last.y } : at(l); if (d.r) for (const u of all) if (u !== by && !out.who.includes(u) && hyp(u.x - out.end.x, u.y - out.end.y) < d.r + (u.r || 0.3) && S.sees(out.end, u)) out.who.push(u); out.spots = [out.end]; break;
    }
    case 'cone': { const half = Math.atan2(d.r ?? d.reach * 0.5, d.reach); out.who = all.filter((u) => { const q = hyp(u.x - from.x, u.y - from.y), w = u.r || 0.3; return u !== by && q < d.reach + w && (q < 0.6 || Math.abs(angDiff(a, Math.atan2(u.y - from.y, u.x - from.x))) < half + Math.asin(clamp(w / q))) && S.sees(from, u); }).sort(near(from)); out.end = at(clearTo(S, from, a, d.reach)); out.spots = [at(clearTo(S, from, a, d.reach * 0.6))]; break; }
    case 'ring': { const e = d.reach > 0 && far > 0.05 ? at(clearTo(S, from, a, Math.min(d.reach, far))) : { x: from.x, y: from.y }, r = d.r ?? 2; out.end = out.mid = e; out.spots = [e]; out.who = all.filter((u) => hyp(u.x - e.x, u.y - e.y) < r + (u.r || 0.3) * 0.6 && S.sees(e, u)).sort(near(e)); break; }
    case 'wall': { const l = clearTo(S, from, a, Math.min(d.reach, Math.max(1, far))), m = at(l), n = d.n ?? 5; for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2, p = { x: m.x - s * o, y: m.y + c * o }; if (S.sees(from, p)) out.spots.push(p); } out.end = m; out.who = all.filter((u) => out.spots.some((p) => hyp(u.x - p.x, u.y - p.y) < (d.r ?? 0.6) + (u.r || 0.3))).sort(near(m)); break; }
    case 'chain': {
      const free = new Set(all.filter((u) => u !== by)), goal = at(Math.min(far, d.reach)); let L = [...free].filter((u) => { const q = hyp(u.x - from.x, u.y - from.y); return q < d.reach + (u.r || 0.3) && (q < 1 || Math.abs(angDiff(a, Math.atan2(u.y - from.y, u.x - from.x))) < 0.9) && S.sees(from, u); }).sort(near(goal)); out.links.push({ x: from.x, y: from.y });
      for (let i = 0; i < (d.n ?? 4) && L[0]; i++) { const u = L[0]; free.delete(u); out.who.push(u); out.links.push({ x: u.x, y: u.y }); L = [...free].filter((q) => hyp(q.x - u.x, q.y - u.y) < (d.r ?? 3) + (q.r || 0.3) && S.sees(u, q)).sort(near(u)); }
      out.end = out.links[out.links.length - 1]; if (!out.who.length) { out.end = at(clearTo(S, from, a, d.reach * 0.6)); out.links.push(out.end); } out.spots = [out.end]; break;
    }
  }
  return out;
}

// ---------- when it goes off ----------
export interface Cue { /** seconds after the button */ at: number; id: string; /** starts where the one before ended */ on: boolean; if?: string | string[]; deep: number }
/** When a power and everything that follows from it go off. */
export function plan(B: Book, id: string): Cue[] {
  const out: Cue[] = [], put = (id: string, t: number, on: boolean, deep: number, cond?: string | string[]) => { const d = B.powers[id]; if (!d || deep > DEEP) return; const n = clamp(d.time.times ?? 1, 1, 12), t0 = t + (d.time.wind || 0); for (let i = 0; i < n && out.length < CUES; i++) out.push({ at: t0 + i * (d.time.gap ?? 0.25), id, on, deep, if: cond }); for (const q of d.then || []) put(q.power, t0 + (n - 1) * (d.time.gap ?? 0.25) + (q.after ?? 0.15), true, deep + 1, q.if); };
  put(id, 0, false, 0); return out.sort((a, b) => a.at - b.at);
}

// ---------- what it does ----------
/** One thing that happens to one body or one place. Both kinds of fight carry these out, and know nothing else. */
export interface Deed { do: 'hurt' | 'ail' | 'cure' | 'heal' | 'push' | 'fire' | 'cloud' | 'spill' | 'live' | 'blast' | 'buff' | 'call' | 'zap' | 'ring'; who?: Unit; x: number; y: number; /** where it comes from */ fx: number; fy: number; n: number; r: number; /** 0: as long as the ail says, k times */ secs: number; k: number; /** seconds later, so that a spark can be seen to jump */ wait: number; ail?: string; what?: string; stats?: Record<string, number>; call?: string }
const PLACE = new Set(['burst', 'fire', 'cloud', 'spill', 'live', 'blast']), START: Record<string, number> = { hurt: 10, heal: 15, push: 5, pull: 5, burst: 10, arc: 8, blast: 40, spill: 4, call: 1, live: 1 };
export interface Hit { /** null: nobody, two ails met */ by: Unit | null; from: P2; who: Unit[]; spots: P2[]; mid?: P2 }
/** Steps, for those who were struck. k: how strong it is, 1 as written. `than`: what the weather makes of it. */
export function deeds(steps: Step[], h: Hit, k: number, S: Stage, than = { n: 1, secs: 1 }): Deed[] {
  const out: Deed[] = [], put = (d: Deed['do'], who: Unit | undefined, p: P2, st: Step, o: Partial<Deed> = {}) => { out.push({ do: d, who, x: p.x, y: p.y, fx: h.from.x, fy: h.from.y, n: (st.n ?? START[st.do] ?? 0) * k * than.n, r: st.r ?? 0, secs: (st.secs ?? 0) * k * than.secs, k: k * than.secs, wait: 0, ail: st.ail, what: st.what, stats: st.stats, call: st.call, ...o }); };
  /** those on the same side as u, or against the caster when nobody was hit */
  const round = (p: P2, r: number, like: Unit | null) => S.units().filter((u) => !u.dead && (like ? S.side(u) === S.side(like) : h.by ? wanted('foes', h.by, u, S) : S.side(u) === 'them') && hyp(u.x - p.x, u.y - p.y) < r + (u.r || 0.3) && S.sees(p, u)).sort(near(p));
  for (const st of steps) {
    const me = st.at === 'me', spot = st.at === 'spot' || !st.at && PLACE.has(st.do), ok = (u: Unit | null, p: P2) => holds(S, st.if, u, p, h.by) && (st.chance === undefined || S.rnd() * 100 < st.chance);
    let who = me || st.do === 'buff' && !st.at ? (h.by ? [h.by] : []) : spot ? [] : h.who, places: P2[] = me ? (h.by ? [h.by] : []) : spot ? h.spots : h.who;
    if (st.r && (st.do === 'hurt' || st.do === 'ail' || st.do === 'cure')) { const L = new Set<Unit>(); for (const u of who) for (const q of [u, ...round(u, st.r, u)]) L.add(q); if (spot) for (const p of h.spots) for (const q of round(p, st.r, null)) L.add(q); who = [...L]; }
    switch (st.do) {
      case 'hurt': case 'heal': case 'ail': case 'cure': case 'buff': case 'call': if (st.do === 'call' && spot) { for (const p of places) if (ok(null, p)) put('call', undefined, p, st); break; } for (const u of who) if (ok(u, u)) put(st.do, u, u, st); break;
      case 'push': case 'pull': { const m = h.mid || h.from; for (const u of who) if (ok(u, u)) put('push', u, u, st, { fx: m.x, fy: m.y, n: st.do === 'pull' ? -(st.n ?? START.pull) * k : (st.n ?? START.push) * k }); break; }
      case 'burst': for (const p of places) { if (!ok(null, p)) continue; const r = st.r ?? 2; put('ring', undefined, p, st, { r }); for (const u of round(p, r, h.by ? null : h.who[0] || null)) { put('hurt', u, u, st, { fx: p.x, fy: p.y, wait: 0.05 }); put('push', u, u, st, { fx: p.x, fy: p.y, n: 4, wait: 0.05 }); if (st.ail) put('ail', u, u, st, { wait: 0.05 }); } } break;
      case 'arc': { const done = new Set<Unit>(h.who), most = st.most ?? 6; let edge: { u: Unit | null; p: P2; deep: number }[] = (spot ? h.spots : places).map((p) => ({ u: (p as Unit).id === undefined ? null : (p as Unit), p, deep: 0 })), n = 0; while (edge.length && n < most) { const next: typeof edge = []; for (const e of edge) for (const u of round(e.p, st.r ?? 3, e.u)) { if (n >= most || done.has(u) || !ok(u, u)) continue; done.add(u); n++; const wait = 0.04 + e.deep * 0.07; put('zap', u, u, st, { fx: e.p.x, fy: e.p.y, wait }); put('hurt', u, u, st, { fx: e.p.x, fy: e.p.y, wait }); if (st.ail) put('ail', u, u, st, { wait }); next.push({ u, p: u, deep: e.deep + 1 }); } edge = next; } break; }
      default: for (const p of places) if (ok(null, p)) put(st.do as Deed['do'], undefined, p, st);
    }
  }
  return out;
}
/** what the weather makes of an element here */
export function weather(e: Element | undefined, S: Stage, at: P2) { const o = { reach: 1, n: 1, secs: 1 }; for (const w of e?.weather || []) if (holds(S, w.if, null, at, null)) { o.reach *= w.reach ?? 1; o.n *= w.n ?? 1; o.secs *= w.secs ?? 1; } return o; }

// ---------- two things on one body ----------
export interface Mem { /** which pairs are there, one bit each */ met: number; /** by combo: when it may happen again */ ready: number[] }
export const mem = (): Mem => ({ met: 0, ready: [] });
/** Which pairs came together since the last look. `has` gives the seconds left of a tag, 0 for none; t is now, in seconds. */
export function meet(B: Book, m: Mem, has: (tag: string) => number, t: number): Combo[] {
  let now = 0, out: Combo[] | null = null; const spent: string[] = [];
  for (let i = 0; i < B.combos.length; i++) { const c = B.combos[i]; if (!has(c.a) || !(has(c.b) >= (c.least ?? 1e-6)) || spent.includes(c.a) || spent.includes(c.b)) continue; now |= 1 << i; if (m.met & (1 << i) || (m.ready[i] ?? -1e9) > t) continue; m.ready[i] = t + (c.rest ?? 1.5); (out ||= []).push(c); if (c.spends) spent.push(...c.spends); }
  m.met = now; return out || NONE;
}
const NONE: Combo[] = [];

// ---------- in words ----------
const num = (n: number) => String(Math.round(n * 10) / 10), whole = (n: number) => String(Math.round(n));
/** Whole sentences of plain English, one by one, so that each can be translated by itself. */
export function describe(B: Book, d: PowerDef, k = 1, deep = 0): string[] {
  const r = num(d.r ?? (d.shape === 'ring' ? 2 : 3)), out: string[] = []; if (d.line) out.push(d.line);
  const far = num(d.reach); out.push(d.shape === 'self' || d.target === 'me' ? 'Works on yourself.' : d.shape === 'touch' ? 'Strikes the one in front of you.' : d.shape === 'bolt' ? `Flies up to ${far} m.` : d.shape === 'ray' ? `Goes through everybody on a line of ${far} m.` : d.shape === 'cone' ? `Spreads ${far} m ahead of you.` : d.shape === 'ring' ? (d.reach > 0 ? `Strikes a circle of ${r} m, up to ${far} m away.` : `Strikes everybody within ${r} m of you.`) : d.shape === 'wall' ? `Stands ${num(d.n ?? 5)} m wide, up to ${far} m away.` : `Jumps between up to ${num(d.n ?? 4)} of them.`);
  for (const st of d.do) {
    const n = whole((st.n ?? START[st.do] ?? 0) * k), A = B.ails[st.ail || ''], s = num(Math.min((st.secs || A?.secs || 3) * k, (st.do === 'ail' && A?.most) || 1e9)), ail = A?.name || st.ail || ''; const t = st.do === 'hurt' ? `Deals ${n} damage.` : st.do === 'ail' ? `${ail} for ${s} s.` : st.do === 'cure' ? (st.ail ? `Ends this: ${ail}.` : 'Ends everything bad.') : st.do === 'heal' ? `Heals ${n}.` : st.do === 'push' ? 'Throws them back.' : st.do === 'pull' ? 'Pulls them in.' : st.do === 'burst' ? `Bursts for ${n} damage within ${num(st.r ?? 2)} m.` : st.do === 'arc' ? `Sparks jump on for ${n} damage.` : st.do === 'fire' ? `The ground burns for ${s} s.` : st.do === 'cloud' ? `Leaves a cloud for ${s} s.` : st.do === 'spill' ? 'Spills over the ground.' : st.do === 'live' ? 'Puts a current into water and metal.' : st.do === 'blast' ? `Blows up for ${n} damage.` : st.do === 'buff' ? `Makes you stronger for ${s} s.` : '';
    if (t && !out.includes(t)) out.push(t);
  }
  if (d.then && deep < 2) for (const q of d.then) if (B.powers[q.power]) { const t = `Then: ${B.powers[q.power].name}.`; if (!out.includes(t)) out.push(t); } return out;
}

// ---------- mistakes ----------
/** Everything that is wrong with some content, as sentences. Empty when it is fine. */
export function check(B: Book, calls: Record<string, unknown> = {}): string[] {
  const bad: string[] = [], tag = (t: string, where: string) => { t = t.replace(/^!/, '').replace(/^me\./, ''); if (!TAGS.includes(t) && !B.ails[t]) bad.push(`${where} asks for "${t}", which is neither an ail nor one of ${TAGS.join(', ')}`); }, fits = (v: unknown, where: string, lo = 0, hi = 1e6) => { if (v !== undefined && !(typeof v === 'number' && v >= lo && v <= hi)) bad.push(`${where} is ${v}, and should be a number from ${lo} to ${hi}`); };
  const steps = (L: Step[] | undefined, where: string) => { if (!Array.isArray(L)) { bad.push(`${where} has no list "do"`); return; } L.forEach((s, i) => { const w = `${where}, step ${i + 1}`; if (!STEPS.includes(s.do)) { bad.push(`${w} does "${s.do}", which does not exist`); return; } if (s.do === 'ail' && !s.ail) bad.push(`${w} does not say which ail`); if (s.ail && !B.ails[s.ail]) bad.push(`${w} names the ail "${s.ail}", which does not exist`); if (s.do === 'call' && !(s.call && s.call in calls)) bad.push(`${w} calls "${s.call}", which is not in the acts`); if (s.do === 'buff' && !s.stats) bad.push(`${w} is a buff without stats`); if (s.do === 'spill' && !s.what) bad.push(`${w} does not say what is spilled`); for (const c of list(s.if)) tag(c, w); fits(s.n, `${w}: n`); fits(s.r, `${w}: r`, 0, 40); fits(s.secs, `${w}: secs`, 0, 600); fits(s.chance, `${w}: chance`, 0, 100); }); };
  for (const [id, d] of Object.entries(B.powers)) {
    const w = `The power "${id}"`; if (!d.name) bad.push(`${w} has no name`); if (!B.elements[d.element]) bad.push(`${w} has the element "${d.element}", which does not exist`); if (!SHAPES.includes(d.shape)) bad.push(`${w} has the shape "${d.shape}", which does not exist`); if (!AIMS.includes(d.target)) bad.push(`${w} is for "${d.target}", which does not exist`); fits(d.reach, `${w}: reach`, 0, 60); fits(d.r, `${w}: r`, 0, 40); fits(d.n, `${w}: n`, 1, 40); if (!d.time) bad.push(`${w} has no time`); else { fits(d.time.rest, `${w}: rest`); fits(d.time.wind, `${w}: wind`, 0, 20); fits(d.time.times, `${w}: times`, 1, 12); fits(d.time.gap, `${w}: gap`, 0, 20); } fits(d.cost?.stam, `${w}: cost`); fits(d.cost?.hp, `${w}: cost`); if (d.reach === 0 && !['self', 'ring'].includes(d.shape) && d.target !== 'me') bad.push(`${w} has no reach`);
    for (const c of list(d.if)) tag(c, w); steps(d.do, w); for (const q of d.then || []) { fits(q.after, `${w}: after`, 0, 20); if (!B.powers[q.power]) bad.push(`${w} goes on with "${q.power}", which does not exist`); for (const c of list(q.if)) tag(c, w); }
    const walk = (id: string, way: string[]): void => { if (way.includes(id)) { if (way[0] === id) bad.push(`${w} never ends: ${[...way, id].join(', ')}`); return; } if (way.length > DEEP) { bad.push(`${w} goes on for more than ${DEEP} powers: ${[...way, id].join(', ')}`); return; } for (const q of B.powers[id]?.then || []) walk(q.power, [...way, id]); }; walk(id, []);
  }
  for (const [id, a] of Object.entries(B.ails)) { const w = `The ail "${id}"`; if (TAGS.includes(id)) bad.push(`${w} has the name of a condition`); if (!B.elements[a.element]) bad.push(`${w} has the element "${a.element}", which does not exist`); fits(a.secs, `${w}: secs`, 0.05, 600); fits(a.most, `${w}: most`, 0.05, 600); fits(a.hurt, `${w}: hurt`); fits(a.slow, `${w}: slow`, 0, 1); fits(a.wakes, `${w}: wakes`, 1, 100); fits(a.echoes, `${w}: echoes`, 0, 10); fits(a.binds, `${w}: binds`, 0, 1); if (a.spreads && !B.ails[a.spreads.ail]) bad.push(`${w} spreads "${a.spreads.ail}", which does not exist`); }
  if (B.combos.length > 30) bad.push(`There are ${B.combos.length} combos, and 30 is the most`); const seen = new Set<string>(); for (const c of B.combos) { const w = `The combo "${c.id}"`; if (seen.has(c.id)) bad.push(`${w} is there twice`); seen.add(c.id); tag(c.a, w); tag(c.b, w); if (!B.ails[c.a] && !B.ails[c.b]) bad.push(`${w} needs at least one ail`); steps(c.do, w); for (const s of c.spends || []) if (!B.ails[s]) bad.push(`${w} spends "${s}", which is not an ail`); }
  for (const [id, e] of Object.entries(B.elements)) for (const q of e.weather || []) tag(q.if, `The element "${id}"`); return [...new Set(bad)];
}
