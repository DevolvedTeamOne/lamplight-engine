// The rules of the law without a browser: what counts, who wants you for what, how an officer knows you, what money changes. index.ts puts it in the world.
import { CUTS, HATS } from '../../src/wear';
import type { Look } from '../../src/api';
import { clamp, hash, Rng } from '../../src/util';
import type { Area, Buyer, Content, CrimeDef, Desc, ForceDef, LawDef, Options, Part, Seen, State, Tier, Wanted } from './types';

/** Crimes most games need. Put your own after them: the last one with an id counts. */
export const CRIMES: CrimeDef[] = [
  { id: 'stole', name: 'Theft', weight: 12, fine: 12 }, { id: 'carTheft', name: 'Taking a vehicle', weight: 20, fine: 30 }, { id: 'assault', name: 'Assault', weight: 22, fine: 25 }, { id: 'murder', name: 'Murder', weight: 60, fine: 120 },
  { id: 'officer', name: 'Attacking an officer', weight: 40, fine: 60 }, { id: 'officerDead', name: 'Killing an officer', weight: 80, fine: 200 }, { id: 'resist', name: 'Running from an officer', weight: 12, fine: 10 }, { id: 'bribery', name: 'Offering a bribe', weight: 8, fine: 15 }, { id: 'broke', name: 'Breaking a local law', weight: 11, fine: 8 },
];
/** crimes lighter than this are nobody's business once the player has bought the captain */
export const SMALL = 20;
/** how much of a description has to fit */
export const FITS = 0.6;
const NEWS = 40, DAY = 24;

// ---------- descriptions ----------
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** 1 for the same colour, 0 for one nobody would mix up with it. Light and dark count less than the hue. */
export function sameColor(a?: string, b?: string): number { if (!a || !b) return a === b ? 1 : 0; const p = rgb(a), q = rgb(b), m = (v: number[]) => (v[0] + v[1] + v[2]) / 3, light = Math.abs(m(p) - m(q)), d = Math.hypot(...[0, 1, 2].map((i) => p[i] - m(p) - (q[i] - m(q)))) * 1.6 + light * 0.9; return clamp(1 - (d - 0.06) / 0.3); }
/** a plain word for a colour */
export function colorWord(h: string): string {
  const [r, g, b] = rgb(h), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, s = hi === lo ? 0 : (hi - lo) / (1 - Math.abs(2 * l - 1)); if (l < 0.13) return 'black'; if (s < 0.14 || hi - lo < 0.06) return l > 0.78 ? 'white' : l < 0.3 ? 'dark grey' : 'grey';
  const d = hi - lo, t = ((hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360, dark = l < 0.32 ? 'dark ' : '';
  if (t < 14 || t > 345) return dark + 'red'; if (t < 48) return l < 0.5 ? 'brown' : 'orange'; if (t < 68) return l < 0.35 ? 'brown' : 'yellow'; if (t < 165) return dark + 'green'; if (t < 200) return dark + 'teal'; if (t < 255) return dark + 'blue'; if (t < 300) return dark + 'purple'; return 'pink';
}
const KIND: Record<string, string> = { tee: 'shirt', jacket: 'jacket', coat: 'coat', uniform: 'uniform', dress: 'dress', apron: 'apron', vest: 'vest' }, HAT: Record<string, string> = { cap: 'cap', helmet: 'helmet', fire: 'fire helmet', beanie: 'beanie', hardhat: 'hard hat', brim: 'hat with a brim', army: 'army helmet' };
/** "blue jacket, cap, short black hair, would know the face" */
/** the many cuts of src/wear.ts in the few words a witness has */ const WIDE = new Set(['fedora', 'straw', 'cowboy', 'bucket', 'witch', 'tophat', 'flowers', 'kettle']), kindWord = (k: string) => { const c = CUTS[k]; return KIND[k] || (!c ? 'clothes' : c.light && (c.hem || 0) > .3 ? 'dress' : (c.hem || 0) > .2 ? 'coat' : c.bib ? 'apron' : c.vest ? 'vest' : (c.arm ?? 1) < 1 ? 'shirt' : 'jacket'); };
export function words(d: Desc | null): string { if (!d) return ''; const L: string[] = []; if (d.car) L.push('in a ' + (d.car.name || d.car.kind || 'vehicle').toLowerCase()); if (d.top) L.push(colorWord(d.top) + ' ' + kindWord(d.kind || 'tee')); if (d.hat) L.push(HAT[d.hat] || (HATS[d.hat] ? (WIDE.has(d.hat) ? HAT.brim : HAT.cap) : d.hat)); else if (d.hair) L.push(colorWord(d.hair) + ' hair'); if (d.armed) L.push('armed'); if (d.face) L.push('they know the face'); return L.join(', '); }
/** What a witness takes away from what they see. */
export function describe(s: Seen): Desc { const d: Desc = {}; if (s.car) d.car = { ...s.car }; if (!s.closed) { Object.assign(d, { top: s.top, kind: s.kind }); if (s.hat) d.hat = s.hat; else d.hair = s.hair; if (s.near && !s.masked) d.face = true; if (s.armed) d.armed = true; } return d; }
/** 0 to 1: how well what an officer sees fits what they were told. FITS is enough. */
export function match(d: Desc | null, s: Seen): number {
  if (!d) return 0; const car = d.car && s.car ? (d.car.uid !== undefined && d.car.uid === s.car.uid ? 1 : d.car.kind === s.car.kind ? 0.35 : 0) : 0; if (s.closed) return Math.max(car, s.near && d.face && !s.masked ? 0.8 : 0); if (d.face && s.near && !s.masked) return 1; if (s.guise) return 0.15; if (!d.top) return Math.max(car, 0);
  const v = 0.45 * sameColor(d.top, s.top) + 0.2 * +(d.kind === s.kind) + 0.2 * +((d.hat || '') === (s.hat || '')) + 0.15 * (d.hat || s.hat ? +(d.hat === s.hat) : sameColor(d.hair, s.hair)); return clamp(Math.max(car, v + (d.armed && s.armed ? 0.08 : 0)));
}
/** the look of the player as somebody would describe it */
export const seenLook = (l: Look): Seen => ({ top: l.top, kind: l.topKind, hat: l.hat, hatCol: l.hatCol, hair: l.hairStyle === 'bald' ? undefined : l.hair });

// ---------- the law ----------
const fresh = (): State => ({ hour: -1, wanted: {}, hunt: null, calls: [], out: {}, gen: {}, bought: {}, laws: {}, bounty: {}, purse: {}, news: [], locker: null, rides: [], away: [], met: {} });
export class Law {
  S: State = fresh(); crimes = new Map<string, CrimeDef>(); forces = new Map<string, ForceDef>(); /** called when something happens that a screen may want to show */ on: (what: string, o: any) => void = () => {};
  constructor(public C: Content, public R: Rng = new Rng(1)) { for (const c of [...CRIMES, ...C.crimes]) this.crimes.set(c.id, c); for (const f of C.forces) this.forces.set(f.id, { ...f, tiers: [...f.tiers].sort((a, b) => a.from - b.from) }); this.start(); }
  private start() { for (const l of this.C.laws || []) this.S.laws[l.id] ??= !!l.on; for (const b of this.C.buyers || []) this.S.purse[b.id] ??= b.income; }
  load(d: any) { this.S = { ...fresh(), ...d }; for (const k in this.S.wanted) if (!this.C.areas.some((a) => a.id === k)) delete this.S.wanted[k]; for (const k in this.S.bought) if (!this.forces.has(k)) delete this.S.bought[k]; if (this.S.hunt && !this.forces.has(this.S.hunt.force)) this.S.hunt = null; this.start(); }
  has(p: Part) { return !this.C.without?.includes(p); }

  // where
  area(x: number, y: number, district?: string | null): Area | null { return this.C.areas.find((a) => a.at && Math.hypot(a.at.x - x, a.at.y - y) < a.at.r) || this.C.areas.find((a) => !a.at && !!district && a.districts?.includes(district)) || null; }
  areasOf(force: string) { return this.C.areas.filter((a) => a.force === force); }

  // how badly
  heat(area: string) { return this.S.wanted[area]?.heat || 0; }
  /** the worst of a force's areas */
  worst(force: string) { return this.areasOf(force).reduce((m, a) => (this.heat(a.id) > m.heat ? { area: a.id, heat: this.heat(a.id) } : m), { area: this.areasOf(force)[0]?.id || '', heat: 0 }); }
  mine(force: string) { return this.S.bought[force]?.by === 'player'; }
  /** the number of the tier, -1 when nobody would come. A captain you pay sends fewer. */
  tier(force: string, heat: number): number { const L = this.forces.get(force)?.tiers || []; let n = -1; L.forEach((t, i) => { if (heat >= t.from) n = i; }); return this.mine(force) && n > 0 ? n - 1 : n; }
  tierDef(force: string, heat: number): Tier | null { return this.forces.get(force)?.tiers[this.tier(force, heat)] || null; }

  /** Writes a crime down. Only call it when somebody reported it. against: the side of the victim, for a group that owns this force. */
  book(area: string, crime: string, h: number, desc: Desc | null, o: { against?: string } = {}): Wanted | null {
    const a = this.C.areas.find((q) => q.id === area), c = this.crimes.get(crime); if (!a?.force || !c) return null; if (this.mine(a.force) && c.weight < SMALL) { this.on('overlooked', { area, crime }); return null; }
    const by = this.C.buyers?.find((b) => b.id === this.S.bought[a.force!]?.by), k = by && o.against && by.side === o.against ? 1.5 : 1, w = (this.S.wanted[area] ||= { heat: 0, fine: 0, list: [], desc: null, at: h }); w.heat = clamp(w.heat + c.weight * k, 0, 100); w.fine += Math.round(c.fine * k); w.at = h; const e = w.list.find((q) => q.id === crime); if (e) e.n++; else w.list.push({ id: crime, n: 1 }); this.learn(area, desc);
    if (w.heat >= 55) for (const n of this.areasOf(a.force)) if (n.id !== area) { const v = (this.S.wanted[n.id] ||= { heat: 0, fine: 0, list: [], desc: null, at: h }); v.heat = Math.max(v.heat, w.heat * 0.5); v.at = h; v.desc = w.desc && { ...w.desc }; } // the word goes round
    this.on('booked', { area, crime, heat: w.heat }); return w;
  }
  /** Newer news about how you look replaces what it says something about; a known face stays known. */
  learn(area: string, d: Desc | null) { const w = this.S.wanted[area]; if (!w || !d) return; const face = w.desc?.face || d.face; w.desc = { ...(d.top ? {} : w.desc), ...d, ...(face ? { face: true } : {}) }; }
  /** Wipes a force's books. */
  clear(force: string) { delete this.S.bounty[force]; for (const a of this.areasOf(force)) delete this.S.wanted[a.id]; }
  /** what it costs to be left alone by this force. Good talkers pay up to 40% less */
  fine(force: string, charm = 0) { const n = this.areasOf(force).reduce((s, a) => s + (this.S.wanted[a.id]?.fine || 0), this.S.bounty[force]?.n || 0); return n ? Math.max(1, Math.ceil(n * (1 - 0.4 * clamp(charm)))) : 0; }
  /** Money does not settle everything: not what they would shoot you for. */
  payable(force: string) { return this.forces.get(force)?.tiers[this.tier(force, this.worst(force).heat)]?.act !== 'shoot'; }

  // money
  /** Does this very officer take bribes? The same one always gives the same answer. */
  straight(force: string, n: number) { return hash(n * 7 + 3, force.length * 13 + n, 77) < (this.forces.get(force)?.honest ?? 0.5); }
  bribe(force: string, charm = 0) { return Math.max(5, Math.ceil(this.fine(force, charm) * 1.5)); }
  /** what the captain costs now: twice as much while somebody else pays */
  price(force: string): number | null { const f = this.forces.get(force)!; if (f.price === undefined || !this.has('buying')) return null; const b = this.S.bought[force]; return Math.ceil(f.price * (b && b.by !== 'player' ? 2 : 1)); }
  buy(force: string, by: string, h: number) { const f = this.forces.get(force)!; this.S.bought[force] = { by, until: h + (f.days || 5) * DAY }; if (by === 'player') { delete this.S.bounty[force]; for (const a of this.areasOf(force)) { const w = this.S.wanted[a.id]; if (w && w.heat < 55) delete this.S.wanted[a.id]; } } this.news(h, by === 'player' ? `${f.name} have a new friend. Nobody says who.` : `${this.buyer(by)?.name} pay ${f.name} now.`); this.on('bought', { force, by }); }
  buyer(id: string): Buyer | undefined { return this.C.buyers?.find((b) => b.id === id); }
  /** does this law stand here */
  stands(l: LawDef, area: string) { return !!this.S.laws[l.id] && (!l.areas || l.areas.includes(area)); }
  pass(id: string, on: boolean, by: string, h: number) { const l = this.C.laws?.find((q) => q.id === id); if (!l || !!this.S.laws[id] === on) return false; this.S.laws[id] = on; this.news(h, on ? `New law: ${l.name}.` + (by !== 'player' ? ` ${this.buyer(by)?.name} asked for it.` : '') : `No longer against the law: ${l.name}.`); this.on('law', { id, on, by }); return true; }
  news(h: number, text: string) { this.S.news.push({ h, text }); if (this.S.news.length > NEWS) this.S.news.shift(); }

  // time
  /** Works off the hours since the last call. feels and alive are the ones from the options. */
  run(h: number, o: { feels?(id: string): number; alive?(id: string): boolean; busy?: string | null } = {}) {
    const S = this.S; if (S.hour < 0) { S.hour = Math.floor(h); return; } const from = S.hour, to = Math.floor(h); if (to <= from) { return; } const n = Math.min(to - from, 24 * 14); S.hour = to; const drop = 100 / (this.C.forget || 48);
    for (const k in S.wanted) { const w = S.wanted[k]; if (this.C.areas.find((a) => a.id === k)?.force === o.busy) continue; w.heat -= drop * n; if (w.heat <= 0) { delete S.wanted[k]; this.on('forgotten', { area: k }); } }
    for (const k in S.bought) if (S.bought[k].until <= to) { const by = S.bought[k].by; delete S.bought[k]; if (by === 'player') this.on('lapsed', { force: k }); }
    for (const k in S.out) if (S.out[k].until <= to) { S.gen[k] = S.out[k].gen + 1; delete S.out[k]; }
    for (let d = Math.floor(from / DAY) + 1; d <= Math.floor(to / DAY); d++) this.day(d * DAY, o);
  }
  private day(h: number, o: { feels?(id: string): number; alive?(id: string): boolean }) {
    for (const b of this.C.buyers || []) { if (o.alive && !o.alive(b.id)) continue; const S = this.S; S.purse[b.id] = Math.min(b.income * 12, (S.purse[b.id] || 0) + b.income); const like = o.feels?.(b.id) ?? 0, can = (n: number) => S.purse[b.id] >= n && this.R.ch(0.5);
      if (this.has('laws')) for (const l of this.C.laws || []) { const w = b.wants?.[l.id]; if (w === undefined || l.price === undefined || !!S.laws[l.id] === w || !can(l.price)) continue; S.purse[b.id] -= l.price; this.pass(l.id, w, b.id, h); break; }
      for (const f of this.forces.values()) { const c = this.price(f.id); if (c !== null && !S.bought[f.id] && can(c)) { S.purse[b.id] -= c; this.buy(f.id, b.id, h); continue; } const bounty = Math.max(20, b.income * 2); if (this.has('bounties') && like < -40 && !S.bounty[f.id] && !this.mine(f.id) && can(bounty)) { S.purse[b.id] -= bounty; S.bounty[f.id] = { n: bounty, by: b.id }; this.news(h, `${b.name} put ${bounty} on your head.`); this.on('bounty', { force: f.id, by: b.id, n: bounty }); } } }
  }
  /** Out of the way until somebody new arrives. */
  lose(k: string, force: string, h: number, hours?: number) { this.S.out[k] = { until: Math.floor(h + (hours ?? this.forces.get(force)?.replace ?? 24)), gen: this.S.gen[k] || 0 }; }
}

// ---------- mistakes in the content ----------
/** Every mistake in the content, in words. Run it in a test. */
export function checkLaw(C: Content, names: { item?(k: string): boolean; kit?(k: string): boolean; district?(k: string): boolean } = {}): string[] {
  const L: string[] = [], bad = (s: string) => L.push(s), crimes = new Set([...CRIMES, ...C.crimes].map((c) => c.id)), forces = new Set(C.forces.map((f) => f.id)), twice = (what: string, ids: string[]) => { for (const i of new Set(ids.filter((q, n) => ids.indexOf(q) !== n))) bad(`${what} ${i} is there twice`); };
  twice('crime', C.crimes.map((c) => c.id)); twice('force', C.forces.map((f) => f.id)); twice('station', C.stations.map((s) => s.id)); twice('area', C.areas.map((a) => a.id)); twice('law', (C.laws || []).map((l) => l.id)); twice('buyer', (C.buyers || []).map((b) => b.id)); if (names.item && !names.item(C.pay)) bad(`pay: no item ${C.pay}`);
  for (const c of C.crimes) if (!(c.weight >= 0 && c.weight <= 100) || !(c.fine >= 0)) bad(`crime ${c.id}: weight goes from 0 to 100 and a fine is not negative`);
  for (const f of C.forces) { const at = 'force ' + f.id; if (!f.looks.length) bad(at + ': no looks'); if (!f.kits.length) bad(at + ': no kits'); for (const k of [...f.kits, ...(f.armed || [])]) if (names.kit && !names.kit(k)) bad(`${at}: no kit ${k}`); if (!f.tiers.length) bad(at + ': no tiers, so nobody ever comes'); f.tiers.forEach((t, i) => { if (t.n < 1) bad(`${at}: tier ${i} sends nobody`); if (i && t.from <= f.tiers[i - 1].from) bad(`${at}: tier ${i} does not start above the one before`); }); if (!(f.honest >= 0 && f.honest <= 1)) bad(at + ': honest goes from 0 to 1');
    const S = C.stations.filter((s) => s.force === f.id && !s.from); if (!S.length) bad(at + ': no station that is always open, so its officers have nowhere to come from'); if (S.length && !S.some((s) => s.desk)) bad(at + ': no station with a desk, so nobody can pay'); if (!C.areas.some((a) => a.force === f.id)) bad(at + ': has no area'); }
  for (const s of C.stations) { const at = 'station ' + s.id; if (!forces.has(s.force)) bad(`${at}: no force ${s.force}`); if (s.staff < 1) bad(at + ': nobody works there'); if ((s.beats?.length || 0) > s.staff) bad(at + ': more beats than officers'); for (const k of s.kits || []) if (names.kit && !names.kit(k)) bad(`${at}: no kit ${k}`); for (const b of s.beats || []) if (b.length < 2) bad(at + ': a beat needs two points'); if (s.from !== undefined && s.from >= (C.forces.find((f) => f.id === s.force)?.tiers.length || 99)) bad(at + ': its tier is never reached'); }
  for (const a of C.areas) { if (a.force && !forces.has(a.force)) bad(`area ${a.id}: no force ${a.force}`); if (!a.at && !a.districts?.length) bad(`area ${a.id}: covers nothing, give it districts or a circle`); for (const d of a.districts || []) if (names.district && !names.district(d)) bad(`area ${a.id}: no district ${d}`); }
  for (const l of C.laws || []) { if (!crimes.has(l.crime)) bad(`law ${l.id}: no crime ${l.crime}`); if (!l.when && !l.event) bad(`law ${l.id}: nothing ever breaks it, give it when or event`); for (const a of l.areas || []) if (!C.areas.some((q) => q.id === a)) bad(`law ${l.id}: no area ${a}`); }
  for (const b of C.buyers || []) for (const k in b.wants || {}) if (!C.laws?.some((l) => l.id === k)) bad(`buyer ${b.id}: wants no law ${k}`);
  return L;
}
export type { Options };
