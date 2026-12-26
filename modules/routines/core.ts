// Who lives where and what they do all day. Everything is worked out from the map, so nothing is stored but what changed: the dead, and people with a new post.
import type { Building, Look } from '../../src/api';
import { hash } from '../../src/util';
import { P2, Room, Ways, length } from './ways';
export type Act = 'sleep' | 'home' | 'work' | 'eat' | 'shop' | 'drink' | 'stroll' | 'hang' | 'sit' | 'post' | 'hide';
export interface Job { /** what they are called */ trade: string; from: number; to: number; /** how many people */ n: number; /** furniture they work at, by prop name */ at?: string[] }
/** what a building is for */
export interface Use { /** households */ homes?: number; jobs?: Job[]; /** a place others go to, while someone could be there */ visit?: { act: 'eat' | 'shop' | 'drink'; from: number; to: number } }
/** a place to be at certain hours, handed out by the game or by another module */
export interface Post { x: number; y: number; lv?: number; a?: number; from?: number; to?: number }
export interface Person { pid: string; n: number; name: string; age: number; home: Building; job: (Job & { b: Building; slot: number }) | null; look: Look; /** people who share a home or meet up often have the same number */ house: number; circle: number; brave: number; lively: number; night: boolean }
export interface Goal { x: number; y: number; a?: number; lv?: number; /** the building they are in, 0 outside */ b: number; key: string; /** the bed or seat they get on when they are there */ on?: { x: number; y: number; a: number; z: number; lie: boolean } }
export interface Seg { /** hours, 4 to 28 */ t: number; act: Act; g: Goal }
export interface Town {
  use(b: Building): Use | null; names: { given: string[]; family: string[] }; look(r: (n: number) => number, p: { age: number; trade: string }): Look;
  /** props that make a bed or a chair */ beds?: string[]; seats?: string[];
}
export interface State { v: 1; dead: Record<string, number>; posts: Record<string, Post>; met: string[]; /** places people keep away from, by 16 m square, until this hour since the start */ fear: Record<string, number> }
export const fresh = (): State => ({ v: 1, dead: {}, posts: {}, met: [], fear: {} });
const BLOCK = 4, C = 64, SQ = 16; interface Block { people: Person[]; shops: { b: Building; v: NonNullable<Use['visit']> }[] }
export const span = (h: number, from: number, to: number) => (from <= to ? h >= from && h < to : h >= from || h < to);
const inDay = (h: number) => (h < 4 ? h + 24 : h);

export class Census {
  S: State = fresh(); ways: Ways; private blocks = new Map<string, Block>(); private byPid = new Map<string, Person>(); private plans = new Map<string, Seg[]>();
  constructor(ways: Ways, private town: Town) { this.ways = ways; }
  private r(n: number, salt: number) { return hash(n, salt, 7177); }
  /** People find work and friends inside a block of 4 by 4 cells, 256 m. */
  block(bi: number, bj: number): Block {
    const id = bi + ',' + bj; let k = this.blocks.get(id); if (k) return k; const homes: { b: Building; n: number }[] = [], posts: NonNullable<Person['job']>[] = [], shops: Block['shops'] = [], seen = new Set<number>();
    for (let cj = bj * BLOCK; cj < bj * BLOCK + BLOCK; cj++) for (let ci = bi * BLOCK; ci < bi * BLOCK + BLOCK; ci++) for (const b of this.ways.grid(ci, cj)?.cell.buildings || []) {
      if (Math.floor(b.x / C) !== ci || Math.floor(b.y / C) !== cj || seen.has(b.id)) continue; seen.add(b.id); const u = this.town.use(b); if (!u || !this.ways.room(b)) continue;
      if (u.homes) homes.push({ b, n: u.homes }); let slot = 0; for (const j of u.jobs || []) for (let i = 0; i < j.n; i++) posts.push({ ...j, b, slot: slot++ }); if (u.visit) shops.push({ b, v: u.visit });
    }
    const people: Person[] = []; for (const { b, n } of homes) for (let u = 0; u < n; u++) { const house = b.id * 8 + u, size = 1 + Math.floor(this.r(house, 1) * 2.6); for (let i = 0; i < size; i++) people.push(this.make(b, house, i)); }
    // the same draw for everybody: people in one order, posts in another, and each takes the next
    const workers = people.filter((p) => p.age < 66 && this.r(p.n, 2) < .85).sort((a, b) => this.r(a.n, 3) - this.r(b.n, 3)); posts.sort((a, b) => (a.slot % 3) - (b.slot % 3) || this.r(a.b.id * 64 + a.slot, 4) - this.r(b.b.id * 64 + b.slot, 4)); workers.forEach((p, i) => { p.job = posts[i] || null; p.look = this.face(p); });
    for (const p of people) this.byPid.set(p.pid, p); k = { people, shops }; this.blocks.set(id, k); if (this.blocks.size > 12) { const [old, v] = this.blocks.entries().next().value!; this.blocks.delete(old); for (const p of v.people) this.byPid.delete(p.pid); } return k;
  }
  private face(p: Person) { return this.town.look((n) => this.r(p.n, 40 + n), { age: p.age, trade: p.job?.trade || '' }); }
  private make(b: Building, house: number, i: number): Person {
    const n = house * 4 + i, { given, family } = this.town.names, elder = this.r(house, 5) < .18, age = elder ? 66 + Math.floor(this.r(n, 6) * 18) : 19 + Math.floor(this.r(n, 6) * 44);
    const p: Person = { pid: 'r.' + b.id + '.' + (house % 8) + '.' + i, n, name: given[Math.floor(this.r(n, 7) * given.length)] + ' ' + family[Math.floor(this.r(house, 8) * family.length)], age, home: b, job: null, look: null as any, house, circle: Math.floor(this.r(house, 9) * 9), brave: this.r(n, 10), lively: this.r(n, 11), night: this.r(n, 12) < .25 }; p.look = this.face(p); return p;
  }
  /** everybody who lives in the blocks around a point */
  near(x: number, y: number, r: number): Person[] { const B = BLOCK * C, o: Person[] = []; for (let j = Math.floor((y - r) / B); j <= (y + r) / B; j++) for (let i = Math.floor((x - r) / B); i <= (x + r) / B; i++) for (const p of this.block(i, j).people) if (this.S.dead[p.pid] === undefined) o.push(p); return o; }
  /** Somebody by id, anywhere on the map, dead or alive. */
  find(pid: string): Person | null { const p = this.byPid.get(pid); if (p) return p; const m = /^r\.(\d+)\./.exec(pid); if (!m) return null; for (const k of this.blocks.values()) for (const q of k.people) if (q.pid === pid) return q; return null; }
  knock(pid: string, day: number) { this.S.dead[pid] = day; delete this.S.posts[pid]; }
  /** plans are worked out again, after a different save was loaded */ forget() { this.plans.clear(); }
  /** Gives somebody a post of their own in place of their job, or takes it away again. */
  enlist(pid: string, post: Post | null) { if (post) this.S.posts[pid] = post; else delete this.S.posts[pid]; for (const k of [...this.plans.keys()]) if (k.startsWith(pid + '@')) this.plans.delete(k); }
  // ---------- places ----------
  /** a bed or a seat to get on. Wide ones take two, side by side */
  private spots(l: { k: string; x: number; y: number; px: number; py: number; pa: number }[], lie: boolean) {
    const o: { x: number; y: number; on: NonNullable<Goal['on']> }[] = []; for (const w of [-1, 1]) for (const q of l) { const wide = q.k === 'dbed' || q.k === 'sofa' || q.k === 'bench'; if (w > 0 && !wide) continue; const d = wide ? .42 * w : 0, f = lie ? .8 : .05, c = Math.cos(q.pa), n = Math.sin(q.pa); o.push({ x: q.x, y: q.y, on: { x: q.px + c * f - n * d, y: q.py + n * f + c * d, a: q.pa, z: lie ? .42 : 0, lie } }); } return o;
  }
  /** A place inside a building. nth: the how manieth person with this need, so that two do not want the same piece of furniture */
  private inside(p: Person, b: Building, what: Act, salt: number, props?: string[], nth = p.n + salt): Goal {
    const r = this.ways.room(b)!, by = props ? r.by.filter((q) => props.includes(q.k)) : [], lie = what === 'sleep', key = b.id + ':' + what;
    if (by.length && what !== 'work') { const l = this.spots(by, lie), i = what === 'sleep' || what === 'home' ? nth : nth % (l.length * 2); if (i < l.length) return { x: l[i].x, y: l[i].y, a: l[i].on.a, b: b.id, key: key + '#' + i, on: l[i].on }; }
    const q = by.length ? by[nth % by.length] : r.floor[(Math.floor(this.r(b.id, 62) * r.floor.length) + nth * 5) % r.floor.length], a = by.length ? by[nth % by.length].a : this.r(p.n, salt + 63) * 6.283; return { x: q.x, y: q.y, a, b: b.id, key: key + Math.round(q.x) + ',' + Math.round(q.y) };
  }
  /** Somewhere to stand in the street. People of one circle who go out at the same hour stand together. */
  private outside(p: Person, salt: number, circle: boolean): Goal | null {
    const s = circle ? p.circle * 131 + salt : p.n * 7 + salt, a = this.r(s, 70) * 6.283, d = (circle ? 20 : 30) + this.r(s, 71) * 80, hx = circle ? Math.floor(p.home.x / 128) * 128 + 64 : p.home.x, hy = circle ? Math.floor(p.home.y / 128) * 128 + 64 : p.home.y; const G = this.ways.grid(Math.floor((hx + Math.cos(a) * d) / C), Math.floor((hy + Math.sin(a) * d) / C)); if (!G?.paved.length) return null;
    const q = G.paved[Math.floor(this.r(s, 72) * G.paved.length)], w = this.r(p.n, 73) * 6.283, x = q.x + (circle ? Math.cos(w) * .8 : 0), y = q.y + (circle ? Math.sin(w) * .8 : 0); if (!this.ways.cost(x, y)) return null; return { x, y, a: circle ? w + Math.PI : this.r(s, 74) * 6.283, b: 0, key: 'o' + Math.round(x * 2) + ',' + Math.round(y * 2) };
  }
  // ---------- the day ----------
  /** One day of one person, from 4 in the morning to 4 in the next. */
  plan(p: Person, day: number): Seg[] {
    const id = p.pid + '@' + day, had = this.plans.get(id); if (had) return had; const h = (n: number) => hash(p.n, day * 64 + n, 991), out: Seg[] = [], beds = this.town.beds || ['bed', 'dbed'], chairs = this.town.seats || ['sofa', 'armchair', 'chair', 'stool'], nth = (p.house % 8) * 3 + (p.n & 3);
    const home = this.inside(p, p.home, 'home', 1, chairs, nth), sleep = this.inside(p, p.home, 'sleep', 2, beds, nth), add = (t: number, act: Act, g: Goal | null) => { if (g) out.push({ t, act, g }); }, shops = this.block(Math.floor(p.home.x / C / BLOCK), Math.floor(p.home.y / C / BLOCK)).shops;
    /** an hour or two out of the house. Gives back when it ends */
    const go = (t: number, n: number, last: number) => { if (t >= last) return t; const r = h(n), hr = t % 24, open = shops.filter((s) => span(hr, s.v.from, s.v.to) && span((hr + .8) % 24, s.v.from, s.v.to)); let len = .8 + h(n + 1) * 1.2;
      if (r < .4 && open.length) { const s = open[Math.floor(h(n + 2) * open.length)]; add(t, s.v.act, this.inside(p, s.b, s.v.act, 5 + n, s.v.act === 'shop' ? undefined : chairs)); if (s.v.act === 'shop') len = .5 + h(n + 1) * .5; }
      else if (r < .62) add(t, 'hang', this.outside(p, day * 7 + Math.floor(t / 2), true)); else if (r < .74) { const G = this.ways.grid(Math.floor(p.home.x / C), Math.floor(p.home.y / C)), s = G?.seats; if (s?.length) { const l = this.spots(s.map((q) => ({ k: 'bench', ...q })), false), q = l[Math.floor(h(n + 3) * l.length)]; add(t, 'sit', { x: q.x, y: q.y, a: q.on.a, on: q.on, b: 0, key: 'o' + q.on.x + ',' + q.on.y }); } else add(t, 'stroll', this.outside(p, day * 9 + n, false)); }
      else for (let i = 0; i < 3; i++) add(t + i * len / 3, 'stroll', this.outside(p, day * 9 + n * 5 + i, false)); return t + len; };
    const late = p.night ? 2 : 0, wake = 5.6 + this.r(p.n, 20) * 2.4 + late, bed = Math.min(27.6, 22 + this.r(p.n, 21) * 2 + late), off = (day + Math.floor(this.r(p.n, 22) * 7)) % 7 < 2, post = this.S.posts[p.pid], J = p.job; add(4, 'sleep', sleep);
    const w = post ? { from: post.from ?? 9, to: post.to ?? 18 } : J && !off ? { from: J.from, to: J.to } : null;
    if (w) {
      const g: Goal = post ? { x: post.x, y: post.y, a: post.a, lv: post.lv, b: 0, key: 'p' + post.x + ',' + post.y + ',' + (post.lv || 0) } : this.inside(p, J!.b, 'work', 3 + J!.slot, J!.at, J!.slot), a = inDay(w.from), b = a + ((w.to - w.from + 24) % 24 || 24), way = Math.min(2.2, .2 + walk(p.home, g)), act: Act = post ? 'post' : 'work';
      if (b <= 28) { if (a - way > wake) add(wake, 'home', home); let t = a - way; if (t - wake > 5) go(wake + 1.5 + h(3) * 2, 4, t - 2.5); if (t - wake > 5) add(t - 2, 'home', home); add(Math.max(4.05, t), act, g); t = b + h(5) * .2; if (h(6) < .15 + p.lively * .3) t = go(t, 8, bed - 1); if (t < bed) add(t, 'home', home); if (h(12) < .2 + p.lively * .65) { t = go(Math.max(t + 1, 18.6 + h(13) * 1.6), 14, bed - 1); if (t < bed) add(t, 'home', home); } add(Math.max(t + .3, Math.min(27.8, bed)), 'sleep', sleep); }
      else { const end = b - 24; out[0] = { t: 4, act, g }; add(end, 'sleep', sleep); const up = Math.max(end + 6.5, 13); add(up, 'home', home); if (a - way - up > 3) add(go(up + 1, 4, a - way - 1), 'home', home); add(a - way, act, g); } // nights
    } else { let t = wake; add(t, 'home', home); t += 1 + h(7); for (let n = 20; t < bed - 1 && n < 59; n += 5) if (h(n) < .25 + p.lively * .5 * (p.age > 65 && t > 19 ? .3 : 1)) { t = go(t, n + 1, bed - 1); if (h(n + 3) < .6) { add(t, 'home', home); t += .7 + h(n + 2); } } else { add(t, 'home', home); t += 1.2; } if (t < bed) add(t, 'home', home); add(Math.max(t + .2, bed), 'sleep', sleep); }
    out.sort((a, b) => a.t - b.t); const o: Seg[] = []; for (const s of out) if (!o.length || o[o.length - 1].g.key !== s.g.key || o[o.length - 1].act !== s.act) o.push(s); this.plans.set(id, o); if (this.plans.size > 3000) this.plans.delete(this.plans.keys().next().value!); return o;
  }
  /** where they are when they are at home */
  homeOf(p: Person, day: number): Goal { return this.plan(p, day).find((s) => s.act === 'home')?.g || this.plan(p, day)[0].g; }
  /** What they mean to do at an hour of a day, and what they did before that. */
  now(p: Person, day: number, hour: number): { seg: Seg; was: Seg; day: number } { const d = hour < 4 ? day - 1 : day, h = inDay(hour), o = this.plan(p, d); let i = 0; while (i < o.length - 1 && o[i + 1].t <= h) i++; if (i) return { seg: o[i], was: o[i - 1], day: d }; const y = this.plan(p, d - 1); return { seg: o[0], was: y[y.length - 1], day: d }; }
  scare(x: number, y: number, until: number) { this.S.fear[Math.floor(x / SQ) + ',' + Math.floor(y / SQ)] = until; }
  afraid(x: number, y: number, now: number) { const i = Math.floor(x / SQ), j = Math.floor(y / SQ); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((this.S.fear[i + a + ',' + (j + b)] || 0) > now) return true; return false; }
}
/** game hours a walk takes, roughly. The clock runs an hour in 75 seconds, and people walk 1.5 m a second */
export const SPEED = 1.5; const walk = (a: P2, b: P2) => (Math.abs(a.x - b.x) + Math.abs(a.y - b.y)) / SPEED * CLOCK.rate; export const CLOCK = { rate: 1 / 75 };
export { length }; export type { Room };
