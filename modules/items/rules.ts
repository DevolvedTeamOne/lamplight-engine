// Rolling gear, opening tables, making things and trading. No drawing and no engine, so it runs under node.
import { Rng } from '../../src/util';
import type { Content, Fallen, Gear, Power, Rarity, Recipe, Row, Shop, ShopState, State } from './types';

export type Got = { item: string; n: number } | { gear: Gear } | { weapon: string | true; luck: number; rarity?: string; power?: true | string } | { card: true } | { recipe: string };
/** what a game gets that says nothing about rarity itself */
export const PLAIN: Record<string, Rarity> = {
  steel: { name: 'Steel', w: 58, luck: 0, extras: 0, next: 'bronze', value: 0 }, bronze: { name: 'Bronze', w: 29, luck: 0.5, extras: 1, next: 'silver', value: 6 }, silver: { name: 'Silver', w: 10, luck: 1, extras: 2, next: 'gold', value: 15 },
  gold: { name: 'Gold', w: 2, luck: 1.6, extras: 3, value: 32 }, cursed: { name: 'Cursed', w: 2, luck: 0.8, extras: 3, curse: true, next: 'gold', value: 12 },
};
/** the same as a list: chance of each rarity without luck, how strongly luck helps it, and how many extras it has */
export const RARITY: [string, number, number, number][] = Object.entries(PLAIN).map(([k, r]) => [k, r.w, r.luck, r.extras]);
/** What a power can ask for besides its own chance. They are answered in powers.ts */
export const CONDITIONS = ['crit', 'heavy', 'light', 'sneak', 'melee', 'gun', 'burning', 'cold', 'poisoned', 'bleeding', 'sick', 'night', 'day', 'wounded', 'whole', 'alone', 'crowded', 'strong', 'running', 'still'];
/** how often a piece can be made better */ export const TOP = 3;
const CURSED = 1.35, round = (v: number) => (Math.abs(v) >= 3 ? Math.round(v) : Math.round(v * 10) / 10), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), two = (R: Rng) => Math.round(R.f() * 100) / 100;
/** a number after a piece was made better. It always grows by something one can see, and drawbacks stay as they are */
const better = (v: number, up = 0) => (!up || v <= 0 ? round(v) : v >= 3 ? Math.max(Math.round(v * (1 + 0.15 * up)), Math.round(v) + up) : round(v * (1 + 0.15 * up) + 0.04 * up));
export const fresh = (): State => ({ v: 1, bag: [], worn: {}, known: [], dry: {}, found: [], shops: {}, opened: {}, next: 1, powers: {}, ground: [] });
export interface RollOpts { base?: string; bases?: string[]; luck?: number; rarity?: string; power?: true | string; /** it counts for the end of a run of bad luck */ find?: boolean }

export class Goods {
  S: State = fresh(); rar: Record<string, Rarity>;
  constructor(public C: Content) { this.rar = C.rarities || PLAIN; }
  /** Takes a save, also one from before something was removed from the content. */
  load(d: any) {
    this.S = { ...fresh(), ...d }; const S = this.S, ok = (q?: Gear) => !!q && !!this.C.gear[q.base] && (!q.unique || !!this.C.uniques?.[q.unique]); S.bag = S.bag.filter(ok); S.ground = S.ground.filter((f) => (f.gear ? ok(f.gear) : f.weapon)); for (const k in S.worn) if (!ok(S.worn[k]) || !this.C.slots[k]) delete S.worn[k];
    for (const k in S.powers) if (!this.C.powers?.[k]) delete S.powers[k]; const last = Object.keys(this.rar)[0];
    for (const q of [...S.bag, ...Object.values(S.worn), ...S.ground.flatMap((f: Fallen) => f.gear || []), ...Object.values(S.shops).flatMap((s) => s.gear || [])]) { q.traits = q.traits.filter((t) => this.C.traits[t.id] || this.C.curses[t.id]); if (q.power && !this.C.powers?.[q.power.id]) delete q.power; if (!this.rar[q.rarity]) q.rarity = q.unique ? this.rank(q.unique) : last; }
  }

  // ---------- gear ----------
  private trait(id: string) { return this.C.traits[id] || this.C.curses[id]; }
  private pick(pool: Record<string, { w: number; slots?: string[] }>, slot: string, not: string[], R: Rng): string | null { const L = Object.keys(pool).filter((k) => !not.includes(k) && (!pool[k].slots || pool[k].slots!.includes(slot))).map((k) => [k, pool[k].w] as [string, number]); return L.length ? R.weighted(L) : null; }
  /** the powers something can have: a slot, or melee or gun */
  powersFor(slot: string): string[] { const P = this.C.powers || {}; return Object.keys(P).filter((k) => !P[k].fits || P[k].fits!.includes(slot)); }
  pickPower(slot: string, R: Rng, want: true | string = true, not?: string): { id: string; r: number } | undefined { const L = this.powersFor(slot).filter((k) => k !== not); if (want !== true && !L.includes(want)) want = true; if (!L.length) return; return { id: want === true ? R.weighted(L.map((k) => [k, this.C.powers![k].w] as [string, number])) : want, r: two(R) }; }
  /** Which rarity comes up. With find, a long time without a good one makes it likelier, and then certain. */
  private rarity(R: Rng, luck: number, find?: boolean): string {
    const M = (find && this.C.mercy) || {}, D = this.S.dry, sure = Object.keys(M).filter((k) => (D['=' + k] || 0) + 1 >= M[k][1]).pop();
    const k = sure || R.weighted(Object.keys(this.rar).filter((k) => this.rar[k].w > 0).map((k) => { const q = this.rar[k], dry = M[k] ? Math.max(0, (D['=' + k] || 0) - M[k][0]) : 0; return [k, q.w * (1 + q.luck * Math.max(0, luck) / 25) * (1 + dry * 0.25)] as [string, number]; }));
    for (const m in M) if (m === k) delete D['=' + m]; else D['=' + m] = (D['=' + m] || 0) + 1; return k;
  }
  /** Makes a piece. luck 0 is ordinary, 100 is very good. */
  roll(R: Rng, o: RollOpts = {}): Gear {
    const G = this.C.gear, base = o.base || R.weighted((o.bases || Object.keys(G)).map((k) => [k, G[k].w] as [string, number])), slot = G[base].slot, rarity = o.rarity || this.rarity(R, o.luck || 0, o.find), q = this.rar[rarity], traits: Gear['traits'] = [];
    for (let i = 0; i < q.extras; i++) { const id = this.pick(this.C.traits, slot, traits.map((t) => t.id), R); if (id) traits.push({ id, r: two(R) }); } if (q.curse) { const id = this.pick(this.C.curses, slot, [], R); if (id) traits.push({ id, r: two(R) }); }
    const out: Gear = { uid: this.S.next++, base, rarity, traits }; if (o.power || (q.power && R.f() < q.power)) { const p = this.pickPower(slot, R, o.power || true); if (p) out.power = p; } return out;
  }
  private rank(id: string) { return this.C.uniques![id].rarity || (this.rar.holo ? 'holo' : 'gold'); }
  unique(id: string, mine = true): Gear { const u = this.C.uniques![id], q: Gear = { uid: mine ? this.S.next++ : 0, base: u.base, rarity: this.rank(id), traits: [], unique: id }; if (u.power) q.power = { id: u.power, r: 1 }; return q; }
  /** one of a kind pieces nobody has found yet: all of them, those of a set, or those of any set */
  unfound(set?: string | true): string[] { const U = this.C.uniques || {}; return Object.keys(U).filter((k) => !this.S.found.includes(k) && (!set || (set === true ? !!U[k].set : U[k].set === set))); }
  /** One of them, and it counts as found. A set the player has begun comes first. */
  wish(R: Rng, set?: string | true): Gear | null { let L = this.unfound(set); if (!L.length) return null; const U = this.C.uniques!, begun = L.filter((k) => U[k].set && this.S.found.some((f) => U[f]?.set === U[k].set)); if (begun.length && R.f() < 0.6) L = begun; const id = R.pick(L); this.S.found.push(id); return this.unique(id); }
  /** the plain name, with its extras in it: "Padded cap of Embers" */
  kind(q: Gear): string { const T = q.traits.map((t) => this.C.traits[t.id]).filter(Boolean), front = T.find((t) => !t.behind), back = T.find((t) => t.behind); const name = this.C.gear[q.base].name; return [front?.name, front ? name[0].toLowerCase() + name.slice(1) : name, back?.name].filter(Boolean).join(' '); }
  /** what it is called: a proper name if it has one */
  name(q: Gear): string { if (q.unique) return this.C.uniques![q.unique].name; return this.title(q.power, q.uid) || this.kind(q); }
  title(p: { id: string } | undefined, uid: number): string { const L = p && this.C.powers?.[p.id]?.names; return L?.length ? L[Math.abs(uid) % L.length] : ''; }
  stats(q: Gear): Record<string, number> {
    const o: Record<string, number> = {}, add = (k: string, v: number) => (o[k] = round((o[k] || 0) + v)), B = this.C.gear[q.base].stats; for (const k in B) add(k, better(B[k], q.up)); if (q.unique) { const u = this.C.uniques![q.unique].stats; for (const k in u) add(k, better(u[k], q.up)); }
    for (const t of q.traits) { const s = this.extra(q, t); for (const k in s) add(k, s[k]); } const p = q.power && this.C.powers?.[q.power.id]?.stats; for (const k in p) add(k, p[k]); return o;
  }
  /** the same numbers, apart: what the thing itself gives, then each extra with how good it turned out, 0 to 1 */
  parts(q: Gear): { stats: Record<string, number>; roll?: number; bad?: boolean }[] { const up = (st: Record<string, number> = {}) => Object.fromEntries(Object.keys(st).map((k) => [k, better(st[k], q.up)])), L: { stats: Record<string, number>; roll?: number; bad?: boolean }[] = [{ stats: up(this.C.gear[q.base].stats) }]; if (q.unique) { const u = up(this.C.uniques![q.unique].stats); for (const k in u) L[0].stats[k] = round((L[0].stats[k] || 0) + u[k]); } const p = q.power && this.C.powers?.[q.power.id]?.stats; if (p) L.push({ stats: p }); for (const t of q.traits) if (this.C.traits[t.id]) L.push({ stats: this.extra(q, t), roll: t.r }); else if (this.C.curses[t.id]) L.push({ stats: this.extra(q, t), bad: true }); return L; }
  /** the numbers of one extra on this piece */
  extra(q: Gear, t: Gear['traits'][number]): Record<string, number> { const T = this.trait(t.id), o: Record<string, number> = {}, good = !!this.C.traits[t.id]; for (const k in T.stats) { const [a, b] = T.stats[k]; o[k] = better((a + (b - a) * t.r) * (good && this.rar[q.rarity]?.curse ? CURSED : 1), good ? q.up : 0); } return o; }
  /** the number of a power, and its sentence */
  powerN(p: { id: string; r: number }, up = 0): number { const [a, b] = this.C.powers![p.id].n; return better(a + (b - a) * p.r, up); }
  powerLine(p: { id: string; r: number }, up = 0): string { return this.C.powers![p.id].line.replace('{n}', String(this.powerN(p, up))); }
  /** What everything worn gives to one stat, sets included. */
  stat(k: string): number { let v = 0; for (const s in this.S.worn) v += this.worth(this.S.worn[s])[k] || 0; for (const b of this.bonuses()) v += b.stats?.[k] || 0; return v; }
  private memo = new WeakMap<Gear, Record<string, number>>(); private worth(q: Gear) { let s = this.memo.get(q); if (!s) this.memo.set(q, (s = this.stats(q))); return s; }
  /** call it after changing a piece by hand */ touch(q: Gear) { this.memo.delete(q); this.sets_ = null; }

  // ---------- sets and powers ----------
  setOf(q?: Gear): string | undefined { return q?.unique ? this.C.uniques?.[q.unique]?.set : undefined; }
  /** how many pieces of a set are worn */
  worn(set: string): number { let n = 0; for (const s in this.S.worn) if (this.setOf(this.S.worn[s]) === set) n++; return n; }
  private sets_: { key: string; list: { stats?: Record<string, number>; power?: string }[] } | null = null;
  private bonuses() { if (!this.C.sets) return []; let key = ''; for (const s in this.S.worn) if (this.S.worn[s].unique) key += this.S.worn[s].uid + ','; if (this.sets_?.key !== key) { const n: Record<string, number> = {}; for (const s in this.S.worn) { const k = this.setOf(this.S.worn[s]); if (k) n[k] = (n[k] || 0) + 1; } this.sets_ = { key, list: Object.keys(n).flatMap((k) => (this.C.sets![k]?.bonus || []).filter((b) => n[k] >= b.n)) }; } return this.sets_.list; }
  /** every power at work, with its number */
  powers(): { id: string; n: number; P: Power }[] { const P = this.C.powers || {}, L: { id: string; n: number; P: Power }[] = []; for (const s in this.S.worn) { const q = this.S.worn[s]; if (q.power && P[q.power.id]) L.push({ id: q.power.id, n: this.powerN(q.power, q.up), P: P[q.power.id] }); } for (const b of this.bonuses()) if (b.power && P[b.power]) L.push({ id: b.power, n: this.powerN({ id: b.power, r: 1 }), P: P[b.power] }); return L; }

  get room() { return this.C.room ?? 16; }
  /** false when the bag is full */
  take(q: Gear): boolean { if (this.S.bag.length >= this.room) return false; this.S.bag.push(q); return true; }
  wear(q: Gear) { const s = this.C.gear[q.base].slot, i = this.S.bag.indexOf(q), old = this.S.worn[s]; if (i < 0) return; this.S.bag.splice(i, 1); if (old) this.S.bag.splice(i, 0, old); this.S.worn[s] = q; delete q.fresh; }
  /** false when there is no room to put it */
  strip(slot: string): boolean { const q = this.S.worn[slot]; if (!q || !this.take(q)) return false; delete this.S.worn[slot]; return true; }
  drop(q: Gear) { this.S.bag = this.S.bag.filter((o) => o !== q); for (const s in this.S.worn) if (this.S.worn[s] === q) delete this.S.worn[s]; }
  /** How much better or worse than what is worn now, stat by stat. */
  compare(q: Gear): Record<string, number> { const o = { ...this.stats(q) }, w = this.S.worn[this.C.gear[q.base].slot]; if (w && w !== q) { const b = this.stats(w); for (const k in b) o[k] = round((o[k] || 0) - b[k]); } return o; }
  gearValue(q: Gear): number { return Math.round((q.unique ? 40 : 4) + (this.rar[q.rarity]?.value || 0) * (0.8 + 0.4 * (q.traits.reduce((s, t) => s + t.r, 0) / Math.max(1, q.traits.length))) + this.upCosts().slice(0, q.up || 0).reduce((s, n) => s + n * 0.5, 0)); }

  // ---------- working on a piece ----------
  /** Taking a piece apart gives money back. What it could do by itself is learned, and can be put on another piece. */
  salvage(q: Gear): number { this.drop(q); if (q.power) this.learn(q.power); return Math.max(1, Math.round(this.gearValue(q) * 0.3)); }
  /** true when it is new, or better than before */
  learn(p: { id: string; r: number }): boolean { const was = this.S.powers[p.id]; if (was !== undefined && was >= p.r) return false; this.S.powers[p.id] = p.r; return true; }
  rerollCost(q: Gear): number { return 3 * 2 ** Math.min(4, q.rerolls || 0); }
  /** Swaps one extra for another one, by chance. */
  reroll(q: Gear, i: number, R: Rng) { const [t] = this.offers(q, i, R, 1); if (t) this.swap(q, i, t); }
  /** What could take the place of an extra. Asking counts as a reroll, keeping the old one is always possible. */
  offers(q: Gear, i: number, R: Rng, n = 2): Gear['traits'] { if (!this.C.traits[q.traits[i]?.id]) return []; const out: Gear['traits'] = [], had = q.traits.map((t) => t.id); while (out.length < n) { const id = this.pick(this.C.traits, this.C.gear[q.base].slot, [...had, ...out.map((t) => t.id)], R); if (!id) break; out.push({ id, r: two(R) }); } if (out.length) q.rerolls = (q.rerolls || 0) + 1; return out; }
  swap(q: Gear, i: number, t: Gear['traits'][number]) { q.traits[i] = t; this.touch(q); }
  private upCosts() { return this.C.upgrade || [6, 12, 24]; }
  /** what the next step costs, 0 when there is none */
  upCost(q: Gear): number { return this.upCosts()[q.up || 0] || 0; }
  /** Makes a piece better: every number grows, and the weakest extra becomes as good as it can be. So three steps always end in a very good piece, without luck. */
  improve(q: Gear): boolean { if (!this.upCost(q)) return false; q.up = (q.up || 0) + 1; const t = q.traits.filter((o) => this.C.traits[o.id]).sort((a, b) => a.r - b.r)[0]; if (t) t.r = 1; this.touch(q); return true; }
  get imprintCost() { return this.C.imprint ?? 20; }
  /** the known powers that fit a piece */
  canHold(q: Gear): string[] { return q.unique ? [] : this.powersFor(this.C.gear[q.base].slot).filter((k) => this.S.powers[k] !== undefined && !(q.power?.id === k && q.power.r >= this.S.powers[k])); }
  /** Puts a known power on a piece. The one it had is learned, not lost. */
  imprint(q: Gear, id: string): boolean { if (!this.canHold(q).includes(id)) return false; if (q.power) this.learn(q.power); q.power = { id, r: this.S.powers[id] }; this.touch(q); return true; }
  /** Why these three cannot be combined, or '' */
  whyNot(L: Gear[]): string { const q = L[0], next = q && this.rar[q.rarity]?.next; if (L.length !== 3 || new Set(L).size !== 3) return 'It takes three pieces'; if (L.some((o) => o.unique)) return 'There is only one of these'; if (L.some((o) => o.rarity !== q.rarity)) return 'All three have to be equally rare'; if (!next) return 'Nothing is rarer than this'; if (next === '!' && !this.unfound().length) return 'You have found everything there is'; return ''; }
  /** Three pieces become one that is rarer, of the kind of the first, and it keeps their best extra. */
  combine(L: Gear[], R: Rng): Gear | null {
    if (this.whyNot(L)) return null; const next = this.rar[L[0].rarity].next!; for (const q of L) { this.drop(q); if (q.power) this.learn(q.power); } if (next === '!') return this.wish(R);
    const base = L[0].base, slot = this.C.gear[base].slot, q = this.roll(R, { base, rarity: next }), best = L.flatMap((o) => o.traits).filter((t) => this.C.traits[t.id] && (!this.C.traits[t.id].slots || this.C.traits[t.id].slots!.includes(slot))).sort((a, b) => b.r - a.r)[0];
    if (best && q.traits.length) { const same = q.traits.findIndex((t) => t.id === best.id); q.traits[same < 0 ? 0 : same] = { ...best }; } return q;
  }

  // ---------- tables ----------
  /** Opens a table. test answers the conditions of rows. */
  open(id: string, R: Rng, luck = 0, test: (name: string) => boolean = () => true, depth = 0): Got[] {
    const T = this.C.tables[id]; luck += T?.luck || 0; if (!T || depth > 6) throw new Error('loot table ' + id + (T ? ' leads into itself' : ' does not exist')); const out: Got[] = [], S = this.S;
    const give = (r: Row) => {
      const n = r.n ? R.i(r.n[0], r.n[1]) : 1; if (r.item) out.push({ item: r.item, n }); else if (r.gear) out.push({ gear: this.roll(R, { base: r.gear === true ? undefined : r.gear, luck, rarity: r.rarity, power: r.power, find: !r.rarity }) }); else if (r.weapon) out.push({ weapon: r.weapon, luck, rarity: r.rarity, power: r.power }); else if (r.card) out.push({ card: true });
      else if (r.unique === true || r.set) { const q = this.wish(R, r.set); if (q) out.push({ gear: q }); } else if (r.unique) { S.found.push(r.unique); out.push({ gear: this.unique(r.unique) }); } else if (r.recipe) { const k = r.recipe === true ? R.pick(this.unknown()) : r.recipe; S.known.push(k); out.push({ recipe: k }); } else if (r.table) for (let i = 0; i < n; i++) out.push(...this.open(r.table, R, luck, test, depth + 1));
    };
    const can = (r: Row) => (!r.if || test(r.if)) && (!r.unique || (r.unique === true ? this.unfound().length > 0 : !S.found.includes(r.unique))) && (!r.set || this.unfound(r.set).length > 0) && (!r.recipe || (r.recipe === true ? this.unknown().length > 0 : !S.known.includes(r.recipe))); for (const r of T.always || []) if (can(r)) give(r);
    const nothing = (T.nothing || 0) * Math.max(0, 1 - (S.dry[id] || 0) * (T.mercy || 0)); for (let i = R.i(T.rolls[0], T.rolls[1]); i > 0; i--) { const L: [Row | null, number][] = T.rows.filter(can).map((r) => [r, r.w * (1 + (r.luck || 0) * Math.max(0, luck) / 100)]); if (nothing) L.push([null, nothing]); if (!L.length) break; const r = R.weighted(L); if (r) give(r); }
    if (T.mercy) { if (out.length) delete S.dry[id]; else S.dry[id] = (S.dry[id] || 0) + 1; } return out;
  }

  // ---------- making things ----------
  unknown() { return this.C.recipes.filter((r) => r.secret && !this.S.known.includes(r.id)).map((r) => r.id); }
  recipes(at?: string): Recipe[] { return this.C.recipes.filter((r) => (!r.at || r.at === at) && (!r.secret || this.S.known.includes(r.id))); }
  /** what is still missing, as item to number */
  missing(r: Recipe, has: (k: string) => number): Record<string, number> { const o: Record<string, number> = {}; for (const k in r.needs) if (has(k) < r.needs[k]) o[k] = r.needs[k] - has(k); for (const k of r.tools || []) if (has(k) < 1) o[k] = 1; return o; }
  /** how many could be made now */
  times(r: Recipe, has: (k: string) => number): number { if (Object.keys(this.missing(r, has)).length) return 0; return Math.min(...Object.keys(r.needs).map((k) => Math.floor(has(k) / r.needs[k])), r.makes.gear ? this.room - this.S.bag.length : 999); }

  // ---------- trading ----------
  shop(id: string, day: number, R: Rng): ShopState {
    const d = this.C.shops.find((s) => s.id === id); if (!d) throw new Error('no shop ' + id); let s = this.S.shops[id]; const every = d.every || 1;
    const wares = () => (d.gear ? Array.from({ length: d.gear.n }, () => this.roll(R, { bases: d.gear!.bases, luck: d.gear!.luck })) : []); if (!s) s = this.S.shops[id] = { stock: { ...d.sells }, gear: wares(), cash: d.cash, day, glut: {} };
    const n = Math.floor((day - s.day) / every); if (n > 0) { s.day += n * every; s.cash = Math.max(d.cash, Math.round(s.cash - (s.cash - d.cash) * 0.5)); for (const k in { ...s.stock, ...d.sells }) { const want = d.sells[k] || 0, have = s.stock[k] || 0; s.stock[k] = have < want ? Math.min(want, have + Math.ceil(want * 0.5 * n)) : Math.max(want, have - Math.ceil((have - want) * 0.5 * n)); if (!s.stock[k] && !want) delete s.stock[k]; } for (const k in s.glut) if ((s.glut[k] = Math.floor(s.glut[k] * 0.5 ** n)) < 1) delete s.glut[k]; s.gear = wares(); } return s;
  }
  isOpen(d: Shop, hour: number) { if (!d.hours) return true; const [a, b] = d.hours; return a <= b ? hour >= a && hour < b : hour >= a || hour < b; }
  /** how many change hands at once */ lot(k: string) { return this.C.lot?.[k] || 1; } private base(d: Shop, k: string) { return (this.C.value[k] || 0) * this.lot(k) * (d.local?.[k] ?? 1); }
  /** What the player pays for one bundle. favor runs from -100 to 100. Never less than the thing is worth here, so nobody can trade in circles. */
  buyPrice(d: Shop, k: string, favor = 0): number { const s = this.S.shops[d.id], want = d.sells[k] || 1, scarce = 1 + 0.4 * clamp(1 - (s?.stock[k] || 0) / want, 0, 1); return Math.max(1, Math.ceil(this.base(d, k) * Math.max(1, (1.3 - clamp(favor, -100, 100) * 0.0025) * scarce))); }
  /** What the player gets for one bundle. Falls while they keep bringing the same thing. */
  sellPrice(d: Shop, k: string, favor = 0): number { const s = this.S.shops[d.id]; return Math.floor(this.base(d, k) * Math.min(0.85, (0.6 + clamp(favor, -100, 100) * 0.002) / (1 + (s?.glut[k] || 0) * 0.06))); }
  /** The same for gear and other single pieces with a value. */
  pieceBuy(v: number, favor = 0) { return Math.max(1, Math.ceil(v * (1.3 - clamp(favor, -100, 100) * 0.0025))); } pieceSell(v: number, favor = 0) { return Math.max(1, Math.floor(v * Math.min(0.85, 0.5 + clamp(favor, -100, 100) * 0.002))); }
  buysItem(d: Shop, k: string) { return k !== this.C.money && this.C.value[k] > 0 && (d.buys === true || !!d.sells[k] || !!d.buys?.includes(k)); }
}

/** Reads the content and lists what is wrong with it. An empty list is good. */
export function checkGoods(C: Content, names: { items: Record<string, unknown>; stat(k: string): boolean; weapon(k: string): boolean; container?(k: string): boolean }): string[] {
  const bad: string[] = [], no = (ok: any, m: string) => { if (!ok) bad.push(m); }, item = (k: string, at: string) => no(names.items[k], `${at}: no item ${k}`), G = new Goods(C); item(C.money, 'money'); no(C.value[C.money] === 1, 'value: one ' + C.money + ' must be worth 1');
  for (const k in C.value) item(k, 'value'); const slots = new Set<string>(); for (const k in C.gear) { const q = C.gear[k]; slots.add(q.slot); no(C.slots[q.slot], `gear ${k}: no slot ${q.slot}`); no(Object.keys(q.stats).length, `gear ${k} does nothing`); for (const s in q.stats) no(names.stat(s), `gear ${k}: no stat ${s}`); } for (const s in C.slots) no(slots.has(s), `slot ${s}: nothing fits it`);
  for (const [w, T] of [['trait', C.traits], ['curse', C.curses]] as const) for (const k in T) { for (const s in T[k].stats) no(names.stat(s), `${w} ${k}: no stat ${s}`); for (const s of T[k].slots || []) no(C.slots[s], `${w} ${k}: no slot ${s}`); } for (const s in C.slots) no(Object.values(C.traits).filter((t) => !t.slots || t.slots.includes(s)).length >= 4, `slot ${s}: fewer than four extras fit it`);
  for (const k in C.uniques) { const u = C.uniques[k]; no(C.gear[u.base], `unique ${k}: no gear ${u.base}`); for (const s in u.stats) no(names.stat(s), `unique ${k}: no stat ${s}`); }
  // powers, sets and rarities
  for (const k in G.rar) { const r = G.rar[k]; no(!r.next || r.next === '!' || (G.rar[r.next] && r.next !== k), `rarity ${k}: no rarity ${r.next}`); no(r.extras <= 3, `rarity ${k}: at most three extras fit on a card`); } no(Object.values(G.rar).some((r) => r.w > 0), 'rarities: none can come up'); for (const k in C.mercy) { no(G.rar[k], `mercy: no rarity ${k}`); no(C.mercy[k][0] < C.mercy[k][1], `mercy ${k}: it has to get likelier before it is certain`); }
  for (const k in C.powers) { const p = C.powers[k], at = 'power ' + k; no(p.line.includes('{n}') || p.n[0] === p.n[1], `${at}: the line does not say {n}`); for (const s in p.stats) no(names.stat(s), `${at}: no stat ${s}`); for (const f of p.fits || []) no(C.slots[f] || f === 'melee' || f === 'gun', `${at}: no slot ${f}`); no(p.do.length || p.stats, `${at} does nothing`); no(p.when !== 'time' || p.rest, `${at}: 'time' needs rest, the seconds between`); for (const c of [p.if || []].flat()) no(CONDITIONS.includes(c) || C.when?.[c], `${at}: no condition ${c}`); for (const a of p.do) { if (a.do === 'drop') { no(C.tables[a.table!], `${at}: no table ${a.table}`); } if (a.do === 'call') no(C.acts?.[a.call!], `${at}: no function ${a.call} in acts`); if (a.do === 'status') no(a.status, `${at}: which status?`); for (const s in a.stats) no(names.stat(s), `${at}: no stat ${s}`); } }
  for (const k in C.sets) { const S = C.sets[k], n = Object.values(C.uniques || {}).filter((u) => u.set === k), room = new Set(n.map((u) => C.gear[u.base]?.slot)).size; no(room >= 2, `set ${k}: fewer than two pieces can be worn together`); for (const b of S.bonus) { no(b.n <= room, `set ${k}: a bonus for ${b.n}, but only ${room} can be worn`); for (const s in b.stats) no(names.stat(s), `set ${k}: no stat ${s}`); no(!b.power || C.powers?.[b.power], `set ${k}: no power ${b.power}`); } } for (const k in C.uniques) { const u = C.uniques[k]; no(!u.set || C.sets?.[u.set], `unique ${k}: no set ${u.set}`); no(!u.power || C.powers?.[u.power], `unique ${k}: no power ${u.power}`); }
  const used = new Set<string>([...Object.values(C.containers || {}), ...Object.values(C.drops || {}), ...Object.values(C.places || {}).flatMap((p) => p.table || []), ...(C.chests || []).map((c) => c.table), ...Object.values(C.powers || {}).flatMap((p) => p.do.flatMap((a) => a.table || []))]), rows = Object.entries(C.tables).flatMap(([t, T]) => [...T.rows, ...(T.always || [])].map((r) => [t, r] as [string, Row])), byId = new Map(C.recipes.map((r) => [r.id, r]));
  for (const [t, r] of rows) { const at = 'table ' + t; if (r.item) item(r.item, at); if (typeof r.gear === 'string') no(C.gear[r.gear], `${at}: no gear ${r.gear}`); if (typeof r.weapon === 'string') no(names.weapon(r.weapon), `${at}: no weapon ${r.weapon}`); if (typeof r.recipe === 'string') no(byId.get(r.recipe)?.secret, `${at}: ${r.recipe} is no secret recipe`); if (typeof r.unique === 'string') no(C.uniques?.[r.unique], `${at}: no unique ${r.unique}`); if (typeof r.set === 'string') no(C.sets?.[r.set], `${at}: no set ${r.set}`); if (typeof r.power === 'string') no(C.powers?.[r.power], `${at}: no power ${r.power}`); if (r.rarity) no(G.rar[r.rarity], `${at}: no rarity ${r.rarity}`); if (r.table) { no(C.tables[r.table], `${at}: no table ${r.table}`); used.add(r.table); } if (r.if) no(C.when?.[r.if], `${at}: no condition ${r.if}`); no(r.item || r.gear || r.weapon || r.card || r.recipe || r.unique || r.set || r.table, `${at}: a row that gives nothing`); }
  for (const t in C.tables) { no(used.has(t), `table ${t}: nothing opens it`); const walk = (k: string, seen: string[]): boolean => !seen.includes(k) && [...(C.tables[k]?.rows || []), ...(C.tables[k]?.always || [])].every((r) => !r.table || walk(r.table, [...seen, k])); no(walk(t, []), `table ${t} leads into itself`); } for (const t of used) no(C.tables[t], `no table ${t}`); for (const k in C.containers) no(!names.container || names.container(k), `containers: the engine has no container ${k}`);
  for (const k in C.uniques) no(rows.some(([, r]) => r.unique === k || r.unique === true || (r.set && (r.set === true ? C.uniques![k].set : r.set === C.uniques![k].set))) || Object.values(G.rar).some((r) => r.next === '!'), `unique ${k} cannot be found`); const any = rows.some(([, r]) => r.recipe === true); for (const r of C.recipes) { const at = 'recipe ' + r.id; for (const k in r.needs) item(k, at); for (const k of r.tools || []) item(k, at); if (r.makes.item) item(r.makes.item, at); else if (typeof r.makes.gear === 'string') no(C.gear[r.makes.gear], `${at}: no gear ${r.makes.gear}`); else no(r.makes.gear, `${at} makes nothing`); if (r.secret) no(any || rows.some(([, q]) => q.recipe === r.id), `${at} cannot be learned`); no(!r.makes.item || !r.needs[r.makes.item], `${at} needs what it makes`); }
  // making something from bought things and selling it must not be a money machine
  for (const d of C.shops) { for (const k in d.sells) { item(k, 'shop ' + d.id); no(C.value[k] > 0, `shop ${d.id}: ${k} has no value`); } for (const k of d.buys === true ? [] : d.buys || []) no(C.value[k] > 0, `shop ${d.id}: ${k} has no value`); for (const k of Object.keys(names.items)) if (G.buysItem(d, k)) no(G.sellPrice(d, k) >= 1, `shop ${d.id}: ${k} is worth nothing there, trade it in bigger lots`); no(d.who || d.at, `shop ${d.id}: nobody and nowhere to trade`); for (const k of d.gear?.bases || []) no(C.gear[k], `shop ${d.id}: no gear ${k}`); }
  for (const r of C.recipes) if (r.makes.item) { const cost = Object.entries(r.needs).reduce((s, [k, n]) => s + n * (k === C.money ? 1 : Math.min(1e9, ...C.shops.filter((d) => d.sells[k]).map((d) => G.buyPrice(d, k, 100) / G.lot(k)))), 0), gain = Math.max(0, ...C.shops.filter((d) => G.buysItem(d, r.makes.item!)).map((d) => G.sellPrice(d, r.makes.item!, 100) / G.lot(r.makes.item!))) * (r.makes.n || 1); no(gain <= cost, `recipe ${r.id}: buying what it needs costs ${cost}, selling it brings ${gain}`); }
  if (bad.length) return bad; // the rest rolls real pieces, which needs sound content
  for (const r of C.recipes) if (r.makes.gear && C.shops.some((d) => d.gear || d.buys)) { const R = new Rng(0.37); let sum = 0; for (let i = 0; i < 400; i++) sum += G.pieceSell(G.gearValue(G.roll(R, { base: r.makes.gear === true ? undefined : r.makes.gear, luck: r.makes.luck })), 100) / 400; const cost = Object.entries(r.needs).reduce((s, [k, n]) => s + n * Math.min(1e9, k === C.money ? 1 : 1e9, ...C.shops.filter((d) => d.sells[k]).map((d) => G.buyPrice(d, k, 100) / G.lot(k))), 0); no(sum <= cost, `recipe ${r.id}: buying what it needs costs ${cost}, selling the piece brings ${sum.toFixed(1)} on average`); } return bad;
}
