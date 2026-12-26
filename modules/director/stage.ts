// The stage hands: they find a place the player cannot see, put people, foes and things there, watch how it goes, and clear up behind the scenes.
// Everything here goes through what the engine and the other modules offer. Nothing appears or disappears in view.
import { horde, group } from '../../src/actors';
import { TEX } from '../../src/tex';
import { PROPS } from '../../src/props';
import { Rng, TAU, hyp } from '../../src/util';
import { ANIMALS, makeWeapon, townsperson } from '../../game/data';
import { menu, Row } from '../../src/menu';
import { misfit, type Judge } from './rules';
import type { At, Content, DramaEvent, Facts, Member, Piece, Running, Trace } from './types';

/** the director's own chance, see Judge.R */ let R: Rng;
type Point = { x: number; y: number };
const ROAD = new Set(TEX.flatMap((n, i) => (/asphalt|gravel|cobble|dirtroad/.test(n) ? [i] : []))), SOIL = new Set(TEX.flatMap((n, i) => (/grass|dirt$|mud|leaf|crop|plow|needles|moss|sand/.test(n) ? [i] : []))), WATER = TEX.indexOf('water'), COME = 24, MOST_TRACES = 60;
const many = (n: any, d = 1): number => (Array.isArray(n) ? R.i(n[0], n[1]) : n ?? d), one = <T>(v: T | T[]): T => (Array.isArray(v) ? R.pick(v) : v), up = (o: any) => !!o && !o.dead && !o.yield && o.m !== 'run' && o.m !== 'down';

export class Stage {
  /** who is out there: the bodies of every member, by event and name */ bodies = new Map<string, any[]>(); /** a finished event calls this */ done: (r: Running, end: string) => void = () => {};
  constructor(public G: any, public C: Content, public J: Judge, public facts: () => Facts) { R = J.R; }
  private key = (r: Running, as: string) => r.uid + ':' + as; of(r: Running, as: string): any[] { return this.bodies.get(this.key(r, as)) || []; }

  // ---------- where ----------
  /** Can the player see this place, or will they in a moment? On the screen and in sight, with some metres to spare. */
  hidden(x: number, y: number, more = 0) {
    const g = this.G, a = x - g.cam.x, b = y - g.cam.y, ht = Math.min(g.ht, g.htT || g.ht), wide = g.gfx.W / 2 / ht, high = g.gfx.H / ht, q = hyp(x - g.player.x, y - g.player.y); if (q < 7) return false;
    return Math.abs(a - b) > wide + 4 + more || Math.abs(a + b) > high + 7 + more || q > 11 + more && !g.world.ray(g.player.x, g.player.y, x, y) && !g.world.ray(g.player.x + g.player.vx * 2, g.player.y + g.player.vy * 2, x, y);
  }
  private good(x: number, y: number, at: At) {
    const w = this.G.world, k = w.idx(Math.floor(x), Math.floor(y)); if (k < 0 || w.solidTile(k) || w.mat[k] === WATER) return false; const inside = !!(w.fl[k] & 1), on = at.on || 'outside'; if (on === 'inside' ? !inside : inside) return false; const h = this.G.home(); if (hyp(x - h.x, y - h.y) < 14) return false;
    if (on === 'road' && !ROAD.has(w.mat[k]) || on === 'open' && ROAD.has(w.mat[k]) || on === 'soil' && !SOIL.has(w.mat[k])) return false; if (on === 'trees' && !(w.trees.filter((t: any) => Math.abs(t.x - x) < 7 && Math.abs(t.y - y) < 7).length > 2)) return false;
    if (on === 'house' && ![[4, 0], [-4, 0], [0, 4], [0, -4]].some(([a, b]) => w.indoor(x + a, y + b))) return false; const m = at.room || 0; for (let j = -m; j <= m; j += 1) for (let i = -m; i <= m; i += 1) { const q = w.idx(Math.floor(x + i), Math.floor(y + j)); if (q < 0 || w.solidTile(q) || !!(w.fl[q] & 1) !== inside) return false; } return true;
  }
  /** can one walk from there to the player? */ private reach(x: number, y: number) { const g = this.G; return hyp(x - g.player.x, y - g.player.y) > 60 || !!g.world.downhill(g.flow, x, y); }
  /** A place for an event, or null when there is none. n is how often it tries. */
  place(at: At, n = 90): Point | null {
    const g = this.G, p = g.player, w = g.world, from = at.from ?? COME, to = at.to ?? 46; if (at.on?.startsWith('spot:')) { const L = w.spots.filter((s: any) => { const d = hyp(s.x - p.x, s.y - p.y); return s.tag === at.on!.slice(5) && d >= from && d <= to && this.hidden(s.x, s.y); }); return L.length ? R.pick(L as Point[]) : null; }
    const v = p.vehicle, way = v ? (v.speed < 0 ? p.a + Math.PI : p.a) : hyp(p.vx, p.vy) > 0.6 ? Math.atan2(p.vy, p.vx) : p.a;
    for (let i = 0; i < n; i++) { const a = at.ahead && i < n * 0.7 ? way + R.r(-0.7, 0.7) : R.r(0, TAU), d = R.r(from, to), x = Math.floor(p.x + Math.cos(a) * d) + 0.5, y = Math.floor(p.y + Math.sin(a) * d) + 0.5; if (this.good(x, y, at) && this.hidden(x, y) && (at.on === 'inside' || this.reach(x, y))) return { x, y }; } return null;
  }
  /** what a piece needs that this game or this moment does not have */
  lacks(e: DramaEvent): string | null {
    const g = this.G; for (const p of [...(e.omen || []), ...e.stage]) {
      if ((p.do === 'foes' || p.do === 'horde') && (g.flags.noFoes || !g.stage)) return 'there are no foes'; if (p.do === 'horde' && g.stage < 2) return 'there are too few foes yet'; if (p.do === 'stir' && this.idle(p).length < (p.least ?? 3)) return 'nobody out there to stir'; if (p.do === 'vehicle' && !g.veh) return 'there are no vehicles';
      if (p.do === 'weather' && !this.front(p)) return 'the weather goes its own way'; if (p.do === 'raid' && !this.raid()) return 'no two gangs are fighting near here'; if ((p.do === 'animals' || p.do === 'stalk') && g.flags.noAnimals) return 'there are no animals'; if (p.living && p.do === 'person' && !this.neighbour()) return 'no resident is near'; if (p.do === 'say' && p.who === 'company' && p.must && !this.company()) return 'nobody is with the player'; if (p.do === 'power' && !g.power) return 'the power is out already';
    } return null;
  }

  // ---------- who is there already ----------
  private idle(p: Piece) { const g = this.G, q = g.player, r = p.r ?? 60; return g.foes.filter((d: any) => !d.dead && d.st === 'idle' && d.rank !== 'named' && hyp(d.x - q.x, d.y - q.y) < r && hyp(d.x - q.x, d.y - q.y) > 14 && this.hidden(d.x, d.y)); }
  private company(): any { const p = this.G.player; return this.G.people.filter((o: any) => o.mode === 'follow' && !o.dead && hyp(o.x - p.x, o.y - p.y) < 14).sort((a: any, b: any) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0]; }
  private neighbour(): any { const g = this.G, p = g.player; return g.folk && g.people.find((o: any) => /^r\./.test(o.pid) && !o.dead && o.mode !== 'flee' && !g.marks[o.pid] && hyp(o.x - p.x, o.y - p.y) > 12 && hyp(o.x - p.x, o.y - p.y) < 45 && !g.world.indoor(o.x, o.y) && !(o.drama)); }
  private front(p: Piece): string | null { const A = this.G.atmos, now = A?.w?.k; if (!A?.front || !now || this.G.flags.weather || A.climate?.off || A.w.f?.climate?.off) return null; const L = [p.k].flat().filter((k: string) => k !== now); return L.length ? R.pick(L as string[]) : null; }
  private raid(): (() => void) | null { const W = this.G.factions?.world, p = this.G.player; if (!W) return null; for (const a of W.alive()) for (const b of W.alive()) if (a !== b && W.feud(a, b) && !W.S.raids.length && W.places(b).some((k: string) => { const s = W.sites.get(k), d = hyp(s.x - p.x, s.y - p.y); return d > 40 && d < 220; })) return () => { const r = W.raid(a, b); if (r) r.h = W.S.hour; }; return null; }

  // ---------- putting things there ----------
  private target(r: Running, to: any): Point | null { const p = this.G.player; if (to === 'player') return p; if (typeof to === 'string' && to[0] === '$') return this.of(r, to.slice(1)).find((o) => !o.dead) || r; if (to === 'here') return r; return null; }
  /** a point on the far side of the player, some metres beside them */ private past(x: number, y: number, by = 11) { const p = this.G.player, a = Math.atan2(p.y - y, p.x - x), s = R.ch(0.5) ? 1 : -1; return { x: p.x + Math.cos(a) * 60 - Math.sin(a) * by * s, y: p.y + Math.sin(a) * 60 + Math.cos(a) * by * s }; }
  /** a free place near the middle of the event that is out of sight */ private near(r: Point, wide = 3, seen = false): Point | null { const g = this.G; for (let i = 0; i < 24; i++) { const a = R.r(0, TAU), d = i ? R.r(0, wide) : 0, x = r.x + Math.cos(a) * d, y = r.y + Math.sin(a) * d, k = g.world.idx(Math.floor(x), Math.floor(y)); if (k < 0 || g.world.solidTile(k) || !seen && !this.hidden(x, y)) continue; const s = g.world.slide(x, y, 0.35); return { x: s.x, y: s.y }; } return null; }
  /** Makes a member again or for the first time. L are the places. */
  private make(r: Running, m: Member, L: Point[]) {
    const g = this.G, s = m.spec as Piece, key = this.key(r, m.as), was = this.bodies.get(key) || [], out: any[] = [];
    if (m.kind === 'foes') for (const q of L) { const d = g.spawnFoe(q.x, q.y, { ...(s.rank ? { rank: one(s.rank) } : {}), ...(s.affix ? { affix: [one(s.affix)] } : {}), keep: true }); out.push(d); this.aimFoe(r, d, s.to, s.by); }
    if (m.kind === 'animals') for (const q of L) { const n = g.animals.length; group(g, s.kind, q.x, q.y, 1, { keep: true }); out.push(...g.animals.slice(n)); }
    if (m.kind === 'person') L.forEach((q, i) => { const pid = m.pids![i], o = g.spawnPerson({ pid, name: s.name, look: s.look, x: q.x, y: q.y, mode: 'stand', drama: r.uid, hp: s.hp ?? 90, noLook: false, power: s.power ?? 0.5 }); if (s.weapon) o.weapon = { ...makeWeapon(R, { base: s.weapon, plain: true } as any), pre: undefined, suf: undefined, rarity: 'steel' }; if (s.mark !== false && s.ask && !m.answered) g.marks[pid] = s.mark || 'plain'; out.push(o); });
    if (m.kind === 'gang') { const side = 'd:' + (s.side || 'strangers'); g.setFeud(side, 'player', !!s.hostile); L.forEach((q, i) => { const to = s.to === 'past' ? this.past(q.x, q.y, s.by ?? 9) : this.target(r, s.to), o = g.spawnFighter({ pid: m.pids![i], side, x: q.x, y: q.y, look: s.looks[i % s.looks.length], kit: s.kits[i % s.kits.length], hostile: !!s.hostile, nerve: s.nerve ?? 0.7, tough: i === 0 ? s.tough : undefined, name: i === 0 ? s.name : undefined, drama: r.uid, order: to ? { k: 'attack', x: to.x + R.r(-2, 2), y: to.y + R.r(-2, 2), sp: s.pace ?? 1.7 } : undefined }); if (o) out.push(o); }); }
    this.bodies.set(key, [...was, ...out]); return out;
  }
  private aimFoe(r: Running, d: any, to: any, by?: number) { const t = to === 'past' ? this.past(d.x, d.y, by) : this.target(r, to); if (!t) return; d.st = 'look'; d.tx = t.x + R.r(-3, 3); d.ty = t.y + R.r(-3, 3); d.lookT = 90; d.march = to === 'past' ? 1 : 0; d.a = Math.atan2(d.ty - d.y, d.tx - d.x); }
  private member(r: Running, as: string, kind: Member['kind'], spec: any): Member { const m: Member = { as, kind, spec }; r.cast.push(m); return m; }
  private places(r: Running, n: number, wide: number) { const L: Point[] = []; for (let i = 0; i < n; i++) { const q = this.near(r, wide); if (q) L.push(q); } return L; }

  /** One piece happens. false: not yet, try again in a moment. */
  play(r: Running, p: Piece): boolean {
    const g = this.G, P = g.player, spot = r, as = p.as || p.do + r.cast.length, voice = (names: string, q: Point) => g.sound.play(names, { x: q.x, y: q.y }); if (p.chance !== undefined && !R.ch(p.chance) || misfit(p.when, this.facts())) return true;
    const own = this.C.pieces?.[p.do]; if (own) { own(g, p, r); return true; }
    switch (p.do) {
      case 'foes': { const L = this.places(r, many(p.n, 4), p.wide ?? 4); if (!L.length) return false; const m = this.member(r, as, 'foes', { ...p }); this.make(r, m, L); return true; }
      case 'horde': { const n = g.foes.length, a = Math.atan2(r.y - P.y, r.x - P.x); horde(g, many(p.n, 18), a); const m = this.member(r, as, 'foes', { ...p, to: 'past' }); this.bodies.set(this.key(r, m.as), g.foes.slice(n)); return true; }
      // foes who are out there anyway get up and come this way
      case 'stir': { const L = this.idle(p).sort((a: any, b: any) => hyp(a.x - P.x, a.y - P.y) - hyp(b.x - P.x, b.y - P.y)).slice(0, many(p.n, 6)); const m = this.member(r, as, 'foes', { ...p }); this.bodies.set(this.key(r, m.as), L); for (const d of L) this.aimFoe(r, d, p.to ?? 'player', p.by); return true; }
      case 'animals': { const kind = one(p.kind) as string, L = this.places(r, many(p.n, 1), p.wide ?? 3); if (!L.length) return false; const m = this.member(r, as, 'animals', { ...p, kind }), B = this.make(r, m, L); for (const a of B) this.drive(a, p, r); if (p.cry !== false) voice('animal.' + kind, r); return true; }
      // a beast that lives here anyway comes closer. Only without one it is brought
      case 'stalk': { const L = g.animals.filter((a: any) => !a.dead && !a.ally && ANIMALS[a.kind].pred && hyp(a.x - P.x, a.y - P.y) < 55 && this.hidden(a.x, a.y)), kind = L[0]?.kind || (one(p.kind) as string); let B = L.slice(0, many(p.n, 2)); const m = this.member(r, as, 'animals', { ...p, kind }); if (B.length) this.bodies.set(this.key(r, m.as), B); else { const at = this.places(r, many(p.n, 2), 3); if (!at.length) { r.cast.pop(); return false; } B = this.make(r, m, at); } for (const a of B) this.drive(a, { ...p, to: 'player' }, r); return true; }
      case 'person': {
        const n = p.living ? this.neighbour() : null; if (p.living && !n) return true; const old = p.same && r.from?.cast?.[p.same], look = old?.look || one(p.look) || townsperson(R), name = old?.name || one(p.name); if (n) { const m = this.member(r, as, 'person', { ...p, name: n.name, look: n.look, resident: true }); m.pids = [n.pid]; this.bodies.set(this.key(r, m.as), [n]); if (p.ask) g.marks[n.pid] = 'plain'; return true; }
        const at = this.near(r, p.wide ?? 1.5); if (!at) return false; const m = this.member(r, as, 'person', { ...p, look, name }); m.pids = [`d.${r.uid}.${as}`]; this.make(r, m, [at]); return true;
      }
      case 'gang': { const n = many(p.n, 3), L = this.places(r, n, p.wide ?? 3); if (!L.length) return false; const looks = p.looks || L.map(() => { const l = townsperson(R); return { ...l, topKind: 'vest', harness: '#2c3038', ...(p.wear || {}) }; }), m = this.member(r, as, 'gang', { ...p, looks, kits: p.kits || ['club', 'blade', 'pistol'] }); m.pids = L.map((_, i) => `d.${r.uid}.${as}.${i}`); this.make(r, m, L); return true; }
      case 'raid': this.raid()?.(); return true;
      case 'vehicle': { const q = this.near(r, 4); if (!q) return false; const v = g.veh.spawn(one(p.model), q.x, q.y, p.a ?? R.r(0, TAU), !!p.own); if (p.hp !== undefined) v.hp *= p.hp; if (p.fuel !== undefined) v.fuel *= p.fuel; return true; }
      case 'props': { const turn = p.turn === false ? 0 : R.i(0, 3), c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn], L: Trace['props'] = []; if (!this.hidden(r.x, r.y)) return false; for (const [k, dx = 0, dy = 0, rot = 0] of p.list as [string, number, number, number][]) { const x = r.x + dx * c - dy * s, y = r.y + dx * s + dy * c, d = PROPS[k], i = g.world.idx(Math.floor(x), Math.floor(y)); if (i < 0 || g.world.solidTile(i) || !d || !!(g.world.fl[i] & 1) !== !!g.world.indoor(r.x, r.y) || hyp(x - P.x, y - P.y) < Math.max(d.hw, d.hd) + 1) continue; L.push({ k, x: Math.round(x * 4) / 4, y: Math.round(y * 4) / 4, rot: (rot + turn) % 4 }); } if (L.length) this.leave({ x: r.x, y: r.y, lv: g.world.level, props: L }); return true; }
      case 'mark': { const n = many(p.n, 1), a = R.r(0, TAU); for (let i = 0; i < n; i++) { const q = p.line ? { x: r.x + Math.cos(a) * i * 1.6, y: r.y + Math.sin(a) * i * 1.6 } : i ? { x: r.x + R.r(-2, 2), y: r.y + R.r(-2, 2) } : r; g.world.mark(p.k, q.x, q.y, p.size ?? 1, p.line ? a : undefined); } return true; }
      case 'drop': { const q = this.near(r, 1.5, true) || r; if (p.weapon) g.dropWeapon(q.x, q.y, makeWeapon(R, { luck: p.luck ?? 60, ...(typeof p.weapon === 'string' ? { base: p.weapon } : {}) } as any)); if (p.card) g.dropCard(q.x, q.y, g.world.land.districtAt(q.x, q.y)?.region, p.luck ?? 60); if (p.item) g.drops.push({ x: q.x, y: q.y, k: 'item', item: one(p.item), n: many(p.n, 1), t: 0 }); return true; }
      case 'fire': if (!this.hidden(r.x, r.y)) return false; g.fx.fire(r.x, r.y, p.r ?? 1.2, p.secs ?? 40, p.power ?? 1, 'world'); return true;
      // heard from the right direction, and never too far away to be heard at all
      case 'sound': { const a = Math.atan2(spot.y - P.y, spot.x - P.x), d = Math.min(hyp(spot.x - P.x, spot.y - P.y) || 20, p.within ?? 24); const o = { x: P.x + Math.cos(a) * d, y: P.y + Math.sin(a) * d, vol: p.vol ?? 1, pitch: p.pitch }; if (p.secs) { /* a loop, for as long as it is wanted */ const id = 'director.' + p.name; g.sound.loop(id, p.name, o); setTimeout(() => g.sound.loop(id, p.name, null), p.secs * 1000); } else g.sound.play(p.name, o); return true; }
      case 'noise': g.noise(r.x, r.y, p.r ?? 30, 'world'); return true;
      case 'weather': { const k = this.front(p); if (!k) return true; if (g.atmos.approach) g.atmos.approach(k, p.lead ?? 45, p.secs); else g.atmos.front(k, p.secs); return true; }
      case 'power': if (p.on) g.power = true; else if (g.power) { g.power = false; voice('power.down', P); r.due.push({ t: r.age + (p.secs ?? 90), p: { do: 'power', on: true } }); } return true;
      case 'say': { const o = p.who === 'company' ? this.company() : p.who === 'resident' ? this.neighbour() : this.of(r, String(p.who).replace('$', '')).find(up); if (o && !o.say) { o.say = { text: one(p.text), t: p.secs ?? 4 }; g.sound.play('man.chat', { x: o.x, y: o.y, pitch: o.pitch }); } return true; }
      case 'toast': g.ui.toast(one(p.text), p.icon); return true;
      case 'give': for (const i in p.items || {}) g.give(i, many(p.items[i])); if (p.card) g.dropCard(P.x, P.y, g.world.land.districtAt(P.x, P.y)?.region, p.luck ?? 60); if (p.weapon) g.dropWeapon(P.x, P.y, makeWeapon(R, { luck: p.luck ?? 60 } as any)); return true;
      case 'deed': g.ppl?.deed?.(p.what, { about: r.cast.find((m) => m.as === p.about)?.spec.name || 'a stranger', x: P.x, y: P.y }); return true;
      case 'send': for (const o of this.of(r, String(p.who).replace('$', ''))) if (!o.dead) { if (o.affix) this.aimFoe(r, o, p.to, p.by); else if (o.kind) this.drive(o, p, r); else { const m = r.cast.find((q) => this.of(r, q.as).includes(o)); if (m) m.spec.to = p.to; } } return true;
      case 'hush': return true; // the module turns the world down while the event runs
      case 'run': p.go?.(g, r); return true;
    } return true;
  }
  private drive(a: any, p: Piece, r: Running) { const P = this.G.player; if (p.to === 'past') { const t = this.past(a.x, a.y, p.by ?? 7); a.flee = p.secs ?? 9; a.fx = a.x * 2 - t.x; a.fy = a.y * 2 - t.y; } else if (p.to === 'away') { a.flee = 8; a.fx = P.x; a.fy = P.y; } else if (p.to) { const t = this.target(r, p.to) || P, q = Math.atan2(a.y - t.y, a.x - t.x); a.hx = t.x + Math.cos(q) * 7; a.hy = t.y + Math.sin(q) * 7; a.wT = 0; a.tx = a.hx; a.ty = a.hy; a.wk = 14; } if (p.mad) { a.mad = 14; a.tgt = P; } }

  // ---------- traces ----------
  /** Things that stay for good, saved by the module and laid again after a load. */
  leave(t: Trace) { const T = this.J.S.traces; T.push(t); while (T.length > MOST_TRACES) { const p = this.G.player, i = T.findIndex((q) => hyp(q.x - p.x, q.y - p.y) > 60); T.splice(Math.max(0, i), 1); } this.lay(); }
  lay() { const by = new Map<number, any[]>(); for (const t of this.J.S.traces) for (const q of t.props) if (PROPS[q.k]) by.set(t.lv, [...(by.get(t.lv) || []), { ...q, s: 1, seed: Math.round(q.x * 7 + q.y * 13) }]); if (by.has(0) || this.G.world.overs.has('drama')) this.G.world.overlay('drama', { props: by.get(0) || [] }); }

  // ---------- while it goes on ----------
  /** Everybody an event has moves on a little: those who come to the player come, those who leave leave. */
  move(r: Running) {
    const g = this.G, P = g.player; for (const m of r.cast) if (m.kind === 'person') for (const o of this.of(r, m.as)) {
      if (o.dead || m.spec.resident && !m.spec.to) continue; const q = hyp(o.x - P.x, o.y - P.y), to = r.end ? 'away' : m.spec.to; if (m.spec.resident && to === 'away') continue;
      if (to === 'player' && !P.vehicle) { if (q > (m.spec.near ?? 3.4)) { if (m.spec.run) { o.mode = 'flee'; } else o.mode = 'walk'; o.tx = P.x; o.ty = P.y; o.pace = m.spec.pace ?? 1.9; } else { if (o.mode !== 'stand') { o.mode = 'stand'; o.tx = undefined; } } if (q < 13 && m.spec.say && !m.spec.said && g.world.ray(o.x, o.y, P.x, P.y)) { m.spec.said = true; o.say = { text: one(m.spec.say), t: 4.5 }; g.sound.play('man.chat', { x: o.x, y: o.y, pitch: o.pitch }); } }
      else if (to === 'away') { if (o.mode !== 'walk' || o.away !== r.uid || R.ch(0.02)) { const a = Math.atan2(o.y - P.y, o.x - P.x) + R.r(-0.5, 0.5), s = g.world.slide(o.x + Math.cos(a) * 30, o.y + Math.sin(a) * 30, 0.3); o.away = r.uid; o.mode = 'walk'; o.tx = s.x; o.ty = s.y; o.pace = m.spec.fast ? 3.6 : 1.7; } }
      else if (typeof to === 'string' && to[0] === '$' || to === 'here') { const t = this.target(r, to)!; if (hyp(o.x - t.x, o.y - t.y) > 2.5) { o.mode = 'walk'; o.tx = t.x; o.ty = t.y; o.pace = 1.7; } }
      else if (q < 11 && m.spec.say && !m.spec.said) { m.spec.said = true; o.say = { text: one(m.spec.say), t: 4.5 }; g.sound.play('man.chat', { x: o.x, y: o.y, pitch: o.pitch }); }
    }
  }
  /** Which end is true now? */
  verdict(r: Running, e: DramaEvent): string | null {
    const g = this.G, P = g.player; if (r.age < (e.lead || 0) + 1) return null; for (const k in e.ends || {}) {
      const x = e.ends![k]; if (!x.if) continue; const names = x.of ? [x.of].flat() : r.cast.filter((m) => m.kind === 'foes' || m.kind === 'gang').map((m) => m.as), L = names.flatMap((n) => this.of(r, n)), here = names.length && names.every((n) => r.cast.some((m) => m.as === n));
      if (x.if === 'late' ? r.age > (e.lead || 0) + x.secs! : x.if === 'near' ? hyp((x.of ? L[0]?.x ?? 1e9 : r.x) - P.x, (x.of ? L[0]?.y ?? 1e9 : r.y) - P.y) < (x.r ?? 4) && P.lv !== undefined : x.if === 'left' ? hyp((x.of ? L[0]?.x ?? r.x : r.x) - P.x, (x.of ? L[0]?.y ?? r.y : r.y) - P.y) > (x.r ?? 70) : !here ? false : x.if === 'gone' ? !L.some((o) => (o.pid ? up(o) : !o.dead)) : x.if === 'dead' ? L.some((o) => o.dead) : x.if === 'hurt' ? L.some((o) => o.drHurt) : false) return k;
    } return null;
  }
  /** Out of sight, those who are done go for good. true when nobody is left. */
  clear(r: Running, now = false) {
    const g = this.G; let left = 0; for (const m of r.cast) { const L = this.of(r, m.as); for (const o of L) {
      if (o.pid && !m.spec.resident) { const live = g.people.includes(o); if (o.dead || !live) { delete g.marks[o.pid]; continue; } if (now || this.hidden(o.x, o.y, 6)) { g.removePerson(o.pid); delete g.marks[o.pid]; } else left++; } else if (o.pid) delete g.marks[o.pid]; else { o.keep = false; } } }
    if (!left) { for (const m of r.cast) { for (const pid of m.pids || []) if (g.flags.fgone) delete g.flags.fgone[pid]; this.bodies.delete(this.key(r, m.as)); } } return !left;
  }
  /** where everybody stands, for the save */
  keep(r: Running): Running { return { ...r, cast: r.cast.map((m) => ({ ...m, spec: { ...m.spec, go: undefined, at: this.of(r, m.as).filter((o) => !o.dead && !(o.yield)).map((o) => [Math.round(o.x * 10) / 10, Math.round(o.y * 10) / 10]) } })) }; }
  /** after a load: people stand where they stood, foes a little out of the way */
  again(r: Running) { const g = this.G; for (const m of r.cast) { const at = (m.spec.at || []) as [number, number][]; if (!at.length) continue; if (m.spec.resident) { const o = g.person(m.pids![0]); this.bodies.set(this.key(r, m.as), o ? [o] : []); continue; } const L = at.map(([x, y]) => ({ x, y })).filter((q) => m.kind === 'person' || hyp(q.x - g.player.x, q.y - g.player.y) > 12); m.pids = m.pids?.slice(0, L.length); if (L.length) this.make(r, m, L); } }

  // ---------- talking ----------
  acts(on: Running[]): any[] {
    const g = this.G, P = g.player, out: any[] = []; for (const r of on) if (!r.end) for (const m of r.cast) if (m.kind === 'person' && m.spec.ask && !m.answered) for (const o of this.of(r, m.as)) if (!o.dead && hyp(o.x - P.x, o.y - P.y) < 2.2) out.push({ x: o.x, y: o.y, r: 2.2, pr: -1, label: o.name ? 'Talk to ' + o.name : 'Talk', go: () => this.ask(r, m, o) }); return out;
  }
  private ask(r: Running, m: Member, o: any) {
    const g = this.G, A = m.spec.ask; o.a = Math.atan2(g.player.y - o.y, g.player.x - o.x); o.say = undefined; const price = (c: Record<string, number> = {}) => Object.keys(c).filter((i) => (g.items[i] || 0) < c[i]);
    g.ui.open(menu(g, { id: 'drama', title: m.spec.name || 'A stranger', text: () => A.text, back: 'Walk away', rows: () => (A.answers as any[]).map((a): Row => ({ label: a.label, off: price(a.cost).length ? 'You do not have what it takes.' : undefined, go: () => { if (price(a.cost).length) return; for (const i in a.cost || {}) g.give(i, -a.cost[i]); g.ui.close(); m.answered = true; delete g.marks[o.pid]; if (a.says) o.say = { text: a.says, t: 4 }; this.done(r, a.end); } })) }));
  }
}
