// The same powers in a fight in turns, on square tiles of one metre. A state and a move give a new state and a list of events, so the preview is the move itself.
// Pure, and the state is plain JSON: keep it in a History of modules/tactics, play the events on a Reel. This file knows neither.
import { hyp } from '../../src/util';
import { deeds, holds, mem, meet, plan, struck, weather, type Book, type Deed, type Mem, type P2, type Stage, type Unit } from './core';

/** seconds that pass in one turn, and how much of the damage of real time a piece takes */ export const TURN = 3, HURT = 0.5;
export interface Piece extends Unit { id: string; side: string; stam: number; stamMax?: number; /** seconds left of each ail */ ails: Record<string, number>; /** wet, oiled and the like, in seconds */ tags: Record<string, number>; /** seconds until a power can be used again */ rest: Record<string, number>; mem: Mem; /** where its fear came from */ fled?: P2; /** what it suffered while it echoes */ sum?: number; strong?: boolean }
export interface State { all: Piece[]; w: number; h: number; walls: P2[]; /** 'x,y' to what lies there and for how many seconds: fire, water, rot, frost, smoke, metal */ ground: Record<string, Record<string, number>>; /** what is true everywhere, such as rain or night */ sky: string[]; seed: number; t: number }
export interface Move { who: string; power: string; at: P2; /** how strong, 1 when left out */ k?: number }
export type Event = { t: 'cast'; who: string; power: string; x: number; y: number; from: P2; end: P2; spots: P2[]; links: P2[] } | { t: 'zap'; x: number; y: number; fx: number; fy: number; el: string } | { t: 'ring'; x: number; y: number; r: number; el: string } | { t: 'hit'; who: string; n: number; el: string } | { t: 'heal'; who: string; n: number } | { t: 'ail'; who: string; ail: string; secs: number } | { t: 'ends'; who: string; ail: string } | { t: 'move'; who: string; path: P2[]; why: 'push' | 'fear' } | { t: 'ground'; x: number; y: number; what: string; secs: number } | { t: 'combo'; who: string; id: string } | { t: 'gone'; who: string };
export interface Result { state: State; events: Event[] }

export type Start = Partial<Piece> & { id: string; x: number; y: number; hp: number; side: string };
export function begin(all: Start[], o: Partial<State> = {}): State { return { w: 8, h: 8, walls: [], ground: {}, sky: [], seed: 1, t: 0, ...o, all: all.map((p) => ({ hpMax: p.hp, stam: 100, ails: {}, tags: {}, rest: {}, mem: mem(), ...p })) }; }
const copy = (s: State): State => JSON.parse(JSON.stringify(s)), key = (x: number, y: number) => Math.round(x) + ',' + Math.round(y);
export const find = (s: State, id: string) => s.all.find((p) => p.id === id);
const inside = (s: State, x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h, solid = (s: State, x: number, y: number) => s.walls.some((q) => q.x === x && q.y === y);
export const free = (s: State, x: number, y: number) => inside(s, x, y) && !solid(s, x, y) && !s.all.some((p) => !p.dead && p.x === x && p.y === y);

export function stage(s: State): Stage {
  return {
    units: () => s.all, side: (u) => (u as Piece).side,
    sees(a, b) { const l = hyp(b.x - a.x, b.y - a.y), n = Math.ceil(l * 4); for (let i = 0; i <= n; i++) { const q = n ? i / n : 0; if (solid(s, Math.round(a.x + (b.x - a.x) * q), Math.round(a.y + (b.y - a.y) * q))) return false; } return true; },
    has(who, at, tag) { const p = who as Piece | null, G = s.ground[key(at.x, at.y)]; if (p?.ails[tag]) return p.ails[tag]; if (p?.tags[tag]) return p.tags[tag]; if (tag === 'hurt') return p && p.hp < p.hpMax / 2 ? 1 : 0; if (tag === 'strong') return p?.strong ? 1 : 0; if (tag === 'wet' && G?.water) return G.water; return G?.[tag] || (s.sky.includes(tag) ? 1 : 0); },
    rnd() { s.seed = (s.seed * 16807 + 11) % 2147483647; return s.seed / 2147483647; },
  };
}
/** can this piece use it now: alive, able, rested, and it can pay */
export function can(B: Book, s: State, who: string, power: string): boolean {
  const p = find(s, who), d = B.powers[power]; if (!p || p.dead || !d || (p.rest[power] || 0) > 0 || p.stam < (d.cost?.stam || 0) || p.hp <= (d.cost?.hp || 0) * HURT) return false; for (const a in p.ails) if (B.ails[a]?.holds || B.ails[a]?.flees) return false; return holds(stage(s), Array.isArray(d.if) ? d.if.filter((t) => t.replace('!', '').startsWith('me.')) : d.if?.replace('!', '').startsWith('me.') ? d.if : undefined, p, p, p);
}
/** the tiles it can be aimed at */
export function aims(B: Book, s: State, who: string, power: string): P2[] {
  const p = find(s, who), d = B.powers[power], out: P2[] = [], S = stage(s); if (!p || !d) return out; if (d.shape === 'self' || d.shape === 'ring' && d.reach === 0) return [{ x: p.x, y: p.y }];
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const l = hyp(x - p.x, y - p.y); if (l > 0.1 && l <= d.reach + 0.3 && !solid(s, x, y) && S.sees(p, { x, y })) out.push({ x, y }); } return out;
}
/** the tiles it will cover when it is aimed there */
export function tiles(B: Book, s: State, m: Move): P2[] {
  const p = find(s, m.who), d = B.powers[m.power], out: P2[] = [], S = stage(s); if (!p || !d) return out; if (d.shape === 'self') return [{ x: p.x, y: p.y }];
  if (d.shape === 'bolt' || d.shape === 'chain' || d.shape === 'touch') { const h = struck(d, p, p, m.at, S), L = d.shape === 'chain' ? h.links : [p, h.end], had = new Set<string>(); for (let i = 1; i < L.length; i++) { const l = hyp(L[i].x - L[i - 1].x, L[i].y - L[i - 1].y); for (let q = 0; q <= l; q += 0.5) { const x = Math.round(L[i - 1].x + (L[i].x - L[i - 1].x) * (l ? q / l : 0)), y = Math.round(L[i - 1].y + (L[i].y - L[i - 1].y) * (l ? q / l : 0)); if (!had.has(key(x, y)) && !(x === p.x && y === p.y) && inside(s, x, y)) { had.add(key(x, y)); out.push({ x, y }); } } } for (const u of h.who) if (!had.has(key(u.x, u.y))) out.push({ x: u.x, y: u.y }); return out; }
  const all: Unit[] = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (!solid(s, x, y)) all.push({ id: key(x, y), x, y, hp: 1, hpMax: 1, r: 0.15 });
  return struck({ ...d, target: 'all' }, p, p, m.at, { ...S, units: () => all }).who.map((u) => ({ x: u.x, y: u.y }));
}

// ---------- what happens ----------
/** gives an ail, in seconds */
export function put(B: Book, s: State, who: string, ail: string, secs: number, ev: Event[] = [], from?: P2) {
  const p = find(s, who), A = B.ails[ail]; if (!p || p.dead || !A) return; const v = Math.min(secs || A.secs, A.most ?? 1e9) * (p.strong && (A.holds || A.flees) ? 0.35 : 1); if (ail === 'burn') { delete p.ails.chill; delete p.ails.freeze; } if (ail === 'chill' || ail === 'freeze') delete p.ails.burn;
  if (A.flees && from) p.fled = { x: from.x, y: from.y }; if (A.echoes && !p.ails[ail]) p.sum = 0; p.ails[ail] = Math.max(p.ails[ail] || 0, v); ev.push({ t: 'ail', who, ail, secs: v });
}
const end = (p: Piece, ail: string, ev: Event[]) => { if (!p.ails[ail]) return; delete p.ails[ail]; ev.push({ t: 'ends', who: p.id, ail }); };
/** damage as in real time; a piece takes HURT of it */
function hurt(B: Book, s: State, p: Piece, n: number, el: string, ev: Event[], shared = false) {
  if (p.dead || n <= 0) return; for (const a in p.ails) if (B.ails[a]?.wakes) { n *= B.ails[a].wakes!; end(p, a, ev); } const v = Math.max(1, Math.round(n * HURT)); p.hp = Math.max(0, p.hp - v); if (p.sum !== undefined) p.sum += v / HURT; ev.push({ t: 'hit', who: p.id, n: v, el });
  if (!shared) for (const a in p.ails) { const k = B.ails[a]?.binds; if (k) for (const q of s.all) if (q !== p && !q.dead && q.ails[a]) hurt(B, s, q, n * k, el, ev, true); } if (!p.hp) { p.dead = true; ev.push({ t: 'gone', who: p.id }); }
}
function slide(B: Book, s: State, p: Piece, dx: number, dy: number, n: number, ev: Event[]) {
  const l = hyp(dx, dy); if (l < 0.05 || p.dead) return; const path = [{ x: p.x, y: p.y }], sx = Math.abs(dx) / l > 0.38 ? Math.sign(dx) : 0, sy = Math.abs(dy) / l > 0.38 ? Math.sign(dy) : 0; for (let i = 0; i < n; i++) { if (!free(s, p.x + sx, p.y + sy)) { if (i === 0 && n > 1) hurt(B, s, p, 6, 'force', ev); break; } p.x += sx; p.y += sy; path.push({ x: p.x, y: p.y }); } if (path.length > 1) ev.push({ t: 'move', who: p.id, path, why: 'push' });
}
/** the ground within r of a place */
function lay(s: State, at: P2, r: number, what: string, secs: number, ev: Event[]) { for (let y = Math.floor(at.y - r); y <= at.y + r + 1; y++) for (let x = Math.floor(at.x - r); x <= at.x + r + 1; x++) if (inside(s, x, y) && !solid(s, x, y) && hyp(x - at.x, y - at.y) <= r + 0.15) { const G = (s.ground[key(x, y)] ||= {}); if (what === 'fire') delete G.water; if (what === 'water') delete G.fire; G[what] = Math.max(G[what] || 0, secs); ev.push({ t: 'ground', x, y, what, secs }); } }
function carry(B: Book, s: State, L: Deed[], el: string, ev: Event[]) {
  for (const d of L.sort((a, b) => a.wait - b.wait)) {
    const p = d.who as Piece | undefined; switch (d.do) {
      case 'hurt': if (p) hurt(B, s, p, d.n, el, ev); break; case 'ail': if (p) put(B, s, p.id, d.ail!, d.secs || (B.ails[d.ail!]?.secs || 0) * d.k, ev, { x: d.fx, y: d.fy }); break; case 'cure': if (p) for (const a of d.ail ? [d.ail] : Object.keys(p.ails)) end(p, a, ev); break;
      case 'heal': if (p && !p.dead) { const n = Math.min(p.hpMax - p.hp, Math.round(d.n * HURT)); p.hp += n; ev.push({ t: 'heal', who: p.id, n }); } break; case 'push': if (p) slide(B, s, p, (p.x - d.fx) * Math.sign(d.n), (p.y - d.fy) * Math.sign(d.n), Math.max(1, Math.round(Math.abs(d.n) / 4)), ev); break;
      case 'zap': ev.push({ t: 'zap', x: d.x, y: d.y, fx: d.fx, fy: d.fy, el }); break; case 'ring': ev.push({ t: 'ring', x: d.x, y: d.y, r: d.r, el }); break; case 'fire': lay(s, d, d.r || 0.5, 'fire', d.secs || 5, ev); break; case 'cloud': lay(s, d, d.r || 2, d.what || 'rot', d.secs || 6, ev); break;
      case 'spill': if (d.what === 'water') { const r = d.r || 1.5; lay(s, d, r, 'water', 40, ev); for (const q of s.all) if (hyp(q.x - d.x, q.y - d.y) <= r + 0.3) q.tags.wet = 15; } else if (d.what === 'fuel' || d.what === 'oil') lay(s, d, d.r || 1.5, 'oil', 40, ev); break;
      case 'live': { const seen = new Set<string>(), todo = [key(d.x, d.y)]; while (todo.length) { const k = todo.pop()!, G = s.ground[k]; if (seen.has(k) || !(G?.water || G?.metal)) continue; seen.add(k); const [x, y] = k.split(',').map(Number); todo.push(key(x + 1, y), key(x - 1, y), key(x, y + 1), key(x, y - 1)); } for (const q of s.all) if (!q.dead && seen.has(key(q.x, q.y))) { hurt(B, s, q, 14, 'spark', ev); put(B, s, q.id, 'stun', 1, ev); } break; }
      case 'blast': ev.push({ t: 'ring', x: d.x, y: d.y, r: d.r || 2, el }); for (const q of s.all) { const l = hyp(q.x - d.x, q.y - d.y), r = d.r || 2; if (!q.dead && l <= r + 0.3) { hurt(B, s, q, d.n * (1 - l / r * 0.5), el, ev); slide(B, s, q, q.x - d.x, q.y - d.y, 1, ev); } } break;
    }
  }
}
/** what the ails on every body make of each other, at most three times over */
function combine(B: Book, s: State, ev: Event[]) { for (let deep = 0; deep < 3; deep++) { let any = false; const S = stage(s); for (const p of s.all) { if (p.dead) continue; for (const c of meet(B, p.mem, (t) => S.has(p, p, t), s.t)) { any = true; ev.push({ t: 'combo', who: p.id, id: c.id }); for (const a of c.spends || []) end(p, a, ev); carry(B, s, deeds(c.do, { by: null, from: p.fled || p, who: [p], spots: [{ x: p.x, y: p.y }] }, 1, S), B.ails[c.b]?.element || B.ails[c.a]?.element || 'force', ev); } } if (!any) return; } }

/** A piece uses a power. Throws when it cannot: ask can() first. The state it is given stays as it is. */
export function use(B: Book, was: State, m: Move): Result {
  if (!can(B, was, m.who, m.power)) throw Error(`${m.who} cannot use ${m.power} now`); const s = copy(was), ev: Event[] = [], p = find(s, m.who)!, d0 = B.powers[m.power], S = stage(s); p.stam -= d0.cost?.stam || 0; p.hp = Math.max(1, p.hp - Math.round((d0.cost?.hp || 0) * HURT)); p.rest[m.power] = d0.time.rest;
  let from: P2 = { x: p.x, y: p.y }, last: P2 = from; const dir = { x: m.at.x - p.x, y: m.at.y - p.y };
  for (const q of plan(B, m.power)) {
    const d = B.powers[q.id]; if (q.on) from = last; else from = { x: p.x, y: p.y }; if (p.dead || q.if && !holds(S, q.if, null, from, p)) continue; const w = weather(B.elements[d.element], S, from), D = { ...d, reach: d.reach * w.reach }, h = struck(D, p, from, q.on ? { x: from.x + dir.x, y: from.y + dir.y } : m.at, S); last = h.end; if (d.element === 'fire') for (const u of h.who as Piece[]) if (u.tags.wet && (u.tags.wet -= 5) <= 0) delete u.tags.wet;
    ev.push({ t: 'cast', who: p.id, power: q.id, x: m.at.x, y: m.at.y, from, end: h.end, spots: h.spots, links: h.links.map((l) => ({ x: l.x, y: l.y })) }); carry(B, s, deeds(d.do, { by: p, from, who: h.who, spots: h.spots, mid: h.mid }, m.k ?? 1, S, w), d.element, ev); combine(B, s, ev);
  } return { state: s, events: ev };
}
/** The turn of a piece begins: what it has works on it, the frightened run, and `skip` says it can do nothing else this time. */
export function tick(B: Book, was: State, who: string): Result & { skip: boolean } {
  const s = copy(was), ev: Event[] = [], p = find(s, who); if (!p || p.dead) return { state: s, events: ev, skip: true }; const part = TURN / Math.max(1, s.all.filter((q) => !q.dead).length); s.t += part;
  for (const k in s.ground) { const G = s.ground[k]; for (const w in G) if (w !== 'metal' && (G[w] -= part) <= 0) delete G[w]; if (!Object.keys(G).length) delete s.ground[k]; }
  const G = s.ground[key(p.x, p.y)]; if (G?.water) p.tags.wet = 9; if (G?.fire && !G.water) put(B, s, who, 'burn', 4, ev); if (G?.rot) put(B, s, who, 'poison', 3, ev); if (G?.frost) put(B, s, who, 'chill', 3, ev); combine(B, s, ev); let skip = false;
  for (const a of Object.keys(p.ails)) {
    const A = B.ails[a], left = p.ails[a]; if (!A || !left || p.dead) continue; if (A.hurt) hurt(B, s, p, A.hurt * Math.min(TURN, left), A.element, ev); if (A.holds) skip = true;
    if (A.flees && !p.dead) { skip = true; const from = p.fled || p, path = [{ x: p.x, y: p.y }]; for (let i = 0; i < 3; i++) { let best: P2 | null = null, far = hyp(p.x - from.x, p.y - from.y); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const l = hyp(p.x + dx - from.x, p.y + dy - from.y); if (l > far && free(s, p.x + dx, p.y + dy)) { far = l; best = { x: p.x + dx, y: p.y + dy }; } } if (!best) break; p.x = best.x; p.y = best.y; path.push(best); if (A.spreads) for (const q of s.all) if (q !== p && !q.dead && q.side === p.side && !q.ails[A.spreads.ail] && hyp(q.x - p.x, q.y - p.y) < 1.5) put(B, s, q.id, A.spreads.ail, A.spreads.secs, ev); } if (path.length > 1) ev.push({ t: 'move', who, path, why: 'fear' }); }
    if (!p.dead && p.ails[a] !== undefined && (p.ails[a] = left - TURN) <= 0.01) { const sum = p.sum || 0; end(p, a, ev); if (A.echoes) { p.sum = undefined; hurt(B, s, p, sum * A.echoes, A.element, ev); } }
  }
  for (const t in p.tags) if ((p.tags[t] -= TURN) <= 0) delete p.tags[t]; for (const r in p.rest) if ((p.rest[r] -= TURN) <= 0) delete p.rest[r]; if (!p.dead) p.stam = Math.min(p.stamMax ?? 100, p.stam + 12); combine(B, s, ev); return { state: s, events: ev, skip };
}
