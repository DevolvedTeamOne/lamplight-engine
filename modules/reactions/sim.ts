// One level of the map as a grid of half metres: what lies there, what burns, what is live. No drawing and no engine, so it runs under node.
import { hyp } from '../../src/util';
import { FORCES, MATTER, RULES, STUFFS, type Deed, type Rule, type Stuff, type Take } from './data';

/** What the grid has to know about one tile of the map, one metre wide. */
export interface Tile {
  /** no floor: whatever runs here falls to the level below */ hole?: boolean; indoor?: boolean;
  /** how the ground takes things */ take: Take;
  /** something metal stands here or is the ground */ metal?: boolean;
  /** metres of water that are not ours: rivers, floods */ depth?: number; /** height of the ground in metres. Leave it out where the world is flat; otherwise things run downhill */ z?: number;
  /** what the north and the west side let through: 0 everything, 1 gas only, 2 a slow trickle and no gas, 3 nothing */ n: number; w: number;
  /** a metal fence on the north or west side */ fenceN?: boolean; fenceW?: boolean;
}
export interface Ground { /** null where the map is not loaded */ tile(x: number, y: number): Tile | null }
/** A quarter of a square metre: how many litres of each stuff, and how long the fire on it still lives. */
export interface Cell { i: number; j: number; k: number; n: Float32Array; /** 0, or how strong it burns, up to 1 */ fire: number; /** seconds the ground itself still burns */ tinder: number; /** already burned, so it cannot catch again until it rains */ ash: boolean; film: number; calm: number; hot: number; cold: number; /** the tick it caught fire in */ lit: number; by?: string }
export interface Spot { x: number; y: number; r: number; by?: string }
/** What happened in a tick, for whoever draws, plays and hurts. */
export interface Happening { rule: string; deed?: Deed; x: number; y: number; n: number; by?: string }
export interface Weather { rain: number; /** 0 to 1, from .6 on puddles freeze */ cold: number; wet: number; wind: number }

/** what the fire in this square burns, by the names of modules/atmosphere/fuels.ts; undefined when it is only the ground */
export function feeds(B: Book, c: Cell): string | undefined { let k = -1, m = 0.01; for (const s of B.burning) if (B.list[s].feeds && c.n[s] > m) { m = c.n[s]; k = s; } return k < 0 ? undefined : B.list[k].feeds; }
const DEEDS: Deed[] = ['ignite', 'douse', 'flare', 'blast', 'eat'];
/** Numbers from 0 to 1 that are the same for the same seed. */
export const stream = (seed: number) => () => { let t = (seed = (seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const TICK = 0.1, key = (i: number, j: number) => j * 65536 + i;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]], AROUND = [...SIDES, [1, 1], [1, -1], [-1, 1], [-1, -1]], LEAST = 0.004;
const speck = (i: number, j: number) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** The rules and stuffs of a game, turned into bits so that a place is checked in no time. */
export class Book {
  names: string[]; list: Stuff[]; at: Record<string, number> = {}; private bits: Record<string, number> = {};
  rules: (Rule & { A: number; B: number; W: number; N: number; D: number; ga: [number, number][] })[];
  gases: number[] = []; liquids: number[] = []; burning: number[] = []; /** often asked for */ b: { fire: number; shock: number; cold: number; warm: number; metal: number; floats: number; smothers: number; damp: number; conducts: number };
  constructor(stuffs: Record<string, Stuff> = STUFFS, rules: Rule[] = RULES, public matter: Record<string, Take> = MATTER) {
    this.names = Object.keys(stuffs); this.list = Object.values(stuffs); if (this.names.length > 24) throw new Error('reactions: at most 24 stuffs');
    this.names.forEach((n, i) => { this.at[n] = i; this.bits[n] = 1 << i; }); FORCES.forEach((f, i) => { this.bits[f] = 1 << (24 + i); });
    this.list.forEach((s, i) => { for (const t of s.tags) this.bits[t] = (this.bits[t] || 0) | (1 << i); (s.phase === 'gas' ? this.gases : s.phase === 'liquid' ? this.liquids : []).push(i); if (s.burn) this.burning.push(i); });
    this.rules = rules.map((r) => ({ ...r, A: this.bit(r.a), B: this.bit(r.b), W: r.with ? this.bit(r.with) : 0, N: r.not ? this.bit(r.not) : 0, ga: Object.entries(r.gives || {}).map(([k, v]) => [this.at[k], v] as [number, number]), D: r.does ? 1 << DEEDS.indexOf(r.does) : 0 }));
    const b = (n: string) => this.bit(n); this.b = { fire: b('fire'), shock: b('shock'), cold: b('cold'), warm: b('warm'), metal: b('metal'), floats: b('floats'), smothers: b('smothers'), damp: b('wets') | b('douses') | b('ice'), conducts: b('conducts') };
  }
  /** the bits of a name, a tag or a force; 0 when nothing is called that */ bit(n: string) { return this.bits[n] || 0; }
}
/** What is wrong with the lists of a game, in words. Empty when all is well. */
export function check(stuffs: Record<string, Stuff>, rules: Rule[], leaks: Record<string, { what: string }> = {}, places: Record<string, string>[] = [], matter: Record<string, Take> = MATTER): string[] {
  const bad: string[] = [], known = new Set<string>([...Object.keys(stuffs), ...Object.values(stuffs).flatMap((s) => s.tags), ...FORCES]), ids = new Set<string>();
  for (const r of rules) { for (const n of [r.a, r.b, r.with, r.not]) if (n && !known.has(n)) bad.push(`rule ${r.id}: nothing is called ${n}`); for (const g in r.gives) if (!stuffs[g]) bad.push(`rule ${r.id} gives ${g}, which is no stuff`); if ((FORCES as readonly string[]).includes(r.a)) bad.push(`rule ${r.id}: a has to be a stuff or a tag`); if (ids.has(r.id)) bad.push(`two rules are called ${r.id}`); ids.add(r.id); }
  for (const k in stuffs) { const s = stuffs[k]; if (!(s.film > 0)) bad.push(`${k} needs a film above 0`); if (s.tags.includes('burns') !== !!s.burn) bad.push(`${k}: the tag burns and the numbers in burn go together`); if (s.look.col.length !== 3) bad.push(`${k} needs three colours`); }
  for (const k in leaks) if (leaks[k].what && !stuffs[leaks[k].what]) bad.push(`${k} leaks ${leaks[k].what}, which is no stuff`); for (const p of places) for (const k in p) if (!matter[p[k]]) bad.push(`${k} is made of ${p[k]}, which has no line in matter`);
  return bad;
}

export class Field {
  cells = new Map<number, Cell>(); private list: Cell[] = []; tick = 0; version = 0; /** changes per block of four metres, for drawing */ touched = new Set<number>();
  /** places that are live right now, and how strong, 0 to 1 */ live = new Map<number, number>();
  happened: Happening[] = []; /** what ran through holes in the floor, to be put on the level below */ fell: { what: string; x: number; y: number; n: number }[] = [];
  /** how many cells one level may hold. The thinnest go first */ most = 6000;
  /** rnd is this field's own stream of chance, so nothing else in a game changes because something burned */
  constructor(public book: Book, public ground: Ground, private rnd: () => number = stream(1)) {}
  get size() { return this.list.length; }
  get all(): readonly Cell[] { return this.list; }
  cell(x: number, y: number) { return this.cells.get(key(Math.floor(x * 2), Math.floor(y * 2))); }
  /** litres of a stuff at a place */ amount(what: string, x: number, y: number) { return this.cell(x, y)?.n[this.book.at[what]] || 0; }
  private tile(i: number, j: number) { return this.ground.tile(i >> 1, j >> 1); }
  private make(i: number, j: number): Cell { const k = key(i, j); let c = this.cells.get(k); if (!c) { c = { i, j, k, n: new Float32Array(this.book.list.length), fire: 0, tinder: 0, ash: false, film: 0.55 + speck(i, j) * 0.9, calm: 0, hot: -1, cold: -1, lit: -1 }; this.cells.set(k, c); this.list.push(c); this.touch(c); } return c; }
  private touch(c: Cell) { c.calm = 0; this.version++; this.touched.add(key(c.i >> 3, c.j >> 3)); }
  /** what the side between two neighbours lets through: 0 everything, 1 gas only, 2 a trickle, 3 nothing */
  side(i: number, j: number, di: number, dj: number): number {
    const a = i + di, b = j + dj; if (di && dj) return Math.max(Math.min(this.side(i, j, di, 0), this.side(i, j, 0, dj)), Math.min(this.side(a, j, 0, dj), this.side(i, b, di, 0)));
    if (di > 0 && !(a & 1)) return this.tile(a, j)?.w ?? 3; if (di < 0 && i % 2 === 0) return this.tile(i, j)?.w ?? 3; if (dj > 0 && !(b & 1)) return this.tile(i, b)?.n ?? 3; if (dj < 0 && j % 2 === 0) return this.tile(i, j)?.n ?? 3; return 0;
  }
  /** Puts something down. Litres; it runs on by itself. */
  pour(what: string, x: number, y: number, n: number, by?: string): boolean {
    const s = this.book.at[what]; if (s === undefined || !(n > 0) || !Number.isFinite(x + y)) return false; const S = this.book.list[s], i = Math.floor(x * 2), j = Math.floor(y * 2), put = (a: number, b: number, v: number) => { const c = this.make(a, b); c.n[s] += v; if (by) c.by = by; this.touch(c); };
    if (S.phase !== 'solid' || n <= S.film) { put(i, j, n); return true; } // what does not run is laid out in a patch right away
    const r = Math.min(8, Math.sqrt(n / S.film / 3.14)), at: [number, number, number][] = []; let all = 0; for (let b = -Math.ceil(r); b <= r + 1; b++) for (let a = -Math.ceil(r); a <= r + 1; a++) { const d = hyp(a, b), v = Math.min(1, r + 0.5 - d + speck(i + a, j + b) * 0.6); if (v > 0 && (!d || !this.walled(i, j, a, b))) { at.push([i + a, j + b, v]); all += v; } } for (const [a, b, v] of at) put(a, b, (n * v) / all); return true;
  }
  /** something solid lies between two places not far from each other */
  private walled(i: number, j: number, a: number, b: number) { const m = Math.max(Math.abs(a), Math.abs(b)); let x = i, y = j; for (let q = 1; q <= m; q++) { const u = i + Math.round((a * q) / m), v = j + Math.round((b * q) / m); if (this.side(x, y, u - x, v - y) > 0) return true; x = u; y = v; } return false; }
  /** Takes a stuff away around a place and returns the litres. */
  mop(what: string, x: number, y: number, r: number): number { const s = this.book.at[what]; let n = 0; for (const c of this.within({ x, y, r })) { n += c.n[s]; c.n[s] = 0; this.touch(c); } return n; }
  /** Fire at a place: true when something there caught. */
  ignite(x: number, y: number, by?: string): boolean { const c = this.cell(x, y); return !!c && this.light(c, by); }
  private within(s: Spot): Cell[] { const o: Cell[] = [], r = s.r + 0.2; for (let j = Math.floor((s.y - r) * 2); j <= (s.y + r) * 2; j++) for (let i = Math.floor((s.x - r) * 2); i <= (s.x + r) * 2; i++) { const c = this.cells.get(key(i, j)); if (c && hyp((i + 0.5) / 2 - s.x, (j + 0.5) / 2 - s.y) <= r) o.push(c); } return o; }
  private light(c: Cell, by?: string): boolean {
    if (c.fire > 0) return false; const B = this.book, smother = B.b.smothers; let burns = 0, mask = 0; for (let s = 0; s < B.list.length; s++) if (c.n[s] > LEAST) { mask |= 1 << s; if (B.list[s].burn && B.list[s].phase !== 'gas') burns = 1; }
    if (mask & smother) return false; if (!burns) { const t = this.tile(c.i, c.j); if (c.ash || !t?.take.burns || t.depth || mask & B.b.damp) return false; c.tinder = 1.6 + 2.6 * this.rnd(); }
    c.fire = 0.3; c.lit = this.tick; if (by) c.by = by; this.touch(c); return true;
  }
  /** Water, foam or somebody's coat on a fire. */
  douse(c: Cell) { if (!c.fire) return; c.fire = 0; c.tinder = 0; this.touch(c); }

  /** One tenth of a second. fires and frosts are what burns or freezes there without being ours: campfires, blasts, people on fire. */
  step(w: Weather, fires: Spot[] = [], frosts: Spot[] = []) {
    const B = this.book, L = this.list, t = ++this.tick, n0 = L.length, dt = TICK;
    for (const f of fires) { for (const c of this.within(f)) { c.hot = t; c.calm = 0; if (f.by) c.by = f.by; } if (f.r > 0.4 && w.wet < 0.35 && this.rnd() < 0.25) this.kindle(f, w); } for (const f of frosts) for (const c of this.within(f)) { c.cold = t; c.calm = 0; }
    for (let q = 0; q < n0; q++) {
      const c = L[q]; if (c.calm > 12 && (c.k + t) % 10) { c.calm++; continue; } const slow = c.calm > 12 ? 10 : 1, tile = this.tile(c.i, c.j); if (!tile) continue; const n = c.n, before = c.fire, h = dt * slow;
      if (tile.hole) { for (let s = 0; s < n.length; s++) if (n[s] > LEAST && B.list[s].phase !== 'gas') { this.fell.push({ what: B.names[s], x: (c.i + 0.5) / 2, y: (c.j + 0.5) / 2, n: n[s] }); n[s] = 0; this.touch(c); } }
      let mask = 0; for (let s = 0; s < n.length; s++) if (n[s] > LEAST) mask |= 1 << s;
      if (tile.depth) { for (let s = 0; s < n.length; s++) if (n[s] && B.list[s].phase !== 'gas' && !(B.b.floats & (1 << s)) && (B.names[s] !== 'ice' || tile.depth > 0.4)) { n[s] = 0; this.touch(c); } } // it is one with the water there
      if (c.fire > 0 || c.hot === t) mask |= B.b.fire; if (this.live.has(c.k)) mask |= B.b.shock; if (c.cold === t || (w.cold > 0.6 && !tile.indoor)) mask |= B.b.cold; else if (w.cold < 0.45 || tile.indoor) mask |= B.b.warm; if (mask && (tile.metal || this.nearMetal(c))) mask |= B.b.metal;
      if (tile.depth && c.fire > 0 && !(mask & B.b.floats)) { this.tell('steam', 'douse', c, 1); this.douse(c); }
      // what meets what
      let done = 0; if (mask)
      for (const r of B.rules) {
        if (!(mask & r.A) || !(mask & r.B) || (r.W && !(mask & r.W)) || (r.N && mask & r.N) || done & r.D) continue; let used = 0;
        if (r.rate) { let want = r.rate * h; for (let s = 0; s < n.length && want > 0; s++) if (r.A & (1 << s) && n[s] > 0) { const d = Math.min(n[s], want); n[s] -= d; want -= d; used += d; } if (r.takes) { let b = used * r.takes; for (let s = 0; s < n.length && b > 0; s++) if (r.B & (1 << s)) { const d = Math.min(n[s], b); n[s] -= d; b -= d; } } for (const [g, k] of r.ga) if (g !== undefined) n[g] += used * k; if (used > 0.001) { this.version++; c.calm = Math.min(c.calm, 3); if (r.ga.length) this.touch(c); } }
        if (!r.does) { if (used > 0.001) this.tell(r.id, undefined, c, used); continue; } done |= r.D;
        if (r.does === 'douse') { if (c.fire > 0) { this.douse(c); this.tell(r.id, 'douse', c, used); } else if (used > 0.002) this.tell(r.id, undefined, c, used); }
        else if (r.does === 'ignite') { if (this.light(c)) this.tell(r.id, 'ignite', c, 1); }
        else if (r.does === 'flare') { this.tell(r.id, 'flare', c, used); this.flare(c); }
        else if (r.does === 'blast') { const g = this.cloud(c, r.A); if (g > 0.25) this.tell(r.id, 'blast', c, g); }
        else this.tell(r.id, r.does, c, used);
      }
      // burning, and passing it on
      if (c.fire > 0) {
        let fuel = 0, use = 1e9, jump = 9; for (const s of B.burning) if (n[s] > LEAST && B.list[s].phase !== 'gas') { fuel += n[s]; const b = B.list[s].burn!; use = Math.min(use, b.use); jump = Math.min(jump, b.jump); n[s] = Math.max(0, n[s] - b.use * h); } c.calm = 0;
        if (fuel) { c.fire = Math.min(1, c.fire + dt * 2.2); const left = fuel / (use * 1.4); if (left < 1) c.fire = Math.min(c.fire, 0.25 + left * 0.75); } else { c.tinder -= dt * (1 + w.rain * 3); c.fire = Math.min(0.55, c.tinder); jump = 9; if (c.tinder <= 0) { c.fire = 0; c.ash = true; } }
        if (c.fire > 0.25 && c.lit !== t) for (const [di, dj] of AROUND) { const o = this.cells.get(key(c.i + di, c.j + dj)); if (o) { if (o.fire > 0 || (jump < 9 ? this.rnd() > (dt / jump) * (di && dj ? 0.7 : 1) : this.rnd() > dt * 1.2) || this.side(c.i, c.j, di, dj) > 1) continue; o.hot = t; o.calm = 0; if (this.light(o, c.by)) this.tell('spread', 'ignite', o, 1); } else if (this.rnd() < dt * 0.1) this.dry(c, di, dj, w); }
      } if (before > 0 !== c.fire > 0) this.touch(c);
      this.flow(c, tile, w, h); if (++c.calm > 1e6) c.calm = 20;
    }
    if (t % 10 === 0) this.sweep(w);
  }
  private nearMetal(c: Cell) { const i = c.i, j = c.j; return !!(this.tile(i, j)?.fenceN && !(j & 1)) || !!(this.tile(i, j)?.fenceW && !(i & 1)) || !!(j & 1 && this.tile(i, j + 1)?.fenceN) || !!(i & 1 && this.tile(i + 1, j)?.fenceW); }
  private tell(rule: string, deed: Deed | undefined, c: Cell, n: number) { this.happened.push({ rule, deed, x: (c.i + 0.5) / 2, y: (c.j + 0.5) / 2, n, by: c.by }); }
  /** Dry ground next to a fire catches now and then, never often enough to run away with the whole map. */
  private dry(c: Cell, di: number, dj: number, w: Weather) { if (w.wet > 0.35) return; const i = c.i + di, j = c.j + dj, t = this.tile(i, j), b = t?.take.burns; if (!b || t!.depth || this.side(c.i, c.j, di, dj) > 1 || this.rnd() > b * (1 - w.wet * 2.5) * (0.75 + Math.min(0.5, w.wind * 0.1))) return; const o = this.make(i, j); if (this.light(o, c.by)) this.tell('spread', 'ignite', o, 1); }
  private kindle(f: Spot, w: Weather) { const a = this.rnd() * 6.283, i = Math.floor((f.x + Math.cos(a) * f.r) * 2), j = Math.floor((f.y + Math.sin(a) * f.r) * 2), t = this.tile(i, j); if (!t?.take.burns || t.depth || this.cells.has(key(i, j)) || this.rnd() > t.take.burns * (1 - w.wet * 2.5)) return; const c = this.make(i, j); if (this.light(c, f.by)) this.tell('spread', 'ignite', c, 1); }
  /** Water in burning oil: it jumps out in all directions and carries the fire along. */
  private flare(c: Cell) { const B = this.book; for (const s of B.burning) { if (B.list[s].phase === 'gas' || c.n[s] < 0.02) continue; for (const [di, dj] of AROUND) { const f = this.rnd() < 0.4 ? 2 : 1; if (this.side(c.i, c.j, di, dj) > 0) continue; const o = this.make(c.i + di * f, c.j + dj * f), d = c.n[s] * 0.09; o.n[s] += d; c.n[s] -= d; this.light(o, c.by); } } c.fire = 1; }
  /** All the gas that hangs together here goes at once. Returns how much it was. */
  private cloud(c: Cell, A: number): number {
    const B = this.book, seen = new Set<Cell>([c]), q = [c]; let n = 0; const has = (o: Cell) => { let v = 0; for (const g of B.gases) if (A & (1 << g)) v += o.n[g]; return v; };
    for (let h = 0; h < q.length && q.length < 1600; h++) { const o = q[h]; for (const g of B.gases) if (A & (1 << g)) { n += o.n[g]; o.n[g] = 0; } o.hot = this.tick + 1; o.calm = 0; this.touch(o); for (const [di, dj] of SIDES) { const p = this.cells.get(key(o.i + di, o.j + dj)); if (p && !seen.has(p) && has(p) > 0.012 && this.side(o.i, o.j, di, dj) < 2) { seen.add(p); q.push(p); } } }
    this.burst = q.map((o) => ({ x: (o.i + 0.5) / 2, y: (o.j + 0.5) / 2 })); return n;
  }
  /** where the gas of the last blast was */ burst: { x: number; y: number }[] = [];
  private flow(c: Cell, tile: Tile, w: Weather, h: number) {
    const B = this.book, n = c.n; let sum = 0, film = 0; for (const s of B.liquids) if (n[s] > 0) { sum += n[s]; film = Math.max(film, B.list[s].film); }
    if (sum) {
      film *= c.film * (tile.depth ? 0.25 : 1); if (tile.z !== undefined) { let drop = 0; for (const [di, dj] of SIDES) drop = Math.max(drop, tile.z - (this.tile(c.i + di * 2, c.j + dj * 2)?.z ?? tile.z)); film /= 1 + drop * 10; } const over = sum - film;
      if (over > 0.01) { let runs = 0; for (const s of B.liquids) runs += (n[s] / sum) * B.list[s].runs; const to: [number, number, number, number][] = []; let all = 0;
        for (const [di, dj] of SIDES) { const v = this.side(c.i, c.j, di, dj); if (v === 1 || v === 3) continue; const o = this.cells.get(key(c.i + di, c.j + dj)); let l = 0; if (o) for (const s of B.liquids) l += o.n[s]; const z = tile.z === undefined ? 0 : (tile.z - (this.tile(c.i + di * 2, c.j + dj * 2)?.z ?? tile.z)) * 8, d = (sum - l + Math.max(-9, Math.min(9, z))) * (v === 2 ? 0.03 : 1); if (d > 0.005) { to.push([di, dj, d, v]); all += d; } }
        if (all) { const go = Math.min(over * runs, all * 0.2); for (const [di, dj, d] of to) { const o = this.make(c.i + di, c.j + dj), k = ((go * d) / all) / sum; for (const s of B.liquids) if (n[s] > 0) o.n[s] += n[s] * k; if (c.by && !o.by) o.by = c.by; this.touch(o); } const k = 1 - go / sum; for (const s of B.liquids) n[s] *= k; this.touch(c); } }
    }
    for (let s = 0; s < n.length; s++) {
      if (!(n[s] > 0)) continue; const S = B.list[s];
      if (S.phase === 'gas') { for (const [di, dj] of SIDES) { if (this.side(c.i, c.j, di, dj) > 1) continue; const o = this.cells.get(key(c.i + di, c.j + dj)), d = (n[s] - (o ? o.n[s] : 0)) * 0.17; if (d <= 0 || (!o && n[s] < 0.03)) continue; const p = o || this.make(c.i + di, c.j + dj); p.n[s] += d; n[s] -= d; p.calm = Math.min(p.calm, 6); } n[s] *= Math.exp(-(tile.indoor ? (S.goesIn ?? S.goes) : S.goes * (1 + w.wind * 0.25)) * h * 6); c.calm = Math.min(c.calm, 6); if (n[s] < 0.006) n[s] = 0; continue; }
      let go = tile.indoor ? (S.goesIn ?? S.goes) : S.goes; if (S.phase === 'liquid') go *= tile.take.soaks || 1; if (S.tags.includes('burns') && !tile.indoor) go += w.rain * 0.004; if (S.tags.includes('wets') && !tile.indoor && w.rain > 0.2) go = 0; if (c.fire > 0 && S.tags.includes('wets')) go += 0.05;
      if (go) { const old = n[s]; n[s] = Math.max(0, old - go * h); if (n[s] < LEAST) n[s] = 0; if (Math.floor(old * 12) !== Math.floor(n[s] * 12) || !n[s]) this.touched.add(key(c.i >> 3, c.j >> 3)); }
    }
  }
  /** throws out what is empty, and the thinnest when there is too much */
  private sweep(w: Weather) {
    const keep: Cell[] = []; for (const c of this.list) { let any = c.fire > 0 || (c.ash && w.wet < 0.5); if (!any) for (const v of c.n) if (v > 0) { any = true; break; } if (any) keep.push(c); else { this.cells.delete(c.k); this.touched.add(key(c.i >> 3, c.j >> 3)); } } this.list = keep;
    if (keep.length > this.most) { const sum = (c: Cell) => c.fire * 9 + c.n.reduce((a, b) => a + b, 0), S = [...keep].sort((a, b) => sum(a) - sum(b)); for (const c of S.slice(0, keep.length - this.most)) { this.cells.delete(c.k); this.touched.add(key(c.i >> 3, c.j >> 3)); } this.list = keep.filter((c) => this.cells.has(c.k)); }
  }

  /** Where current gets to from bare wires: through water, metal and wet ground close by. Weaker with distance, and never further than 14 metres. */
  current(from: Spot[], w: Weather): Map<number, number> {
    const B = this.book, con = B.b.conducts, L = new Map<number, number>(); const leads = (i: number, j: number, d: number) => {
      const t = this.tile(i, j); if (!t || t.hole) return false; if (t.depth && t.depth > 0.02) return true; if (t.metal) return true; const c = this.cells.get(key(i, j)); if (c) { for (let s = 0; s < c.n.length; s++) if (con & (1 << s) && c.n[s] > 0.05) return true; }
      return this.nearMetal({ i, j } as Cell) || (!t.indoor && d < 2.4 && (w.rain > 0.3 || w.wet > 0.75)); };
    for (const f of from) {
      const q: [number, number, number][] = [], i0 = Math.floor(f.x * 2), j0 = Math.floor(f.y * 2), r = Math.ceil(f.r * 2), put = (i: number, j: number, d: number) => { const k = key(i, j), v = Math.max(0.25, 1 - d / 16); if ((L.get(k) || 0) >= v || d > 14) return; L.set(k, v); q.push([i, j, d]); };
      put(i0, j0, 0); for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (hyp(i, j) <= r && leads(i0 + i, j0 + j, 0)) put(i0 + i, j0 + j, 0);
      for (let h = 0; h < q.length && q.length < 2400; h++) { const [i, j, d] = q[h]; if (h && d === 0 && !leads(i, j, 0)) continue; for (const [di, dj] of AROUND) if (leads(i + di, j + dj, d + 0.5) && this.side(i, j, di, dj) < 3) put(i + di, j + dj, d + (di && dj ? 0.7 : 0.5)); }
    }
    return L;
  }

  save(): any[] { const r = (v: number) => Math.round(v * 100) / 100, o: any[] = []; for (const c of this.list) { const m: number[] = []; c.n.forEach((v, s) => { if (v >= 0.01 && this.book.list[s].phase !== 'gas' || v > 0.05) m.push(s, r(v)); }); if (m.length || c.fire > 0) o.push([c.i, c.j, c.fire > 0 ? 1 : 0, ...m]); } return o.length > 4000 ? o.slice(-4000) : o; }
  load(d: any[], names: string[]) { for (const e of d || []) { if (!Array.isArray(e) || !Number.isInteger(e[0] + e[1]) || (!e[2] && !e.some((_: any, q: number) => q > 2 && q & 1 && this.book.at[names[e[q]]] !== undefined))) continue; const c = this.make(e[0], e[1]); for (let q = 3; q + 1 < e.length; q += 2) { const s = this.book.at[names[e[q]]]; if (s !== undefined && e[q + 1] > 0) c.n[s] = e[q + 1]; } if (e[2]) this.light(c); } }
}
