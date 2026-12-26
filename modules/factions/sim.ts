// The world of factions, one hour at a time: who grows, who takes what, who fights whom. No drawing and no engine, so it runs under node.
import type { Rng } from '../../src/util';
import type { Content, Faction, FactionDef, Held, News, Raid, Site, State, Temper } from './types';

/** What the rules need to know about the player. */
export interface Player { x: number; y: number }
export type Stance = 'yours' | 'friend' | 'open' | 'toll' | 'warn' | 'shoot';
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y), pair = (a: string, b: string) => [a, b].sort().join('|');

export class World {
  S: State;
  /** called for everything worth telling: 'rise' 'fall' 'take' 'lose' 'feud' 'peace' 'raid' 'leader' 'day' */
  on: (what: string, o: any) => void = () => {};
  /** closer than this nothing changes behind the player's back */ get near() { return this.C.near ?? 120; }
  readonly defs: Map<string, FactionDef>; readonly sites: Map<string, Site>;
  constructor(public C: Content, public R: Rng) { this.defs = new Map(C.factions.map((d) => [d.id, d])); this.sites = new Map(C.sites.map((s) => [s.id, s])); this.S = this.fresh(); }
  fresh(): State { return { v: 1, hour: -1, ep: 0, factions: Object.fromEntries(this.C.factions.map((d) => [d.id, this.born(d)])), held: {}, feuds: {}, raids: [], news: [], rest: {} }; }
  private born(d: FactionDef): Faction { return { st: 'waiting', str: d.strength ?? 30, like: 0, leader: 'alive', mad: -1, pass: -1 }; }
  /** Takes a save, also one from before the content changed. */
  load(d: any) { const S = (this.S = { ...this.fresh(), ...d }); S.factions = Object.fromEntries(this.C.factions.map((q) => [q.id, { ...this.born(q), ...S.factions[q.id] }])); for (const k in S.held) if (!this.sites.has(k) || (S.held[k].by !== 'player' && !this.defs.has(S.held[k].by))) delete S.held[k]; S.raids = S.raids.filter((r: Raid) => S.held[r.at] && (r.by === 'player' || this.defs.has(r.by))); for (const k in S.feuds) if (k.split('|').some((q) => !this.defs.has(q))) delete S.feuds[k]; if (S.job && (!this.defs.has(S.job.by) || !S.held[S.job.at])) delete S.job; }

  // ---------- questions ----------
  alive() { return this.C.factions.filter((d) => this.S.factions[d.id].st === 'alive').map((d) => d.id); }
  /** the ids of the places somebody holds */
  places(by: string) { return Object.keys(this.S.held).filter((k) => this.S.held[k].by === by); }
  standing(h: Held) { return h.men - h.gone.length; }
  feud(a: string, b: string) { return a !== b && this.S.feuds[pair(a, b)] !== undefined; }
  name(id: string) { return id === 'player' ? 'Your people' : this.defs.get(id)!.name; }
  /** the name inside a sentence */ the(id: string) { return id === 'player' ? 'you' : this.name(id).replace(/^The /, 'the '); }
  leader(id: string) { const d = this.defs.get(id)!, f = this.S.factions[id]; return f.leader === 'alive' ? d.leader.name : f.leader === 'heir' ? d.heir! : null; }
  /** How they treat the player right now. */
  stance(id: string): Stance { if (id === 'player') return 'yours'; const f = this.S.factions[id], t: Temper = this.defs.get(id)!.temper; if (f.mad > this.S.hour || f.like <= -40) return 'shoot'; if (f.like >= 35) return 'friend'; if (t === 'raid') return f.like >= 15 ? 'warn' : 'shoot'; if (f.pass > this.S.hour) return 'open'; return t === 'guard' ? 'warn' : t; }

  // ---------- what the player and the world do to them ----------
  /** Their opinion moves. Their enemies see it the other way round, a little. */
  like(id: string, n: number) { const f = this.S.factions[id]; if (!f) return; f.like = clamp(f.like + n, -100, 100); for (const o of this.alive()) if (this.feud(o, id)) this.S.factions[o].like = clamp(this.S.factions[o].like - n * 0.3, -100, 100); }
  /** The player hurt one of them. They stay angry for some hours. */
  anger(id: string, n: number, hours = 12) { const f = this.S.factions[id]; if (!f) return; this.like(id, -n); f.mad = Math.max(f.mad, this.S.hour + hours); f.pass = -1; }
  tell(text: string, at?: string, by?: string) { const s = at ? this.sites.get(at) : undefined, n: News = { h: this.S.hour, text, x: s?.x, y: s?.y, by }; this.S.news.push(n); if (this.S.news.length > 40) this.S.news.shift(); return n; }
  /** Somebody moves in. */
  take(by: string, at: string, quiet = false): Held { const f = this.S.factions[by], h: Held = (this.S.held[at] = { by, since: this.S.hour, men: by === 'player' ? 0 : 3 + Math.round((f.str || 20) / 25), gone: [], ep: ++this.S.ep }); delete this.S.rest[at]; this.S.raids = this.S.raids.filter((r) => r.at !== at); if (f && !f.seat) { f.seat = at; h.men += 2; } if (!quiet) this.tell(`${this.name(by)} moved into ${this.sites.get(at)!.name}.`, at, by); this.on('take', { by, at }); return h; }
  /** A place is empty now. rest: hours until somebody else dares. */
  lose(at: string, why: 'cleared' | 'taken' | 'left', rest = 30) {
    const h = this.S.held[at]; if (!h) return; delete this.S.held[at]; this.S.raids = this.S.raids.filter((r) => r.at !== at); if (why !== 'taken') this.S.rest[at] = this.S.hour + rest; if (why === 'cleared') this.done(at); else if (this.S.job?.at === at) delete this.S.job; this.on('lose', { by: h.by, at, why }); const f = this.S.factions[h.by]; if (!f) return; f.str = Math.max(5, f.str - (f.seat === at ? 14 : 6)); if (f.seat !== at) return;
    f.seat = undefined; const next = this.places(h.by)[0]; if (!next) { this.fall(h.by, why); return; } f.seat = next; this.S.held[next].men += 2; const who = this.leader(h.by); this.tell(who ? `${who} got away to ${this.sites.get(next)!.name}.` : `${this.name(h.by)} pulled back to ${this.sites.get(next)!.name}.`, next, h.by);
  }
  /** The job at this place is done. */
  private done(at: string) { const job = this.S.job; if (job?.at !== at) return; delete this.S.job; this.like(job.by, 30); this.tell(`You did ${this.the(job.by)} a favour at ${this.sites.get(at)!.name}.`, at, job.by); this.on('job', { by: job.by, at }); }
  fall(id: string, why: string) { const f = this.S.factions[id]; if (!f || f.st !== 'alive') return; f.st = 'broken'; f.seat = undefined; for (const k of this.places(id)) { delete this.S.held[k]; this.S.rest[k] = this.S.hour + 20; if (why === 'leader') this.done(k); this.on('lose', { by: id, at: k, why: 'left' }); } for (const k in this.S.feuds) if (k.split('|').includes(id)) delete this.S.feuds[k]; this.S.raids = this.S.raids.filter((r) => r.by !== id && this.S.held[r.at]); if (this.S.job && (this.S.job.by === id || !this.S.held[this.S.job.at])) delete this.S.job; this.tell(`${this.name(id)} are finished.`, undefined, id); this.on('fall', { id, why }); }
  /** The leader is dead. The heir steps up, or it ends: at once when there is no heir, for good when the heir dies too. */
  behead(id: string) { const f = this.S.factions[id], d = this.defs.get(id)!; if (!f || f.leader === 'dead') return; if (f.leader === 'alive' && d.heir) { f.leader = 'heir'; f.str = Math.max(5, f.str * 0.6); this.tell(`${d.leader.name} is dead. ${d.heir} runs ${this.the(id)} now.`, f.seat, id); this.on('leader', { id, who: d.heir }); return; } f.leader = 'dead'; if (f.st === 'waiting') f.st = 'broken'; else this.fall(id, 'leader'); }
  startFeud(a: string, b: string) { if (a === b || this.feud(a, b)) return; this.S.feuds[pair(a, b)] = this.S.hour; this.tell(`${this.name(a)} and ${this.the(b)} are fighting.`); this.on('feud', { a, b }); }
  endFeud(a: string, b: string) { if (!this.feud(a, b)) return; delete this.S.feuds[pair(a, b)]; this.S.raids = this.S.raids.filter((r) => !(this.S.held[r.at] && pair(r.by, this.S.held[r.at].by) === pair(a, b))); this.tell(`${this.name(a)} and ${this.the(b)} stopped fighting.`); this.on('peace', { a, b }); }
  /** How a fight ends when nobody is there to see it. */
  settle(r: Raid, attackers = r.n, defenders?: number): boolean {
    this.S.raids = this.S.raids.filter((q) => q !== r); const h = this.S.held[r.at]; if (!h) return false; const d = defenders ?? this.standing(h) + (h.by === 'player' ? 2 : 0); return this.decide(r, d <= 0 ? attackers > 0 : attackers > 0 && this.R.ch(clamp(0.5 + (attackers - d * 1.25) * 0.08, 0.08, 0.92)));
  }
  /** The fight is over. */
  decide(r: Raid, win: boolean): boolean {
    this.S.raids = this.S.raids.filter((q) => q !== r); const h = this.S.held[r.at]; if (!h) return false; const s = this.sites.get(r.at)!, f = this.S.factions[r.by], o = this.S.factions[h.by];
    if (win) { const was = h.by; this.lose(r.at, 'taken'); if (f?.st === 'alive') { this.take(r.by, r.at, true); this.tell(`${this.name(r.by)} took ${s.name} from ${this.the(was)}.`, r.at, r.by); } } else { if (f) f.str = Math.max(5, f.str - 6); if (o) o.str = Math.max(5, o.str - 2); this.tell(`${this.name(h.by)} held ${s.name} against ${this.the(r.by)}.`, r.at, h.by); } this.on('raid', { by: r.by, at: r.at, won: win }); return win;
  }

  // ---------- one hour ----------
  /** Catches up to an hour of the game. Works for hours slept through too. */
  run(to: number, p: Player) { to = Math.floor(to); if (this.S.hour < 0) this.S.hour = Math.max(0, to - 1); if (to - this.S.hour > 24 * 14) this.S.hour = to - 24 * 14; while (this.S.hour < to) this.step(p); }
  private step(p: Player) {
    const S = this.S, C = this.C, R = this.R, h = ++S.hour, far = (at: string) => dist(this.sites.get(at)!, p) > this.near; if (h < (C.quiet || 0)) return;
    for (const d of C.factions) if (S.factions[d.id].st === 'waiting' && !d.reserve && h >= (d.from || 0)) this.rise(d.id, p); if (h % 6 === 0 && this.alive().length < (C.least ?? 2)) { const d = C.factions.find((q) => q.reserve && S.factions[q.id].st === 'waiting'); if (d) this.rise(d.id, p); }
    for (const id of this.alive()) {
      const f = S.factions[id], mine = this.places(id); f.str = clamp(f.str + (0.25 + 0.1 * mine.length) * (1 - f.str / 100), 5, 100); if (f.like < 0 && f.mad < h && h % 6 === 0) f.like++;
      for (const k of mine) { if (!far(k)) continue; const q = S.held[k], want = (f.seat === k ? 5 : 3) + Math.round(f.str / 20); if (q.gone.length && R.ch(0.2)) { this.on('fresh', { at: k, ep: q.ep, i: q.gone.shift() }); } else if (q.men < want && R.ch(0.2)) q.men++; }
      if (mine.length < 1 + Math.floor(f.str / 22) && R.ch(0.05)) this.expand(id, p); for (const o of this.alive()) if (o > id && !this.feud(o, id) && R.ch(0.006 + (this.defs.get(id)!.temper === 'raid' ? 0.02 : 0) + (this.defs.get(o)!.temper === 'raid' ? 0.02 : 0)) && this.neighbours(o, id)) this.startFeud(id, o);
    }
    for (const k in S.feuds) { const [a, b] = k.split('|'); if (h - S.feuds[k] > 72 && R.ch(0.02)) this.endFeud(a, b); else if (R.ch(0.06)) { const x = S.factions[a].str, y = S.factions[b].str; if (R.ch(x / (x + y))) this.raid(a, b); else this.raid(b, a); } }
    if (this.places('player').length && R.ch(0.012)) { const foes = this.alive().filter((q) => S.factions[q].like <= -20); if (foes.length) this.raid(R.pick(foes), 'player'); }
    for (const r of [...S.raids]) if (h >= r.h && !r.live) { const q = S.held[r.at]; if (!q || q.by === r.by) S.raids = S.raids.filter((o) => o !== r); else if (!far(r.at)) { r.live = true; this.on('arrive', { raid: r }); } else this.settle(r); }
    if (S.job && h > S.job.until) { this.tell(`${this.name(S.job.by)} stopped waiting for you.`, undefined, S.job.by); this.like(S.job.by, -4); delete S.job; } if (h % 24 === 7) { const get: Record<string, number> = {}; for (const k of this.places('player')) for (const i in this.sites.get(k)!.gives) get[i] = (get[i] || 0) + this.sites.get(k)!.gives![i]; this.on('day', { get }); }
  }
  private neighbours(a: string, b: string) { return this.places(a).some((x) => this.places(b).some((y) => dist(this.sites.get(x)!, this.sites.get(y)!) < (this.C.reach ?? 400))); }
  private free(p: Player) { return this.C.sites.filter((s) => !this.S.held[s.id] && !(this.S.rest[s.id] > this.S.hour) && dist(s, p) > this.near); }
  private rise(id: string, p: Player) { const d = this.defs.get(id)!, L = this.free(p), s = L.find((q) => q.id === d.seat) || (!d.seat || this.S.hour > (d.from || 0) + 24 || d.reserve ? this.best(id, L) : null); if (!s) return; this.S.factions[id].st = 'alive'; this.take(id, s.id); this.on('rise', { id }); }
  private best(id: string, L: Site[]) { const d = this.defs.get(id)!, mine = this.places(id).map((k) => this.sites.get(k)!); return L.map((s) => ({ s, v: (mine.length ? Math.min(...mine.map((m) => dist(m, s))) : 200) * (d.likes?.includes(s.kind) ? 0.5 : 1) * this.R.r(0.7, 1.4) })).sort((a, b) => a.v - b.v)[0]?.s || null; }
  private expand(id: string, p: Player) { const s = this.best(id, this.free(p)); if (s) this.take(id, s.id); }
  /** Sends people to take the closest place of somebody. */
  raid(by: string, on: string): Raid | null { const mine = this.places(by).map((k) => this.sites.get(k)!), L = this.places(on).filter((k) => !this.S.raids.some((r) => r.at === k)).map((k) => ({ k, v: Math.min(1e6, ...mine.map((m) => dist(m, this.sites.get(k)!))) * (this.S.factions[on]?.seat === k ? 2 : 1) })).sort((a, b) => a.v - b.v); if (!L.length) return null; const r: Raid = { by, at: L[0].k, h: this.S.hour + this.R.i(2, 6), n: 2 + Math.round(this.S.factions[by].str / 14) }; this.S.raids.push(r); if (on === 'player') this.tell(`${this.name(by)} are coming for ${this.sites.get(r.at)!.name}.`, r.at, by); this.on('coming', { raid: r, on }); return r; }
  /** A job a faction would give now: empty the closest place of somebody it fights. */
  offer(id: string): { at: string; from: string } | null { const mine = this.places(id).map((k) => this.sites.get(k)!), L = this.alive().filter((o) => this.feud(o, id)).flatMap((o) => this.places(o).map((k) => ({ at: k, from: o, v: Math.min(...mine.map((m) => dist(m, this.sites.get(k)!))) }))).sort((a, b) => a.v - b.v); return L[0] ? { at: L[0].at, from: L[0].from } : null; }
}

/** Reads the content and lists what is wrong with it. */
export function checkFactions(C: Content, names: { item(k: string): boolean; kit(k: string): boolean }): string[] {
  const bad: string[] = [], no = (ok: any, m: string) => { if (!ok) bad.push(m); }, ids = new Set<string>(), sites = new Set<string>(); no(names.item(C.pay), `pay: no item ${C.pay}`); const kinds = new Set(C.sites.map((s) => s.kind));
  for (const s of C.sites) { no(!sites.has(s.id) && !s.id.includes(':'), `site ${s.id} is there twice or has a : in it`); sites.add(s.id); for (const k in s.gives) no(names.item(k), `site ${s.id}: no item ${k}`); for (const o of C.sites) if (o !== s && dist(o, s) < 45) no(false, `sites ${s.id} and ${o.id} are too close to each other`); }
  for (const d of C.factions) { const at = 'faction ' + d.id; no(!ids.has(d.id) && d.id !== 'player' && !/[|:]/.test(d.id), `${at}: the id is taken or has a | or : in it`); ids.add(d.id); no(d.kits.length && d.looks.length, `${at}: nobody to send`); for (const k of [...d.kits, ...(d.leader.kit ? [d.leader.kit] : [])]) no(names.kit(k), `${at}: no kit ${k}`); no(!d.seat || sites.has(d.seat), `${at}: no site ${d.seat}`); for (const k of d.likes || []) no(kinds.has(k), `${at}: no site of the kind ${k}`); no(d.temper !== 'toll' || d.toll, `${at}: a toll needs a price`); }
  no(!C.factions.length || C.sites.length >= C.factions.filter((d) => !d.reserve).length + 2, 'too few sites for them to move'); return bad;
}
