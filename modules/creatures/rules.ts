// The rules of creatures that need no running game: who is awake, what counts as near, where a ring closes, which way in is best.
import { TAU, angDiff, clamp, hash, hyp } from '../../src/util';
import type { Awake, Content, Cunning, Nature } from './types';

export interface P2 { x: number; y: number }
/** 0 asleep to 1 wide awake */
export function wakeful(a: Awake | undefined, hour: number) {
  const day = clamp(Math.min(hour - 5.5, 20 - hour)), dusk = Math.max(clamp(1 - Math.abs(hour - 6.5) / 2.5), clamp(1 - Math.abs(hour - 19) / 3)); return !a || a === 'any' ? 1 : a === 'day' ? day : a === 'night' ? clamp(1 - day + dusk * .5) : clamp(.25 + dusk * 1.4 - (day < 1 ? 0 : .1));
}
/** How far something is noticed, in times the usual distance: how the player moves, and what the watcher is doing */
export function shows(o: { crouch?: boolean; run?: boolean; still?: boolean; car?: boolean; night?: number; asleep?: boolean; calm?: number }) { return (o.car ? 1.7 : (o.crouch ? .45 : o.run ? 1.35 : 1) * (o.still ? .55 : 1)) * (1 - (o.night || 0) * .2) * (o.asleep ? .45 : 1) * (1 - clamp(o.calm || 0, 0, .9)); }

/** Who is near whom, without asking everybody: a table of 8 x 8 m squares, filled again a few times a second */
export class Near<T extends P2> {
  private m = new Map<number, T[]>(); private key(i: number, j: number) { return (i & 4095) * 4096 + (j & 4095); }
  fill(l: Iterable<T>) { this.m.clear(); for (const o of l) { const k = this.key(Math.floor(o.x / 8), Math.floor(o.y / 8)), q = this.m.get(k); if (q) q.push(o); else this.m.set(k, [o]); } }
  /** calls f with everybody within r metres, until it returns true */
  each(x: number, y: number, r: number, f: (o: T, d: number) => boolean | void) { const i1 = Math.floor((x + r) / 8), j1 = Math.floor((y + r) / 8); for (let j = Math.floor((y - r) / 8); j <= j1; j++) for (let i = Math.floor((x - r) / 8); i <= i1; i++) { const l = this.m.get(this.key(i, j)); if (l) for (const o of l) { const d = hyp(o.x - x, o.y - y); if (d <= r && f(o, d)) return; } } }
}

/** the place of hunter i of n in the ring around something: spread out from the side they come from, all the way round when there are enough of them */
export function ringSpot(at: P2, from: number, i: number, n: number, r: number): P2 { const wide = Math.min(TAU * (n - 1) / n, n * .95), a = from + (n > 1 ? (i / (n - 1) - .5) * wide : 0); return { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }; }
/** where to run to meet something that is moving */
export function ahead(me: P2, it: P2 & { vx?: number; vy?: number }, speed: number, most = 1.6): P2 { const t = Math.min(most, hyp(it.x - me.x, it.y - me.y) / Math.max(1, speed)); return { x: it.x + (it.vx || 0) * t, y: it.y + (it.vy || 0) * t }; }
/** The best way to run: away from the fright, not into walls, and not zigzag. free(a) is how many metres are clear in direction a, up to 12 */
export function escape(away: number, was: number | null, free: (a: number) => number): number { let b = away, bs = -1e9; for (let i = 0; i < 12; i++) { const a = away + i / 12 * TAU, s = Math.cos(angDiff(a, away)) + free(a) / 12 * 1.1 + (was === null ? 0 : Math.cos(angDiff(a, was)) * .45); if (s > bs + 1e-9) { bs = s; b = a; } } return b; }

/** a way into a building: the tile outside, the tile inside, and what stands between */
export interface Way { out: P2; into: P2; code: number; n: number }
export interface Box { x: number; y: number; w: number; h: number }
/** extra metres somebody would rather walk than break through this */
const PRICE: Record<number, number> = { 0: 0, 12: 0, 5: 0, 3: 1.5, 2: 3, 4: 3, 6: 2, 9: 2, 8: 9, 11: 14, 14: 10 };
/** every way into a building, from its outer walls. edge() gives the code of a wall, open() says whether somebody can stand there */
export function waysIn(b: Box, edge: (x: number, y: number, d: 'n' | 'w') => number, open: (x: number, y: number) => boolean): Way[] {
  const L: Way[] = [], put = (ox: number, oy: number, ix: number, iy: number, code: number) => { if (code in PRICE && open(ox, oy) && open(ix, iy)) L.push({ out: { x: ox + .5, y: oy + .5 }, into: { x: ix + .5, y: iy + .5 }, code, n: 0 }); };
  for (let i = 0; i < b.w; i++) { put(b.x + i, b.y - 1, b.x + i, b.y, edge(b.x + i, b.y, 'n')); put(b.x + i, b.y + b.h, b.x + i, b.y + b.h - 1, edge(b.x + i, b.y + b.h, 'n')); }
  for (let j = 0; j < b.h; j++) { put(b.x - 1, b.y + j, b.x, b.y + j, edge(b.x, b.y + j, 'w')); put(b.x + b.w, b.y + j, b.x + b.w - 1, b.y + j, edge(b.x + b.w, b.y + j, 'w')); } return L;
}
/** The corners to walk around on the way from one side of a building to another, the shorter way round. m is the distance kept from the wall */
export function around(b: Box, from: P2, to: P2, m = .8): P2[] {
  const x0 = b.x - m, y0 = b.y - m, x1 = b.x + b.w + m, y1 = b.y + b.h + m, W = x1 - x0, H = y1 - y0, all = 2 * (W + H), C = [0, W, W + H, 2 * W + H], at = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
  /* how far along the ring, clockwise from the first corner */ const pos = (p: P2) => { const x = clamp(p.x, x0, x1), y = clamp(p.y, y0, y1), d = [y - y0, x1 - x, y1 - y, x - x0], k = d.indexOf(Math.min(...d)); return k === 0 ? x - x0 : k === 1 ? W + y - y0 : k === 2 ? W + H + x1 - x : 2 * W + H + y1 - y; };
  const a = pos(from), z = pos(to), on = (z - a + all) % all, out: [number, P2][] = [], fwd = on <= all / 2; for (let i = 0; i < 4; i++) { const k = fwd ? (C[i] - a + all) % all : (a - C[i] + all) % all; if (k > .01 && k < (fwd ? on : all - on) - .01) out.push([k, at[i]]); } return out.sort((p, q) => p[0] - q[0]).map((q) => q[1]);
}
const len = (from: P2, L: P2[]) => { let s = 0, p = from; for (const q of L) { s += hyp(q.x - p.x, q.y - p.y); p = q; } return s; };
/** the way in that costs somebody the least: the walk there, what is in it, and how many are there already */
export function chooseWay(b: Box, from: P2, L: Way[]): Way | null { let r: Way | null = null, best = 1e9; for (const w of L) { const s = len(from, [...around(b, from, w.out), w.out]) + PRICE[w.code] + w.n * 1.7; if (s < best) { best = s; r = w; } } return r; }
/** health a door loses each second with n leaning on it: two are nothing much, a crowd breaks it */
export const press = (n: number) => (n < 3 ? 0 : (n - 2) ** 1.35 * 1.3);

export interface Lair { kind: string; key: string; n: number; tries: P2[] }
/** The home that belongs to a square of 80 x 80 m, the same every time. fauna is what lives there, by weight */
export function lairAt(i: number, j: number, seed: number, homes: number, fauna: [string, number][], N: Record<string, Nature>): Lair | null {
  const L = fauna.filter(([k]) => N[k]?.home).map(([k, w]) => [k, w * N[k].home!] as [string, number]), sum = L.reduce((s, q) => s + q[1], 0); if (!sum || hash(i, j, seed) >= homes) return null; let v = hash(i, j, seed + 1) * sum, kind = L[0][0]; for (const [k, w] of L) { kind = k; if ((v -= w) <= 0) break; }
  const [a, b] = N[kind].herd || [1, 1]; return { kind, key: i + ',' + j, n: a + Math.floor(hash(i, j, seed + 2) * (b - a + 1)), tries: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: (i + .08 + hash(i, j, seed + 10 + k) * .84) * 80, y: (j + .08 + hash(i, j, seed + 30 + k) * .84) * 80 })) };
}
/** a foe's way of thinking: everybody's, then that of its rank and its traits. The strongest of each wins */
export function mind(c: Content['foes'], rank: string, traits: string[]): Cunning { const o: any = { ...c.all }; for (const k of [rank, ...traits]) for (const [n, v] of Object.entries(c[k] || {})) o[n] = typeof v === 'number' && typeof o[n] === 'number' && v > 0 ? Math.max(o[n], v) : v; return o; }

/** what is wrong with a game's content, in plain words */
export function checkWild(c: Content, kinds: Record<string, any>, traits: string[]): string[] {
  const bad: string[] = [], num = (k: string, n: string, v: any, a: number, b: number) => { if (v !== undefined && !(v >= a && v <= b)) bad.push(`${k}: ${n} is ${v}, it has to be ${a} to ${b}`); };
  for (const [k, n] of Object.entries(c.animals)) { if (!kinds[k]) bad.push(`${k} is no kind in ANIMALS`); num(k, 'ears', n.ears, 0, 60); num(k, 'bolt', n.bolt, 0, 40); num(k, 'brave', n.brave, 0, 1); num(k, 'hungry', n.hungry, .1, 240); if (n.bolt > n.ears) bad.push(`${k} runs at ${n.bolt} m but notices only at ${n.ears} m`); if (n.herd && n.herd[0] > n.herd[1]) bad.push(`${k}: herd is [fewest, most]`); for (const h of Object.keys(n.hunts || {})) if (!['player', 'people', 'foes'].includes(h) && !kinds[h]) bad.push(`${k} hunts ${h}, which is no kind in ANIMALS`); if (n.hunts && !n.style) bad.push(`${k} hunts and needs a style`); num(k, 'tramples', n.tramples, 0, 200); }
  const ids = new Set<string>(); for (const q of c.cages || []) { if (ids.has(q.id)) bad.push(`two cages are called ${q.id}`); ids.add(q.id); if (typeof q.holds === 'string' && !c.animals[q.holds]) bad.push(`cage ${q.id} holds ${q.holds}, which is not among the animals`); const [w, d] = q.size || [2, 2], side = q.gate === 'e' || q.gate === 'w' ? d : w; if (w % 1 || d % 1 || w < 2 || d < 2 || side % 2) bad.push(`cage ${q.id}: the side with the gate is ${side} m wide, it has to be an even number, and both sides whole ones from 2`); }
  for (const k of c.bait?.calls || []) if (!c.animals[k]?.hunts || !kinds[k]?.dmg) bad.push(`bait calls ${k}, which hunts nothing or does not bite`);
  if (!c.foes.all) bad.push('foes needs an entry "all"'); for (const [k, n] of Object.entries(c.foes)) { if (k !== 'all' && !traits.includes(k)) bad.push(`foes: ${k} is neither a rank nor a trait`); num(k, 'joins', n.joins, 0, 1); num(k, 'flanks', n.flanks, 0, 1); num(k, 'retreats', n.retreats, 0, .9); num(k, 'remembers', n.remembers, 0, 600); } return bad;
}
