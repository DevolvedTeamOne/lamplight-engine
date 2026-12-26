// Buildings that break. A blow comes in as the event 'impact', finds the wall, window, door or fence it meets, and wears it down in steps:
// cracked, a hole to climb through, a way to walk through, and nothing left above it. Off until a game sets g.breaking.
// A hole is an ordinary broken window or archway to everything else in the engine, so sight, sound, light, shots and path finding need no code of their own.
// The rules themselves are in damage.ts and matter.ts. How it looks is in ruins.ts. What stays is world.scars, one number per piece of wall.
import { LH, type Breaking, type Building, type Impact } from './api';
import { MATTER, felt, type By, type Matter } from './matter';
import { clamp, hash, hyp } from './util';
import { SIZE, Scar, WALLS, blow, matterOf, scarOf, stageOf, toughness, wasOf, wornOf } from './damage';

export type Side = 'n' | 'w';
/** One metre of wall: the north or west side of a tile. */
export interface Piece { x: number; y: number; d: Side }
/** edges nobody has to break to get past */ const PASS = new Set([0, 5, 12]);
/** A vehicle slower than this, in metres a second, only bumps into a wall. `REACH` is how much of a blast gets to the floor above and below. */
export const RAM = 4, REACH = { r: 0.6, dmg: 0.4 };
/** a vehicle in front of a wall. front: metres from its middle to the end that goes first, below 0 when it backs up. force: damage for each metre a second */
export interface Rammer { x: number; y: number; a: number; front: number; half: number; vx: number; vy: number; force: number }

export class Wreck {
  /** how far each piece is worn, from 0 to 1, for the ones that were hit since the game was opened */ private worn = new Map<string, number>();
  private quiet = 0;
  /** who struck, while an impact is worked out; null for the player and for things */ private who: any = null;
  constructor(private g: any) { g.bus.on('impact', (e: Impact) => { if (g.breaking) this.impact(e); }); }
  reset() { this.worn.clear(); }
  /** a piece is whole again: its scar goes with setEdge(), and here the blows it took */ mend(p: Piece) { this.worn.delete(p.x + ',' + p.y + p.d + this.g.world.tag); this.g.signs.clear(p); }
  /** how far a piece is worn, 0 to 1 */ wear(p: Piece) { return this.worn.get(p.x + ',' + p.y + p.d + this.g.world.tag) || 0; }

  private houses(p: Piece): [Building | null, Building | null] { const w = this.g.world; return [w.building(p.x - (p.d === 'w' ? 1 : 0), p.y - (p.d === 'n' ? 1 : 0)), w.building(p.x, p.y)]; }
  middle(p: Piece) { return { x: p.x + (p.d === 'n' ? 0.5 : 0), y: p.y + (p.d === 'w' ? 0.5 : 0) }; }
  /** what a piece is made of right now, or null where nothing stands */
  matter(p: Piece): { id: string; m: Matter; tough: number } | null {
    const code = this.g.world.edge(p.x, p.y, p.d); if (!code || code === 12 || code === 15) return null;
    const own = this.g.world.madeAt(p.x, p.y, p.d), id = (own && (code !== 2 || own.matter === 'glass') && own.matter) || matterOf(code, ...this.houses(p)), m = MATTER[id]; return { id, m, tough: own?.tough ?? toughness(m, code) };
  }

  /** Something struck. Returns how many pieces gave way. */
  impact(e: Impact): number { this.who = e.by && e.by !== this.g.player ? e.by : null; try { return this.strike(e); } finally { this.who = null; } }
  private strike(e: Impact): number {
    if (e.kind === 'blast') return this.blast(e.x, e.y, e.r || 3, e.dmg); if (e.r) return this.around(e, e.r);
    const by = e.kind as By, c = Math.cos(e.a), s = Math.sin(e.a); let n = 0;
    if (by === 'gun' && e.x0 !== undefined) for (const p of this.across(e.x0, e.y0!, e.x, e.y)) if (this.g.world.edge(p.x, p.y, p.d) === 2) n += +this.hit(p, e.dmg, by, e.a); // glass does not stop a bullet
    if (e.hit) return n;
    const p = by === 'melee' ? this.g.edgeBetween(this.g.player.x, this.g.player.y, e.x, e.y) : this.across(e.x - c * 0.2, e.y - s * 0.2, e.x + c * 0.3, e.y + s * 0.3)[0];
    return p ? n + +this.hit(p, e.dmg * (e.heavy ? 1.2 : 1), by, e.a) : n;
  }
  /** fire, acid or a fallen tree over a place: everything within reach takes it, less further out */
  private around(e: Impact, r: number): number { const n = Math.ceil(r), L: [Piece, number][] = []; for (let j = Math.floor(e.y) - n; j <= e.y + n; j++) for (let i = Math.floor(e.x) - n; i <= e.x + n; i++) for (const d of ['n', 'w'] as const) { const p = { x: i, y: j, d }, m = this.middle(p), s = hyp(m.x - e.x, m.y - e.y); if (s <= r && this.g.world.edge(i, j, d)) L.push([p, e.dmg * (1 - (s / r) * 0.5)]); } let k = 0; for (const [p, d] of L) k += +this.hit(p, d, e.kind as By, e.a); return k; }
  /** Every standing piece a straight line crosses, nearest first. */
  across(x0: number, y0: number, x1: number, y1: number): Piece[] {
    const w = this.g.world, L: Piece[] = [], n = Math.max(2, Math.ceil(hyp(x1 - x0, y1 - y0) * 8)); let i = Math.floor(x0), j = Math.floor(y0);
    for (let k = 1; k <= n; k++) { const a = Math.floor(x0 + ((x1 - x0) * k) / n), b = Math.floor(y0 + ((y1 - y0) * k) / n); if (a !== i) { const p = { x: Math.max(a, i), y: j, d: 'w' as Side }; if (w.edge(p.x, p.y, 'w')) L.push(p); } if (b !== j) { const p = { x: a, y: Math.max(b, j), d: 'n' as Side }; if (w.edge(p.x, p.y, 'n')) L.push(p); } i = a; j = b; }
    return L;
  }
  /** what the game says about a piece: 0 for no, 1 for yes, or how much of the damage counts */
  may(p: Piece, code = this.g.world.edge(p.x, p.y, p.d), id = matterOf(code, ...this.houses(p))): number { const g = this.g, h = this.houses(p); return !g.breaking ? 0 : g.breaking.can ? +g.breaking.can({ ...p, lv: g.world.cur, code, matter: id, building: h[1] || h[0] }) : 1; }
  /** would a blow like this do anything at all */
  feels(p: Piece, dmg: number, by: By) { const q = this.matter(p); return !!q && felt(q.m, dmg, by) * this.may(p) > 0; }
  /** how much more damage of one kind opens a way here. A window and boards have a wall around them */
  private left(p: Piece, by: By): number {
    const w = this.g.world, code = w.edge(p.x, p.y, p.d), q = this.matter(p), old = w.scar(p.x, p.y, p.d); if (!q || PASS.has(code)) return 0;
    const k = wornOf({ code, scar: old, worn: this.wear(p) }), rest = (m: Matter, t: number) => t / ((m.weak[by] ?? 1) * this.may(p) || 1e-9), n = rest(q.m, q.tough * Math.max(0, 1 - k)); if (code !== 2 && code !== 8) return n;
    const wall = MATTER[matterOf(3, ...this.houses(p))]; return n + rest(wall, wall.tough * SIZE[3]);
  }
  /**
   * A vehicle drives at whatever stands in front of it, over its whole width. Null when nothing does. through: the way is free now.
   * cost: how much of its force that took, from 0 to 1. Fences, hedges and gates are not asked for here: vehicles have their own rule for them.
   */
  ram(o: Rammer): { through: boolean; cost: number; stuff: string } | null {
    const w = this.g.world, sp = hyp(o.vx, o.vy); if (sp < RAM) return null; const c = Math.cos(o.a), s = Math.sin(o.a), nose = o.front + Math.sign(o.front) * (0.12 + sp / 60), lo = Math.min(o.front * 0.4, nose), hi = Math.max(o.front * 0.4, nose);
    const X = o.x + c * o.front, Y = o.y + s * o.front, n = Math.ceil(o.half) + 2, L: { p: Piece; dmg: number }[] = [], doors: { p: Piece; dmg: number }[] = [];
    for (let j = Math.floor(Y) - n; j <= Y + n; j++) for (let i = Math.floor(X) - n; i <= X + n; i++) for (const d of ['n', 'w'] as const) {
      const code = w.edge(i, j, d); if (!code || code === 12 || code === 15 || code === 6 || code === 7 || code === 9 || code === 10 || code === 14) continue; let near = 9;
      for (let k = 0; k <= 4; k++) { const dx = i + (d === 'n' ? k / 4 : 0) - o.x, dy = j + (d === 'w' ? k / 4 : 0) - o.y, u = dx * c + dy * s; if (u >= lo && u <= hi) near = Math.min(near, Math.abs(dy * c - dx * s)); } if (near > o.half - 0.02) continue;
      // only the speed towards a wall counts, so nobody breaks one by scraping along it; a wall met end on, in front of the hood, takes it all
      const v = d === 'n' ? o.vy : o.vx, along = Math.abs(v) / sp, k = along < 0.26 ? +(near < o.half * 0.6) : v * (d === 'n' ? j - o.y : i - o.x) > 0 ? along : 0; if (k * sp < RAM) continue;
      (code === 5 ? doors : L).push({ p: { x: i, y: j, d }, dmg: k * sp * o.force });
    }
    if (!L.length) return null; const a = Math.atan2(o.vy, o.vx); let cost = 0, most = -1, stuff = '', through = true;
    for (const { p, dmg } of [...L, ...doors].sort((u, v) => v.dmg - u.dmg)) {
      const code = w.edge(p.x, p.y, p.d), need = this.left(p, 'car'), k = Math.min(1, need / dmg); if (k > most) { most = k; stuff = this.matter(p)?.id || stuff; } cost += k; this.hit(p, dmg, 'car', a);
      if (code === 8 && w.edge(p.x, p.y, p.d) === 3) this.hit(p, dmg * 0.8, 'car', a); if (!PASS.has(w.edge(p.x, p.y, p.d))) through = false;
    }
    return { through, cost: cost / (L.length + doors.length), stuff };
  }
  /** Wears one piece down. Returns true when it changed. */
  hit(p: Piece, dmg: number, by: By, a = 0): boolean {
    const g = this.g, w = g.world, what = this.matter(p); if (!what) return false; const { m, id, tough } = what, at = this.middle(p), code = w.edge(p.x, p.y, p.d);
    const d = felt(m, dmg, by) * this.may(p, code, id);
    if (by === 'melee') { g.fx.burst(m.burst, at.x, at.y, 1.1, d ? 7 : 3); g.sound.play(m.hit, { ...at, vol: d ? 1 : 0.5 }); g.fx.shake(d ? 0.25 : 0.12); if (d) { g.fx.stop(0.04); g.noise(at.x, at.y, 15, 'player'); } } else if (by === 'gun' && code !== 2) g.fx.burst(m.burst, at.x, at.y, 1.2, 3);
    if (!d) return false;
    const key = p.x + ',' + p.y + p.d + w.tag, q = blow({ code, scar: w.scar(p.x, p.y, p.d), worn: this.worn.get(key) || 0 }, tough, d); if (q.worn) this.worn.set(key, q.worn); else this.worn.delete(key); if (!q.stage) return false;
    if (code === 2) { w.setEdge(p.x, p.y, p.d, 3); w.mark('brokenglass', at.x + (p.d === 'w' ? 0.4 : 0), at.y + (p.d === 'n' ? 0.4 : 0), 0.95); this.tell(p, at, id, by, a, q.stage, 'glass'); g.bus.emit('glass', at); if (d - tough > MATTER.wood.min && by !== 'gun' && by !== 'melee' && by !== 'claw') this.hit(p, dmg * 0.8, by, a); return true; }
    this.set(p, q.code, q.scar); if (q.stage === Scar.Open && WALLS.has(wasOf(q.scar))) this.sag(p); this.tell(p, at, id, by, a, q.stage); return true;
  }
  /** true while a piece is being worn, not mended */ wearing = false;
  private set(p: Piece, code: number, scar: number) { this.wearing = true; this.g.world.setEdge(p.x, p.y, p.d, code); this.wearing = false; this.g.world.setScar(p.x, p.y, p.d, scar); }
  /** Three open metres in a row hold nothing up: what hung above them comes down. A storey above keeps it where it is. */
  private sag(p: Piece) {
    const w = this.g.world, [a, b] = this.houses(p), h = b || a; if (h && w.cur < (w.tops.get(h.id) || 0)) return; const dx = p.d === 'n' ? 1 : 0, dy = 1 - dx, run: Piece[] = [p];
    for (const s of [-1, 1]) for (let i = 1; i < 40; i++) { const q = { x: p.x + dx * i * s, y: p.y + dy * i * s, d: p.d }; if (stageOf(w.scar(q.x, q.y, q.d)) < Scar.Open) break; run.push(q); }
    if (run.length < 3) return; for (const q of run) { const s = w.scar(q.x, q.y, q.d); if (stageOf(s) === Scar.Razed || !WALLS.has(wasOf(s))) continue; this.set(q, 0, scarOf(wasOf(s), Scar.Razed)); const at = this.middle(q); this.g.fx.burst('dust', at.x, at.y, 2, 10, { sp: 1.5, up: 0.3 }); }
  }
  private tell(p: Piece, at: { x: number; y: number }, id: string, by: By, a: number, stage: number, only = '') {
    const g = this.g, m = MATTER[id], big = stage >= Scar.Hole, up = (g.world.cur - g.world.level) * LH; /* what breaks upstairs rains down, what breaks below is not seen */ if (up >= 0) g.fx.burst(m.burst, at.x, at.y, 1.2 + up, big ? 20 : 8, { sp: big ? 3.5 : 2, ...(by === 'melee' ? {} : { a }) }); if (up >= 0 && big && m.weight > 0.8 && !only) g.fx.burst('dust', at.x, at.y, 0.6 + up, 14, { sp: 1.6 });
    if (big && this.quiet !== g.frame) { this.quiet = g.frame; g.sound.play(m.snap === 'blast' ? 'quake' : m.snap, { ...at, vol: by === 'blast' ? 0.6 : 1 }); g.noise(at.x, at.y, only ? 19 : 22, !this.who && (by === 'melee' || by === 'gun') ? 'player' : 'crash'); }
    g.bus.emit('broke', { what: 'edge', ...at, lv: g.world.cur, piece: p, building: (this.houses(p)[1] || this.houses(p)[0])?.id ?? null, stuff: id, by, who: this.who, a, stage });
  }
  /** A blast wears down everything it can see, and a third as much of what stands behind something. The floors above and below get a weaker one. */
  blast(x: number, y: number, r: number, dmg: number): number {
    const w = this.g.world, l = w.cur; let k = this.burst(x, y, r, dmg); if (r >= 2) for (const n of [l + 1, l - 1]) if (w.layers.has(n)) k += w.at(n, () => this.burst(x, y, r * REACH.r, dmg * REACH.dmg)); if (k) this.g.bus.emit('breach', { x, y, n: k }); return k;
  }
  private burst(x: number, y: number, r: number, dmg: number): number {
    const w = this.g.world, q = r * 0.95, n = Math.ceil(q), L: [Piece, number, number][] = [];
    for (let j = Math.floor(y) - n; j <= y + n; j++) for (let i = Math.floor(x) - n; i <= x + n; i++) for (const d of ['n', 'w'] as const) {
      const c = w.edge(i, j, d); if (!c || c === 12) continue; const p = { x: i, y: j, d }, m = this.middle(p), s = hyp(m.x - x, m.y - y); if (s > q) continue;
      const open = s < 0.6 || w.cast(x, y, (m.x - x) / s, (m.y - y) / s, s) >= s - 0.12; L.push([p, dmg * (1 - clamp(s / q) * 0.65) * (open ? 1 : 0.35), Math.atan2(m.y - y, m.x - x)]);
    }
    let k = 0; for (const [p, d, a] of L.sort((u, v) => v[1] - u[1])) k += +this.hit(p, d * (0.9 + 0.2 * hash(p.x, p.y, p.d === 'n' ? 401 : 402)), 'blast', a); return k;
  }
}
