// How things react: spilled fuel, water, ice, gas and current, and everybody who gets into them. data.ts holds the lists, sim.ts the ground, bodies.ts the living, look.ts the pictures; this file joins them to the game. README.md says how to use it.
import type { Actor, Game, Module } from '../../src/api';
import { BINDS } from '../../src/binds';
import * as pix from '../../src/pix';
import { TEX, T } from '../../src/tex';
import { angDiff, clamp, hyp, R } from '../../src/util';
import { type Coat, coat, feel, slide, splash } from './bodies';
import { FLOORS, LEAKS, type Leak, MATTER, PROPS_OF, type Rule, RULES, type Stuff, STUFFS, type Take } from './data';
import { Look } from './look';
import { Book, check, feeds, Field, type Happening, type Spot, stream, TICK, type Tile, type Weather } from './sim';
export type { Coat, Leak, Rule, Stuff, Take };
export { check, FLOORS, LEAKS, MATTER, PROPS_OF, RULES, STUFFS };

const KEY = 'KeyO';
export interface Options {
  /** more stuffs, or other numbers for one that exists */ stuffs?: Record<string, Stuff>; /** they count before the ones in data.ts. A rule with the id of one of those takes its place */ rules?: Rule[]; /** how solid things take it */ matter?: Record<string, Take>; /** surface of game/art.ts to matter */ floors?: Record<string, string>; /** prop to matter */ props?: Record<string, string>; /** what runs out of a broken prop; null for nothing */ leaks?: Record<string, Leak | null>;
  /** what the player can pour out on the ground: an item, the stuff in it, and litres in one of them. false for nothing */ pour?: { item: string; stuff: string; litres: number } | false;
  /** false: buildings and fences stay whole, whatever burns or eats at them */ wreck?: boolean;
}
export interface Wire { id: string; x: number; y: number; lv: number; /** has its own power: goes on when g.power is false */ own?: boolean; until?: number; by?: string; /** came as an event. Whoever sent it knows whether it is still there, so it is not saved */ told?: boolean }
export type Reactions = Module & {
  book: Book;
  /** Puts litres of something on the ground; it runs on by itself. Whoever stands there is hit by it. */ pour(what: string, x: number, y: number, litres: number, o?: { lv?: number; by?: string }): boolean;
  /** what is there: litres by name, whether it burns, how live it is */ at(x: number, y: number): { stuff: Record<string, number>; fire: number; live: number };
  /** Fire at a place. True when something caught. */ ignite(x: number, y: number, by?: string): boolean; /** takes a stuff away and says how many litres it was */ mop(what: string, x: number, y: number, r: number): number;
  /** a bare live place, or no longer */ wire(id: string, x: number, y: number, o?: { lv?: number; on?: boolean; own?: boolean; secs?: number; by?: string }): void; wires: Map<string, Wire>;
  /** how somebody is: wet, cold, oil from 0 to 1, burn in seconds */ of(a: Actor): Coat; /** the ground of a level, for tests and tools */ field(lv?: number): Field; clear(): void;
};

export function reactions(opt: Options = {}): Reactions {
  const stuffs = { ...STUFFS, ...opt.stuffs }, own = new Set((opt.rules || []).map((r) => r.id)), rules = [...(opt.rules || []), ...RULES.filter((r) => !own.has(r.id))], matter = { ...MATTER, ...opt.matter }, floors = { ...FLOORS, ...opt.floors }, props = { ...PROPS_OF, ...opt.props }, leaks: Record<string, Leak | null> = { ...LEAKS, ...opt.leaks };
  const wrong = check(stuffs, rules, Object.fromEntries(Object.entries(leaks).filter(([, l]) => l)) as any, [floors, props], matter); if (wrong.length) throw new Error('reactions: ' + wrong.join('; '));
  const book = new Book(stuffs, rules, matter), look = new Look(book), can = opt.pour === false ? null : opt.pour || { item: 'fuel', stuff: 'fuel', litres: 5 }; if (can && !BINDS.some((b) => b.id === 'pour')) BINDS.push({ id: 'pour', name: 'Pour out fuel (hold)', key: KEY });
  pix.KEYS['react.pour'] = ['', 'O'];
  let G!: Game, fields = new Map<number, Field>(), wires = new Map<string, Wire>(), runs: { what: string; x: number; y: number; lv: number; n: number; left: number; by?: string }[] = [], coats = new WeakMap<object, Coat>(), acc = 0, beat = 0, jug = 0, eaten = new Map<string, number>(), hot: (Spot & { t: number })[] = [], glow: any = null, said = new Map<string, number>(), sparks: { x: number; y: number; k: number }[] = [], shorted = new Map<string, number>(), blocks = new Map<number, any>(), last = { x: 0, y: 0 }, poured = 0;
  const w = () => G.world as any, lv = () => G.world.level;

  // ---------- the map, as the ground sees it ----------
  /** what each edge code lets through: 0 everything, 1 gas, 2 a trickle, 3 nothing. In the order of Edge in api.ts */ const PASS = [0, 3, 3, 1, 2, 0, 0, 0, 1, 0, 0, 2, 0, 3, 0, 3];
  let tiles = new Map<number, Tile>(), seen = '', roof = -2;
  const ground = { tile(x: number, y: number): Tile | null {
    const W = w(), k = W.idx(x, y); if (k < 0) return null; let t = tiles.get(k); if (t) return t; const m = W.mat[k], ind = (W.fl[k] & 1) === 1, name = TEX[m] || '', b = ind ? W.building(x + 0.5, y + 0.5) : null, wet = m === T.water && !ind ? 1 : 0, flood = (G as any).waters?.at?.(x + 0.5, y + 0.5)?.depth || 0; let take = matter[floors[name]] || matter.stone, metal = floors[name] === 'metal';
    if (b && b.id === roof && take.burns) take = { ...take, burns: 0 }; for (const c of W.cols[k] || []) if (c.p && props[c.p.k] === 'metal') metal = true; const n = W.wn[k], e = W.ww[k]; t = { hole: m === 255 || !!(W.fl[k] & 64), indoor: ind, take, metal, depth: Math.max(wet, flood > 0.03 ? flood : 0), n: PASS[n] ?? 3, w: PASS[e] ?? 3, fenceN: n === 7 || n === 14, fenceW: e === 7 || e === 14 }; tiles.set(k, t); return t;
  } };
  /** forgets what it knew about the map when that has changed. Water of a flood moves without telling, so twice a second it looks again */
  function fresh() { const W = w(), s = `${W.version},${W.wx},${W.wy},${W.level},${beat >> 2}`; if (s === seen) return; seen = s; tiles.clear(); const h = (G as any).home(); roof = (h.lv || 0) === lv() ? (W.building(h.x, h.y)?.id ?? -2) : -2; }
  const field = (l = lv()) => { let f = fields.get(l); if (!f) fields.set(l, (f = new Field(book, ground, stream(77 + l)))); return f; };
  const say = (rule: string, x: number, y: number, by?: string) => { const k = rule + (x >> 3) + ',' + (y >> 3), t = said.get(k) ?? -9; if (G.t - t < 0.6 && G.t >= t) return false; if (said.size > 300) said.clear(); said.set(k, G.t); G.bus.emit('react', { rule, x, y, lv: lv(), by }); return true; };
  const sound = (name: string, x: number, y: number, gap = 0.35, vol = 1) => { const t = said.get(name) ?? -9; if (G.t - t < gap && G.t >= t) return; said.set(name, G.t); G.sound.play(name, { x, y, vol }); };

  // ---------- what comes in ----------
  function pour(what: string, x: number, y: number, litres: number, o: { lv?: number; by?: string } = {}) {
    const l = o.lv ?? lv(), s = stuffs[what]; if (!s || !field(l).pour(what, x, y, Math.min(litres, 400), o.by)) return false; if (l === lv() && litres >= 0.4 && s.phase !== 'gas') for (const a of near(x, y, 0.8)) splash(of(a), s.tags, litres); return true;
  }
  function wire(id: string, x: number, y: number, o: { lv?: number; on?: boolean; own?: boolean; secs?: number; by?: string } = {}) { if (o.on === false) { wires.delete(id); return; } if (Number.isFinite(x + y)) wires.set(id, { id, x, y, lv: o.lv ?? lv(), own: o.own, by: o.by, until: o.secs ? G.t + o.secs : undefined }); }
  /** something broke: whatever was in it runs out */
  function leak(p: any) { const L = leaks[p.k]; if (!L) return; const l = lv(); if (L.what && L.secs) { runs.push({ what: L.what, x: p.x, y: p.y, lv: l, n: L.n, left: L.secs }); if (runs.length > 24) runs.shift(); } else if (L.what) pour(L.what, p.x, p.y, L.n); if (L.live && G.power) { wire('broken.' + w().pkey(p), p.x, p.y, { secs: L.live }); sound('react.arc', p.x, p.y); } }
  const of = (a: object) => { let c = coats.get(a); if (!c) coats.set(a, (c = coat())); return c; };
  /** everybody on this level within r */
  const near = (x: number, y: number, r: number): any[] => { const o: any[] = []; if (hyp(G.player.x - x, G.player.y - y) < r) o.push(G.player); for (const L of [G.foes, G.people, G.animals] as any[][]) for (const a of L) if (!a.dead && !a.riding && Math.abs(a.x - x) < r && Math.abs(a.y - y) < r) o.push(a); return o; };

  // ---------- what goes out ----------
  const clouds: Happening[] = [];
  function happen(e: Happening) {
    const { x, y } = e; if (e.deed === 'blast') { clouds.push(e); return; } if (e.deed === 'eat') { eat(e); return; } if (!say(e.rule, x, y, e.by)) return;
    if (e.deed === 'douse' || e.rule === 'melt' || e.rule === 'fizz') sound('fire.out', x, y, 0.5, e.deed ? 0.8 : 0.4); else if (e.deed === 'flare') { sound('fire.burst', x, y, 0.4); G.fx.burst('ember', x, y, 0.4, 14, { up: 4 }); for (let i = 0; i < 5; i++) (G as any).atmos?.puff('fireball', x + R.r(-0.5, 0.5), y + R.r(-0.5, 0.5), 0.5, { s: 0.25, s1: 0.8, life: 0.8, vz: R.r(1.5, 3) }); G.noise(x, y, 14, 'fire'); }
    else if (e.deed === 'ignite') { if (e.rule !== 'spread') sound('fire.ignite', x, y, 0.6); } else if (e.rule === 'freeze' || e.rule === 'frost') sound('frost.freeze', x, y, 1.4, 0.4);
  }
  /** Gas goes off: one blast where it caught, more where the rest of it hung. */
  function burst(F: Field, e: Happening) {
    const r = clamp(1.3 + Math.cbrt(e.n) * 0.95, 1.6, 6.5), L = F.burst; say(e.rule, e.x, e.y, e.by); G.bus.emit('exploded', { x: e.x, y: e.y, kind: 'gas', by: e.by }); (G as any).blast(e.x, e.y, r, 26 + Math.min(80, e.n * 4), { kind: 'fire', status: { burn: 3 }, safe: false, fuel: 'gas' });
    for (let i = 0; i < Math.min(26, L.length / 3); i++) { const q = L[(R.f() * L.length) | 0]; (G as any).atmos?.puff('fireball', q.x, q.y, R.r(0.3, 1.8), { s: 0.4, s1: 1.4, life: R.r(0.6, 1.2), delay: Math.min(0.5, hyp(q.x - e.x, q.y - e.y) * 0.05), vz: R.r(0.4, 2) }); }
    const at = new Set(L.map((q) => Math.floor(q.x * 2) + ',' + Math.floor(q.y * 2))); for (const a of near(e.x, e.y, 30)) if (at.has(Math.floor(a.x * 2) + ',' + Math.floor(a.y * 2)) && hyp(a.x - e.x, a.y - e.y) > r) harm(a, 24, 'fire', true);
  }
  /** Acid on metal: fences and barrels give way in the end. */
  function eat(e: Happening) {
    say(e.rule, e.x, e.y, e.by); sound('fire.out', e.x, e.y, 1.2, 0.35); if ((G as any).atmos && R.ch(0.1)) (G as any).atmos.puff('steam', e.x, e.y, 0.15, { c: '#c9e07a', s: 0.08, s1: 0.4 }); if (R.ch(0.1)) G.bus.emit('impact', { x: e.x, y: e.y, z: 0.2, r: 0.4, dmg: 6, kind: 'acid', by: e.by });
    if (opt.wreck === false) return; const W = w(), x = Math.floor(e.x), y = Math.floor(e.y), add = (k: string, need: number) => { const v = (eaten.get(k) || 0) + e.n; eaten.set(k, v); if (v < need) return false; eaten.delete(k); return true; };
    for (const [X, Y, d] of [[x, y, 'n'], [x, y, 'w'], [x, y + 1, 'n'], [x + 1, y, 'w']] as const) if (W.edge(X, Y, d) === 7 && (d === 'n' ? Math.abs(e.y - Y) : Math.abs(e.x - X)) < 0.45 && add(X + ',' + Y + d + lv(), matter.metal.acid || 9)) { W.setEdge(X, Y, d, 0); G.fx.burst('spark', e.x, e.y, 0.8, 10); G.sound.play('hit.metal', e); }
    const k = W.idx(x, y); for (const c of (k >= 0 && W.cols[k]) || []) if (c.p && !c.p.tag && props[c.p.k] === 'metal' && leaks[c.p.k] && add(W.pkey(c.p), (matter.metal.acid || 9) * 2)) { W.breakProp(c.p); G.fx.burst('spark', c.p.x, c.p.y, 0.6, 12); G.sound.play('hit.metal', c.p); break; }
  }
  /** Damage that nobody is blamed for. */
  function harm(a: any, dmg: number, kind: string, hard = false) {
    if (a === G.player) { if (!(G.player as any).vehicle) G.hurtPlayer(dmg * (kind === 'power' ? 0.5 : 0.6), null, kind); return; } if (a.pid) { (G as any).hitPerson(a, dmg, { kind: kind === 'fire' ? 'fire' : 'skill', by: 'world', dot: hard ? 0 : 1 }); a.hurtT = G.t; return; } if (a.kind && !a.affix) { (G as any).hurtAnimal(a, dmg, { kind: 'fire' }); return; } G.hurt(a, dmg, { kind: 'fire', quiet: true });
  }

  // ---------- everybody in it ----------
  function bodies(F: Field, wx: Weather) {
    const p = G.player as any, all = near(p.x, p.y, 44), heat = (G.fx as any).fires as any[];
    for (const a of all) {
      const me = a === p; if ((me && (p.vehicle || p.down)) || (a.z || 0) > 0.4) continue; const cell = F.cell(a.x, a.y), t = ground.tile(Math.floor(a.x), Math.floor(a.y)); if (!t) continue; const c = coats.get(a), live = F.live.size ? F.live.get(Math.floor(a.y * 2) * 65536 + Math.floor(a.x * 2)) || 0 : 0, st = a.status, foe = !!st, burning = me ? p.burn > 0 : foe ? !!st.burn : !!c && c.burn > 0;
      // nothing here and nothing on them: that is nearly everybody, nearly always
      if (!cell && !live && !t.depth && !(wx.rain > 0.1 && !t.indoor) && !burning && !(c && (c.wet || c.cold || c.oil || c.burn || c.slip)) && !heat.length) continue;
      const C = c || of(a); let warm = false, flames = !!cell && cell.fire > 0.3; for (const f of heat) { const d = hyp(f.x - a.x, f.y - a.y); if (d < f.r + 2.4) warm = true; if (d < f.r * 0.85 && !f.react) flames = true; }
      const f = feel(C, { cell, depth: t.depth || 0, live, rain: wx.rain, cold: wx.cold, warm, indoor: !!t.indoor, burning, flames }, book, TICK);
      if (f.hiss) { if (R.ch(0.5)) (G as any).atmos?.puff('steam', a.x, a.y, R.r(0.5, 1.4), { s: 0.1, s1: 0.5, life: 1 }); if (say('soaked', a.x, a.y)) sound('fire.out', a.x, a.y, 0.8, 0.6); }
      if (f.burn) { if (me) p.burn = Math.max(0, f.burn > 1 ? Math.max(p.burn, f.burn) : p.burn > 0 ? p.burn + f.burn : 0); else if (foe) { if (st.burn) { st.burn.t += f.burn; if (st.burn.t <= 0) delete st.burn; } else if (f.burn > 1) (G as any).afflict(a, 'burn', f.burn); } else { if (f.burn > 1 && !C.burn) { sound('fire.ignite', a.x, a.y); say('caught', a.x, a.y, cell?.by); } C.burn = Math.max(0, f.burn > 1 ? Math.max(C.burn, f.burn + 2) : C.burn + f.burn); } }
      if (f.acid) harm(a, f.acid * 14, 'poison'); if (f.freeze && foe) (G as any).afflict(a, 'freeze', 2.5); else if (f.chill) { if (me) p.chill = Math.max(p.chill, 0.6); else if (foe && !st.chill && !st.freeze) (G as any).afflict(a, 'chill', 1.5); }
      if (f.shock) shock(a, f.shock, foe, me); if (!foe && !me) { if (C.burn > 0) panic(a, C, F); else if (burning) run(a, clear(a, F), 1.5); } // just put out: away from the flames, not on through them
      // wet people drip, oily ones too
      if (R.ch((C.wet > 0.35 ? 0.12 : 0) * C.wet + (C.oil > 0.3 ? 0.05 : 0)) && !burning) G.fx.burst('drip' as any, a.x + R.r(-0.2, 0.2), a.y + R.r(-0.2, 0.2), R.r(0.3, 1.2), 1, { c: C.oil > C.wet ? '#241c2c' : '#8fb6cc' });
      if (foe && C.slip > 0.3 && !(a.stag > 0) && hyp(a.vx, a.vy) > 1.2 && R.ch(TICK * C.slip * 0.55)) { (G as any).afflict(a, 'stun', 1.1); if (say('slip', a.x, a.y)) G.fx.burst('dust', a.x, a.y, 0.2, 4); }
    }
  }
  function shock(a: any, k: number, foe: boolean, me: boolean) {
    if (!say('shock' + (a.id ?? ''), a.x, a.y)) return; sound('react.arc', a.x, a.y, 0.12); G.fx.burst('spark', a.x, a.y, R.r(0.4, 1.2), 7, { c: '#cfefff', sp: 3 }); sparks.push({ x: a.x, y: a.y, k: 1 }); G.bus.emit('shocked', { a, k });
    if (me) { harm(a, 30 * k, 'power'); a.vx *= 0.1; a.vy *= 0.1; a.chill = Math.max(a.chill, 0.35); G.fx.shake(0.3 * k + 0.1); G.fx.flash(0.12); G.fx.rumble(0.9, 0.9, 140); return; } harm(a, (foe ? 34 : 14) * k, 'power'); if (a.dead) return; if (foe) (G as any).afflict(a, 'stun', 0.5 + k * 0.6); else if (a.pid) { a.vx = a.vy = 0; flee(a, a.x + R.r(-9, 9), a.y + R.r(-9, 9), 3); } else { a.flee = 3; a.fx = a.x + R.r(-1, 1); a.fy = a.y + R.r(-1, 1); }
  }
  const was = new Map<any, { mode: string; tx?: number; ty?: number; until: number }>();
  /** they run for a while, then go on with what they did */
  function flee(o: any, x: number, y: number, secs: number) { if (o.fi || o.mode === 'sit' && o.immortal) return; if (!was.has(o) || o.mode !== 'flee' /* fear or the law had them running first and has let them go since: that is what they go back to, or they would run for ever */) was.set(o, { mode: o.mode, tx: o.tx, ty: o.ty, until: 0 }); const s = G.world.slide(x, y, 0.3); was.get(o)!.until = G.t + secs; o.mode = 'flee'; o.tx = s.x; o.ty = s.y; }
  /** on fire: to the nearest water, or anywhere */
  function panic(a: any, C: Coat, F: Field) {
    C.burn = Math.max(0, C.burn - TICK); for (let i = 0; i < 2; i++) G.fx.burst('ember', a.x, a.y, 1, R.ch(0.3) ? 1 : 0); (G.fx as any).flame(a.x + R.r(-0.18, 0.18), a.y + R.r(-0.18, 0.18), R.r(0.2, a.pid ? 1.3 : 0.7), R.r(0.4, 0.8)); harm(a, 7 * TICK, 'fire'); if (a.dead) return;
    let P = (C as any).to; if (!P || G.t > P.t) { let b: any = null, bd = 14; for (let i = 0; i < 40; i++) { const q = i * 2.4, r = 1.5 + (i / 40) * 11, x = a.x + Math.cos(q) * r, y = a.y + Math.sin(q) * r, wet = (ground.tile(Math.floor(x), Math.floor(y))?.depth || 0) > 0.2 || F.amount('water', x, y) > 0.25; if (wet && r < bd && G.world.ray(a.x, a.y, x, y)) { bd = r; b = { x, y }; } } (C as any).to = P = b ? { ...b, t: G.t + 3 } : { ...clear(a, F), t: G.t + R.r(0.4, 0.9) }; }
    run(a, P, 1.5);
  }
  function run(a: any, P: { x: number; y: number }, secs: number) { if (a.pid) flee(a, P.x, P.y, secs); else { a.flee = secs * 0.7; a.fx = a.x * 2 - P.x; a.fy = a.y * 2 - P.y; } }
  /** a place five steps off, with as little fire and as few walls on the way as there is, and any of those that are equally good */
  function clear(a: any, F: Field): { x: number; y: number } {
    let best = { x: a.x, y: a.y }, least = 1e9; const heat = (G.fx as any).fires as any[], turn = R.r(0, 6.283);
    for (let i = 0; i < 12; i++) {
      const q = turn + i * 0.5236, X = Math.cos(q), Y = Math.sin(q); let bad = R.f() * 0.5 + (G.world.ray(a.x, a.y, a.x + X * 3, a.y + Y * 3) ? 0 : 6);
      for (let d = 0.5; d <= 5; d += 0.5) { const x = a.x + X * d, y = a.y + Y * d; if ((F.cell(x, y)?.fire || 0) > 0.2 || heat.some((f) => hyp(f.x - x, f.y - y) < f.r)) bad++; }
      if (bad < least) { least = bad; best = { x: a.x + X * 5, y: a.y + Y * 5 }; }
    }
    return best;
  }

  // ---------- the beat: ten times a second ----------
  function step() {
    fresh(); beat++; const F = field(), p = G.player as any, W = w(), wt: any = G.weather, wx: Weather = { rain: wt.rain, cold: wt.cold, wet: Math.max(wt.wet || 0, G.world.level < 0 ? 0 : wt.rain), wind: wt.wind || 0 }, fx = G.fx as any, spots: Spot[] = [];
    // what runs
    for (const r of runs) { r.left -= TICK; if (hyp(r.x - p.x, r.y - p.y) < 75) field(r.lv).pour(r.what, r.x, r.y, r.n * TICK, r.by); } runs = runs.filter((r) => r.left > 0);
    if (wx.rain > 0.25 && F.size && beat % 5 === 0) for (const c of F.all) if (c.ash && !ground.tile(c.i >> 1, c.j >> 1)?.indoor && wx.rain > R.f() * 4) c.ash = false;
    // more water than a puddle holds belongs to moving water, where a game has that
    const flood = (G as any).waters, q = book.at.water; if (flood?.add && beat % 3 === 0) for (const c of F.all) if (c.n[q] > 7) { flood.add(c.i / 2 + 0.25, c.j / 2 + 0.25, c.n[q] - 2, lv()); c.n[q] = 2; }
    // everything hot that is not ours
    for (const f of fx.fires as any[]) { if (f.react) continue; let wet = 0; for (const [i, j] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const x = f.x + i * f.r, y = f.y + j * f.r, c = F.cell(x, y), t = ground.tile(Math.floor(x), Math.floor(y)); if ((c && (c.n[book.at.water] > 0.12 || c.n[book.at.foam] > 0.1)) || (t?.depth && !(c && c.n[book.at.fuel] + c.n[book.at.oil] > 0.02))) wet++; } if (wet > 1) { f.t -= TICK * wet * 1.6 + f.t * wet * 0.025; if (say('douse', f.x, f.y)) sound('fire.out', f.x, f.y, 0.5); } spots.push({ x: f.x, y: f.y, r: f.r * 0.9, by: f.owner === 'player' ? 'player' : undefined }); }
    if ((G as any).glow !== glow) { glow = (G as any).glow; if (glow?.r) hot.push({ x: glow.x, y: glow.y, r: (glow.r / 5) * 0.7, t: 0.3 }); } for (const h of hot) { h.t -= TICK; spots.push(h); } hot = hot.filter((h) => h.t > 0);
    if (beat % 10 === 1) { blocks.clear(); let n = 0; for (const q of W.props) if (Math.abs(q.x - p.x) < 40 && Math.abs(q.y - p.y) < 40 && (q.k === 'campfire' || q.k === 'firebarrel' || q.k === 'stove' && q.lit)) blocks.set(n++, q); } for (const q of blocks.values()) spots.push({ x: q.x, y: q.y, r: 0.7 });
    if (F.size) for (const a of near(p.x, p.y, 40)) if (a === p ? p.burn > 0 : a.status ? a.status.burn : (coats.get(a)?.burn || 0) > 0) spots.push({ x: a.x, y: a.y, r: 0.35 });
    // current
    if (beat % 2 === 0) { F.live = new Map(); sparks = []; if (wires.size) { const L: Spot[] = [], at: Wire[] = []; for (const o of wires.values()) { if (o.until && G.t > o.until) { wires.delete(o.id); continue; } if (o.lv !== lv() || (!G.power && !o.own) || hyp(o.x - p.x, o.y - p.y) > 55) continue; L.push({ x: o.x, y: o.y, r: 0.8 }); at.push(o); } if (L.length) { F.live = F.current(L, wx); if (F.live.size > at.length + 6) for (const o of at) { const k = o.id, t = shorted.get(k) ?? -9; if (G.t - t > 4 || G.t < t) { shorted.set(k, G.t); G.bus.emit('short', { id: o.id, x: o.x, y: o.y, lv: o.lv }); say('short', o.x, o.y, o.by); } } let i = 0; const K = [...F.live]; for (const s of L) if (R.ch(0.5)) { sparks.push({ x: s.x, y: s.y, k: 1 }); if (R.ch(0.3)) { G.fx.burst('spark', s.x, s.y, 0.2, 3, { c: '#cfefff' }); sound('react.arc', s.x, s.y, 0.7, 0.5); } } while (i++ < Math.min(9, K.length / 9)) { const [k, v] = K[(R.f() * K.length) | 0], j = Math.floor((k + 32768) / 65536); sparks.push({ x: (k - j * 65536) / 2 + 0.25, y: j / 2 + 0.25, k: v }); } } } }
    F.step(wx, spots); for (const h of F.happened) happen(h); F.happened = []; if (clouds.length) { const e = clouds.reduce((a, b) => (b.n > a.n ? b : a)); clouds.length = 0; burst(F, e); }
    for (const d of F.fell) if (!field(lv() - 1).pour(d.what, d.x, d.y, d.n)) break; F.fell = [];
    lit(F); if (beat % 5 === 0) for (const f of fx.fires) if (f.react) G.bus.emit('impact', { x: f.x, y: f.y, z: 0.2, r: f.r + 0.2, dmg: 5, kind: 'fire', by: 'world' }); // for loose things. Too weak for a wall
    bodies(F, wx); for (const [o, v] of was) if (G.t > v.until || o.dead) { was.delete(o); if (!o.dead && o.mode === 'flee') { o.mode = v.mode; o.tx = v.tx; o.ty = v.ty; } }
  }
  /** Burning ground becomes a few of the engine's own fires, two metres apart, so light, smoke, spreading to furniture and everybody's fear of fire come by themselves. */
  function lit(F: Field) {
    const fx = G.fx as any, B = new Map<number, { x: number; y: number; n: number; feeds?: string }>(); for (const c of F.all) if (c.fire > 0.2) { const k = (c.j >> 2) * 65536 + (c.i >> 2), b = B.get(k); if (b) { b.x += c.i; b.y += c.j; b.n++; } else B.set(k, { x: c.i, y: c.j, n: 1, feeds: feeds(book, c) }); }
    for (const f of fx.fires) if (f.react) { const b = B.get(f.react); if (!b || f.lv !== lv()) { f.t = Math.min(f.t, 0.35); f.react = f.react || 1; continue; } keep(f, b); B.delete(f.react); }
    let room = 24 - fx.fires.reduce((n: number, f: any) => n + (f.react ? 1 : 0), 0); if (B.size && room > 0) for (const [k, b] of [...B].sort((a, c) => c[1].n - a[1].n)) { if (room-- <= 0 || fx.fires.length >= 38) break; const f: any = { x: 0, y: 0, r: 0.35, t: 1.25, T: 1.45, power: 1, owner: 'world', tick: 0, sd: R.f() * 9, react: k, lv: lv() }; keep(f, b); f.x = b.x / b.n / 2 + 0.25; f.y = b.y / b.n / 2 + 0.25; fx.fires.push(f); }
  }
  function keep(f: any, b: { x: number; y: number; n: number; feeds?: string }) { f.fuel = b.feeds; const x = b.x / b.n / 2 + 0.25, y = b.y / b.n / 2 + 0.25; f.x += (x - f.x) * 0.2; f.y += (y - f.y) * 0.2; f.r += (clamp(Math.sqrt(b.n) * 0.27 + 0.1, 0.35, 1.05) - f.r) * 0.3; f.t = 1.25; f.T = 1.5; }

  /** the engine loads a save before init, when the new game is not there yet, so init unpacks it again */ let held: any = null;
  function unpack(d: any) { M.clear(); poured = +d?.poured || 0; if (!d || !Array.isArray(d.names)) return; for (const l in d.lv || {}) field(+l).load(d.lv[l], d.names); runs = Array.isArray(d.runs) ? d.runs.filter((r: any) => r && stuffs[r.what] && r.left > 0) : []; for (const q of Array.isArray(d.wires) ? d.wires : []) if (q?.id) wires.set(q.id, { ...q, until: q.until ? G.t + q.until : undefined }); if (Array.isArray(d.me)) { const c = of(G.player); [c.wet, c.cold, c.oil] = d.me.map((v: any) => +v || 0); } }

  const M: Reactions = {
    id: 'reactions', book, get wires() { return wires; }, pour, wire, of: (a) => coats.get(a) || coat(), field, mop: (what, x, y, r) => field().mop(what, x, y, r), ignite: (x, y, by) => field().ignite(x, y, by),
    at(x, y) { const F = field(), c = F.cell(x, y), s: Record<string, number> = {}; c?.n.forEach((v, i) => { if (v > 0.004) s[book.names[i]] = v; }); return { stuff: s, fire: c?.fire || 0, live: F.live.get(Math.floor(y * 2) * 65536 + Math.floor(x * 2)) || 0 }; },
    clear() { fields.clear(); wires.clear(); runs = []; hot = []; sparks = []; look.reset(); for (const f of (G?.fx as any)?.fires || []) if (f.react) f.t = 0; },
    init(g) {
      G = g; (g as any).react = M; coats = new WeakMap(); fields.clear(); wires.clear(); runs = []; hot = []; sparks = []; eaten.clear(); said.clear(); poured = 0; shorted.clear(); was.clear(); tiles.clear(); seen = ''; acc = jug = 0; glow = (g as any).glow; look.reset(); if (held) unpack(held); held = null;
      const W = w(), old = W.breakProp; if (!W.reacts) { W.reacts = true; W.breakProp = function (p: any) { const there = this.props.includes(p); old.call(this, p); if (there && G.world === this) leak(p); }; }
      const B = g.bus; B.on('spill', (e) => { if (e) pour(e.what, e.x, e.y, e.n ?? 1, { lv: e.lv, by: e.by }); }); B.on('live', (e) => { if (!e) return; const id = String(e.id); wire(id, e.x, e.y, e); const o = wires.get(id); if (o) o.told = true; }); B.on('lightning', (e) => { if (e && Number.isFinite(e.x + e.y)) wire('lightning', e.x, e.y, { lv: 0, own: true, secs: 0.35 }); });
      B.on('shot', () => { const p = g.player, F = field(), c = F.cell(p.x + Math.cos(p.a) * 0.6, p.y + Math.sin(p.a) * 0.6); if (c && book.gases.some((s) => c.n[s] > 0.03)) hot.push({ x: p.x + Math.cos(p.a) * 0.6, y: p.y + Math.sin(p.a) * 0.6, r: 0.6, t: 0.15, by: 'player' }); });
    },
    update(g, dt) {
      acc = Math.min(acc + dt, TICK * 3); while (acc >= TICK) { acc -= TICK; step(); }
      const p = g.player as any, F = field(); if (F.size) for (const a of near(p.x, p.y, 40)) { const c = coats.get(a) as any; if (!c) continue; if (c.slip > 0.05 && !(a === p && (p.vehicle || p.anim?.k === 'dodge'))) { if (c.vx !== undefined && hyp(a.vx - c.vx, a.vy - c.vy) < 1.4) { // a push or a blow still moves them
          a.vx = slide(c.vx, a.vx, c.slip, dt); a.vy = slide(c.vy, a.vy, c.slip, dt); } c.vx = a.vx; c.vy = a.vy; } else c.vx = undefined; }
      // the player pours
      if (can && !p.vehicle && !p.down && g.input.down(KEY)) { if (poured <= 0 && g.has(can.item)) { g.give(can.item, -1); poured = can.litres; } if (poured > 0) { const n = Math.min(poured, dt * 1.6), x = p.x + Math.cos(p.a) * 0.45, y = p.y + Math.sin(p.a) * 0.45; poured -= n; jug += n; if (jug > 0.12 || hyp(x - last.x, y - last.y) > 0.3) { field().pour(can.stuff, x, y, jug, 'player'); jug = 0; last = { x, y }; } if (R.ch(dt * 20)) g.fx.burst('drip' as any, x, y, 0.7, 1, { c: stuffs[can.stuff].look.col[2] }); sound('step.water', x, y, 0.45, 0.4); } }
    },
    draw(g) { if (!G) return; // behind the title screen, before a game begins
      const F = field(); if (F.size) look.draw(g, F); if (F.size || sparks.length) look.air(g, F, g.dt || 0.016, sparks); },
    interact(g) {
      const F = field(), p = g.player as any; if (!F.size || p.vehicle) return []; let b: any = null, bd = 1.5; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = p.x + i * 0.5, y = p.y + j * 0.5, c = F.cell(x, y); if (!c || c.fire > 0) continue; let v = 0; for (const s of book.burning) if (book.list[s].phase !== 'gas') v += c.n[s]; const d = hyp(x - p.x, y - p.y) + Math.abs(angDiff(p.a, Math.atan2(y - p.y, x - p.x))) * 0.2; if (v > 0.06 && d < bd) { bd = d; b = { x: c.i / 2 + 0.25, y: c.j / 2 + 0.25 }; } } return b ? [{ x: b.x, y: b.y, r: 1.7, label: 'Set it on fire', hold: true, go: () => { if (F.ignite(b.x, b.y, 'player')) { sound('fire.ignite', b.x, b.y); say('lit', b.x, b.y, 'player'); } } }] : [];
    },
    hud(c, _W, H, g) { const q = coats.get(g.player); if (!q) return; const L: [string, number, string][] = [['Wet', q.wet, '#8fc4dc'], ['Oily', q.oil, '#b59ac9']]; let y = H - 78; for (const [t, v, col] of L) if (v > 0.25) { pix.text(c, t, 10, y, { c: col, shadow: '#0c0e14' }); y -= 10; } },
    save() { const o: any = { v: 1, names: book.names, lv: {}, runs, poured, wires: [...wires.values()].filter((q) => q.id !== 'lightning' && !q.told).map((q) => ({ ...q, until: q.until && Math.max(0.1, q.until - G.t) })) }; for (const [l, f] of fields) { const d = f.save(); if (d.length) o.lv[l] = d; } const c = G && coats.get(G.player); if (c) o.me = [c.wet, c.cold, c.oil].map((v) => Math.round(v * 100) / 100); return o; },
    load(d) { held = d; unpack(d); },
  };
  return M;
}
